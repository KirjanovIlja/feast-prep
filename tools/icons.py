#!/usr/bin/env python3
"""Render home-screen icons (assets/icon-*.png) from the brand mark with headless Chrome.
Square, full-bleed artwork: iOS and Android apply their own corner mask."""
import pathlib, subprocess, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="512" height="512">
<defs><radialGradient id="bg" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#22222a"/><stop offset="1" stop-color="#101014"/></radialGradient>
<linearGradient id="sw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c4aa78" stop-opacity="0"/><stop offset="1" stop-color="#c4aa78" stop-opacity=".55"/></linearGradient></defs>
<rect width="48" height="48" fill="url(#bg)"/>
<g fill="none" stroke="#f4f2f5" stroke-opacity=".16" stroke-width=".6"><circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="10.5"/><circle cx="24" cy="24" r="5"/>
<path d="M24 7v34M7 24h34"/></g>
<path d="M24 24 L24 8 A16 16 0 0 1 37.86 16 Z" fill="url(#sw)"/>
<path d="M24 24 L37.86 16" stroke="#c4aa78" stroke-width="1.1" stroke-linecap="round"/>
<circle cx="31.5" cy="14.5" r="1.9" fill="#f4f2f5"/><circle cx="16.5" cy="29.5" r="1.5" fill="#8c79b8"/><circle cx="29" cy="32" r="1.3" fill="#8c79b8" fill-opacity=".8"/>
<circle cx="24" cy="24" r="1.3" fill="#c4aa78"/>
</svg>"""

def main():
    out = ROOT / "assets"
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        page = pathlib.Path(tmp) / "icon.html"
        page.write_text('<html><body style="margin:0;background:#101014">' + SVG + "</body></html>")
        big = out / "icon-512.png"
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                        "--window-size=512,512", f"--screenshot={big}", page.as_uri()], check=True, capture_output=True)
    for size in (192, 180):
        subprocess.run(["sips", "-z", str(size), str(size), str(big), "--out", str(out / f"icon-{size}.png")], check=True, capture_output=True)
    print("icons:", ", ".join(p.name for p in sorted(out.glob("icon-*.png"))))

if __name__ == "__main__":
    main()
