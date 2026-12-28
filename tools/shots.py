#!/usr/bin/env python3
"""Screenshot screens at iPhone width. Each scenario drives the real UI with the test
helpers, then headless Chrome captures it through a 393px iframe.

    python3 tools/shots.py OUTDIR [scenario ...]
"""
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

TYPE3 = """for (var k=0;k<3;k++){var t=document.querySelector('.q-text').textContent;var a=String(T.solve(t));a.split('').forEach(function(d){var b=[].filter.call(document.querySelectorAll('.keypad button'),function(x){return x.textContent===d})[0];b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));});if(document.querySelector('.q-text').textContent===t)document.querySelector('.k-ok').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));await T.sleep(400);}"""

SCENARIOS = {
    "home": ("#/", 852, "await T.sleep(300);"),
    "setup": ("#/math", 1250, "await T.sleep(300);"),
    "run-type": ("#/math", 852, "await T.click('Start');" + TYPE3 + "var b=[].filter.call(document.querySelectorAll('.keypad button'),function(x){return x.textContent==='4'})[0];b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));await T.sleep(200);"),
    "run-choice": ("#/math", 852, "FP.store.saveSetup('math',{types:['heading'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/math');await T.click('Start');await T.sleep(300);"),
    "results": ("#/math", 1300, "FP.store.saveSetup('math',{types:['arith','heading','tsd','clock'],level:1,mode:'count',length:10,answer:'type'});await T.go('#/');await T.go('#/math');await T.click('Start');"
                + "for(var i=0;i<10;i++){var t=document.querySelector('.q-text');if(!t)break;t=t.textContent;var a=String(T.solve(t));if(i%4===3)a='1';a.split('').forEach(function(d){var b=[].filter.call(document.querySelectorAll('.keypad button'),function(x){return x.textContent===d})[0];if(b)b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));});var q2=document.querySelector('.q-text');if(q2&&q2.textContent===t)document.querySelector('.k-ok').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));await T.sleep(1300);}await T.sleep(500);"),
}


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist" / "shots"
    out.mkdir(parents=True, exist_ok=True)
    names = sys.argv[2:] or list(SCENARIOS)
    subprocess.run([sys.executable, str(ROOT / "tools" / "build.py")], check=True, capture_output=True)
    html = (ROOT / "dist" / "feast-prep.html").read_text(encoding="utf-8")
    harness = (ROOT / "tests" / "harness.js").read_text(encoding="utf-8")
    tests = (ROOT / "tests" / "math.test.js").read_text(encoding="utf-8")  # for T.solve
    for name in names:
        route, height, script = SCENARIOS[name]
        driver = (
            "<script>" + harness + "</script><script>" + tests + "</script><script>(function w(){if(window.FP&&FP.router&&document.querySelector('.screen')){"
            "FP.store.resetProgress();(async function(){await T.go(%r);%s})().catch(function(e){document.title='ERR '+e.message});}"
            "else setTimeout(w,50);})();</script>" % (route, script)
        )
        page = ROOT / "dist" / f".shot-{name}.html"
        page.write_text(html.replace("</body>", driver + "</body>"), encoding="utf-8")
        wrap = ROOT / "dist" / f".wrap-{name}.html"
        wrap.write_text(f'<!doctype html><body style="margin:0;background:#000"><iframe src="{page.name}" style="border:0;width:393px;height:{height}px;display:block"></iframe>', encoding="utf-8")
        with tempfile.TemporaryDirectory() as prof:
            subprocess.run(
                [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2",
                 f"--window-size=393,{height}", "--virtual-time-budget=60000", f"--user-data-dir={prof}",
                 f"--screenshot={out / (name + '.png')}", wrap.as_uri()],
                capture_output=True, timeout=180,
            )
        page.unlink()
        wrap.unlink()
        print(out / (name + ".png"))


if __name__ == "__main__":
    main()
