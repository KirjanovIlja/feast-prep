#!/usr/bin/env python3
"""Run the test suite inside the built app with headless Chrome.

Builds dist/feast-prep.html, injects tests/*.js into a copy (dist/test.html), runs it with a
fresh browser profile and prints results. Exit code 1 on any failure.
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def main():
    subprocess.run([sys.executable, str(ROOT / "tools" / "build.py")], check=True)
    html = (ROOT / "dist" / "feast-prep.html").read_text(encoding="utf-8")
    order = ["harness.js", "math.test.js", "visual.test.js", "modules.test.js", "learn.test.js"]
    scripts = "".join(
        "<script>" + (ROOT / "tests" / f).read_text(encoding="utf-8") + "</script>" for f in order
    )
    runner = (
        "<script>(function w(){if(window.FP&&FP.router&&document.querySelector('.screen')){"
        "FP.store.resetProgress();T.run();}else setTimeout(w,50);})();</script>"
    )
    out = ROOT / "dist" / "test.html"
    out.write_text(html.replace("</body>", scripts + runner + "</body>"), encoding="utf-8")
    with tempfile.TemporaryDirectory() as prof:
        dom = subprocess.run(
            [CHROME, "--headless=new", "--disable-gpu", "--window-size=393,852",
             "--virtual-time-budget=1500000", f"--user-data-dir={prof}", "--dump-dom", out.as_uri()],
            capture_output=True, text=True, timeout=1200,
        ).stdout
    found = re.findall(r'<pre id="test-results">(\[.*?)</pre>', dom, re.S)
    m = found[-1] if found else None
    if not m:
        print("No results — the test page did not finish.")
        sys.exit(1)
    import html as htmllib
    results = json.loads(htmllib.unescape(m))
    failed = [r for r in results if not r["ok"]]
    for r in results:
        mark = "✓" if r["ok"] else "✗"
        print(f"{mark} {r['name']}" + ("" if r["ok"] else f"\n    {r['error']}  [{r.get('at', '')}]\n    screen: {r.get('screen', '')}"))
    print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
