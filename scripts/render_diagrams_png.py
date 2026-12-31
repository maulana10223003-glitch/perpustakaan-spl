"""Render high-resolution PNG previews from vector SVGs using headless Chrome."""
import pathlib
import re
import struct
import subprocess
import xml.etree.ElementTree as ET

BASE = pathlib.Path(__file__).resolve().parent.parent
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def render(svg_name, scale=2):
    svg_path = BASE / "docs" / "diagram" / svg_name
    png_path = svg_path.with_suffix(".png")
    root = ET.fromstring(svg_path.read_text(encoding="utf-8"))
    vb = [float(x) for x in root.attrib["viewBox"].split()]
    w, h = int(vb[2]), int(vb[3])
    url = "file:///" + str(svg_path).replace("\\", "/")
    cmd = [
        CHROME,
        "--headless",
        "--disable-gpu",
        "--no-sandbox",
        "--hide-scrollbars",
        f"--force-device-scale-factor={scale}",
        f"--window-size={w},{h}",
        f"--screenshot={png_path}",
        url,
    ]
    subprocess.run(cmd, check=True, capture_output=True, text=True)
    data = png_path.read_bytes()
    pw, ph = struct.unpack(">II", data[16:24])
    print(f"{png_path.name}: {pw}x{ph}px (expected {w*scale}x{h*scale}), {len(data)} bytes")


if __name__ == "__main__":
    render("model-domain.svg", scale=2)
    render("model-fitur.svg", scale=2)
