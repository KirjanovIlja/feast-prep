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
    "home": ("#/", 1250, "await T.sleep(300);"),
    "setup": ("#/skill/visual", 1100, "await T.sleep(300);"),
    "run-math": ("#/skill/math", 852, "await T.click('Start');" + TYPE3),
    "rules": ("#/", 852, "FP.store.saveSetup('visual',{types:['rules'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(400);"),
    "pairs": ("#/", 852, "FP.store.saveSetup('visual',{types:['pairs'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(400);"),
    "flash": ("#/", 852, "FP.store.saveSetup('visual',{types:['flash'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(800);"),
    "flash-ask": ("#/", 852, "FP.store.saveSetup('visual',{types:['flash'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(3600);"),
    "count": ("#/", 852, "FP.store.saveSetup('visual',{types:['count'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(400);"),
    "stroop": ("#/", 852, "FP.store.saveSetup('visual',{types:['stroop'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(400);"),
    'cube': ("#/", 900, "FP.store.saveSetup('spatial',{types:['cube'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/spatial');await T.click('Start');await T.sleep(400);"),
    'equal': ("#/", 900, "FP.store.saveSetup('spatial',{types:['equal'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/spatial');await T.click('Start');await T.sleep(400);"),
    'side': ("#/", 900, "FP.store.saveSetup('spatial',{types:['side'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/spatial');await T.click('Start');await T.sleep(400);"),
    'instr': ("#/", 900, "FP.store.saveSetup('memory',{types:['instr'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/memory');await T.click('Start');await T.sleep(300);"),
    'instr-ask': ("#/", 900, "FP.store.saveSetup('memory',{types:['instr'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/memory');await T.click('Start');await T.sleep(7000);"),
    'symbols': ("#/", 900, "FP.store.saveSetup('memory',{types:['symbols'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/memory');await T.click('Start');await T.sleep(300);"),
    'conflict': ("#/", 900, "FP.store.saveSetup('radar',{types:['conflict'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/radar');await T.click('Start');await T.sleep(400);"),
    'map': ("#/", 900, "FP.store.saveSetup('radar',{types:['map'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/radar');await T.click('Start');await T.sleep(400);"),
    'route': ("#/", 900, "FP.store.saveSetup('radar',{types:['route'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/radar');await T.click('Start');await T.sleep(400);"),
    'paircol': ("#/", 900, "FP.store.saveSetup('visual',{types:['paircol'],level:3,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(400);"),
    'pair-timed': ("#/", 1300, "FP.store.saveSetup('visual',{types:['pcshape','pcnumber','pccolour'],level:2,mode:'count',length:10,answer:'choice',itemLimit:5000});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');await T.sleep(1500);"),
    'pair-results': ("#/", 1300, "FP.store.saveSetup('visual',{types:['pcshape','pcnumber','pccolour'],level:2,mode:'count',length:10,answer:'choice',itemLimit:2000});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');for(var i=0;i<10;i++){if(i%3===0){var b=document.querySelector('.choices button');if(b)b.click();}await T.sleep(3800);}await T.sleep(800);"),
    'landing': ("#/", 1000, "FP.store.saveSetup('radar',{types:['landing'],level:3,mode:'count',length:10,answer:'choice',style:'test'});await T.go('#/');await T.go('#/skill/radar');await T.click('Start');await T.sleep(400);"),
    'heading': ("#/", 1000, "FP.store.saveSetup('radar',{types:['heading'],level:2,mode:'count',length:10,answer:'choice',style:'test'});await T.go('#/');await T.go('#/skill/radar');await T.click('Start');await T.sleep(400);"),
    'learn': ("#/", 1000, "FP.store.saveSetup('radar',{types:['landing'],level:2,mode:'count',length:10,answer:'choice',style:'learn'});await T.go('#/');await T.go('#/skill/radar');await T.click('Start');document.querySelector('.choices button').click();await T.sleep(500);"),
    'paused': ("#/", 1000, 'FP.store.saveSetup(\'spatial\',{types:[\'cube\'],level:2,mode:\'count\',length:10,answer:\'choice\',style:\'test\'});await T.go(\'#/\');await T.go(\'#/skill/spatial\');await T.click(\'Start\');document.querySelector(\'[aria-label="Pause"]\').click();await T.sleep(300);await T.click(\'Show solution\');await T.sleep(300);'),
    'setup-radar': ("#/", 1000, "await T.go('#/skill/radar');await T.sleep(300);"),
    'vigil': ("#/", 1000, 'FP.attention.start({types:[\'vigil\'],level:3,mode:\'sprint\',length:300,answer:\'choice\'});await T.sleep(300);await T.click(\'Go\');await T.sleep(9000);document.querySelector(\'[aria-label="Pause"]\').click();await T.sleep(300);'),
    'divided': ("#/", 1000, 'FP.attention.start({types:[\'divided\'],level:3,mode:\'sprint\',length:300,answer:\'choice\'});await T.sleep(300);await T.click(\'Go\');await T.sleep(9000);document.querySelector(\'[aria-label="Pause"]\').click();await T.sleep(300);'),
    'multi': ("#/", 1000, 'FP.attention.start({types:[\'multi\'],level:3,mode:\'sprint\',length:300,answer:\'choice\'});await T.sleep(300);await T.click(\'Go\');await T.sleep(9000);document.querySelector(\'[aria-label="Pause"]\').click();await T.sleep(300);'),
    "results": ("#/", 1300, "FP.store.saveSetup('visual',{types:['rules','pairs','count','stroop'],level:2,mode:'count',length:10,answer:'choice'});await T.go('#/');await T.go('#/skill/visual');await T.click('Start');for(var i=0;i<10;i++){var b=document.querySelectorAll('.choices button, .keypad button');if(document.querySelector('.choices'))b[i%2].click();else{b[2].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));}await T.sleep(1700);}await T.sleep(400);"),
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
