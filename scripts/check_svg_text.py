"""Check SVG text bounding boxes via Playwright + system Chrome for overflow/collisions."""
from playwright.sync_api import sync_playwright
import pathlib

BASE = pathlib.Path(__file__).resolve().parent.parent
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

JS = """
() => {
  const texts = Array.from(document.querySelectorAll('text'));
  const rects = texts.map(t => {
    const b = t.getBoundingClientRect();
    return { text: t.textContent, x: b.x, y: b.y, w: b.width, h: b.height };
  });
  const overlaps = [];
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 1 && oy > 1) overlaps.push([a.text, b.text, Math.round(ox), Math.round(oy)]);
    }
  }
  const vb = document.querySelector('svg').viewBox.baseVal;
  const svgRect = document.querySelector('svg').getBoundingClientRect();
  const sx = svgRect.width / vb.width, sy = svgRect.height / vb.height;
  const outOfBounds = rects.filter(r => r.x < svgRect.x || r.y < svgRect.y || r.x + r.w > svgRect.x + svgRect.width + 1 || r.y + r.h > svgRect.y + svgRect.height + 1)
    .map(r => r.text);
  return { count: texts.length, overlaps, outOfBounds };
}
"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)
    page = browser.new_page(viewport={"width": 2200, "height": 1500})
    for name in ["model-domain.svg", "model-fitur.svg"]:
        path = (BASE / "docs" / "diagram" / name).as_uri()
        page.goto(path)
        res = page.evaluate(JS)
        print(f"== {name}: {res['count']} texts, overlaps={len(res['overlaps'])}, outOfBounds={len(res['outOfBounds'])}")
        for o in res["overlaps"][:15]:
            print("   OVERLAP:", o)
        for o in res["outOfBounds"][:10]:
            print("   OOB:", o)
    browser.close()
