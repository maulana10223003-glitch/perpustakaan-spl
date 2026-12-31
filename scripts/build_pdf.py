"""Build docs/SRS.pdf from docs/SRS.md with clean CSS, vector diagrams, landscape pages, and verified TOC."""
from __future__ import annotations

import html
import re
from pathlib import Path

import markdown
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
DOCS = BASE / "docs"
MD_PATH = DOCS / "SRS.md"
PDF_PATH = DOCS / "SRS.pdf"
HTML_OUT = BASE / "scripts" / "_build" / "SRS.html"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

CSS = """
@page {
  size: A4 portrait;
  margin: 18mm 16mm 20mm 16mm;
}
@page landscape {
  size: A4 landscape;
  margin: 12mm 14mm 14mm 14mm;
}

* { box-sizing: border-box; }

html, body {
  font-family: "Segoe UI", "Calibri", Arial, sans-serif;
  color: #1e293b;
  font-size: 10.2pt;
  line-height: 1.44;
  margin: 0;
  padding: 0;
}

h1 {
  font-size: 20pt;
  color: #1e3a8a;
  margin: 0 0 6px 0;
  padding-bottom: 8px;
  border-bottom: 3px solid #1e3a8a;
  line-height: 1.25;
}
h1 + p {
  font-size: 12.5pt;
  color: #334155;
  margin: 4px 0 14px 0;
  font-weight: 600;
}

h2 {
  font-size: 14.5pt;
  color: #1e3a8a;
  margin: 0 0 10px 0;
  padding-bottom: 4px;
  border-bottom: 1.5px solid #93c5fd;
  page-break-before: always;
  page-break-after: avoid;
}
h2.first-h2 { page-break-before: avoid; }

h3 {
  font-size: 11.8pt;
  color: #1d4ed8;
  margin: 12px 0 5px 0;
  page-break-after: avoid;
}

h4 {
  font-size: 10pt;
  color: #1e3a8a;
  margin: 12px 0 4px 0;
  page-break-after: avoid;
}

p { margin: 5px 0 8px 0; orphans: 3; widows: 3; }
ul, ol { margin: 4px 0 8px 0; padding-left: 22px; }
li { margin-bottom: 2px; orphans: 2; widows: 2; }

hr { display: none; }

table {
  width: 100%;
  border-collapse: collapse;
  margin: 6px 0 10px 0;
  font-size: 8.8pt;
  line-height: 1.32;
}
table.trace-matrix {
  font-size: 8.4pt;
  line-height: 1.28;
}
table.trace-matrix td, table.trace-matrix th {
  padding: 4px 6px;
}
.nb { white-space: nowrap; }
thead { display: table-header-group; }
tr { page-break-inside: avoid; }
th {
  background-color: #1e3a8a;
  color: #ffffff;
  font-weight: 600;
  text-align: left;
  padding: 5.5px 7px;
  border: 1px solid #1e3a8a;
  vertical-align: top;
}
td {
  border: 1px solid #cbd5e1;
  padding: 4.5px 7px;
  vertical-align: top;
  overflow-wrap: break-word;
}
tbody tr:nth-child(even) td { background-color: #f8fafc; }

code {
  font-family: "Consolas", "Courier New", monospace;
  font-size: 8.6pt;
  background-color: #f1f5f9;
  padding: 1px 3px;
  border-radius: 3px;
  color: #0f172a;
}
td code {
  background: transparent;
  padding: 0;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}
pre code { background: transparent; padding: 0; font-size: inherit; overflow-wrap: normal; word-break: normal; }

pre {
  background-color: #f8fafc;
  border: 1px solid #cbd5e1;
  border-left: 4px solid #2563eb;
  border-radius: 4px;
  padding: 8px 10px;
  font-family: "Consolas", "Courier New", monospace;
  font-size: 8.3pt;
  line-height: 1.38;
  white-space: pre-wrap;
  page-break-inside: avoid;
  margin: 4px 0 10px 0;
}

.diagram-landscape {
  page: landscape;
  text-align: center;
  width: 100%;
  page-break-inside: avoid;
  break-inside: avoid;
}
.diagram-landscape .diagram-title {
  font-size: 12.5pt;
  font-weight: 700;
  color: #1e3a8a;
  margin: 0 0 5px 0;
}
.diagram-landscape svg {
  display: block;
  margin: 0 auto;
}
.diagram-landscape .caption {
  font-size: 9pt;
  color: #334155;
  margin: 6px auto 0 auto;
  max-width: 25.5cm;
  text-align: left;
  line-height: 1.35;
}

.toc-wrap {
  page-break-before: always;
  page-break-after: always;
}
.toc-wrap h2 { page-break-before: avoid; margin-bottom: 8px; }
table.toc-table td {
  border: none;
  border-bottom: 1px dotted #cbd5e1;
  padding: 1.5px 4px;
  font-size: 8.8pt;
  line-height: 1.25;
  background: #ffffff !important;
}
table.toc-table td.toc-pg { text-align: right; font-weight: 600; color: #1e3a8a; width: 40px; }
table.toc-table td.toc-lvl2 { padding-left: 18px; color: #334155; }
table.toc-table tr { page-break-inside: avoid; }

strong { color: #0f172a; }
"""

