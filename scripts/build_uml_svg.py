"""Build a clean 4x4 UML class diagram SVG with orthogonal A* routing and collision-free labels."""
from __future__ import annotations

from collections import defaultdict
import heapq
import html
import math
from pathlib import Path
import xml.etree.ElementTree as ET

BASE = Path(__file__).resolve().parent.parent
OUT_SVG = BASE / "docs" / "diagram" / "model-domain.svg"

# (stereotype, [(type, attr), ...], color_kind)
CLASSES = {
    "Perpustakaan": ("", [("String", "id"), ("String", "nama"), ("String", "alamat")], "inti"),
    "Buku": ("", [("String", "id"), ("String", "isbn"), ("String", "judul"), ("String", "penerbit"), ("Integer", "tahunTerbit")], "inti"),
    "Pengarang": ("", [("String", "id"), ("String", "nama")], "inti"),
    "AturanPeminjaman": ("", [("String", "id"), ("String", "kategoriAnggota"), ("Integer", "maksBuku"), ("Integer", "lamaPinjamHari"), ("Integer", "maksPerpanjangan"), ("Integer", "tarifDendaPerHari")], "inti"),
    "Pustakawan": ("", [("String", "id"), ("String", "nip"), ("String", "nama"), ("String", "email"), ("String", "passwordHash")], "inti"),
    "Eksemplar": ("", [("String", "id"), ("String", "kodeEksemplar"), ("StatusEksemplar", "status"), ("String", "lokasiRak"), ("String", "kondisi")], "inti"),
    "Anggota": ("abstract", [("String", "id"), ("String", "nama"), ("String", "email"), ("String", "passwordHash"), ("String", "nomorTelepon"), ("StatusKeanggotaan", "status")], "inti"),
    "Notifikasi": ("fitur: Notifikasi", [("String", "id"), ("JenisNotifikasi", "jenis"), ("String", "pesan"), ("Date", "waktuDibuat"), ("Boolean", "sudahDibaca")], "fitur"),
    "Pengembalian": ("", [("String", "id"), ("Date", "tanggalKembali"), ("String", "kondisiSaatKembali")], "inti"),
    "Reservasi": ("fitur: Reservasi", [("String", "id"), ("Date", "tanggalReservasi"), ("StatusReservasi", "status")], "fitur"),
    "Peminjaman": ("", [("String", "id"), ("Date", "tanggalPinjam"), ("StatusPeminjaman", "status")], "inti"),
    "Denda": ("", [("String", "id"), ("JenisDenda", "jenis"), ("Integer", "jumlahRupiah"), ("StatusDenda", "status")], "inti"),
    "Mahasiswa": ("", [("String", "nim"), ("String", "programStudi")], "inti"),
    "Dosen": ("", [("String", "nidn"), ("String", "departemen")], "inti"),
    "ItemPeminjaman": ("", [("String", "id"), ("Date", "tanggalJatuhTempo"), ("Integer", "jumlahPerpanjangan"), ("StatusItem", "status")], "inti"),
    "Perpanjangan": ("fitur: Perpanjangan", [("String", "id"), ("Date", "tanggalPerpanjang"), ("Date", "jatuhTempoBaru")], "fitur"),
}

GRID = [
    ["Perpustakaan", "Buku", "Pengarang", "AturanPeminjaman"],
    ["Pustakawan", "Eksemplar", "Anggota", "Notifikasi"],
    ["Pengembalian", "Reservasi", "Peminjaman", "Denda"],
    ["Mahasiswa", "Dosen", "ItemPeminjaman", "Perpanjangan"],
]

