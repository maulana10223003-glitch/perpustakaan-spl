"""Verify SRS quality and cross-artifact consistency before PDF generation."""
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
srs_path = BASE / "docs" / "SRS.md"
text = srs_path.read_text(encoding="utf-8")
lines = text.splitlines()

errors = []
warnings = []

# 1. No square brackets or template instruction lines
for i, line in enumerate(lines, 1):
    if "[" in line or "]" in line:
        errors.append(f"Baris {i} mengandung kurung siku: {line[:120]}")
    if "Petunjuk" in line:
        errors.append(f"Baris {i} masih memuat kata 'Petunjuk'")

# Warn about intentional fill-in identity placeholders
for i, line in enumerate(lines, 1):
    if "Nama Anggota Kedua" in line and not line.startswith(">"):
        warnings.append(f"Baris {i}: placeholder nama/NIM anggota kedua masih perlu diisi manual sebelum final.")

# 2. Parse FR tables (section 5 only, before 5.13)
sec5 = text.split("## 5. Kebutuhan fungsional")[1].split("### 5.13 Kriteria penerimaan")[0]
fr_rows = []
current_area = None
for line in sec5.splitlines():
    if line.startswith("### "):
        current_area = line[4:].strip()
    m = re.match(r"^\| (FR-[A-Z]+-\d{2}) \| (.*) \| (.*?) \| (Must|Should|Could) \|$", line)
    if m:
        fr_rows.append({"id": m.group(1), "desc": m.group(2), "fitur": m.group(3), "prio": m.group(4), "area": current_area})

fr_ids = [r["id"] for r in fr_rows]
assert len(fr_ids) == len(set(fr_ids)), "Ada ID FR duplikat!"

inti_rows = [r for r in fr_rows if r["fitur"] == "Inti"]
var_rows = [r for r in fr_rows if r["fitur"] != "Inti"]
must_rows = [r for r in fr_rows if r["prio"] == "Must"]
areas = sorted(set(r["area"] for r in fr_rows))

print(f"Jumlah FR: {len(fr_rows)} | Area: {len(areas)} | Inti: {len(inti_rows)} | Variabel: {len(var_rows)} | Must: {len(must_rows)}")

# Verify summary counts stated in prose match actual tables
if f"Ada **{len(fr_rows)}** kebutuhan fungsional dalam **{len(areas)}** area" not in text:
    errors.append("Ringkasan jumlah FR/area pada bagian 5 tidak cocok dengan tabel")
if f"**{len(inti_rows)}** di antaranya Inti" not in text:
    errors.append("Jumlah FR Inti pada prosa bagian 5 tidak cocok dengan tabel")
if f"**{len(var_rows)}** sisanya hanya ada jika fiturnya dipilih" not in text:
    errors.append("Jumlah FR variabel pada prosa bagian 5 tidak cocok dengan tabel")

# 3. Check scenarios cover all Must FRs
sec513 = text.split("### 5.13 Kriteria penerimaan")[1].split("## 6.")[0]
scenario_blocks = re.findall(r"```gherkin(.*?)```", sec513, flags=re.S)
scenario_frs = set()
for block in scenario_blocks:
    found = re.findall(r"Fitur:.*\(FR-[A-Z]+-\d{2}\)", block)
    scenario_frs.update(re.findall(r"FR-[A-Z]+-\d{2}", block.split("Skenario:")[0]))
for r in must_rows:
    if r["id"] not in scenario_frs:
        errors.append(f"Kebutuhan Must {r['id']} tidak punya skenario penerimaan di 5.13")

# 4. Traceability matrix checks
sec8 = text.split("## 8. Matriks keterlacakan")[1].split("## 9.")[0]
mat_rows = []
for line in sec8.splitlines():
    if line.startswith("|") and not line.startswith("|---") and "Kebutuhan" not in line:
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 5:
            mat_rows.append(cells)
            ids_in_row = re.findall(r"FR-[A-Z]+-\d{2}", cells[2])
            if not ids_in_row:
                errors.append(f"Baris matriks '{cells[0]}' tidak memiliki ID FR")
            for frid in ids_in_row:
                if frid not in fr_ids:
                    errors.append(f"Matriks merujuk ID tidak ada di bagian 5: {frid}")

matrix_text = "\n".join("\n".join(r) for r in mat_rows)
for frid in fr_ids:
    if frid not in matrix_text:
        errors.append(f"FR {frid} tidak muncul di matriks keterlacakan")