# Column width presets keyed by header tuple prefix
COL_WIDTHS = {
    ("Identitas", "Isi"): [27, 73],
    ("Istilah", "Arti"): [24, 76],
    ("Pengguna", "Peran di sistem", "Ada di"): [16, 64, 20],
    ("Kelas", "Fitur", "Deskripsi"): [22, 17, 61],
    ("Enumerasi", "Nilai"): [26, 74],
    ("ID", "Aturan", "Formula", "Alasan"): [7, 26, 24, 43],
    ("Fitur", "P1 Kampus-Lite"): [40, 20, 20, 20],
    ("ID", "Kebutuhan", "Fitur", "Prioritas"): [14, 58, 17, 11],
    ("ID", "Kategori", "Kebutuhan", "Cara verifikasi"): [9, 15, 45, 31],
    ("Layar", "Pengguna", "Fitur", "Isi utama"): [21, 17, 16, 46],
    ("Metode dan path", "Kegunaan", "Peran", "Fitur"): [30, 34, 21, 15],
    ("Fitur", "Jenis", "Kebutuhan", "Kelas domain", "Endpoint"): [17, 11, 20, 26, 26],
    ("Lapisan", "Pilihan", "Alasan"): [16, 34, 50],
}


def collect_headings(md_text: str):
    headings = []
    for line in md_text.splitlines():
        m2 = re.match(r"^## (\d+\. .+)$", line)
        m3 = re.match(r"^### (\d+\.\d+ .+)$", line)
        if m2:
            headings.append((1, m2.group(1).strip()))
        elif m3:
            # Skip individual FR area subsections in TOC to keep it clean & 1 page? Keep them — compact styling fits.
            headings.append((2, m3.group(1).strip()))
    return headings