# kind, from, to, src_mult, dst_mult, label, src_side, dst_side
# Explicit port sides chosen to minimize wire crossings and keep local edges clean.
EDGES = [
    ("generalization", "Mahasiswa", "Anggota", "", "", "", "top", "bottom"),
    ("generalization", "Dosen", "Anggota", "", "", "", "top", "bottom"),
    ("aggregation", "Perpustakaan", "Pustakawan", "1", "1..*", "memperkerjakan", "bottom", "top"),
    ("aggregation", "Perpustakaan", "Buku", "1", "0..*", "mengoleksi", "right", "left"),
    ("composition", "Buku", "Eksemplar", "1", "0..*", "memiliki", "bottom", "top"),
    ("association", "Buku", "Pengarang", "1..*", "1..*", "ditulis oleh", "right", "left"),
    ("association", "Anggota", "Peminjaman", "1", "0..*", "melakukan", "bottom", "top"),
    ("association", "Pustakawan", "Peminjaman", "1", "0..*", "melayani", "right", "left"),
    ("composition", "Peminjaman", "ItemPeminjaman", "1", "1..*", "terdiri atas", "bottom", "top"),
    ("association", "ItemPeminjaman", "Eksemplar", "0..*", "1", "meminjam", "top", "bottom"),
    ("composition", "ItemPeminjaman", "Perpanjangan", "1", "0..*", "diperpanjang lewat", "right", "left"),
    ("association", "ItemPeminjaman", "Pengembalian", "1", "0..1", "diakhiri oleh", "left", "right"),
    ("association", "ItemPeminjaman", "Denda", "1", "0..1", "menimbulkan", "right", "left"),
    ("association", "Pengembalian", "Pustakawan", "0..*", "1", "diterima oleh", "top", "bottom"),
    ("association", "Anggota", "Reservasi", "1", "0..*", "mengajukan", "left", "right"),
    ("association", "Reservasi", "Buku", "0..*", "1", "memesan", "left", "bottom"),
    ("association", "AturanPeminjaman", "Anggota", "1", "0..*", "mengatur", "bottom", "right"),
    ("dependency", "Denda", "AturanPeminjaman", "", "", "mengacu pada", "right", "right"),
    ("association", "Anggota", "Notifikasi", "1", "0..*", "menerima", "right", "left"),
]

BOX_W = 340
HEADER_H = 36
STEREOTYPE_H = 28
ATTR_H = 24
PAD_BOTTOM = 10
MARGIN_X = 100
GUTTER_X = 150
MARGIN_TOP = 50
GUTTER_Y = 150
CELL = 10
STUB = 40


def box_height(name):
    st, attrs, _ = CLASSES[name]
    return HEADER_H + (STEREOTYPE_H if st else 0) + len(attrs) * ATTR_H + PAD_BOTTOM


col_x = [MARGIN_X + i * (BOX_W + GUTTER_X) for i in range(4)]
row_y = []
y = MARGIN_TOP
for r in range(4):
    row_y.append(y)
    max_h = max(box_height(n) for n in GRID[r])
    y += max_h + GUTTER_Y

canvas_w = 4 * BOX_W + 3 * GUTTER_X + 2 * MARGIN_X
canvas_h = int(y - GUTTER_Y + 135)

boxes = {}
for r in range(4):
    for c in range(4):
        name = GRID[r][c]
        boxes[name] = (col_x[c], row_y[r], BOX_W, box_height(name))

DIRS = {"top": (0, -1), "bottom": (0, 1), "left": (-1, 0), "right": (1, 0)}
DIR_LIST = [(1, 0), (-1, 0), (0, 1), (0, -1)]

side_groups = defaultdict(list)
for idx, e in enumerate(EDGES):
    side_groups[(e[1], e[6])].append((idx, "src"))
    side_groups[(e[2], e[7])].append((idx, "dst"))


def port_point(name, side, k, n):
    x, y, w, h = boxes[name]
    frac = (k + 1) / (n + 1)
    if side == "top":
        return (round((x + w * frac) / 20) * 20, y)
    if side == "bottom":
        return (round((x + w * frac) / 20) * 20, y + h)
    if side == "left":
        return (x, round((y + h * frac) / 20) * 20)
    return (x + w, round((y + h * frac) / 20) * 20)


ports = {}
for (name, side), items in side_groups.items():
    for k, (idx, which) in enumerate(items):
        ports[(idx, which)] = (port_point(name, side, k, len(items)), side)


def rects_overlap(r1, r2, pad=0):
    x1, y1, w1, h1 = r1
    x2, y2, w2, h2 = r2
    return not (x1 + w1 + pad <= x2 or x2 + w2 + pad <= x1 or y1 + h1 + pad <= y2 or y2 + h2 + pad <= y1)