expected_features_matrix = [
    "Autentikasi", "ManajemenAnggota", "KatalogBukuEksemplar", "Peminjaman", "Pengembalian",
    "PengelolaanDenda", "Perpanjangan", "Laporan", "RiwayatPeminjaman", "Reservasi",
    "Notifikasi", "NotifikasiInApp", "NotifikasiEmail"
]
mat_feature_names = [r[0] for r in mat_rows]
for f in expected_features_matrix:
    if f not in mat_feature_names:
        errors.append(f"Fitur '{f}' belum menjadi baris pada matriks keterlacakan")

# 5. Verify config files against model & SRS 4.3
mandatory_keys = ["autentikasi", "manajemenAnggota", "katalogBukuEksemplar", "peminjaman", "pengembalian", "pengelolaanDenda"]
var_keys = ["perpanjangan", "reservasi", "riwayatPeminjaman", "notifikasi", "notifikasiInApp", "notifikasiEmail", "laporan"]
all_keys = mandatory_keys + var_keys

configs = {}
for name in ["kampus-lite", "kampus-standar", "kampus-pro"]:
    cfg = json.loads((BASE / "config" / f"{name}.json").read_text(encoding="utf-8"))
    f = cfg["features"]
    configs[name] = f
    if set(f.keys()) != set(all_keys):
        errors.append(f"Config {name} kunci fitur tidak cocok: {set(f.keys()) ^ set(all_keys)}")
    for mk in mandatory_keys:
        if f.get(mk) is not True:
            errors.append(f"Config {name} fitur wajib {mk} tidak true")
    # C1
    if f["reservasi"] and not f["notifikasi"]:
        errors.append(f"Config {name} melanggar C1")
    # C2
    if f["laporan"] and not f["riwayatPeminjaman"]:
        errors.append(f"Config {name} melanggar C2")
    # OR group consistency
    if f["notifikasi"] != (f["notifikasiInApp"] or f["notifikasiEmail"]):
        errors.append(f"Config {name} melanggar konsistensi grup OR Notifikasi")

# Compare config files with SRS 4.3 table
sec43 = text.split("### 4.3 Contoh konfigurasi produk")[1].split("## 5.")[0]
feature_to_key = {
    "Autentikasi": "autentikasi", "ManajemenAnggota": "manajemenAnggota",
    "KatalogBukuEksemplar": "katalogBukuEksemplar", "Peminjaman": "peminjaman",
    "Pengembalian": "pengembalian", "PengelolaanDenda": "pengelolaanDenda",
    "Perpanjangan": "perpanjangan", "Reservasi": "reservasi",
    "RiwayatPeminjaman": "riwayatPeminjaman", "Notifikasi": "notifikasi",
    "NotifikasiInApp": "notifikasiInApp", "NotifikasiEmail": "notifikasiEmail", "Laporan": "laporan"
}
for line in sec43.splitlines():
    m = re.match(r"^\| ([A-Za-z]+) \| (Ya|–) \| (Ya|–) \| (Ya|–) \|$", line)
    if m and m.group(1) in feature_to_key:
        feat = m.group(1)
        key = feature_to_key[feat]
        for col_idx, cfg_name in enumerate(["kampus-lite", "kampus-standar", "kampus-pro"], start=2):
            val = m.group(col_idx) == "Ya"
            if configs[cfg_name][key] != val:
                errors.append(f"Tabel 4.3 ({feat} di {cfg_name}) tidak sesuai file config JSON!")

# FR-NTF-02 must be marked Belum dikerjakan
ntf02_row = [r for r in fr_rows if r["id"] == "FR-NTF-02"][0]
if "Belum dikerjakan" not in ntf02_row["desc"]:
    errors.append("FR-NTF-02 belum ditandai 'Belum dikerjakan' pada tabel FR")

# UML classes check
svg_text = (BASE / "docs" / "diagram" / "model-domain.svg").read_text(encoding="utf-8")
uml_classes = ["Perpustakaan","Pustakawan","Anggota","Mahasiswa","Dosen","AturanPeminjaman","Buku","Pengarang","Eksemplar","Peminjaman","ItemPeminjaman","Pengembalian","Denda","Perpanjangan","Reservasi","Notifikasi"]
for cls in uml_classes:
    if cls not in svg_text:
        errors.append(f"Kelas {cls} tidak ditemukan pada SVG diagram UML")

print("\n=== WARNINGS ===")
for w in warnings:
    print("WARN:", w)
print("\n=== ERRORS ===")
for e in errors:
    print("ERR:", e)
if not errors:
    print("TIDAK ADA ERROR — semua pengecekan konsistensi lolos.")
    # Also auto-update FR count summary in section 8 and 5.13 if needed
