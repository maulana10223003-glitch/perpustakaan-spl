'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogoIcon } from '@/components/icons';

const DEMO_ACCOUNTS = [
  { label: 'Pustakawan', email: 'pustakawan@demo.local' },
  { label: 'Mahasiswa', email: 'mahasiswa@demo.local' },
  { label: 'Dosen', email: 'dosen@demo.local' },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    try {
      const result = await signIn('credentials', {
        redirect: false,
        email,
        password,
        callbackUrl,
      });

      if (!result || result.error || !result.ok) {
        setError('Email atau kata sandi salah. Silakan coba lagi.');
        return;
      }

      router.push(result.url ?? callbackUrl);
      router.refresh();
    } catch {
      setError('Terjadi kesalahan saat masuk. Silakan coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#F4F9FF] via-[#EAF5FE] to-[#D6ECFD]">
      <header className="px-6 pt-6 sm:px-12">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-white/80 bg-white/90 px-6 py-3.5 shadow-sm backdrop-blur">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0868CE] text-white">
              <LogoIcon className="h-6 w-6" />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">KampusLib</span>
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-xl shadow-sky-900/5">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0868CE] text-white shadow-lg shadow-sky-600/25">
              <LogoIcon className="h-8 w-8" />
            </span>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Masuk ke KampusLib</h1>
            <p className="mt-2 text-sm text-slate-500">
              Masukkan email dan kata sandi akun Anda untuk mengakses layanan perpustakaan.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          ) : null}

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="nama@email.ac.id"
              />
            </div>

            <div>
              <label htmlFor="password" className="label">
                Kata sandi
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="Masukkan kata sandi"
              />
            </div>

            <button type="submit" disabled={pending} className="btn-primary w-full py-3">
              {pending ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-sky-100 bg-sky-50/70 p-4">
            <p className="text-xs font-semibold text-slate-700">
              Akun demo (kata sandi: <span className="font-mono">Demo123!</span>)
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Demo123!');
                    setError(null);
                  }}
                  className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0868CE] transition hover:bg-sky-100"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F9FF] text-sm text-slate-500">
          Menyiapkan halaman masuk...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
