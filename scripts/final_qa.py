"""End-to-end QA for docs/SRS.md and docs/SRS.pdf (TOC accuracy, DOM layout, forbidden chars)."""
from __future__ import annotations

import re
from pathlib import Path

from playwright.sync_api import sync_playwright
from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
PDF = BASE / "docs" / "SRS.pdf"
HTML = BASE / "scripts" / "_build" / "SRS.html"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

errors = []
reader = PdfReader(str(PDF))
pages_raw = [(p.extract_text() or "") for p in reader.pages]
pages_norm = [re.sub(r"\s+", " ", t) for t in pages_raw]

print(f"Total halaman PDF: {len(reader.pages)}")

# 1. Forbidden tokens on every page + SRS.md
md_text = (BASE / "docs" / "SRS.md").read_text(encoding="utf-8")
for label, content in [("SRS.md", md_text)] + [(f"PDF p.{i}", t) for i, t in enumerate(pages_raw, 1)]:
    if "Petunjuk" in content:
        errors.append(f"'Petunjuk' ditemukan di {label}")
    if "[" in content or "]" in content:
        errors.append(f"Kurung siku ditemukan di {label}")
    if "Nama Anggota Kedua" in content or "NIM Anggota" in content or "TODO" in content:
        errors.append(f"Placeholder ditemukan di {label}")

# 2. TOC accuracy: page 2 must be the entire TOC and page 3 must start with 1. Pendahuluan
if "Daftar Isi" not in pages_norm[1]:
    errors.append("Halaman 2 bukan Daftar Isi")
if "1. Pendahuluan" not in pages_norm[2][:60]:
    errors.append(f"Halaman 3 tidak dimulai dengan 1. Pendahuluan: {pages_norm[2][:80]!r}")

toc_lines = pages_raw[1].splitlines()
toc_entries = []
for line in toc_lines:
    line = line.strip()
    m = re.match(r"^(\d+(?:\.\d+)?\.?\s+.+?)\s+(\d+)$", line)
    if m:
        title, pg = m.group(1).strip(), int(m.group(2))
        toc_entries.append((title, pg))

print(f"Entri Daftar Isi terbaca di halaman 2: {len(toc_entries)}")
if len(toc_entries) != 42:
    errors.append(f"Jumlah entri TOC terbaca {len(toc_entries)}, seharusnya 42")

for title, pg in toc_entries:
    if pg < 3 or pg > len(pages_norm):
        errors.append(f"Nomor halaman TOC di luar rentang untuk '{title}': {pg}")
        continue
    # Heading text may wrap in PDF, normalized search handles single spaces
    if title not in pages_norm[pg - 1]:
        errors.append(f"Judul '{title}' dari TOC (hal. {pg}) tidak ditemukan di halaman {pg}")

# 3. Landscape pages must be exactly the 2 diagram pages
landscape = [i for i, p in enumerate(reader.pages, 1) if float(p.mediabox.width) > float(p.mediabox.height)]
print(f"Halaman landscape: {landscape}")
if len(landscape) != 2:
    errors.append(f"Jumlah halaman landscape {landscape} bukan 2")
else:
    from pypdf.generic import ContentStream

    if "Gambar 1" not in pages_norm[landscape[0] - 1]:
        errors.append(f"Halaman landscape {landscape[0]} tidak memuat Gambar 1")
    if "Gambar 2" not in pages_norm[landscape[1] - 1]:
        errors.append(f"Halaman landscape {landscape[1]} tidak memuat Gambar 2")

    must_have = {
        landscape[0]: ["Perpustakaan", "Pustakawan", "Anggota", "Mahasiswa", "Dosen", "Buku", "Pengarang", "Eksemplar", "Peminjaman", "ItemPeminjaman", "Pengembalian", "Denda", "AturanPeminjaman", "Perpanjangan", "Reservasi", "Notifikasi"],
        landscape[1]: ["KampusLib", "Autentikasi", "Manajemen Anggota", "Katalog Buku Eksemplar", "Peminjaman", "Pengembalian", "Pengelolaan Denda", "Perpanjangan", "Reservasi", "Riwayat Peminjaman", "Laporan", "Notifikasi InApp", "Notifikasi Email", "C1: Reservasi membutuhkan Notifikasi", "C2: Laporan membutuhkan RiwayatPeminjaman"],
    }
    for pno, keywords in must_have.items():
        pg = reader.pages[pno - 1]
        cs = ContentStream(pg.get_contents(), reader)
        ops = {}
        for _, op in cs.operations:
            ops[op] = ops.get(op, 0) + 1
        draw_ops = sum(ops.get(k, 0) for k in (b"m", b"l", b"c", b"re", b"S", b"f"))
        text_ops = ops.get(b"Tj", 0) + ops.get(b"TJ", 0)
        print(f"Halaman {pno}: draw_ops={draw_ops:,}, text_ops={text_ops:,}, extracted_chars={len(pages_raw[pno-1]):,}")
        if draw_ops < 500 or text_ops < 200:
            errors.append(f"Diagram vektor pada halaman {pno} tidak lengkap (draw_ops={draw_ops}, text_ops={text_ops})")
        for kw in keywords:
            if kw not in pages_norm[pno - 1]:
                errors.append(f"Label penting '{kw}' tidak ditemukan di halaman diagram {pno}")

