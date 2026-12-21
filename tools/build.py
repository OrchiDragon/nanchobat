#!/usr/bin/env python3
"""Claude 아티팩트로 만든 게임 HTML을 웹판 index.html로 바꿉니다.

쓰는 법: python3 tools/build.py <아티팩트에서 받은 html> [<저장소 폴더>]
- 아티팩트가 겉에 한 번 더 싸 둔 문서를 벗기고 안쪽 게임 문서만 남깁니다.
- 아이폰 홈 화면 앱용 태그, manifest, 아이콘, 웹 연결 스크립트(web/config.js, web/web-shim.js)를 넣습니다.
게임 내용 자체는 바꾸지 않습니다.
"""
import re, sys, pathlib

src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
out_dir = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parent.parent)

# 1) 안쪽 문서만 꺼내기 (겉 문서 안에 두 번째 <!doctype html>이 있으면 그것부터)
starts = [m.start() for m in re.finditer(r"<!doctype html>", src, re.I)]
inner = src[starts[1]:] if len(starts) > 1 else src
end = inner.lower().find("</html>")
inner = inner[: end + len("</html>")] + "\n"

# 2) 화면 끝까지 쓰기 (노치·홈 막대 자리는 게임이 safe-area로 비워 둠)
inner, n = re.subn(r'(<meta name="viewport" content=")([^"]*)(")',
                   lambda m: m.group(1) + (m.group(2) if "viewport-fit" in m.group(2) else m.group(2) + ",viewport-fit=cover") + m.group(3),
                   inner, count=1)
assert n == 1, "viewport meta를 찾지 못했어요"

# 3) three.js는 저장소 안의 사본(web/three.min.js, r128)으로 (CDN이 막혀도 열리게)
inner, n = re.subn(r'<script src="https://cdnjs\.cloudflare\.com/ajax/libs/three\.js/r128/three\.min\.js"></script>',
                   '<script src="web/three.min.js"></script>', inner)
if n != 1:
    print("주의: three.js CDN 줄을 찾지 못해 그대로 두었어요")

# 3-1) 함께 마을을 받아서 다시 여는 순간(페이지가 가려질 때) 옛 화면 상태로 한 번 더 저장해
#      방금 받은 내용을 되돌리던 문제 막기. 원본에 이미 같은 막음이 있으면 건드리지 않아요.
old_sync = "async function tgSync(apply){\n  if(!sharedMode || tgBusy) return;"
if old_sync in inner and "tgBusy || tgReloading) return;" not in inner:
    inner = inner.replace(old_sync, "async function tgSync(apply){\n  if(!sharedMode || tgBusy || tgReloading) return;", 1)
    print("tgSync: 다시 여는 중에는 저장하지 않게 막음")

# 4) 홈 화면 앱 태그와 웹 연결 스크립트 넣기
HEAD = """<!-- 웹판 전용 (tools/build.py가 넣음) -->
<link rel="manifest" href="manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="난초밭">
<meta name="theme-color" content="#9fc6ae">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<script src="web/config.js"></script>
<script src="web/web-shim.js"></script>
"""
i = inner.lower().find("</head>")
assert i > 0, "</head>를 찾지 못했어요"
inner = inner[:i] + HEAD + inner[i:]

(out_dir / "index.html").write_text(inner, encoding="utf-8")
print("index.html", len(inner), "bytes")