gw, gh = canvas_w // CELL, canvas_h // CELL
base_blocked = [[False] * gw for _ in range(gh)]
for (x, y, w, h) in boxes.values():
    x0, x1 = max(0, int((x - 14) // CELL)), min(gw - 1, int((x + w + 14) // CELL))
    y0, y1 = max(0, int((y - 14) // CELL)), min(gh - 1, int((y + h + 14) // CELL))
    for yy in range(y0, y1 + 1):
        for xx in range(x0, x1 + 1):
            base_blocked[yy][xx] = True


def astar(start_xy, start_dir, goal_xy, goal_dir):
    blocked = [row[:] for row in base_blocked]
    # Open narrow corridors around start and goal stubs
    for cx, cy, (dx, dy) in [(start_xy[0] // CELL, start_xy[1] // CELL, DIRS[start_dir]),
                             (goal_xy[0] // CELL, goal_xy[1] // CELL, DIRS[goal_dir])]:
        for s in range(-4, 5):
            xx, yy = cx + dx * s, cy + dy * s
            if 0 <= xx < gw and 0 <= yy < gh:
                blocked[yy][xx] = False

    sx, sy = start_xy[0] // CELL, start_xy[1] // CELL
    ex, ey = goal_xy[0] // CELL, goal_xy[1] // CELL
    sd = DIR_LIST.index(DIRS[start_dir])
    ed = DIR_LIST.index(DIRS[goal_dir])

    # State includes direction; goal must be approached from goal_dir (i.e. moving in DIRS[goal_dir])
    start_state = (sx, sy, sd)
    pq = [(0.0, start_state)]
    came = {start_state: None}
    cost = {start_state: 0.0}

    def h(x, y, d):
        # heuristic includes alignment with goal approach direction
        dx, dy = DIRS[goal_dir]
        px, py = ex - dx * 2, ey - dy * 2
        return abs(x - px) + abs(y - py)

    found = None
    while pq:
        _, st = heapq.heappop(pq)
        x, y, dprev = st
        if x == ex and y == ey and dprev == ed:
            found = st
            break
        for di, (dx, dy) in enumerate(DIR_LIST):
            if (dx, dy) == (-DIR_LIST[dprev][0], -DIR_LIST[dprev][1]):
                continue
            nx, ny = x + dx, y + dy
            if not (0 <= nx < gw and 0 <= ny < gh):
                continue
            if blocked[ny][nx] and (nx, ny) != (ex, ey):
                continue
            step = 10.0 + (32.0 if di != dprev else 0.0)
            nst = (nx, ny, di)
            nc = cost[st] + step
            if nc < cost.get(nst, float("inf")):
                cost[nst] = nc
                came[nst] = st
                heapq.heappush(pq, (nc + h(nx, ny, di) * 10.0, nst))

    if found is None:
        return None
    cells = []
    cur = found
    while cur is not None:
        cells.append((cur[0] * CELL, cur[1] * CELL))
        cur = came[cur]
    cells.reverse()
    return cells


def compress(pts):
    out_pts = []
    for p in pts:
        if len(out_pts) >= 2:
            a, b = out_pts[-2], out_pts[-1]
            if (a[0] == b[0] == p[0]) or (a[1] == b[1] == p[1]):
                out_pts[-1] = p
                continue
        out_pts.append(p)
    return out_pts


def seg_len(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def count_crossings(poly1, poly2):
    def ccw(p, q, r):
        return (r[1] - p[1]) * (q[0] - p[0]) - (q[1] - p[1]) * (r[0] - p[0])
    cnt = 0
    for i in range(len(poly1) - 1):
        a, b = poly1[i], poly1[i + 1]
        for j in range(len(poly2) - 1):
            c, d = poly2[j], poly2[j + 1]
            d1, d2 = ccw(a, b, c), ccw(a, b, d)
            d3, d4 = ccw(c, d, a), ccw(c, d, b)
            if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and ((d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)):
                cnt += 1
    return cnt


routed = [None] * len(EDGES)
order = sorted(range(len(EDGES)), key=lambda i: abs(boxes[EDGES[i][2]][0] - boxes[EDGES[i][1]][0]) + abs(boxes[EDGES[i][2]][1] - boxes[EDGES[i][1]][1]))

for idx in order:
    e = EDGES[idx]
    ps, ss = ports[(idx, "src")]
    pe, se = ports[(idx, "dst")]
    ds, de = DIRS[ss], DIRS[se]
    start_exit = (ps[0] + ds[0] * STUB, ps[1] + ds[1] * STUB)
    end_exit = (pe[0] + de[0] * STUB, pe[1] + de[1] * STUB)
    cells = astar(start_exit, ss, end_exit, se)
    if cells is None:
        pts = [ps, start_exit, (end_exit[0], start_exit[1]), end_exit, pe]
    else:
        pts = [ps] + cells + [pe]
    pts = compress(pts)
    # Safety check: remove any consecutive duplicate points
    clean = [pts[0]]
    for p in pts[1:]:
        if p != clean[-1]:
            clean.append(p)
    routed[idx] = clean

# Verify no wire crosses a box interior (other than touching its own endpoints)
box_violations = 0
for idx, pts in enumerate(routed):
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        if a[0] != b[0] and a[1] != b[1]:
            print(f"NON-ORTHOGONAL segment on edge {idx} ({EDGES[idx][1]}->{EDGES[idx][2]}): {a} -> {b}")
        for name, (bx, by, bw, bh) in boxes.items():
            # shrink box by 2px interior
            ix1, iy1, ix2, iy2 = bx + 2, by + 2, bx + bw - 2, by + bh - 2
            if a[0] == b[0]:
                if ix1 < a[0] < ix2 and max(min(a[1], b[1]), iy1) < min(max(a[1], b[1]), iy2):
                    box_violations += 1
            else:
                if iy1 < a[1] < iy2 and max(min(a[0], b[0]), ix1) < min(max(a[0], b[0]), ix2):
                    box_violations += 1
print(f"Wire interior box violations: {box_violations}")

# Label placement with collision avoidance
placed_rects = [ (b[0], b[1], b[2], b[3]) for b in boxes.values() ]
label_items = []  # (cx, cy, w, h, text, fontsize)


def add_label_at_candidates(candidates_xy, nx, ny, text, fontsize=14, origin=None):
    w_est = len(text) * (fontsize * 0.55) + 14
    h_est = fontsize + 8
    scored = []
    for (px, py) in candidates_xy:
        for off in [0, 16, -16, 30, -30, 44, -44, 58, -58, 74, -74, 92, -92]:
            cx, cy = px + nx * off, py + ny * off
            r = (cx - w_est / 2, cy - h_est / 2, w_est, h_est)
            overlaps = sum(1 for pr in placed_rects if rects_overlap(r, pr, pad=4))
            in_bounds = 10 < r[0] and r[0] + w_est < canvas_w - 10 and 10 < r[1] and r[1] + h_est < canvas_h - 124
            ox, oy = origin if origin else (px, py)
            dist = math.hypot(cx - ox, cy - oy)
            if overlaps == 0 and in_bounds:
                scored.append((dist, cx, cy, r))
    if scored:
        scored.sort(key=lambda t: t[0])
        _, cx, cy, r = scored[0]
    else:
        print(f"WARNING label placement fallback used for: {text} at {candidates_xy[0]}")
        cx, cy = candidates_xy[0]
        r = (cx - w_est / 2, cy - h_est / 2, w_est, h_est)
    placed_rects.append(r)
    label_items.append((cx, cy, r[2], r[3], text))


for idx, pts in enumerate(routed):
    kind, a, b, sm, dm, label = EDGES[idx][:6]

    # Multiplicity at source: position along first segment just outside stub
    if sm:
        a0, a1 = pts[0], pts[1]
        L = max(1.0, seg_len(a0, a1))
        ux, uy = (a1[0] - a0[0]) / L, (a1[1] - a0[1]) / L
        pts_cand = []
        for d in (STUB + 14, STUB + 28, STUB + 44, STUB + 62):
            if d < L + 30:
                pts_cand.append((a0[0] + ux * d, a0[1] + uy * d))
        if not pts_cand:
            pts_cand = [(a0[0] + ux * STUB * 0.6, a0[1] + uy * STUB * 0.6)]
        add_label_at_candidates(pts_cand, -uy, ux, sm, fontsize=13, origin=pts_cand[0])

    # Multiplicity at destination: before marker
    if dm:
        a0, a1 = pts[-2], pts[-1]
        L = max(1.0, seg_len(a0, a1))
        ux, uy = (a1[0] - a0[0]) / L, (a1[1] - a0[1]) / L
        pts_cand = []
        for d in (STUB + 14, STUB + 28, STUB + 44, STUB + 62):
            if d < L + 30:
                pts_cand.append((a1[0] - ux * d, a1[1] - uy * d))
        if not pts_cand:
            pts_cand = [(a1[0] - ux * STUB * 0.6, a1[1] - uy * STUB * 0.6)]
        add_label_at_candidates(pts_cand, uy, -ux, dm, fontsize=13, origin=pts_cand[0])

    if label:
        # Gather candidate points from longest segments
        segments = sorted(range(len(pts) - 1), key=lambda i: -seg_len(pts[i], pts[i + 1]))
        a0, a1 = pts[segments[0]], pts[segments[0] + 1]
        best_seg = segments[0]
        # Prefer a segment with few nearby crossings / boxes
        for si in segments:
            pa, pb = pts[si], pts[si + 1]
            if seg_len(pa, pb) >= 110:
                best_seg = si
                break
        a0, a1 = pts[best_seg], pts[best_seg + 1]
        L = max(1.0, seg_len(a0, a1))
        ux, uy = (a1[0] - a0[0]) / L, (a1[1] - a0[1]) / L
        cand_xy = []
        for t in (0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8):
            cand_xy.append((a0[0] + (a1[0] - a0[0]) * t, a0[1] + (a1[1] - a0[1]) * t))
        origin = (cand_xy[0][0] - uy * 20, cand_xy[0][1] + ux * 20)
        add_label_at_candidates(cand_xy, -uy, ux, label, fontsize=14, origin=origin)


# Render SVG
out = []
out.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{canvas_w}" height="{canvas_h}" viewBox="0 0 {canvas_w} {canvas_h}" font-family="Segoe UI, Arial, sans-serif">')
out.append(f'<rect x="0" y="0" width="{canvas_w}" height="{canvas_h}" fill="#ffffff"/>')

for idx, pts in enumerate(routed):
    kind = EDGES[idx][0]
    dash = ' stroke-dasharray="8,6"' if kind == "dependency" else ""
    color = "#1f2937"
    path_str = "M " + " L ".join(f"{p[0]},{p[1]}" for p in pts)
    out.append(f'<path d="{path_str}" fill="none" stroke="{color}" stroke-width="2"{dash} stroke-linejoin="round"/>')

    p_end, p_prev = pts[-1], pts[-2]
    ang = math.degrees(math.atan2(p_end[1] - p_prev[1], p_end[0] - p_prev[0]))
    if kind == "generalization":
        out.append(f'<g transform="translate({p_end[0]},{p_end[1]}) rotate({ang:.1f})"><polygon points="0,0 -20,-11 -20,11" fill="#ffffff" stroke="{color}" stroke-width="2"/></g>')
    elif kind in ("aggregation", "composition"):
        fill = "#111827" if kind == "composition" else "#ffffff"
        out.append(f'<g transform="translate({p_end[0]},{p_end[1]}) rotate({ang:.1f})"><polygon points="0,0 -13,-9 -26,0 -13,9" fill="{fill}" stroke="{color}" stroke-width="2"/></g>')
    elif kind == "dependency":
        out.append(f'<g transform="translate({p_end[0]},{p_end[1]}) rotate({ang:.1f})"><polyline points="-13,-10 0,0 -13,10" fill="none" stroke="{color}" stroke-width="2"/></g>')

# Label pills on top of wires, below boxes
for (mx, my, w, h, text) in label_items:
    out.append(f'<rect x="{mx - w/2:.1f}" y="{my - h/2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="4" fill="#ffffff" fill-opacity="0.96" stroke="#e5e7eb" stroke-width="0.8"/>')
    out.append(f'<text x="{mx:.1f}" y="{my + 5:.1f}" text-anchor="middle" font-size="14" font-weight="600" fill="#1f2937">{html.escape(text)}</text>')

# Class boxes on top
for name, (x, y, w, h) in boxes.items():
    st, attrs, kind = CLASSES[name]
    if kind == "fitur":
        fill_head, fill_body, stroke = "#FDE68A", "#FFFBEB", "#B45309"
    elif st == "abstract":
        fill_head, fill_body, stroke = "#BFDBFE", "#EFF6FF", "#1D4ED8"
    else:
        fill_head, fill_body, stroke = "#DBEAFE", "#FFFFFF", "#2563EB"

    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="{fill_body}" stroke="{stroke}" stroke-width="2.5"/>')
    hdr_h = HEADER_H + (STEREOTYPE_H if st else 0)
    out.append(f'<path d="M {x+4} {y} H {x+w-4} Q {x+w} {y} {x+w} {y+4} V {y+hdr_h} H {x} V {y+4} Q {x} {y} {x+4} {y} Z" fill="{fill_head}" stroke="none"/>')
    out.append(f'<line x1="{x}" y1="{y + hdr_h}" x2="{x + w}" y2="{y + hdr_h}" stroke="{stroke}" stroke-width="2"/>')

    cx = x + w / 2
    if st:
        out.append(f'<text x="{cx}" y="{y + 20}" text-anchor="middle" font-size="14" fill="#374151">«{html.escape(st)}»</text>')
        out.append(f'<text x="{cx}" y="{y + 50}" text-anchor="middle" font-size="20" font-weight="700" fill="#111827">{html.escape(name)}</text>')
    else:
        out.append(f'<text x="{cx}" y="{y + 24}" text-anchor="middle" font-size="20" font-weight="700" fill="#111827">{html.escape(name)}</text>')

    ay = y + hdr_h + 20
    for typ, attr in attrs:
        out.append(f'<text x="{x + 12}" y="{ay}" font-size="16" font-family="Consolas, monospace" fill="#1f2937">+{html.escape(attr)}: {html.escape(typ)}</text>')
        ay += ATTR_H

# Legend panel at bottom (3 lines, comfortably fits width)
ly = canvas_h - 118
out.append(f'<rect x="{MARGIN_X}" y="{ly}" width="{canvas_w - 2*MARGIN_X}" height="96" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>')
out.append(f'<text x="{MARGIN_X + 20}" y="{ly + 28}" font-size="16" font-weight="700" fill="#1f2937">Keterangan penanda kelas:</text>')
# Swatch Inti
out.append(f'<rect x="{MARGIN_X + 240}" y="{ly + 14}" width="24" height="18" rx="3" fill="#DBEAFE" stroke="#2563EB" stroke-width="2"/>')
out.append(f'<text x="{MARGIN_X + 272}" y="{ly + 28}" font-size="15" fill="#1f2937">Kelas Inti (selalu ada di semua produk)</text>')
# Swatch Fitur
out.append(f'<rect x="{MARGIN_X + 660}" y="{ly + 14}" width="24" height="18" rx="3" fill="#FDE68A" stroke="#B45309" stroke-width="2"/>')
out.append(f'<text x="{MARGIN_X + 692}" y="{ly + 28}" font-size="15" fill="#1f2937">Kelas variabel dengan stereotip «fitur: ...» (hanya ada jika fiturnya dipilih: Perpanjangan, Reservasi, Notifikasi)</text>')

out.append(f'<text x="{MARGIN_X + 20}" y="{ly + 56}" font-size="15" fill="#1f2937">Keterangan relasi:  Segitiga kosong = generalisasi (Mahasiswa/Dosen ke Anggota),  Belah ketupat kosong = agregasi,  Belah ketupat terisi = komposisi (bagian-keseluruhan),  Panah putus-putus = dependensi,  Garis polos = asosiasi.</text>')
out.append(f'<text x="{MARGIN_X + 20}" y="{ly + 82}" font-size="15" fill="#1f2937">Multiplisitas:  1 = tepat satu,  0..1 = nol atau satu,  0..* = nol atau banyak,  1..* = satu atau banyak.   Kelas berstereotip «abstract» (Anggota) adalah kelas induk yang diperankan oleh Mahasiswa atau Dosen.</text>')

out.append("</svg>")
OUT_SVG.write_text("\n".join(out), encoding="utf-8")
ET.fromstring(OUT_SVG.read_text(encoding="utf-8"))

total_cross = sum(count_crossings(routed[i], routed[j]) for i in range(len(routed)) for j in range(i + 1, len(routed)))
print(f"OK SVG: {canvas_w}x{canvas_h} (ratio={canvas_w/canvas_h:.2f}), crossings={total_cross}, labels={len(label_items)}")
