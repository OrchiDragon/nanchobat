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

# 3-2) 실시간 멀티 연결 고리 (web/live.js가 씀). 고리 자리를 하나라도 못 찾으면 실시간 없이 그대로 둬요.
LIVE = [
  ("function stepCompanion(dt){", "function stepCompanion(dt){\n  if(window.__nanchoLive && window.__nanchoLive.drive(dt)) return;   // 웹판: 상대가 접속해 있으면 실제 움직임으로"),
  ("function gainRes(key, amount){", "function gainRes(key, amount){\n  if(__nlRemote) return 0;   // 웹판: 상대 행동을 보여 줄 때는 내 자원이 늘지 않게"),
  ("function toast(msg){", "function toast(msg){\n  if(__nlRemote) return;"),
  ("function craftXp(n, why){", "function craftXp(n, why){\n  if(__nlRemote) return;"),
  ("function gainXp(n, where){", "function gainXp(n, where){\n  if(__nlRemote) return;   // 웹판: 상대 행동을 보여 줄 때 경험치가 두 번 쌓이지 않게"),
  ("function buzz(p){ ", "function buzz(p){ if(__nlRemote) return; "),
  ("function chopTree(rec){", "function chopTree(rec){\n  if(!__nlRemote && window.__nanchoLive) window.__nanchoLive.act(\"tree\", rec);\n  if(__nlRemote) rec.__nlR = true;"),
  ("        rec.felling = false;\n        craftXp(1);", "        rec.felling = false;\n        if(!rec.__nlR) craftXp(1);   // 웹판: 상대가 벤 나무는 내 경험치가 아니에요\n        rec.__nlR = false;"),
  ("function mineRock(rec){", "function mineRock(rec){\n  if(!__nlRemote && window.__nanchoLive) window.__nanchoLive.act(\"rock\", rec);"),
  ("function harvestBush(rec){", "function harvestBush(rec){\n  if(!__nlRemote && window.__nanchoLive) window.__nanchoLive.act(\"bush\", rec);"),
  ("function clearThicket(rec){", "function clearThicket(rec){\n  if(!__nlRemote && window.__nanchoLive) window.__nanchoLive.act(\"thicket\", rec);"),
  ("    const gait = GAITS[a.def.key] || GAITS.cat;\n    let maxV = gait.v;\n    const hwg = hwGuest(a);",
   "    const gait = GAITS[a.def.key] || GAITS.cat;\n    if(window.__nanchoLive && window.__nanchoLive.drivePet(a, gait, dt)) return;   // 웹판: 고양이도 함께 같은 자리·같은 동작으로\n    let maxV = gait.v;\n    const hwg = hwGuest(a);"),
  ("function petAnimal(a){", "function petAnimal(a){\n  if(!__nlRemote && window.__nanchoLive) window.__nanchoLive.pet(a, \"pet\");"),
  ("function feedAnimal(a){", "function feedAnimal(a){\n  if(!__nlRemote && window.__nanchoLive) window.__nanchoLive.pet(a, \"feed\");"),
  ("  tgRev = rev;\n}", "  tgRev = rev;\n  if(window.__nanchoLive) window.__nanchoLive.saved(rev);\n}"),
]
EXPOSE = """
// ---- 웹판 실시간 멀티 고리 (tools/build.py가 넣음) ----
var __nlRemote = false;
var __nlOrig;   // v35 이전 버전에서는 비어 있어요
window.__nanchoGame = {
  get player(){ return player; }, get companion(){ return companion; },
  get playerState(){ return playerState; }, get companionState(){ return companionState; },
  get people(){ return people; }, get avatar(){ return currentAvatar; },
  get me(){ return myPerson(); }, get shared(){ return sharedMode; }, get roomOpen(){ return roomOpen; },
  get swimming(){ return playerSwimming(); }, get STRIDE(){ return STRIDE; },
  get names(){ return PERSON_NAMES; }, get animals(){ return animals; }, get camera(){ return camera; }, get canvas(){ return renderer.domElement; },
  poseAnimal(){ return poseAnimal.apply(null, arguments); }, worldToTile(){ return worldToTile.apply(null, arguments); },
  poseHuman(){ return poseHuman.apply(null, arguments); }, poseSwim(){ return poseSwim.apply(null, arguments); },
  swimY(){ return swimY.apply(null, arguments); }, inWaterAt(){ return inWaterAt.apply(null, arguments); },
  turnToward(){ return turnToward.apply(null, arguments); },
  tileAt(gx, gy){ return tileAt(gx, gy); },
  chopTree(r){ return (__nlOrig ? __nlOrig.chopTree : chopTree)(r); }, mineRock(r){ return (__nlOrig ? __nlOrig.mineRock : mineRock)(r); },
  harvestBush(r){ return (__nlOrig ? __nlOrig.harvestBush : harvestBush)(r); }, clearThicket(r){ return (__nlOrig ? __nlOrig.clearThicket : clearThicket)(r); },
  tileToWorld(){ return tileToWorld.apply(null, arguments); },
  get exSeed(){ try{ return ex.seed; }catch(e){ return null; } },
  get starsPicked(){ try{ return (ex.starsPicked || []).slice(); }catch(e){ return []; } },
  starTaken(id){ try{ if(!Array.isArray(ex.starsPicked)) ex.starsPicked = []; if(ex.starsPicked.indexOf(id) < 0){ ex.starsPicked.push(id); if(ex.starsPicked.length > 80) ex.starsPicked = ex.starsPicked.slice(-80); saveEx(); } }catch(e){} },
  reveal(gx, gy, type){ createTile(gx, gy, type); settleTerrain(); refreshFrontier(gx, gy); },
  sync(){ return tgSync(false); }, toast(m){ toast(m); },
  remote(fn){ const r = Math.random; __nlRemote = true; Math.random = ()=> 0.999; try{ return fn(); } finally{ Math.random = r; __nlRemote = false; } }
};
"""
# v35부터 게임이 베기·캐기 등을 동작으로 감싸요. 상대 행동을 다시 보여 줄 때는 감싸기 전 원래 함수를 써야
# 내 캐릭터가 대신 도끼질하지 않아요. 감싸는 자리를 찾으면 그 앞에서 원래 함수를 붙잡아 둬요(없으면 건너뜀).
WRAP_AT = "// the work itself stays where it was written; these wrappers only add the body that does it"
ok = all(inner.count(a) == 1 for a, _ in LIVE) and inner.count("\nanimate();\n") == 1
if ok:
    for a, b in LIVE:
        inner = inner.replace(a, b, 1)
    STAR_AT = "      ex.starsPicked.push(b.id); if(ex.starsPicked.length > 80) ex.starsPicked = ex.starsPicked.slice(-80);"
    if inner.count(STAR_AT) == 1:   # v37+: 아기별을 주우면 상대 화면에서도 바로 사라지게
        inner = inner.replace(STAR_AT, STAR_AT + "\n      if(window.__nanchoLive && window.__nanchoLive.star) window.__nanchoLive.star(b.id);", 1)
    if inner.count(WRAP_AT) == 1:
        inner = inner.replace(WRAP_AT, "var __nlOrig = { chopTree, mineRock, harvestBush, clearThicket };   // 웹판: 감싸기 전 원래 함수\n" + WRAP_AT, 1)
    inner = inner.replace("\nanimate();\n", EXPOSE + "\nanimate();\n", 1)
    print("실시간 멀티 고리를 넣었어요")
