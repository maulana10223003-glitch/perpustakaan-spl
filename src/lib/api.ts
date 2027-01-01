import { Prisma, type Role } from '@prisma/client';
import { getServerSession, type Session } from 'next-auth';
import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { authOptions } from './auth';
import { featureErrorResponse } from './config';
import { prisma } from './prisma';

export type SessionUser = Session['user'] & { id: number; role: Role };

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse {
  const body: Record<string, unknown> = { error: code, message };
  if (details !== undefined) body.details = details;
  return NextResponse.json(body, { status });
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) return null;
  return session.user as SessionUser;
}

/** FR-AUTH-03: endpoint privat mewajibkan sesi login. */
export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Silakan login terlebih dahulu.');
  return user;
}

/** FR-AUTH-03: batasi akses berdasarkan peran. */
export async function requireRole(roles: readonly Role[]): Promise<SessionUser> {
  const user = await requireAuth();
  if (!roles.includes(user.role)) {
    throw new HttpError(403, 'FORBIDDEN', 'Peran Anda tidak diizinkan mengakses sumber daya ini.');
  }
  return user;
}

/** Resolusi identitas domain user login (untuk filter "milik sendiri"). */
export async function requireAuthWithIdentity() {
  const user = await requireAuth();
  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { anggotaId: true, pustakawanId: true },
  });
  if (!record) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Sesi tidak valid. Silakan login ulang.');
  }
  return { ...user, anggotaId: record.anggotaId, pustakawanId: record.pustakawanId };
}

export function isPustakawan(role: Role): boolean {
  return role === 'PUSTAKAWAN';
}

export async function parseJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Body permintaan harus berupa JSON yang valid.');
  }
}

/** Mapping error standar agar respons API konsisten. */
export function handleApiError(error: unknown): NextResponse {
  const feature = featureErrorResponse(error);
  if (feature) {
    // featureErrorResponse mengembalikan Response standar; konversi ke NextResponse.
    // Body-nya sudah JSON { error, message, ... }.
    const status = feature.status;
    // Kita bangun ulang agar pasti NextResponse dan tidak perlu await body.
    if (status === 404 && error instanceof Error && (error as any).name === 'FeatureDisabledError') {
      const e = error as unknown as { code?: string; message: string; feature?: string };
      return jsonError(404, 'FEATURE_DISABLED', e.message);
    }
    if (status === 500) {
      const e = error as unknown as { message: string; violations?: unknown };
      return jsonError(500, 'INVALID_PRODUCT_CONFIG', e.message, e.violations);
    }
  }

  if (error instanceof HttpError) {
    return jsonError(error.status, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) {
    return jsonError(400, 'VALIDATION_ERROR', 'Data yang dikirim tidak valid.', error.flatten());
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return jsonError(409, 'CONFLICT', 'Data duplikat: nilai unik sudah digunakan.');
    }
    if (error.code === 'P2025') {
      return jsonError(404, 'NOT_FOUND', 'Data yang diminta tidak ditemukan.');
    }
    if (error.code === 'P2003') {
      return jsonError(400, 'INVALID_REFERENCE', 'Referensi data tidak valid.');
    }
  }

  console.error('[API_ERROR]', error);
  return jsonError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
}

/** Bungkus handler agar semua error jadi respons JSON standar. */
export function withApi<T extends unknown[]>(
  handler: (...args: T) => Promise<Response>,
): (...args: T) => Promise<Response> {
  return async (...args: T) => {
    // Paksa route tetap dinamis (Next.js 16 cacheComponents: hindari prerender route API).
    await connection();
    try {
      return await handler(...args);
    } catch (error) {
      // Jangan bungkus rejection internal prerender Next.js.
      const digest = (error as any)?.digest;
      if (typeof digest === 'string' && digest.includes('HANGING_PROMISE_REJECTION')) throw error;
      return handleApiError(error);
    }
  };
}

export function parsePagination(url: URL) {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') ?? '20') || 20));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
