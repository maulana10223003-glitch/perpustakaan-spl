"""Generate feature model diagram as crisp vector SVG with exact coordinates."""
from pathlib import Path
import xml.etree.ElementTree as ET

BASE = Path(__file__).resolve().parent.parent
OUT = BASE / "docs" / "diagram" / "model-fitur.svg"

W, H = 1900, 740

# 11 top-level features (6 wajib, 5 opsional) ordered so C1 and C2 connect adjacent nodes
children = [
    {"key": "Autentikasi", "lines": ["Autentikasi"], "kind": "mandatory"},
    {"key": "ManajemenAnggota", "lines": ["Manajemen", "Anggota"], "kind": "mandatory"},
    {"key": "KatalogBukuEksemplar", "lines": ["Katalog Buku", "Eksemplar"], "kind": "mandatory"},
    {"key": "Peminjaman", "lines": ["Peminjaman"], "kind": "mandatory"},
    {"key": "Pengembalian", "lines": ["Pengembalian"], "kind": "mandatory"},
    {"key": "PengelolaanDenda", "lines": ["Pengelolaan", "Denda"], "kind": "mandatory"},
    {"key": "Perpanjangan", "lines": ["Perpanjangan"], "kind": "optional"},
    {"key": "Laporan", "lines": ["Laporan"], "kind": "optional"},
    {"key": "RiwayatPeminjaman", "lines": ["Riwayat", "Peminjaman"], "kind": "optional"},
    {"key": "Reservasi", "lines": ["Reservasi"], "kind": "optional"},
    {"key": "Notifikasi", "lines": ["Notifikasi"], "kind": "optional"},
]

BW, BH, GAP = 144, 74, 12
START_X = 50
ROW1_Y = 180
BUS_Y = 125
ROOT_X, ROOT_Y, ROOT_W, ROOT_H = (W - 200) / 2 - 60, 28, 200, 52

parts = []
parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Segoe UI, Arial, sans-serif">')
parts.append('''<defs>
  <marker id="arrowBlue" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">
    <path d="M0,0 L0,6 L9,3 z" fill="#1D4ED8"/>
  </marker>
  <marker id="arrowRed" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">
    <path d="M0,0 L0,6 L9,3 z" fill="#DC2626"/>
  </marker>
</defs>''')
parts.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="#ffffff"/>')