else:
    print("주의: 실시간 멀티 고리 자리를 다 찾지 못해서 이번에는 넣지 않았어요")
    for a, _ in LIVE:
        print("  ", inner.count(a), a[:40])

# 3-3) 편지 알림 (미르 요청 12월 22일): 접속하거나 함께 마을을 맞출 때마다 받은 편지 창이 화면을 가리며
#      다시 뜨던 것을 바꿔요. 같은 편지는 이 기기에서 한 번만 짧게 알리고, 편지는 수첩 '오늘' 탭에서 열어요.
#      원본에 같은 고침이 들어오면(exUnreadLetters가 있으면) 건드리지 않아요.
LT_A = inner.find("function exCheckLetters(){")
LT_B = inner.find("function sendLetter(", LT_A) if LT_A >= 0 else -1
JR_AT = "    section(body, `💌 ${PERSON_NAMES[other]}에게 편지 남기기`);"
if LT_A >= 0 and LT_B > LT_A and "exUnreadLetters" not in inner and inner.count(JR_AT) == 1:
    old_fn = inner[LT_A:LT_B]
    open_fn = old_fn.replace("function exCheckLetters(){", "function exOpenLetter(pick){", 1)
    open_fn = open_fn.replace("  const l = ex.letters.find(x=> x.to === me && !x.read);", "  const l = pick && !pick.read ? pick : null;", 1)
    open_fn = open_fn.replace("      setTimeout(exCheckLetters, 400);\n", "      try{ if(journalOpen) renderJournal(); }catch(e){}\n", 1)
    new_fn = """function exUnreadLetters(){
  const me = sharedMode ? (meReady ? myPerson() : null) : currentAvatar;
  if(!me || !ex || !Array.isArray(ex.letters)) return [];
  return ex.letters.filter(x=> x && x.to === me && !x.read);
}
function exLetterKey(l){ return String(l.id || (l.from + "|" + l.day + "|" + l.text)).slice(0, 80); }
// 받은 편지는 저절로 창을 띄우지 않아요. 새 편지는 이 기기에서 한 번만 짧게 알리고, 수첩 '오늘'에서 열어요.
function exCheckLetters(){
  const list = exUnreadLetters();
  if(!list.length) return;
  let told = [];
  try{ told = JSON.parse(localStorage.getItem("nancho-letter-told") || "[]") || []; }catch(e){ told = []; }
  const fresh = list.filter(l=> told.indexOf(exLetterKey(l)) < 0);
  if(!fresh.length) return;
  fresh.forEach(l=> told.push(exLetterKey(l)));
  try{ localStorage.setItem("nancho-letter-told", JSON.stringify(told.slice(-60))); }catch(e){}
  const fromName = PERSON_NAMES[fresh[0].from];
  toast(`💌 ${fromName}${josaIGa(fromName)} 편지를 남겼어요 · 📖 수첩 '오늘'에서 열어요`);
}
"""
    inner = inner[:LT_A] + new_fn + open_fn + inner[LT_B:]
    inner = inner.replace(JR_AT, """    { const un = exUnreadLetters();
      if(un.length){ section(body, `💌 받은 편지 ${un.length}통`);
        un.forEach(l=>{ const fn = PERSON_NAMES[l.from]; body.appendChild(row("💌", `${fn}${josaIGa(fn)} 남긴 편지`, `${l.day} · 열어서 읽어요`, "열기", ()=>{ closeJournal(); exOpenLetter(l); })); }); } }
""" + JR_AT, 1)
    print("편지 알림을 한 번만, 수첩에서 열기로 바꿨어요")