def build_html(md_text: str, toc_pages: dict[str, int] | None = None, with_markers: bool = False) -> str:
    # Replace diagram block labels with inner title so they sit on the landscape page
    md = md_text.replace(
        '**Diagram kelas UML**\n\n<div class="diagram-landscape">',
        '<div class="diagram-landscape">\n<p class="diagram-title">Diagram Kelas UML — KampusLib</p>',
    ).replace(
        '**Diagram model fitur**\n\n<div class="diagram-landscape">',
        '<div class="diagram-landscape">\n<p class="diagram-title">Diagram Model Fitur — KampusLib</p>',
    )
    body_html = markdown.markdown(md, extensions=["tables", "fenced_code", "sane_lists"])

    # Inline SVG diagrams directly into HTML so they never break due to relative paths
    # and render as pure vector graphics in Chrome PDF.
    for stem in ("model-domain", "model-fitur"):
        svg_path = DOCS / "diagram" / f"{stem}.svg"
        svg_raw = svg_path.read_text(encoding="utf-8")
        m_vb = re.search(r'viewBox="([\d.\-]+)\s+([\d.\-]+)\s+([\d.]+)\s+([\d.]+)"', svg_raw)
        if not m_vb:
            raise RuntimeError(f"viewBox tidak ditemukan pada {svg_path}")
        vb_w, vb_h = float(m_vb.group(3)), float(m_vb.group(4))
        max_w_mm, max_h_mm = 266.0, 154.0
        scale = min(max_w_mm / vb_w, max_h_mm / vb_h)
        w_mm, h_mm = vb_w * scale, vb_h * scale
        # Strip fixed width/height on root <svg> and inject explicit mm dimensions
        svg_inline = re.sub(
            r"<svg\b([^>]*)>",
            lambda m: f'<svg{re.sub(r"\\s+(width|height)=\"[^\"]*\"", "", m.group(1))} style="display:block;margin:0 auto;width:{w_mm:.2f}mm;height:{h_mm:.2f}mm;" xmlns="http://www.w3.org/2000/svg">',
            svg_raw,
            count=1,
        )
        pattern_img = re.compile(rf'<img src="diagram/{stem}\.(?:png|svg)"[^>]*>')
        body_html, n_sub = pattern_img.subn(lambda _: svg_inline, body_html)
        if n_sub != 1:
            raise RuntimeError(f"Tag img untuk {stem} tidak ditemukan tepat 1 kali di HTML (n={n_sub})")
        print(f"Inline SVG {stem}: {w_mm:.1f}mm x {h_mm:.1f}mm (viewBox {vb_w}x{vb_h})")

    # Add trace-matrix class and prevent line breaks inside requirement IDs in table cells
    body_html = body_html.replace(
        "<thead>\n<tr>\n<th>Fitur</th>\n<th>Jenis</th>\n<th>Kebutuhan</th>",
        "<thead>\n<tr>\n<th>Fitur</th>\n<th>Jenis</th>\n<th>Kebutuhan</th>",
    )

    def _process_td(match):
        inner = match.group(1)
        inner = re.sub(r"\b(FR-[A-Z]{2,4}-\d{2}|NFR-\d{2}|RB-\d{2})\b", r'<span class="nb">\1</span>', inner)
        return f"<td>{inner}</td>"

    body_html = re.sub(r"<td>(.*?)</td>", _process_td, body_html, flags=re.DOTALL)

    # Tag traceability matrix table by its header cells
    def _tag_matrix(match):
        tbl = match.group(0)
        if "<th>Fitur</th>" in tbl and "<th>Jenis</th>" in tbl and "<th>Kebutuhan</th>" in tbl and "<th>Kelas domain</th>" in tbl:
            return tbl.replace("<table>", '<table class="trace-matrix">', 1)
        return tbl

    body_html = re.sub(r"<table>.*?</table>", _tag_matrix, body_html, flags=re.DOTALL)

    # Build TOC from collected headings (exclude h1-like level 2? collect_headings captures all)
    headings = collect_headings(md_text)
    toc_rows = []
    for idx, (lvl, title) in enumerate(headings):
        pg = toc_pages.get(title, 0) if toc_pages else 0
        pg_str = f"{pg:02d}" if pg == 0 else str(pg)
        cls = "" if lvl == 1 else ' class="toc-lvl2"'
        toc_rows.append(f'<tr><td{cls}>{html.escape(title)}</td><td class="toc-pg">{pg_str}</td></tr>')
    toc_html = (
        '<div class="toc-wrap">\n<h2>Daftar Isi</h2>\n'
        '<table class="toc-table"><tbody>\n' + "\n".join(toc_rows) + "\n</tbody></table>\n</div>\n"
    )

    # Insert TOC right before first <h2>1. Pendahuluan</h2>
    first_h2_pos = body_html.find("<h2>1. Pendahuluan</h2>")
    if first_h2_pos == -1:
        raise RuntimeError("Heading <h2>1. Pendahuluan</h2> tidak ditemukan di HTML hasil konversi.")
    body_html = (
        body_html[:first_h2_pos]
        + toc_html
        + body_html[first_h2_pos:].replace("<h2>1. Pendahuluan</h2>", '<h2 class="first-h2">1. Pendahuluan</h2>', 1)
    )

    if with_markers:
        for idx, (lvl, title) in enumerate(headings):
            tag = "h2" if lvl == 1 else "h3"
            pattern = re.compile(rf"(<{tag}[^>]*>){re.escape(html.escape(title))}(</{tag}>)")
            replacement = rf"\g<1>{html.escape(title)}<span style=\"font-size:1px;color:#ffffff\">@@H{idx:02d}@@</span>\g<2>"
            body_html, n = pattern.subn(replacement, body_html, count=1)
            if n != 1:
                raise RuntimeError(f"Gagal menyisipkan marker untuk heading: {title}")

    doc = f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>SRS KampusLib — Lini Produk Perangkat Lunak</title>
