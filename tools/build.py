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
  ("  a.heedT = Math.max(a.heedT || 0, sec);", "  if(window.__nanchoLive && window.__nanchoLive.heed) window.__nanchoLive.heed(a, sec, by);   // 웹판: 난초가 다가가도 미르 쪽 고양이가 기다려 줘요\n  a.heedT = Math.max(a.heedT || 0, sec);"),
  ("  tgRev = rev;\n}", "  tgRev = rev;\n  window.__nlLastPush = Date.now();   // 웹판: 방금 보낸 저장이 다른 저장과 겹쳤는지 확인되기 전에는 바로 반영하지 않아요\n  if(window.__nanchoLive) window.__nanchoLive.saved(rev);\n}"),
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
  soakHides(){ return typeof soakHidesPartner === "function" && soakHidesPartner(); },
  get swimming(){ return playerSwimming(); }, get STRIDE(){ return STRIDE; },
  get names(){ return PERSON_NAMES; }, get animals(){ return animals; }, get camera(){ return camera; }, get canvas(){ return renderer.domElement; },
  catHeed(a, sec, by){ return catHeed(a, sec, by); },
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
// 시험 기기(두 기기 시험 도구)에서만 쓰는 손잡이. 실제 게임에서는 만들어지지 않아요.
if(window.__NANCHO_TEST_BUS) window.__nanchoGame.__test = {
  openStash(x, y){ return typeof openStash === "function" ? openStash(x, y) : null; },
  stashMove(k, d){ return typeof stashMove === "function" ? stashMove(k, d) : null; },
  closeStash(){ return typeof closeStash === "function" ? closeStash() : null; }
};
"""
# v35부터 게임이 베기·캐기 등을 동작으로 감싸요. 상대 행동을 다시 보여 줄 때는 감싸기 전 원래 함수를 써야
# 내 캐릭터가 대신 도끼질하지 않아요. 감싸는 자리를 찾으면 그 앞에서 원래 함수를 붙잡아 둬요(없으면 건너뜀).
WRAP_AT = "// the work itself stays where it was written; these wrappers only add the body that does it"
# gainRes는 버전마다 받는 값이 늘어서(v55: quiet) 이름으로만 찾아요
GR = list(re.finditer(r"function gainRes\(([^)]*)\)\{", inner))
ok = len(GR) == 1 and all(inner.count(a) == 1 for a, _ in LIVE) and inner.count("\nanimate();\n") == 1
if ok:
    g = GR[0]
    inner = inner[:g.end()] + "\n  if(__nlRemote) return 0;   // 웹판: 상대 행동을 보여 줄 때는 내 자원이 늘지 않게" + inner[g.end():]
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

# 3-4) 함께 마을 소식 (미르 요청 12월 22일): 상대가 저장할 때마다 '소식이 왔어요'가 뜨고, 누르면 페이지를
#      새로 고침하던 것을 바꿔요. 자원·경험치·부탁·도감처럼 화면을 다시 만들 필요 없는 소식은 새로 고침 없이
#      바로 반영하고, 집·밭·땅처럼 다시 그려야 하는 소식만 작은 알림으로 한 번 보여 줘요.
CHECK_AT = "      setTimeout(async ()=>{ try{ const g2 = await tgGet(); if(P && g2.val && g2.val.rev === myRev && g2.val.by !== tgDevice()) tgSetPushed(P); }catch(e){} }, 2500);"
CHECK_NEW = "      window.__nlChecks = (window.__nlChecks | 0) + 1;   // 웹판: 이 저장이 겹쳤는지 확인이 끝날 때까지는 바로 반영하지 않아요\n      setTimeout(async ()=>{ try{ const g2 = await tgGet(); if(P && g2.val && g2.val.rev === myRev && g2.val.by !== tgDevice()) tgSetPushed(P); }catch(e){} window.__nlChecks = Math.max(0, (window.__nlChecks | 0) - 1); }, 2500);"
SOFT_AT = "    if(tgPending && (apply || !P)){"
SOFT_FN = """
// ---- 웹판: 함께 마을 소식을 새로 고침 없이 반영 (tools/build.py가 넣음) ----
function __nlSoft(L, M){
  try{
    if(window.__nlNoSoft) return false;   // 시험용: 원본처럼 새로 고침으로만 받기
    const S = "woodland-demo-save-v1", E = "woodland-demo-extra-v1";
    const keysOf = (a, b)=> [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])];
    for(const k of keysOf(L, M)) if(k !== S && k !== E && !tgEq(L[k], M[k])) return false;
    const ls = L[S] || {}, ms = M[S] || {}, le = L[E] || {}, me = M[E] || {};
    const ADD_S = { res:1, stash:1, dishes:1, xp:1 }, SAME_S = { friendCount:1, level:1 };
    for(const k of keysOf(ls, ms)) if(!tgEq(ls[k], ms[k]) && !ADD_S[k] && !SAME_S[k] && k !== "farm" && k !== "fell" && k !== "boxes") return false;
    // v52 보관함마다 따로: 같은 보관함들 안에서 수만 바뀌었으면 차이만큼 더해요
    const lbx = ls.boxes, mbx = ms.boxes, boxDiff = !tgEq(lbx, mbx), BOX_R = ["wood", "stone", "food", "fish"];
    if(boxDiff){
      if(typeof boxes !== "object" || typeof boxesReady === "undefined" || !boxesReady || !lbx || !mbx || typeof lbx !== "object" || typeof mbx !== "object") return false;
      const bk = keysOf(lbx, mbx);
      for(const k of bk){ const a = lbx[k], b = mbx[k]; if(!a || !b || !boxes[k] || (a.n | 0) !== (b.n | 0)) return false;
        for(const f of keysOf(a, b)) if(!tgEq(a[f], b[f]) && BOX_R.indexOf(f) < 0) return false; }
    }
    // 상대 화면에서 다시 보여 준 나무 베기는 그루터기 시각만 조금 달라요: 둘 다 벤 자리면 상대 값으로 맞춰요
    const lfe = ls.fell || {}, mfe = ms.fell || {}, fellKeys = keysOf(lfe, mfe).filter(k=> !tgEq(lfe[k], mfe[k]));
    for(const k of fellKeys){ const i = +k, v = mfe[k], t = i >= 0 && i < GRID * GRID ? tiles[(i / GRID) | 0][i % GRID] : null;
      if(!Array.isArray(v) || typeof v[0] !== "number" || !t || t.type !== "grass") return false;
      if(lfe[k] ? !t.fellAt : (t.fellAt || t.built || t.farm || t.stumpUntil || t.rubbleUntil || (typeof decoAt === "function" && decoAt(t.gx, t.gy)))) return false; }   // 새로 생긴 자리는 상대가 심은 나무(v48)
    if(levelFromXp(+ms.xp || 0) !== levelFromXp(+ls.xp || 0) || (ms.level | 0) !== (ls.level | 0) || (ms.level | 0) !== level) return false;
    const lf = ls.farm, mf = ms.farm, farmDiff = !tgEq(lf, mf);
    const ADD_F = { basket:1, goods:1, compost:1, done:1 }, SET_F = { seeds:1, orders:1, next:1, can:1, started:1 };
    if(farmDiff){
      if(!lateRestored || !lf || !mf || typeof lf !== "object" || typeof mf !== "object") return false;
      for(const k of keysOf(lf, mf)) if(!tgEq(lf[k], mf[k]) && !ADD_F[k] && !SET_F[k]) return false;
    }
    const SET_E = { spring:1, hsw:1, nuts:1, nutDay:1, owed:1, deco:1, ltAt:1, cones:1, ores:1, cavesIn:1, made:1, quest:1, pets:1, fishDex:1, story:1, letters:1, toolLevel:1, orchids:1, lastDay:1, treat:1, riverDex:1, babyStars:1, dex:1, dexDone:1, todayFish:1, kbest:1, cxbest:1, cxdays:1, mine:1, cq:1, hswp:1, spray:1, sauna:1 }, OWN_E = { sound:1, introDone:1, snowD:1 };   // snowD: 기기마다 쌓인 눈 (20초마다 저장)
    const exKeys = keysOf(le, me).filter(k=> !tgEq(le[k], me[k]) && !OWN_E[k]);
    for(const k of exKeys) if(!SET_E[k] || !tgEq(ex[k], le[k])) return false;   // 그 사이 이 기기에서도 바뀌었으면 새로 고침으로
    const farmNow = { seeds:farmSeeds, orders, next:orderNext, can:farmCan, started:farmStarted };
    if(farmDiff) for(const k in SET_F) if(!tgEq(lf[k], mf[k]) && !tgEq(farmNow[k], lf[k])) return false;
    // 여기서부터 반영: 쌓이는 수는 차이만큼 더하고, 나머지는 상대가 바꾼 값으로
    const addNum = (obj, a, b)=> keysOf(a, b).forEach(k=>{ const d = (+(b || {})[k] || 0) - (+(a || {})[k] || 0); if(d) obj[k] = (+obj[k] || 0) + d; });
    addNum(res, ls.res, ms.res); addNum(stash, ls.stash, ms.stash); addNum(dishes, ls.dishes, ms.dishes);
    if(boxDiff){ keysOf(lbx, mbx).forEach(k=> BOX_R.forEach(r=>{ const d = (+mbx[k][r] || 0) - (+lbx[k][r] || 0); if(d) boxes[k][r] = Math.max(0, (+boxes[k][r] || 0) + d); })); try{ syncStashTotal(); }catch(e){} try{ if(stashOpen) renderStash(); }catch(e){} }
    if(!tgEq(ls.xp, ms.xp)) villageXp += (+ms.xp || 0) - (+ls.xp || 0);
    if(farmDiff){
      addNum(basket, lf.basket, mf.basket); addNum(goods, lf.goods, mf.goods);
      if(!tgEq(lf.compost, mf.compost)) compostBags = Math.max(0, compostBags + ((mf.compost | 0) - (lf.compost | 0)));
      if(!tgEq(lf.done, mf.done)) ordersDone = Math.max(0, ordersDone + ((mf.done | 0) - (lf.done | 0)));
      const cl = v=> v === undefined ? v : JSON.parse(JSON.stringify(v));
      if(!tgEq(lf.seeds, mf.seeds)) farmSeeds = cl(mf.seeds) || {};
      if(!tgEq(lf.orders, mf.orders)) orders = cl(mf.orders) || [];
      if(!tgEq(lf.next, mf.next) && typeof mf.next === "number") orderNext = mf.next;
      if(!tgEq(lf.can, mf.can) && typeof mf.can === "number") farmCan = mf.can;
      if(!tgEq(lf.started, mf.started)) farmStarted = !!mf.started;
    }
    fellKeys.forEach(k=>{ const i = +k, v = mfe[k], t = tiles[(i / GRID) | 0][i % GRID]; if(!lfe[k] && t.decor){ decorGroup.remove(t.decor); t.decor = null; } t.fellAt = v[0]; t.fellGrow = !!v[1]; t.fellJit = (v[2] | 0) * 60000; t.fellFast = !!v[3]; t.treeStage = null; });
    exKeys.forEach(k=>{ ex[k] = me[k] === undefined ? undefined : JSON.parse(JSON.stringify(me[k])); });
    try{ if(exKeys.some(k=> k === "deco" || k === "hsw" || k === "spring")) hsWarmCache = null; }catch(e){}   // v55 온천 따뜻함 다시 계산
    try{ save(); saveEx(); }catch(e){}
    try{ updateResBar(); }catch(e){}
    try{ refreshQuestChip(); }catch(e){}
    try{ if(journalOpen) renderJournal(); }catch(e){}
    if(exKeys.indexOf("letters") >= 0) setTimeout(()=>{ try{ exCheckLetters(); }catch(e){} }, 600);
    return true;
  }catch(e){ return false; }
}
"""
if "function __nlSoft(" not in inner and inner.count(SOFT_AT) == 1 and inner.count(CHECK_AT) == 1 and inner.count("\nanimate();\n") == 1 and "lateRestored" in inner:
    inner = inner.replace(SOFT_AT, "    if(tgPending && P && !clash.length && !apply && ((window.__nlChecks | 0) > 0 || Date.now() - (window.__nlLastPush || 0) < 3000)){ tgPending = null; clearTimeout(window.__nlSoftT); window.__nlSoftT = setTimeout(()=>{ try{ tgSync(false); }catch(e){} }, 3300); }   // 웹판: 내 저장이 겹쳤는지 확인된 뒤 다시 맞춰요\n    else if(tgPending && P && !clash.length && !(window.__nlChecks | 0) && Date.now() - (window.__nlLastPush || 0) >= 3000 && __nlSoft(L, tgPending)){ tgSetPushed(tgPending); tgPending = null; }   // 웹판: 새로 고침 없이 반영\n" + SOFT_AT, 1)
    inner = inner.replace(CHECK_AT, CHECK_NEW, 1)
    inner = inner.replace("\nanimate();\n", SOFT_FN + "\nanimate();\n", 1)
    inner = inner.replace('c.textContent = "🔄 함께 마을 소식이 왔어요 · 눌러서 받기";', 'c.textContent = "🏡 새 소식 · 눌러서 보기";', 1)
    print("함께 마을 소식: 새로 고침 없이 반영하게 바꿨어요")
else:
    print("주의: 함께 마을 소식 자리를 찾지 못해 그대로 두었어요")

# 3-5) 처음 땅 만들기를 마을 씨앗으로 고정 (미르 요청 12월 22일, '함께 마을 소식'이 되풀이되던 원인):
#      호수가 열 때마다 아무렇게나 놓여서 옛 우물 자리가 기기마다·열 때마다 달라졌고, 그 한 칸 차이가
#      늘 '새 소식'으로 잡혔어요. 같은 마을이면 어느 기기에서 열어도 같은 땅이 나오게 해요.
GEN_AT = "regenWorld();\nplaceNaturalWater();\n"
if inner.count(GEN_AT) == 1 and "function mulberry32(" in inner and "__nlGenRand" not in inner:
    inner = inner.replace(GEN_AT, "{ const __nlGenRand = Math.random; Math.random = mulberry32(TERRAIN_SEED ^ 0x1a2e); try{ regenWorld(); placeNaturalWater(); } finally{ Math.random = __nlGenRand; } }   // 웹판: 같은 마을은 같은 땅으로\n", 1)
    print("처음 땅 만들기: 마을 씨앗으로 고정했어요")
else:
    print("주의: 처음 땅 만들기 자리를 찾지 못했거나 원본에 이미 고정돼 있어요")

# 3-6) v71 나무 종류 (자작·느티·은행·단풍·버들)를 칸마다 고정: 원본은 나무를 만들 때마다 아무렇게나 골라서
#      함께 마을에서 같은 나무가 미르 화면과 난초 화면에서 다른 나무로 보였어요. 마을 씨앗과 칸 자리로 골라요.
TK_AT = "  const r = Math.random();\n  if(nearWater && r < 0.35) return \"willow\";"
if "withTileRng(" in inner:
    print("나무 종류: 원본이 칸 자리로 고르니 웹판 고침은 넣지 않았어요")
elif inner.count(TK_AT) == 1 and "__nlTk" not in inner:
    inner = inner.replace(TK_AT, "  const r = (function __nlTk(){ let h = ((TERRAIN_SEED | 0) ^ 0x7f4a7c15) + gx * 374761393 + gy * 668265263; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; })();   // 웹판: 같은 칸은 같은 나무\n  if(nearWater && r < 0.35) return \"willow\";", 1)
    print("나무 종류: 칸마다 같게 고정했어요")
elif "function pickTreeKind(" in inner:
    print("주의: 나무 종류 고르는 자리를 찾지 못했어요")

# 3-7) 아직 안 연 땅 가장자리의 숲과 바위 더미(덤불숲)를 칸마다 같게: 원본은 그릴 때마다 나무 수·모양을
#      아무렇게나 골라서, 마을 둘레가 미르 화면과 난초 화면에서 다르게 보였어요(12월 27일 미르: 둘이 다르게 보여).
TH_AT = "const g = makeThicket(thick, pos);"
if "withTileRng(" in inner and inner.count(TH_AT) == 1:
    inner = inner.replace(TH_AT, "const g = withTileRng(gx, gy, 3, ()=> makeThicket(thick, pos));   // 웹판: 같은 칸은 같은 덤불숲", 1)
    print("덤불숲 모양: 칸마다 같게 고정했어요")
elif "withTileRng(" in inner and "withTileRng(gx, gy, 3" in inner:
    print("덤불숲 모양: 원본에 이미 들어 있어요")
else:
    print("주의: 덤불숲 그리는 자리를 찾지 못했어요")

# 3-8) 옛 버전 폰 막기 (12월 27일 미르: 난초 화면에 온실이 안 보이고 밭만 있어요): 폰은 게임을 닫지 않으면
#      처음 연 옛 버전을 몇 시간이고 띄워 두고, 옛 버전은 모르는 칸(온실 등)을 빼고 저장해서 함께 마을에서 지워요.
#      저장에 버전을 적고, 더 새 버전이 저장한 마을이면 맞추지 않고 새로 고침을 안내해요(web/web-shim.js의 __nlNewer).
PUSH_AT = "await tgDb.doc(TG_DOC).set({ rev, by: tgDevice(), at: Date.now(), data });"
GET_AT = "    const got = await tgGet();\n"
if inner.count(PUSH_AT) == 1 and inner.count(GET_AT) == 1:
    import re as _re2
    _gv = _re2.search(r'const GAME_VERSION = "[^"]+";', inner)
    if _gv: inner = inner.replace(_gv.group(0), _gv.group(0) + " window.__nlGameVer = GAME_VERSION;   // 웹판: 버전을 바깥 코드에도 알려요", 1)
    inner = inner.replace(PUSH_AT, "await tgDb.doc(TG_DOC).set({ rev, by: tgDevice(), at: Date.now(), data, ver: (typeof GAME_VERSION === \"string\" ? GAME_VERSION : \"\") });   // 웹판: 어느 버전이 저장했는지", 1)
    inner = inner.replace(GET_AT, GET_AT + "    if(got.val && got.val.ver && window.__nlVerNum && window.__nlVerNum(got.val.ver) > window.__nlVerNum(GAME_VERSION)){ tgBusy = false; try{ window.__nlNewer(got.val.ver); }catch(e){} return; }   // 웹판: 더 새 버전이 저장한 마을은 옛 버전이 덮지 않아요\n", 1)
    print("옛 버전 막기: 저장에 버전을 적고, 더 새 버전 마을은 덮지 않게 했어요")
else:
    print("주의: 옛 버전 막기 자리를 찾지 못했어요")

# 3-9) v78 온천: 상대가 탕 3칸 안에 있을 때만 같이 들어가요. 함께 마을에서는 화면 속 짝꿍 대신 상대의 실제 자리로 봐요
#      (12월 27일 미르: 다른 곳에 있는데도 둘이 들어간 것처럼 보여요). 상대가 마을에 없으면 혼자 들어가요.
SOAK_AT = "  const w = tileToWorld(st.gx, st.gy), p = companion.position;\n  return Math.hypot("
if inner.count(SOAK_AT) == 1:
    inner = inner.replace(SOAK_AT, "  const __lp = (sharedMode && window.__nanchoLive && window.__nanchoLive.peerPos) ? window.__nanchoLive.peerPos() : undefined;   // 웹판: 상대의 실제 자리\n  if(__lp === null || (__lp && __lp.inside)) return false;\n  const w = tileToWorld(st.gx, st.gy), p = __lp || companion.position;\n  return Math.hypot(", 1)
    print("온천 같이 들어가기: 함께 마을에서는 상대의 실제 자리로 봐요")
elif "function soakPartnerNear(" in inner:
    print("주의: 온천 같이 들어가기 자리를 찾지 못했어요")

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
<style>#tg-chip{left:auto !important;right:calc(max(10px, env(safe-area-inset-right,0px)) + 4px) !important;transform:none !important;padding:5px 10px !important;font-size:11px !important;border-radius:12px !important;opacity:.92}@media (orientation: landscape) and (max-height: 560px){#tg-chip{right:calc(max(10px, env(safe-area-inset-right,0px)) + 76px) !important}}</style>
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
# 웹판: 지금 올린 버전을 따로 적어 둬요. 열려 있는 옛 버전 폰이 이걸 보고 새로 고침을 안내해요.
import re as _re, json as _json
_vm = _re.search(r'const GAME_VERSION = "([^"]+)"', inner)
if _vm:
    (out_dir / "web" / "version.json").write_text(_json.dumps({"v": _vm.group(1)}), encoding="utf-8")
    print("web/version.json", _vm.group(1))
