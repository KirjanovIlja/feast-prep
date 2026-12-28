#!/usr/bin/env python3
"""Render home-screen icons (assets/icon-*.png) from the brand mark with headless Chrome.
Square, full-bleed artwork: iOS and Android apply their own corner mask."""
import pathlib, subprocess, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="512" height="512">
<rect width="48" height="48" fill="#0b2a55"/>
<g fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width=".7"><circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="11"/><path d="M24 5v38M5 24h38"/></g>
<rect x="9" y="33" width="30" height="7" rx="1" fill="#111"/><rect x="9.8" y="33.8" width="28.4" height="5.4" rx=".6" fill="none" stroke="#ffc72c" stroke-width=".8"/>
<text x="24" y="38.2" text-anchor="middle" font-family="DIN Alternate, Helvetica, Arial" font-weight="700" font-size="5" letter-spacing=".5" fill="#ffc72c">FEAST</text>
<path d="M24 8.5 l1.6 5.2 7.4 4.3 v1.9 l-7.2-2.1 -.4 5.6 2.3 1.8 v1.5 l-3.7-1 -3.7 1 v-1.5 l2.3-1.8 -.4-5.6 -7.2 2.1 v-1.9 l7.4-4.3z" fill="#ffc72c"/>
</svg>"""

def main():
    out = ROOT / "assets"
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        page = pathlib.Path(tmp) / "icon.html"
        page.write_text('<html><body style="margin:0;background:#0b2a55">' + SVG + "</body></html>")
        big = out / "icon-512.png"
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                        "--window-size=512,512", f"--screenshot={big}", page.as_uri()], check=True, capture_output=True)
    for size in (192, 180):
        subprocess.run(["sips", "-z", str(size), str(size), str(big), "--out", str(out / f"icon-{size}.png")], check=True, capture_output=True)
    print("icons:", ", ".join(p.name for p in sorted(out.glob("icon-*.png"))))

if __name__ == "__main__":
    main()