<style>{CSS}</style>
</head>
<body>
{body_html}
</body>
</html>
"""
    return doc


JS_SETUP_TABLES = """
(widthMap) => {
  const tables = Array.from(document.querySelectorAll('table'));
  const issues = [];
  for (const t of tables) {
    if (t.classList.contains('toc-table')) continue;
    const headerCells = Array.from(t.querySelectorAll('thead th')).map(th => th.textContent.trim());
    let widths = null;
    for (const [key, w] of widthMap) {
      if (key.length <= headerCells.length && key.every((k, i) => headerCells[i] === k)) {
        widths = w;
        break;
      }
    }
    if (widths) {
      t.style.tableLayout = 'fixed';
      const cg = document.createElement('colgroup');
      widths.forEach(w => {
        const col = document.createElement('col');
        col.style.width = w + '%';
        cg.appendChild(col);
      });
      t.prepend(cg);
    }
  }
  // Check horizontal overflow on tables & pre
  for (const el of document.querySelectorAll('table, pre')) {
    if (el.scrollWidth > el.clientWidth + 4) {
      issues.push({ tag: el.tagName, sw: el.scrollWidth, cw: el.clientWidth, preview: el.textContent.slice(0, 90) });
    }
  }
  return issues;
}
"""


def render_pdf(html_str: str, pdf_target: Path):
    HTML_OUT.parent.mkdir(parents=True, exist_ok=True)
    HTML_OUT.write_text(html_str, encoding="utf-8")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        page = browser.new_page()
        page.goto(HTML_OUT.as_uri(), wait_until="networkidle")
        width_entries = [[list(k), v] for k, v in COL_WIDTHS.items()]
        overflow_issues = page.evaluate(JS_SETUP_TABLES, width_entries)
        # Wait for images (SVGs) to fully load
        page.evaluate("() => Promise.all(Array.from(document.images).map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })))")
        page.pdf(
            path=str(pdf_target),
            prefer_css_page_size=True,
            print_background=True,
            display_header_footer=True,
            header_template="<div></div>",
            footer_template=(
                '<div style="width:100%; font-size:7.5pt; color:#64748b; padding:0 16mm; display:flex; '
                'justify-content:space-between; font-family:Segoe UI, Arial, sans-serif;">'
                "<span>KampusLib — Spesifikasi Kebutuhan Perangkat Lunak (SRS)</span>"
                '<span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span>'
                "</div>"
            ),
        )
        browser.close()
    return overflow_issues


def find_heading_pages_by_markers(pdf_path: Path, headings: list[tuple[int, str]]) -> tuple[dict[str, int], int]:
    reader = PdfReader(str(pdf_path))
    found_idx = {}
    for pno, pg in enumerate(reader.pages, 1):
        t = pg.extract_text() or ""
        for m in re.finditer(r"@@\s*H\s*(\d{2})\s*@@", t):
            idx = int(m.group(1))
            found_idx.setdefault(idx, pno)
    result = {}
    for idx, (lvl, title) in enumerate(headings):
        result[title] = found_idx.get(idx, 0)
    return result, len(reader.pages)


def verify_pdf(pdf_path: Path):
    reader = PdfReader(str(pdf_path))
    errors = []
    landscape_pages = []
    full_text_parts = []
    for i, pg in enumerate(reader.pages, 1):
        w = float(pg.mediabox.width)
        h = float(pg.mediabox.height)
        if w > h:
            landscape_pages.append(i)
        t = pg.extract_text() or ""
        full_text_parts.append(t)
        if "Petunjuk" in t:
            errors.append(f"Halaman {i} memuat kata 'Petunjuk'")
        if "@@H" in t:
            errors.append(f"Halaman {i} masih memuat penanda internal TOC")
        if "[" in t or "]" in t:
            errors.append(f"Halaman {i} memuat karakter kurung siku")
        # Check near-blank pages (only header/footer)
        body_t = t.replace("KampusLib — Spesifikasi Kebutuhan Perangkat Lunak (SRS)", "")
        body_t = re.sub(r"Halaman\s*\d+\s*dari\s*\d+", "", body_t).strip()
        if len(body_t) < 15:
            errors.append(f"Halaman {i} tampak kosong (isi teks hanya {len(body_t)} karakter)")
        elif w < h and len(body_t) < 500:
            print(f"INFO: Halaman portrait {i} relatif ringan ({len(body_t)} karakter isi): {body_t[:80]!r}")

    full_text = "\n".join(full_text_parts)
    for name in ["Maulana Aditya", "10223003", "Dela Deliansyah", "10223058", "Al Fikri Syam Abdul Hanif", "10223072", "Reyhan Ekky Kusuma Rizki", "10223039"]:
        if name not in full_text:
            errors.append(f"Nama/NIM anggota tidak ditemukan di PDF: {name}")

    # Count embedded images/XObjects
    img_xobjects = 0
    for pg in reader.pages:
        try:
            xobjs = pg["/Resources"].get("/XObject", {})
            for obj in xobjs.values():
                obj = obj.get_object()
                if obj.get("/Subtype") == "/Image":
                    img_xobjects += 1
        except Exception:
            pass

    # Diagram pages must render as rich vector graphics with all expected labels
    from pypdf.generic import ContentStream

    expected_landscape_text = {
        1: ["Perpustakaan", "ItemPeminjaman", "AturanPeminjaman", "Notifikasi", "Denda", "Reservasi", "Eksemplar", "Mahasiswa", "Dosen", "Pengembalian"],
        # Label pada model-fitur.svg dipecah dua baris di dalam kotak node (Manajemen / Anggota, dst.)
        2: ["KampusLib", "Autentikasi", "Manajemen Anggota", "Katalog Buku Eksemplar", "Pengelolaan Denda", "Perpanjangan", "Reservasi", "Riwayat Peminjaman", "Notifikasi InApp", "Notifikasi Email", "C1:", "C2:"],
    }
    for idx, lp in enumerate(landscape_pages, 1):
        pg = reader.pages[lp - 1]
        cs = ContentStream(pg.get_contents(), reader)
        ops = {}
        for _, op in cs.operations:
            ops[op] = ops.get(op, 0) + 1
        draw_ops = sum(ops.get(k, 0) for k in (b"m", b"l", b"c", b"re", b"S", b"f"))
        text_ops = ops.get(b"Tj", 0) + ops.get(b"TJ", 0)
        ptext = re.sub(r"\s+", " ", pg.extract_text() or "")
        print(f"Halaman diagram {lp}: operator gambar vektor = {draw_ops:,}, operator teks = {text_ops:,}")
        if draw_ops < 500 or text_ops < 200:
            errors.append(f"Diagram di halaman {lp} tidak lengkap/vektor (draw_ops={draw_ops}, text_ops={text_ops})")
        for kw in expected_landscape_text.get(idx, []):
            if kw not in ptext:
                errors.append(f"Label '{kw}' tidak ditemukan pada halaman diagram {lp}")
    print(f"PDF halaman: {len(reader.pages)} | Halaman landscape: {landscape_pages} | Raster image XObjects: {img_xobjects}")
    if img_xobjects > 0:
        errors.append(f"Masih ada {img_xobjects} raster XObject (kemungkinan ikon gambar rusak) pada PDF!")
    if errors:
        print("=== PDF VERIFY ERRORS ===")
        for e in errors:
            print("ERR:", e)
        raise SystemExit(1)
    print("Verifikasi isi PDF lulus: bebas 'Petunjuk', bebas '[ ]', identitas lengkap, tidak ada halaman kosong.")


def main():
    md_text = MD_PATH.read_text(encoding="utf-8")
    headings = collect_headings(md_text)
    print(f"Jumlah entri Daftar Isi: {len(headings)}")

    tmp_pdf = DOCS / "_SRS_pass1.pdf"
    print("Pass 1: render awal untuk mengukur nomor halaman...")
    overflow1 = render_pdf(build_html(md_text, with_markers=True), tmp_pdf)
    if overflow1:
        print("WARNING horizontal overflow pada Pass 1:")
        for o in overflow1[:10]:
            print("  ", o)
    toc_map, total1 = find_heading_pages_by_markers(tmp_pdf, headings)
    missing = [k for k, v in toc_map.items() if v == 0]
    if missing:
        raise RuntimeError(f"Judul tidak ditemukan via marker di PDF Pass 1: {missing}")

    print("Pass 2: render final dengan nomor halaman Daftar Isi...")
    overflow2 = render_pdf(build_html(md_text, toc_pages=toc_map), PDF_PATH)
    if overflow2:
        print("WARNING horizontal overflow pada Pass 2:")
        for o in overflow2:
            print("  ", o)

    reader2 = PdfReader(str(PDF_PATH))
    if len(reader2.pages) != total1:
        raise RuntimeError(f"Pagination berubah antara Pass 1 ({total1}) dan Pass 2 ({len(reader2.pages)})!")

    # Sanity: TOC fits on exactly 1 page and 1. Pendahuluan starts on page 3
    if toc_map.get("1. Pendahuluan") != 3:
        print(f"INFO: 1. Pendahuluan berada di halaman {toc_map.get('1. Pendahuluan')} (tidak harus 3 jika TOC >1 halaman)")
    print("Contoh pemetaan TOC:", {k: toc_map[k] for k in ["1. Pendahuluan", "3. Model domain", "4. Model variabilitas", "5. Kebutuhan fungsional", "8. Matriks keterlacakan", "9. Lampiran: teknologi dan rencana pengembangan"]})

    if tmp_pdf.exists():
        tmp_pdf.unlink()

    verify_pdf(PDF_PATH)
    print(f"Sukses menulis: {PDF_PATH} ({PDF_PATH.stat().st_size:,} bytes)")
    print(f"HTML build (referensi debug): {HTML_OUT}")


if __name__ == "__main__":
    main()