def box(cx, y, w, h, lines, fill, stroke):
    x = cx - w / 2
    parts.append(f'<rect x="{x:.1f}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
    n = len(lines)
    if n == 1:
        ys = [y + h / 2 + 6]
    else:
        ys = [y + 26, y + 52]
    for line, ly in zip(lines, ys):
        parts.append(f'<text x="{cx:.1f}" y="{ly:.1f}" text-anchor="middle" font-size="18" font-weight="600" fill="#111827">{line}</text>')

# Root
root_cx = ROOT_X + ROOT_W / 2
parts.append(f'<rect x="{ROOT_X}" y="{ROOT_Y}" width="{ROOT_W}" height="{ROOT_H}" rx="8" fill="#1E3A8A" stroke="#1E3A8A" stroke-width="2"/>')
parts.append(f'<text x="{root_cx}" y="{ROOT_Y + 33}" text-anchor="middle" font-size="22" font-weight="700" fill="#ffffff">KampusLib</text>')

centers = []
for i in range(len(children)):
    cx = START_X + i * (BW + GAP) + BW / 2
    centers.append(cx)

# Bus from root to children
parts.append(f'<path d="M {root_cx} {ROOT_Y + ROOT_H} V {BUS_Y} M {centers[0]} {BUS_Y} H {centers[-1]}" fill="none" stroke="#111827" stroke-width="2.5"/>')

for c, cx in zip(children, centers):
    parts.append(f'<line x1="{cx:.1f}" y1="{BUS_Y}" x2="{cx:.1f}" y2="{ROW1_Y}" stroke="#111827" stroke-width="2.5"/>')
    my = ROW1_Y - 14
    if c["kind"] == "mandatory":
        parts.append(f'<circle cx="{cx:.1f}" cy="{my}" r="7.5" fill="#111827"/>')
    else:
        parts.append(f'<circle cx="{cx:.1f}" cy="{my}" r="7.5" fill="#ffffff" stroke="#111827" stroke-width="2.5"/>')
    fill = "#E8F1FF" if c["kind"] == "mandatory" else "#FFF7E0"
    stroke = "#2563EB" if c["kind"] == "mandatory" else "#B45309"
    box(cx, ROW1_Y, BW, BH, c["lines"], fill, stroke)

# OR group children under Notifikasi (last child)
notif_cx = centers[-1]
OR_Y = 430
child_w = 170
c1_cx = notif_cx - 105
c2_cx = notif_cx + 105
# Keep right child inside canvas
if c2_cx + child_w / 2 > W - 20:
    shift = (c2_cx + child_w / 2) - (W - 20)
    c1_cx -= shift
    c2_cx -= shift
    notif_cx_shift = 0

parts.append(f'<line x1="{notif_cx:.1f}" y1="{ROW1_Y + BH}" x2="{notif_cx:.1f}" y2="{OR_Y - 62}" stroke="#111827" stroke-width="2.5"/>')
# Vertical branches from arc to children
parts.append(f'<line x1="{c1_cx:.1f}" y1="{OR_Y - 62}" x2="{c1_cx:.1f}" y2="{OR_Y}" stroke="#111827" stroke-width="2.5"/>')
parts.append(f'<line x1="{c2_cx:.1f}" y1="{OR_Y - 62}" x2="{c2_cx:.1f}" y2="{OR_Y}" stroke="#111827" stroke-width="2.5"/>')
# Solid arc (busur penuh) for OR
mid_x = (c1_cx + c2_cx) / 2
arc_cy = OR_Y - 62
parts.append(f'<path d="M {c1_cx:.1f} {arc_cy} Q {mid_x:.1f} {arc_cy - 52} {c2_cx:.1f} {arc_cy}" fill="none" stroke="#111827" stroke-width="3.5"/>')

box(c1_cx, OR_Y, child_w, BH, ["Notifikasi", "InApp"], "#FFF7E0", "#B45309")
box(c2_cx, OR_Y, child_w, BH, ["Notifikasi", "Email"], "#FFF7E0", "#B45309")

# Cross-tree constraints C2: Laporan (idx 7) -> RiwayatPeminjaman (idx 8)
lap_cx = centers[7]
riw_cx = centers[8]
y_c2 = ROW1_Y + BH + 26
parts.append(f'<path d="M {lap_cx} {ROW1_Y + BH} V {y_c2} H {riw_cx - 4}" fill="none" stroke="#1D4ED8" stroke-width="2.5" stroke-dasharray="7,5" marker-end="url(#arrowBlue)"/>')
parts.append(f'<text x="{(lap_cx + riw_cx)/2:.1f}" y="{y_c2 + 20}" text-anchor="middle" font-size="15" font-weight="700" fill="#1D4ED8">C2: butuh</text>')

# C1: Reservasi (idx 9) -> Notifikasi (idx 10)
res_cx = centers[9]
y_c1b = ROW1_Y + BH + 16
parts.append(f'<path d="M {res_cx + 16} {ROW1_Y + BH} C {res_cx + 60} {y_c1b + 24}, {notif_cx - 60} {y_c1b + 24}, {notif_cx - 16} {ROW1_Y + BH}" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-dasharray="6,4" marker-end="url(#arrowRed)"/>')
parts.append(f'<text x="{(res_cx + notif_cx)/2:.1f}" y="{y_c1b + 38}" text-anchor="middle" font-size="14" font-weight="700" fill="#DC2626">C1: butuh</text>')

# Legend block (bottom-left empty space)
lx, ly = 50, 350
parts.append(f'<rect x="{lx}" y="{ly}" width="860" height="335" rx="10" fill="#F9FAFB" stroke="#D1D5DB" stroke-width="1.5"/>')
parts.append(f'<text x="{lx + 24}" y="{ly + 38}" font-size="20" font-weight="700" fill="#111827">Keterangan Notasi Model Fitur</text>')

# Wajib symbol
sy = ly + 78
parts.append(f'<line x1="{lx+40}" y1="{sy-12}" x2="{lx+40}" y2="{sy+18}" stroke="#111827" stroke-width="2.5"/>')
parts.append(f'<circle cx="{lx+40}" cy="{sy+2}" r="7.5" fill="#111827"/>')
parts.append(f'<text x="{lx + 70}" y="{sy + 7}" font-size="17" fill="#111827">Wajib (mandatory) — selalu ada di setiap produk (warna biru)</text>')

# Opsional symbol
sy2 = ly + 118
parts.append(f'<line x1="{lx+40}" y1="{sy2-12}" x2="{lx+40}" y2="{sy2+18}" stroke="#111827" stroke-width="2.5"/>')
parts.append(f'<circle cx="{lx+40}" cy="{sy2+2}" r="7.5" fill="#ffffff" stroke="#111827" stroke-width="2.5"/>')
parts.append(f'<text x="{lx + 70}" y="{sy2 + 7}" font-size="17" fill="#111827">Opsional (optional) — dapat dipilih atau tidak (warna kuning)</text>')

# OR symbol
sy3 = ly + 158
parts.append(f'<path d="M {lx+20} {sy3+8} Q {lx+40} {sy3-12} {lx+60} {sy3+8}" fill="none" stroke="#111827" stroke-width="3.5"/>')
parts.append(f'<text x="{lx + 70}" y="{sy3 + 7}" font-size="17" fill="#111827">Grup OR (busur penuh) — jika induk dipilih, pilih minimal satu anak</text>')

# Constraint symbol
sy4 = ly + 198
parts.append(f'<line x1="{lx+12}" y1="{sy4}" x2="{lx+62}" y2="{sy4}" stroke="#DC2626" stroke-width="2.5" stroke-dasharray="6,4" marker-end="url(#arrowRed)"/>')
parts.append(f'<text x="{lx + 70}" y="{sy4 + 6}" font-size="17" fill="#111827">Batasan lintas-pohon (panah putus-putus = membutuhkan / requires)</text>')

# Daftar batasan di dalam legenda
parts.append(f'<text x="{lx + 24}" y="{ly + 242}" font-size="16" font-weight="700" fill="#111827">Daftar batasan lintas-pohon:</text>')
parts.append(f'<text x="{lx + 24}" y="{ly + 270}" font-size="16" fill="#1E3A8A">C1: Reservasi membutuhkan Notifikasi  (Reservasi =&gt; Notifikasi)</text>')
parts.append(f'<text x="{lx + 24}" y="{ly + 298}" font-size="16" fill="#1E3A8A">C2: Laporan membutuhkan RiwayatPeminjaman  (Laporan =&gt; RiwayatPeminjaman)</text>')

parts.append('</svg>')
OUT.write_text("\n".join(parts), encoding="utf-8")
ET.fromstring(OUT.read_text(encoding="utf-8"))
print("OK generated:", OUT, "size:", OUT.stat().st_size)
