/* 난초밭의 파수꾼 웹판: 실시간 멀티
 * 같은 마을 열쇠를 쓰는 두 사람이 동시에 들어와 있으면
 *  - 상대 캐릭터가 따라다니는 모습 대신, 상대가 실제로 있는 곳에서 걷고 헤엄치는 모습으로 보여요.
 *  - 상대가 나무를 베고, 바위를 깨고, 덤불을 따고, 숲을 헤치면 내 화면에서도 바로 그렇게 바뀌어요.
 *    (자원은 상대 몫이라 내 가방에는 들어오지 않고, 저장을 맞출 때 함께 마을에 더해져요.)
 *  - 상대가 저장하면 바로 알려 줘서 '함께 마을 소식'이 곧바로 떠요.
 * 혼자이거나 연결이 끊기면 예전처럼 따라다니는 모습으로 돌아가요.
 * 통신은 Supabase Realtime의 broadcast만 써요(공개 키로 되고, 따로 켤 설정이 없어요).
 * 채널 이름은 마을 열쇠의 해시라서 열쇠를 모르면 찾을 수 없어요.
 */
(function(){
  "use strict";
  var live = { drive: function(){ return false; }, act: function(){}, saved: function(){}, drivePet: function(){ return false; }, pet: function(){}, heed: function(){}, come: function(){}, star: function(){} };
  window.__nanchoLive = live;

  var cfg = window.NANCHO_CONFIG || {};
  var KEY = null;
  try{ KEY = localStorage.getItem("nancho-village-key"); }catch(e){}
  var testBus = window.__NANCHO_TEST_BUS || null;
  if(!KEY || (!testBus && !(cfg.supabaseUrl && cfg.supabaseAnonKey))) return;

  var SESSION = Math.random().toString(36).slice(2, 10);
  var G = null, me = null, other = null, send = function(){}, ready = false;
  var peer = null, wasLive = false, swimK = 0, lastSend = 0, lastSent = null, syncT = null;
  var catStates = {}, catSent = {}, catFullAt = 0;

  function now(){ return Date.now(); }
  function hex(buf){ return Array.prototype.map.call(new Uint8Array(buf), function(b){ return ("0" + b.toString(16)).slice(-2); }).join(""); }

  /* ---------- 받기 ---------- */
  function onMsg(m){
    if(!m || !G || m.w === me || m.ss === SESSION) return;   // 같은 사람의 다른 기기는 건너뜀
    if(m.w !== other) return;
    if(m.k === "p"){
      var t = now();
      if(peer && peer.d === m.d){
        var dtS = Math.max(0.05, (t - peer.at) / 1000);
        peer.vx = (m.x - peer.x) / dtS; peer.vz = (m.z - peer.z) / dtS;
      } else if(!peer){
        peer = { vx: 0, vz: 0 };
      }
      peer.x = m.x; peer.z = m.z; peer.r = m.r; peer.v = m.v; peer.s = m.s; peer.inside = !!m.i; peer.at = t; peer.d = m.d;
      checkPeerVer(m.vr);
      return;
    }
    if(m.k === "bye"){ if(peer) peer.at = 0; return; }
    if(m.k === "a") return replayAct(m);
    if(m.k === "rv") return replayReveal(m);
    if(m.k === "c") return gotCats(m);
    if(m.k === "t" || m.k === "e") return gotChat(m);
    if(m.k === "m") return gotMotion(m);
    if(m.k === "bs"){   // 상대가 아기별을 주웠어요: 내 화면에서도 바로 사라져요(행운 개수는 저장을 맞출 때 함께 마을에 더해져요)
      if(typeof m.id === "string" && /^[a-z0-9]{1,24}$/i.test(m.id)){
        try{ G.starTaken(m.id); G.toast((other === "a" ? "🐉 " : "🌸 ") + nameOf(other) + "가 아기별을 주웠어요 ⭐"); }catch(e){}
      }
      return;
    }
    if(m.k === "cp") return gotPet(m);
    if(m.k === "ch") return gotHeed(m);
    if(m.k === "cg") return gotCome(m);
    if(m.k === "s"){
      clearTimeout(syncT);
      syncT = setTimeout(function(){ try{ G.sync(); }catch(e){} }, 900);
    }
  }

  function replayAct(m){
    var rec = null;
    try{ rec = G.tileAt(m.gx, m.gy); }catch(e){}
    if(!rec) return;
    try{
      if(m.ty === "tree"){
        if(rec.type !== "forest" || !rec.decor || rec.felling) return;
        rec.hp = m.f ? 1 : Math.max(2, rec.hp | 0);
        G.remote(function(){ G.chopTree(rec); });
      } else if(m.ty === "rock"){
        if(rec.type !== "rock" || !rec.decor) return;
        rec.hp = m.f ? 1 : Math.max(2, rec.hp | 0);
        G.remote(function(){ G.mineRock(rec); });
      } else if(m.ty === "bush"){
        if(rec.type !== "bush" || !rec.decor) return;
        G.remote(function(){ G.harvestBush(rec); });
      } else if(m.ty === "thicket"){
        if(rec.type !== "locked" || !rec.thicket || rec.clearing) return;
        if(m.f) return;   // 마지막 한 번은 상대 화면에서 무엇이 나왔는지(rv) 받은 뒤에 열어요
        rec.hp = Math.max(2, rec.hp | 0);
        G.remote(function(){ G.clearThicket(rec); });
      }
    }catch(e){}
  }
  function replayReveal(m){
    var rec = null;
    try{ rec = G.tileAt(m.gx, m.gy); }catch(e){}
    if(!rec || rec.type !== "locked" || typeof m.ty !== "string" || !/^[a-z]{2,12}$/.test(m.ty)) return;
    try{ G.remote(function(){ G.reveal(m.gx, m.gy, m.ty); }); }catch(e){}
  }

  /* ---------- 보내기 ---------- */
  live.act = function(type, rec){
    if(!ready || !rec) return;
    var f = false;
    if(type === "tree") f = !rec.felling && (rec.hp | 0) <= 1;
    else if(type === "rock") f = (rec.hp | 0) <= 1;
    else if(type === "bush") f = true;
    else if(type === "thicket") f = !rec.clearing && (rec.hp | 0) <= 1;
    send({ k: "a", ty: type, gx: rec.gx, gy: rec.gy, f: f });
    if(type === "thicket" && f){
      var gx = rec.gx, gy = rec.gy, n = 0;
      (function look(){   // 숲이 걷히는 연출이 끝나면 무엇이 나왔는지 알려 줘요
        try{ var r2 = G.tileAt(gx, gy); if(r2 && r2.type !== "locked"){ send({ k: "rv", gx: gx, gy: gy, ty: r2.type }); return; } }catch(e){}
        if(++n < 40) setTimeout(look, 400);
      })();
    }
  };
  live.star = function(id){ if(ready && partnerLive()) send({ k: "bs", id: String(id) }); };
  live.saved = function(rev){ if(ready) send({ k: "s", rev: rev }); };

  function tickSend(){
    if(!ready || !G) return;
    var ps = G.playerState, pl = G.player;
    if(!ps || !pl) return;
    var t = now();
    var cur = { x: +ps.pos.x.toFixed(2), z: +ps.pos.z.toFixed(2), r: +pl.rotation.y.toFixed(2), v: +((ps.vel || 0).toFixed(2)), s: G.swimming ? 1 : 0, i: G.roomOpen ? 1 : 0 };
    var changed = !lastSent || Math.abs(cur.x - lastSent.x) > 0.03 || Math.abs(cur.z - lastSent.z) > 0.03 ||
      Math.abs(cur.r - lastSent.r) > 0.06 || cur.s !== lastSent.s || cur.i !== lastSent.i || (lastSent.v > 0.05) !== (cur.v > 0.05);
    if((changed && t - lastSend >= 160) || t - lastSend >= 3000){
      cur.k = "p"; cur.d = SESSION;
      if(window.__nlGameVer) cur.vr = window.__nlGameVer;
      send(cur); lastSent = cur; lastSend = t;
    }
  }

  // 두 폰의 게임 버전이 다르면 알려 줘요 (12월 27일: 난초 폰이 옛 버전을 띄워 두어 온실이 안 보였어요).
  // 상대가 아주 옛 버전이라 버전을 안 보내면, 내 쪽에서 알 수 없어요.
  var verWarned = {};
  function checkPeerVer(v){
    var mine = window.__nlGameVer || "";
    if(!v || !mine || v === mine || verWarned[v]) return;
    verWarned[v] = true;
    var num = window.__nlVerNum || function(x){ var mm = String(x).match(/(\d+)/); return mm ? +mm[1] : 0; };
    var who = (other === "a" ? "🐉 " : "🌸 ") + nameOf(other);
    if(num(v) < num(mine)){
      try{ G.toast(who + " 폰은 아직 " + v + "이에요. " + nameOf(other) + " 폰에서 게임을 닫았다 다시 열면 같은 마을이 보여요"); }catch(e){}
    } else {
      try{ if(window.__nlNewer) window.__nlNewer(v); }catch(e){}
      try{ G.toast(who + " 폰은 " + v + "이고 이 폰은 " + mine + "이에요. 위의 띠를 눌러 새로 고침해 주세요"); }catch(e){}
    }
  }

  // 온천(v78): 함께 마을에서는 상대가 진짜로 탕 가까이 있을 때만 같이 들어가요. 상대가 마을에 없으면 null.
  live.peerPos = function(){ return (peer && peer.at && now() - peer.at < 7000) ? { x: peer.x, z: peer.z, inside: !!peer.inside } : null; };

  /* ---------- 상대 캐릭터 움직이기 (stepCompanion 대신) ---------- */
  live.drive = function(dt){
    if(!G || !peer || !other) return false;
    var comp = G.companion, cs = G.companionState;
    var fresh = peer.at && now() - peer.at < 7000;
    if(!fresh){
      if(wasLive){
        wasLive = false;
        if(comp) comp.visible = true;
        try{ G.toast((other === "a" ? "🐉 " : "🌸 ") + G.names[other] + "가 마을을 잠시 떠났어요"); }catch(e){}
      }
      return false;
    }
    if(!wasLive){
      wasLive = true;
      try{ G.toast((other === "a" ? "🐉 " : "🌸 ") + G.names[other] + "도 지금 마을에 있어요"); }catch(e){}
    }
    comp.visible = !peer.inside && !(G.soakHides && G.soakHides());   // 탕에 함께 들어가 있으면 물속 모습만 (12월 28일: 둘로 보이던 문제)
    // 마지막으로 받은 자리에서 조금 앞을 내다보고, 부드럽게 따라가요
    var lead = Math.min((now() - peer.at) / 1000, 0.4);
    var moving = (peer.v || 0) > 0.05;
    var tx = peer.x + (moving ? (peer.vx || 0) * lead : 0), tz = peer.z + (moving ? (peer.vz || 0) * lead : 0);
    var dx = tx - cs.pos.x, dz = tz - cs.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    var step = 0;
    if(d > 6){ cs.pos.x = tx; cs.pos.z = tz; }
    else if(d > 0.001){
      var k = 1 - Math.exp(-dt * 9);
      step = d * k;
      cs.pos.x += dx * k; cs.pos.z += dz * k;
    }
    var speed = dt > 0 ? step / dt : 0;
    cs.vel = cs.vel == null ? speed : cs.vel + (speed - cs.vel) * (1 - Math.exp(-dt * 8));
    cs.moving = cs.vel > 0.1;
    cs.phase = (cs.phase || 0) + step / (G.STRIDE || 0.62) * Math.PI * 2;
    swimK += ((peer.s ? 1 : 0) - swimK) * (1 - Math.exp(-dt * 5));
    var y = 0;
    try{ y = G.swimY(cs.pos.x, cs.pos.z, swimK); }catch(e){}
    comp.position.set(cs.pos.x, y, cs.pos.z);
    var turnRate = 0;
    try{ turnRate = G.turnToward(comp, peer.r, dt, 10) || 0; }catch(e){}
    var model = G.people && G.people[other];
    if(model){
      try{ G.poseHuman(model, cs.phase, cs.vel / 3.1, turnRate, dt); }catch(e){}
      if(swimK > 0.05){ try{ G.poseSwim(model, cs.phase, cs.vel / 1.4, swimK, dt); }catch(e){} }
    }
    return true;
  };


  /* ---------- 고양이도 함께 ----------
   * 둘 다 마을에 있으면 미르 쪽 화면이 고양이 움직임을 정하고, 난초 쪽은 그 자리·동작을 그대로 따라 그려요.
   * 난초가 쓰다듬거나 밥을 주면 미르 쪽 고양이도 기뻐하고, 그 모습이 다시 둘 화면에 같이 보여요.
   * 한 사람만 있으면 고양이는 예전처럼 각자 화면에서 스스로 움직여요. */
  function partnerLive(){ return !!(peer && peer.at && now() - peer.at < 7000); }
  function catHost(){ return me === "a" && partnerLive(); }
  function catFollower(){ return me === "b" && partnerLive(); }
  function catList(){ var out = []; try{ (G.animals || []).forEach(function(a){ if(a && a.def && a.def.key === "cat" && a.mesh && a.pos) out.push(a); }); }catch(e){} return out; }

  function gotCats(m){
    if(!Array.isArray(m.c)) return;
    var t = now();
    m.c.forEach(function(c){
      if(!c || typeof c.n !== "string") return;
      var s = catStates[c.n] || (catStates[c.n] = {});
      s.x = +c.x; s.z = +c.z; s.r = +c.r; s.v = +c.v || 0; s.i = !!c.i; s.h = !!c.h; s.p = !!c.p; s.o = c.o | 0; s.g = CARRY.indexOf(c.g) >= 0 ? c.g : ""; s.at = t;
    });
    // 바뀌지 않은 고양이는 보내지 않으니, 받은 지 오래되지 않았다면 그대로 살아 있는 것으로 봐요
    if(m.full) Object.keys(catStates).forEach(function(n){ catStates[n].seen = t; });
  }
  function gotPet(m){
    if(!catHost()) return;
    catList().forEach(function(a){
      if(a.def.name === m.n){ a.happyT = Math.max(a.happyT || 0, 2.2); if(m.t === "feed") a._hop = Math.max(a._hop || 0, 1); a.idle = 0;
        try{ if(G.catHeed) G.catHeed(a, m.t === "feed" ? 4.5 : 4, "p"); }catch(e){} }
    });
  }
  // v83: 난초가 다가가거나 고양이 수첩을 열어 두면, 고양이를 움직이는 미르 쪽에서도 멈춰 서서 난초를 바라봐요
  function gotHeed(m){
    if(!catHost()) return;
    var s = Math.max(0.5, Math.min(7, +m.s || 1.6));
    catList().forEach(function(a){ if(a.def.name === m.n){ try{ if(G.catHeed) G.catHeed(a, s, "p"); }catch(e){} } });
  }
  var heedAt = 0, heedN = "";
  live.heed = function(a, sec, by){
    if(!ready || by === "p" || !a || !a.def || a.def.key !== "cat" || !catFollower()) return;
    var t = now(); if(sec < 2 && heedN === a.def.name && t - heedAt < 700) return;
    heedAt = t; heedN = a.def.name;
    send({ k: "ch", n: a.def.name, s: Math.max(1.6, sec) });
  };
  // v84: 단짝 고양이가 난초에게 선물을 물고 갈 때, 고양이를 움직이는 미르 쪽에서 난초 곁까지 걸어가게 해요. 선물 자체는 난초 폰이 받아요
  var CARRY = ["wood", "stone", "food", "fish", "seed"], comeAt = 0, comeN = "", comeEnd = {};
  function gotCome(m){
    if(!catHost()) return;
    var s = Math.max(0, Math.min(4, +m.s || 0)), g = CARRY.indexOf(m.g) >= 0 ? m.g : "";
    catList().forEach(function(a){
      if(a.def.name !== m.n || (a.come && a.come.by !== "p" && a.come.t > 0)) return;   // 이미 미르에게 선물을 물고 가는 중이면 그대로
      if(!s || !g){ if(a.come){ a.come = null; a.carry = ""; a.stroll = null; try{ G.catHeed(a, 4.5, "p"); }catch(e){} } return; }
      if(!a.come) a.come = { by: "p", t: s }; else a.come.t = s;
      a.carry = g;
    });
  }
  live.come = function(a, g, sec){
    if(!ready || !a || !a.def || a.def.key !== "cat" || !catFollower()) return;
    var t = now(); if(sec && comeN === a.def.name && t - comeAt < 800) return;
    comeAt = t; comeN = sec ? a.def.name : ""; if(!sec) comeEnd[a.def.name] = t;
    send({ k: "cg", n: a.def.name, g: g || "", s: sec || 0 });
  };
  live.pet = function(a, how){
    if(!ready || !a || !a.def || a.def.key !== "cat") return;
    if(catFollower()) send({ k: "cp", n: a.def.name, t: how === "feed" ? "feed" : "pet" });
  };

  function tickCats(){
    if(!ready || !G || !catHost()) return;
    var t = now(), full = t - catFullAt > 3000, list = [];
    catList().forEach(function(a){
      var c = { n: a.def.name, x: +a.pos.x.toFixed(2), z: +a.pos.z.toFixed(2), r: +a.mesh.rotation.y.toFixed(2),
        v: +((a.vel || 0).toFixed(2)), i: (a.idle || 0) > 2.5 ? 1 : 0, h: (a.happyT || 0) > 0.2 ? 1 : 0, p: (a._hop || 0) > 0.5 ? 1 : 0,
        o: a.onsenJob && a.onsenJob.arrived ? (a.onsenJob.perch ? 2 : 1) : 0, g: a.carry || "" };   // v59: 온천에 자리 잡은 고양이 (2 = 평상 위)
      var o = catSent[c.n];
      if(full || !o || Math.abs(o.x - c.x) > 0.04 || Math.abs(o.z - c.z) > 0.04 || Math.abs(o.r - c.r) > 0.15 ||
         o.i !== c.i || o.h !== c.h || o.p !== c.p || o.o !== c.o || o.g !== c.g || (o.v > 0.05) !== (c.v > 0.05)){
        list.push(c); catSent[c.n] = c;
      }
    });
    if(full) catFullAt = t;
    if(list.length) send({ k: "c", c: list, full: full ? 1 : 0 });
  }

  live.drivePet = function(a, gait, dt){
    if(!G || !a || !a.def || a.def.key !== "cat" || !catFollower()) return false;
    var s = catStates[a.def.name];
    if(!s || now() - Math.max(s.at || 0, s.seen || 0) > 4500) return false;
    var dx = s.x - a.pos.x, dz = s.z - a.pos.z, d = Math.sqrt(dx * dx + dz * dz), step = 0;
    if(d > 5){ a.pos.x = s.x; a.pos.z = s.z; }
    else if(d > 0.001){ var k = 1 - Math.exp(-dt * 7); step = d * k; a.pos.x += dx * k; a.pos.z += dz * k; }
    var speed = dt > 0 ? step / dt : 0;
    a.vel = (a.vel || 0) + (speed - (a.vel || 0)) * (1 - Math.exp(-dt * 6));
    a.phase = (a.phase || 0) + step / ((gait && gait.stride) || 0.3) * Math.PI * 2;
    var turnRate = 0;
    try{ turnRate = G.turnToward(a.mesh, s.r, dt, 8) || 0; }catch(e){}
    if(s.i) a.idle = Math.max(a.idle || 0, 3);
    else if(a.vel > 0.05) a.idle = 0;
    else a.idle = Math.min((a.idle || 0) + dt, 2.0);
    if(s.h) a.happyT = Math.max(a.happyT || 0, 0.4);
    if(s.p) a._hop = Math.max(a._hop || 0, 0.7);
    // v59: 미르 쪽에서 온천에 자리 잡은 고양이는 난초 쪽에서도 졸고·기지개·꾹꾹이를 해요 (몸짓은 각 화면이 골라요)
    if(!(a.come && a.come.by === "") && now() - (comeEnd[a.def.name] || 0) > 1500) a.carry = s.g || "";   // v84: 미르에게 선물을 물고 가는 모습도 같이 보여요
    if(s.o){ if(!a.onsenJob || !a.onsenJob.__nl){ var fw = { x: a.pos.x + Math.cos(s.r) * 2, z: a.pos.z - Math.sin(s.r) * 2 };
        a.onsenJob = { __nl: true, x: a.pos.x, z: a.pos.z, perch: s.o === 2, gx: a.gx, gy: a.gy, fx: fw, until: now() + 15000, arrived: true }; }
      else { a.onsenJob.until = now() + 15000; a.onsenJob.x = a.pos.x; a.onsenJob.z = a.pos.z; } }
    else if(a.onsenJob && a.onsenJob.__nl) a.onsenJob = null;
    try{ var tt = G.worldToTile(a.pos.x, a.pos.z); a.gx = tt.gx; a.gy = tt.gy; }catch(e){}
    if(a.target && a.target.set) a.target.set(a.pos.x, 0, a.pos.z);   // 혼자가 되면 그 자리에서 다시 스스로 움직여요
    try{ G.poseAnimal(a, gait, turnRate, dt); }catch(e){}
    return true;
  };


  /* ---------- 채팅과 이모지 ----------
   * 둘이 함께 마을에 있을 때만 💬 버튼이 보여요. 짧은 말이나 이모지를 보내면
   * 보낸 사람 머리 위에 말풍선이 잠깐 떠요. 이모지를 보내면 캐릭터가 신나서 몸을 들썩여요.
   * 받은 말은 글자 그대로만 보여 줘요(HTML로 해석하지 않아요). 대화는 이 기기에 최근 30개만 남아요. */
  var EMOJIS = ["👋", "❤️", "😊", "😂", "🥺", "😴", "👍", "🐱", "🌸", "🐉", "✨", "🍓"];
  var LOG_KEY = "nancho-chat-log", chatOpen = false, unread = 0, lastChatAt = 0, bubbles = { a: null, b: null };
  var ui = {};
  function chatLog(){ try{ return JSON.parse(localStorage.getItem(LOG_KEY) || "[]") || []; }catch(e){ return []; } }
  function pushLog(who, kind, text){
    var log = chatLog(); log.push({ w: who, k: kind, t: text, at: now() });
    while(log.length > 30) log.shift();
    try{ localStorage.setItem(LOG_KEY, JSON.stringify(log)); }catch(e){}
    renderLog();
  }
  function cleanText(t){ return String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80); }
  function nameOf(w){ try{ return G.names[w]; }catch(e){ return w === "a" ? "미르" : "난초"; } }
  function cheer(w){ try{ G.people[w].userData.cheer = 1.6; }catch(e){} }

  function gotChat(m){
    var text = m.k === "e" ? (EMOJIS.indexOf(m.t) >= 0 ? m.t : "") : cleanText(m.t);
    if(!text) return;
    showBubble(other, text, m.k);
    if(m.k === "e") cheer(other);
    pushLog(other, m.k, text);
    if(!chatOpen){ unread++; paintBtn(); }
  }
  function sendChat(kind, text){
    if(!ready || !partnerLive()) return false;
    var t = now(); if(t - lastChatAt < 350) return false; lastChatAt = t;
    text = kind === "e" ? text : cleanText(text);
    if(!text) return false;
    send({ k: kind, t: text });
    showBubble(me, text, kind);
    if(kind === "e") cheer(me);
    pushLog(me, kind, text);
    return true;
  }

  var CSS = ".nl-btn{position:fixed;z-index:30;right:max(13px,env(safe-area-inset-right,0px));top:calc(34% + 284px);width:50px;height:50px;border-radius:50%;" +
    "border:2px solid #e2d6b8;background:rgba(255,250,240,.95);font-size:24px;box-shadow:0 4px 14px rgba(0,0,0,.18);display:none;padding:0;cursor:pointer}" +
    ".nl-btn .nl-badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#e8935a;color:#fff;font:600 11px/18px -apple-system,sans-serif;padding:0 4px;display:none}" +
    ".nl-panel{position:fixed;z-index:31;right:max(70px,calc(env(safe-area-inset-right,0px) + 70px));top:50%;transform:translateY(-50%);width:min(300px,calc(100vw - 96px));max-height:min(380px,82vh);" +
    "background:#fffaf0;border:2px solid #e2d6b8;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.22);display:none;flex-direction:column;font:14px -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif;color:#3b3024;overflow:hidden}" +
    ".nl-head{display:flex;align-items:center;justify-content:space-between;padding:8px 10px 4px;font-weight:600}.nl-x{border:0;background:none;font-size:18px;padding:2px 6px;color:#6b5d47}" +
    ".nl-emo{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:4px 8px}.nl-emo button{border:0;background:#f3ead6;border-radius:10px;font-size:20px;padding:5px 0}" +
    ".nl-log{flex:1;overflow:auto;padding:4px 10px;min-height:60px}.nl-row{margin:3px 0;line-height:1.35;word-break:break-word}.nl-row b{color:#6b5d47;font-weight:600;margin-right:4px}" +
    ".nl-in{display:flex;gap:6px;padding:8px;border-top:1px solid #efe4cb}.nl-in input{flex:1;min-width:0;border:2px solid #e2d6b8;border-radius:10px;padding:8px;font:inherit;font-size:16px}" +
    ".nl-in button{border:0;border-radius:10px;background:#e8935a;color:#fff;font:inherit;font-weight:600;padding:0 12px}.nl-in button:disabled{opacity:.45}" +
    "@media (orientation: landscape) and (max-height: 560px){.nl-btn{left:auto;right:calc(max(10px,env(safe-area-inset-right,0px)) + 76px);top:calc(max(8px,env(safe-area-inset-top,0px)) + 150px);width:46px;height:46px;font-size:22px}}" +
    "@media (orientation: landscape) and (max-height: 440px){.nl-btn{top:calc(max(6px,env(safe-area-inset-top,0px)) + 146px)}}" +
    "body.lefty .nl-btn{right:auto;left:max(13px,env(safe-area-inset-left,0px))}" +
    "@media (orientation: landscape) and (max-height: 560px){body.lefty .nl-btn{right:auto;left:max(10px,env(safe-area-inset-left,0px));top:calc(max(8px,env(safe-area-inset-top,0px)) + 196px)}}" +
    "@media (orientation: landscape) and (max-height: 440px){body.lefty .nl-btn{top:calc(max(6px,env(safe-area-inset-top,0px)) + 170px)}}" +
    "body.window-open .nl-btn,body.room-open .nl-btn,body.closet-open .nl-btn,body.fishing .nl-btn{display:none !important}" +
    ".nl-note{padding:0 10px 6px;color:#8a7a60;font-size:12px}" +
    ".nl-bub{position:fixed;z-index:25;transform:translate(-50%,-100%);max-width:180px;background:#fffaf0;border:2px solid #e2d6b8;border-radius:14px;padding:5px 10px;" +
    "font:14px -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif;color:#3b3024;box-shadow:0 3px 10px rgba(0,0,0,.18);pointer-events:none;white-space:normal;word-break:break-word;text-align:center;transition:opacity .3s}" +
    ".nl-bub.emo{font-size:30px;padding:2px 8px;background:rgba(255,250,240,.9)}" +
    ".nl-bub:after{content:'';position:absolute;left:50%;bottom:-8px;margin-left:-6px;border:6px solid transparent;border-top-color:#e2d6b8}";

  function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function stopAll(node){ ["pointerdown","pointerup","touchstart","touchend","mousedown","click","wheel","keydown","keyup"].forEach(function(ev){ node.addEventListener(ev, function(e){ e.stopPropagation(); }, { passive: true }); }); }

  function buildUI(){
    var st = el("style"); st.textContent = CSS; document.head.appendChild(st);
    ui.btn = el("button", "nl-btn", "💬"); ui.btn.setAttribute("aria-label", "채팅");
    ui.badge = el("span", "nl-badge"); ui.btn.appendChild(ui.badge);
    ui.panel = el("div", "nl-panel");
    var head = el("div", "nl-head"); ui.title = el("span", null, ""); var x = el("button", "nl-x", "✕"); x.setAttribute("aria-label", "닫기");
    head.appendChild(ui.title); head.appendChild(x);
    var emo = el("div", "nl-emo");
    EMOJIS.forEach(function(e){ var b = el("button", null, e); b.addEventListener("click", function(){ sendChat("e", e); }); emo.appendChild(b); });
    ui.log = el("div", "nl-log");
    ui.note = el("div", "nl-note", "");
    var row = el("div", "nl-in"); ui.input = el("input"); ui.input.maxLength = 80; ui.input.placeholder = "짧게 말 걸기";
    ui.input.setAttribute("enterkeyhint", "send");
    ui.sendBtn = el("button", null, "보내기");
    row.appendChild(ui.input); row.appendChild(ui.sendBtn);
    [head, emo, ui.log, ui.note, row].forEach(function(n){ ui.panel.appendChild(n); });
    stopAll(ui.panel); stopAll(ui.btn);
    document.body.appendChild(ui.btn); document.body.appendChild(ui.panel);
    function doSend(){ if(sendChat("t", ui.input.value)) ui.input.value = ""; }
    ui.sendBtn.addEventListener("click", doSend);
    ui.input.addEventListener("keydown", function(e){ if(e.key === "Enter" && !e.isComposing){ e.preventDefault(); doSend(); } });
    ui.btn.addEventListener("click", function(){ setOpen(!chatOpen); });
    x.addEventListener("click", function(){ setOpen(false); });
    renderLog();
    setInterval(paintBtn, 600);
    requestAnimationFrame(placeBubbles);
  }
  function setOpen(v){
    chatOpen = v; ui.panel.style.display = v ? "flex" : "none";
    if(v){ unread = 0; ui.log.scrollTop = ui.log.scrollHeight; }
    paintBtn();
  }
  function paintBtn(){
    if(!ui.btn) return;
    var live = ready && partnerLive();
    var tipsEl = document.getElementById("tips"), upEl = document.getElementById("upnotes"), pnEl = document.getElementById("panel"), tipsOn = !!(tipsEl && tipsEl.style.display === "flex") || !!(upEl && upEl.style.display === "flex") || !!(pnEl && pnEl.classList.contains("show"));   // v46 손가락 안내가 떠 있으면 숨겨요
    ui.btn.style.display = ((live || chatOpen) && !tipsOn) ? "block" : "none";
    ui.badge.style.display = unread > 0 ? "block" : "none"; ui.badge.textContent = unread > 9 ? "9+" : String(unread);
    ui.title.textContent = (other === "a" ? "🐉 " : "🌸 ") + nameOf(other) + "에게";
    ui.sendBtn.disabled = !live;
    ui.note.textContent = live ? "" : nameOf(other) + "가 마을에 들어오면 보낼 수 있어요";
    ui.note.style.display = live ? "none" : "block";
  }
  function renderLog(){
    if(!ui.log) return;
    ui.log.textContent = "";
    chatLog().forEach(function(r){
      var d = el("div", "nl-row"); var b = el("b", null, nameOf(r.w)); d.appendChild(b); d.appendChild(document.createTextNode(r.t)); ui.log.appendChild(d);
    });
    ui.log.scrollTop = ui.log.scrollHeight;
  }

  function showBubble(w, text, kind){
    var old = bubbles[w]; if(old && old.node) old.node.remove();
    var node = el("div", "nl-bub" + (kind === "e" ? " emo" : ""), text);
    document.body.appendChild(node);
    bubbles[w] = { node: node, until: now() + (kind === "e" ? 3500 : Math.min(9000, 3500 + text.length * 120)) };
  }
  var V3 = null;
  function placeBubbles(){
    requestAnimationFrame(placeBubbles);
    if(!G) return;
    ["a", "b"].forEach(function(w){
      var b = bubbles[w]; if(!b) return;
      var left = b.until - now();
      if(left <= 0){ b.node.remove(); bubbles[w] = null; return; }
      b.node.style.opacity = left < 400 ? String(left / 400) : "1";
      try{
        var obj = (w === G.avatar) ? G.player : G.companion;
        var cam = G.camera, cv = G.canvas;
        if(!V3) V3 = new window.THREE.Vector3();
        V3.copy(obj.position); V3.y += 2.0;
        V3.project(cam);
        var r = cv.getBoundingClientRect();
        var x = r.left + (V3.x + 1) / 2 * r.width, y = r.top + (1 - V3.y) / 2 * r.height;
        var hidden = V3.z > 1 || (w !== G.avatar && G.companion.visible === false);
        x = Math.max(r.left + 40, Math.min(r.right - 40, x)); y = Math.max(r.top + 60, Math.min(r.bottom - 10, y));
        b.node.style.left = x + "px"; b.node.style.top = y + "px"; b.node.style.visibility = hidden ? "hidden" : "visible";
      }catch(e){}
    });
  }


  /* ---------- 상대의 동작(도끼질·곡괭이·호미·쓰다듬기·춤…) ----------
   * 게임이 내 캐릭터가 동작할 때마다 nb:motion 신호를 내요. 그걸 상대에게 보내고,
   * 받은 쪽은 상대 캐릭터 모델에 같은 동작을 틀어요. 춤도 같은 춤 번호로 따라 춰요. */
  var lastPeerDance = 0;
  function gotMotion(m){
    var nb = window.nbMotion; if(!nb || !G || typeof m.n !== "string") return;
    var model = G.people && G.people[other]; if(!model) return;
    if(m.n === "dance-stop"){
      var cur = model.userData && model.userData.motion;
      if(cur && cur.name === "dance"){ try{ nb.stop(model); }catch(e){} }
      return;
    }
    if(!nb.clips || nb.clips.indexOf(m.n) < 0) return;
    var opts = {};
    if(m.n === "dance"){ lastPeerDance = now(); opts.dance = (m.dn | 0); }
    else if(typeof m.gx === "number" && typeof m.gy === "number"){
      try{ var w = G.tileToWorld(m.gx, m.gy); opts.face = { x: w.x, z: w.z }; }catch(e){}
    }
    try{ nb.play(model, m.n, opts); }catch(e){}
  }
  window.addEventListener("nb:motion", function(e){
    var d = e && e.detail; if(!d || !ready || !partnerLive()) return;
    if(d.who && d.who !== me) return;
    send({ k: "m", n: String(d.name || "").slice(0, 20), gx: d.gx | 0, gy: d.gy | 0, dn: d.dance | 0 });
    // 혼자일 때는 짝꿍이 따라 춤추지만, 함께일 때는 상대가 진짜로 출 때만 춰요
    if(d.name === "dance") setTimeout(function(){
      var model = G.people && G.people[other], cur = model && model.userData && model.userData.motion;
      if(cur && cur.name === "dance" && now() - lastPeerDance > 2500){ try{ window.nbMotion.stop(model); }catch(err){} }
    }, 520);
  });

  /* ---------- 연결 ---------- */
  function start(){
    me = G.me; other = me === "a" ? "b" : "a";
    var topicP = (window.crypto && crypto.subtle) ?
      crypto.subtle.digest("SHA-256", new TextEncoder().encode("nancho:" + KEY)).then(function(b){ return "nancho-" + hex(b).slice(0, 32); }) :
      Promise.resolve("nancho-" + KEY.replace(/[^a-z0-9]/g, ""));
    topicP.then(function(topic){
      if(testBus){
        send = function(m){ m.w = me; m.ss = SESSION; testBus.send(m); };
        testBus.on(onMsg);
        ready = true;
      } else {
        if(!window.supabase || !window.supabase.createClient) return;
        var client = window.supabase.createClient(cfg.supabaseUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, ""), cfg.supabaseAnonKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
          realtime: { params: { eventsPerSecond: 8 } }
        });
        var ch = client.channel(topic, { config: { broadcast: { self: false, ack: false } } });
        ch.on("broadcast", { event: "m" }, function(e){ onMsg(e && e.payload); });
        ch.subscribe(function(status){
          ready = status === "SUBSCRIBED";
          if(ready){ lastSent = null; lastSend = 0; }
        });
        send = function(m){ if(!ready) return; m.w = me; m.ss = SESSION; try{ ch.send({ type: "broadcast", event: "m", payload: m }); }catch(e){} };
        window.__nanchoLiveChannel = ch;
      }
      setInterval(tickSend, 110);
      setInterval(tickCats, 320);
      try{ buildUI(); }catch(e){}
      document.addEventListener("visibilitychange", function(){
        if(document.visibilityState === "hidden") send({ k: "bye" });
        else { lastSent = null; lastSend = 0; }
      });
      window.addEventListener("pagehide", function(){ send({ k: "bye" }); });
    });
  }

  // 게임이 다 뜨고, 함께 마을이고, 내가 누구인지 정해진 뒤에 시작해요
  var tries = 0;
  (function wait(){
    G = window.__nanchoGame;
    var loading = document.getElementById("loading");
    var booted = loading && getComputedStyle(loading).display === "none";
    if(G && booted && G.shared && (G.me === "a" || G.me === "b")) return start();
    if(++tries < 240) setTimeout(wait, 500);
  })();
})();