# 4. Key section 4 flow check: page 12 has tree, page 14 starts with 4.1 Cara membaca model
if "KampusLib (akar lini produk)" not in pages_norm[11]:
    errors.append("Pohon fitur teks tidak berada di halaman 12 bersama pengantar bagian 4")
if "4.1 Cara membaca model" not in pages_norm[13][:80]:
    errors.append(f"Halaman 14 tidak dimulai dengan 4.1 Cara membaca model: {pages_norm[13][:80]!r}")

# 5. DOM layout checks on built HTML (screen approximation at A4 portrait printable width = 178mm)
DOM_CHECK_JS = r"""
() => {
  const out = { cellOverflow: [], preOverflow: [], landscapeFit: [], imgRatio: [] };
  for (const t of document.querySelectorAll('table')) {
    for (const cell of t.querySelectorAll('td, th')) {
      if (cell.scrollWidth > cell.clientWidth + 2) {
        out.cellOverflow.push({ text: cell.textContent.slice(0, 50), sw: cell.scrollWidth, cw: cell.clientWidth });
      }
    }
  }
  for (const pre of document.querySelectorAll('pre')) {
    if (pre.scrollWidth > pre.clientWidth + 2) {
      out.preOverflow.push({ sw: pre.scrollWidth, cw: pre.clientWidth, preview: pre.textContent.slice(0, 50) });
    }
  }
  // Landscape printable area: A4 297x210mm with margins 12mm top, 14mm bottom, 14mm L/R
  const maxH = 184 * 3.7795275591;
  for (const div of document.querySelectorAll('.diagram-landscape')) {
    const title = div.querySelector('.diagram-title');
    const svg = div.querySelector('svg');
    if (!svg) {
      out.landscapeFit.push({ error: 'inline svg missing' });
      continue;
    }
    div.style.width = (269 * 3.7795275591) + 'px';
    const h = div.getBoundingClientRect().height;
    if (h > maxH || h < 300) {
      out.landscapeFit.push({ title: title ? title.textContent : '', h, maxH });
    }
    const vb = svg.viewBox.baseVal;
    const r = svg.getBoundingClientRect();
    const natRatio = vb.width / vb.height;
    const shownRatio = r.width / r.height;
    if (!r.width || !r.height || Math.abs(natRatio - shownRatio) > 0.01) {
      out.imgRatio.push({ natRatio, shownRatio, w: r.width, h: r.height });
    }
  }
  return out;
}
"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)
    page = browser.new_page(viewport={"width": 794, "height": 1123})  # A4 portrait width at 96dpi
    page.goto(HTML.as_uri(), wait_until="networkidle")
    page.emulate_media(media="print")
    dom_res = page.evaluate(DOM_CHECK_JS)
    browser.close()

if dom_res["cellOverflow"]:
    errors.append(f"Overflow pada sel tabel: {dom_res['cellOverflow'][:5]}")
if dom_res["preOverflow"]:
    errors.append(f"Overflow pada blok pre: {dom_res['preOverflow'][:5]}")
if dom_res["landscapeFit"]:
    errors.append(f"Diagram landscape melebihi tinggi halaman cetak: {dom_res['landscapeFit']}")
if dom_res["imgRatio"]:
    errors.append(f"Rasio gambar diagram terdistorsi: {dom_res['imgRatio']}")

print("=== HASIL FINAL QA ===")
if errors:
    for e in errors:
        print("ERR:", e)
    raise SystemExit(1)
print("SEMUA QA LULUS: TOC 42 entri 100% cocok halaman, 2 halaman landscape pas, 0 overflow tabel/pre, rasio diagram presisi, bebas Petunjuk dan [ ].")