elif "exUnreadLetters" in inner:
    print("편지 알림: 원본에 이미 들어 있어요")
else:
    print("주의: 편지 알림 자리를 찾지 못해 그대로 두었어요")

# 4) 홈 화면 앱 태그와 웹 연결 스크립트 넣기
HEAD = """<!-- 웹판 전용 (tools/build.py가 넣음) -->
<link rel="manifest" href="manifest.webmanifest">
<style>html,body,body *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}input,textarea,[contenteditable]{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}</style>
<script>(function(){ var ok=function(t){ return t && t.closest && t.closest("input,textarea,[contenteditable]"); };
  ["contextmenu","selectstart","dragstart"].forEach(function(ev){ document.addEventListener(ev, function(e){ if(!ok(e.target)) e.preventDefault(); }, { capture:true }); }); })();</script>
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="난초밭">
<meta name="theme-color" content="#9fc6ae">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<script src="web/config.js"></script>
<script src="web/web-shim.js"></script>
<script src="web/supabase.min.js" defer></script>
<script src="web/live.js" defer></script>
"""
i = inner.lower().find("</head>")
assert i > 0, "</head>를 찾지 못했어요"
inner = inner[:i] + HEAD + inner[i:]

(out_dir / "index.html").write_text(inner, encoding="utf-8")
print("index.html", len(inner), "bytes")
