#!/usr/bin/env python3
"""Build FEAST Prep.

  dist/feast-prep.html  one self-contained offline file
  docs/                 the GitHub Pages site: the same app + service worker + manifest + icons

Reads src/index.html and replaces the <!-- build:css --> and <!-- build:js --> blocks with
the inlined contents of every referenced file (in order). No third-party dependencies.

Usage:  python3 tools/build.py [--no-minify]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT = ROOT / "dist" / "feast-prep.html"

MINIFY = "--no-minify" not in sys.argv


def read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def minify_css(css: str) -> str:
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"\s+", " ", css)
    css = re.sub(r"\s*([{};,>])\s*", r"\1", css)
    css = re.sub(r";}", "}", css)
    return css.strip()


def strip_js_comments(js: str) -> str:
    """Conservative: drop full-line // comments and leading block comments only.
    Never touches string contents (SVG strings contain '//' in URLs-like data)."""
    out = []
    in_block = False
    for line in js.splitlines():
        s = line.strip()
        if in_block:
            if "*/" in s:
                in_block = False
            continue
        if s.startswith("/*") and not s.startswith("/*!"):
            if "*/" not in s:
                in_block = True
            continue
        if s.startswith("//"):
            continue
        out.append(line.rstrip())
    return "\n".join(l for l in out if l.strip())


def safe_script(js: str) -> str:
    # never let inlined content close the script tag
    return js.replace("</script", "<\\/script")


def main():
    html = read(SRC / "index.html")

    def css_block(m):
        hrefs = re.findall(r'href="([^"]+)"', m.group(1))
        css = "\n".join(read(SRC / h) for h in hrefs)
        if MINIFY:
            css = minify_css(css)
        return "<style>" + css + "</style>"

    def js_block(m):
        srcs = re.findall(r'src="([^"]+)"', m.group(1))
        chunks = []
        for s in srcs:
            js = read(SRC / s)
            if MINIFY:
                js = strip_js_comments(js)
            chunks.append(js)
        return "<script>\n" + safe_script("\n".join(chunks)) + "\n</script>"

    html = re.sub(r"<!-- build:css -->(.*?)<!-- /build:css -->", css_block, html, flags=re.S)
    html = re.sub(r"<!-- build:js -->(.*?)<!-- /build:js -->", js_block, html, flags=re.S)

    # Fail loudly on anything that would need the network
    remote = re.findall(r'(?:src|href)="(https?:)?//', html)
    if remote:
        sys.exit("Build error: remote resource reference found")
    if re.search(r'<(?:script|link)[^>]+(?:src|href)="(?!data:)', html):
        sys.exit("Build error: un-inlined script/link left in output")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    size = OUT.stat().st_size
    print(f"Built {OUT.relative_to(ROOT)} — {size / 1024:.1f} KB")
    build_site(html)


SITE = ROOT / "docs"
ICONS = ("icon-180.png", "icon-192.png", "icon-512.png")


def build_site(html):
    """docs/: the same app plus a service worker and web manifest, ready for static
    hosting (GitHub Pages). After the first visit it runs fully offline from the phone."""
    import hashlib, json, shutil

    SITE.mkdir(parents=True, exist_ok=True)
    for name in ICONS:
        src = ROOT / "assets" / name
        if not src.exists():
            sys.exit(f"Build error: missing {src.relative_to(ROOT)} — run python3 tools/icons.py")
        shutil.copyfile(src, SITE / name)
    manifest = {
        "name": "FEAST Prep — ATC aptitude training",
        "short_name": "FEAST Prep",
        "lang": "en",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "orientation": "portrait",
        "background_color": "#eef2f6",
        "theme_color": "#0b2a55",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
        ],
    }
    (SITE / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    head = (
        '<link rel="manifest" href="manifest.webmanifest" />'
        '<link rel="apple-touch-icon" href="icon-180.png" />'
        '<link rel="icon" type="image/png" href="icon-192.png" />'
    )
    reg = (
        "<script>if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))"
        "addEventListener('load',function(){var sw=navigator.serviceWorker,had=!!sw.controller,done=false;"
        # an update took over: reload once so the new version shows now, not on the next launch
        "sw.addEventListener('controllerchange',function(){if(had&&!done&&!/#\\/run\\//.test(location.hash)){done=true;location.reload();}});"
        "sw.register('sw.js').then(function(r){"
        # home-screen apps resume without reloading: check for an update whenever the app comes back
        "document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')r.update().catch(function(){});});"
        "}).catch(function(){})});</script>"
    )
    page = html.replace("</head>", head + "</head>", 1).replace("</body>", reg + "</body>", 1)
    (SITE / "index.html").write_text(page, encoding="utf-8")
    files = ["index.html", "manifest.webmanifest"] + list(ICONS)
    digest = hashlib.sha256(b"".join((SITE / f).read_bytes() for f in files)).hexdigest()[:12]
    sw = f"""/* Offline cache. The version changes on every build, so phones pick up updates
   the next time the app is opened online; offline it always serves the cached copy. */
var CACHE = "fp-{digest}";
var FILES = {json.dumps(["./"] + files)};
self.addEventListener("install", function (e) {{
  e.waitUntil(caches.open(CACHE).then(function (c) {{ return c.addAll(FILES); }}).then(function () {{ return self.skipWaiting(); }}));
}});
self.addEventListener("activate", function (e) {{
  e.waitUntil(caches.keys().then(function (keys) {{
    return Promise.all(keys.filter(function (k) {{ return k !== CACHE; }}).map(function (k) {{ return caches.delete(k); }}));
  }}).then(function () {{ return self.clients.claim(); }}));
}});
self.addEventListener("fetch", function (e) {{
  if (e.request.method !== "GET") return;
  var nav = e.request.mode === "navigate";
  e.respondWith(caches.open(CACHE).then(function (c) {{
    return c.match(nav ? "./" : e.request, {{ ignoreSearch: true }}).then(function (hit) {{
      return hit || fetch(e.request);
    }});
  }}));
}});
"""
    (SITE / "sw.js").write_text(sw, encoding="utf-8")
    (SITE / ".nojekyll").write_text("", encoding="utf-8")
    print(f"Built docs/ for hosting — cache {digest}: " + ", ".join(files + ["sw.js"]))


if __name__ == "__main__":
    main()
