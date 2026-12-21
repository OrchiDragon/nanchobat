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
  var live = { drive: function(){ return false; }, act: function(){}, saved: function(){}, drivePet: function(){ return false; }, pet: function(){} };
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
      return;
    }
    if(m.k === "bye"){ if(peer) peer.at = 0; return; }
    if(m.k === "a") return replayAct(m);
    if(m.k === "rv") return replayReveal(m);
    if(m.k === "c") return gotCats(m);
    if(m.k === "cp") return gotPet(m);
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
  live.saved = function(rev){ if(ready) send({ k: "s", rev: rev }); };

  function tickSend(){
    if(!ready || !G) return;
    var ps = G.playerState, pl = G.player;
    if(!ps || !pl) return;
    var t = now();
    var cur = { x: +ps.pos.x.toFixed(2), z: +ps.pos.z.toFixed(2), r: +pl.rotation.y.toFixed(2), v: +((ps.vel || 0).toFixed(2)), s: G.swimming ? 1 : 0, i: G.roomOpen ? 1 : 0 };
    var changed = !lastSent || Math.abs(cur.x - lastSent.x) > 0.03 || Math.abs(cur.z - lastSent.z) > 0.03 ||
      Math.abs(cur.r - lastSent.r) > 0.12 || cur.s !== lastSent.s || cur.i !== lastSent.i || (lastSent.v > 0.05) !== (cur.v > 0.05);
    if((changed && t - lastSend >= 220) || t - lastSend >= 3000){
      cur.k = "p"; cur.d = SESSION;
      send(cur); lastSent = cur; lastSend = t;
    }
  }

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
    comp.visible = !peer.inside;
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
      s.x = +c.x; s.z = +c.z; s.r = +c.r; s.v = +c.v || 0; s.i = !!c.i; s.h = !!c.h; s.p = !!c.p; s.at = t;
    });
    // 바뀌지 않은 고양이는 보내지 않으니, 받은 지 오래되지 않았다면 그대로 살아 있는 것으로 봐요
    if(m.full) Object.keys(catStates).forEach(function(n){ catStates[n].seen = t; });
  }
  function gotPet(m){
    if(!catHost()) return;
    catList().forEach(function(a){
      if(a.def.name === m.n){ a.happyT = Math.max(a.happyT || 0, 2.2); if(m.t === "feed") a._hop = Math.max(a._hop || 0, 1); a.idle = 0; }
    });
  }
  live.pet = function(a, how){
    if(!ready || !a || !a.def || a.def.key !== "cat") return;
    if(catFollower()) send({ k: "cp", n: a.def.name, t: how === "feed" ? "feed" : "pet" });
  };

  function tickCats(){
    if(!ready || !G || !catHost()) return;
    var t = now(), full = t - catFullAt > 3000, list = [];
    catList().forEach(function(a){
      var c = { n: a.def.name, x: +a.pos.x.toFixed(2), z: +a.pos.z.toFixed(2), r: +a.mesh.rotation.y.toFixed(2),
        v: +((a.vel || 0).toFixed(2)), i: (a.idle || 0) > 2.5 ? 1 : 0, h: (a.happyT || 0) > 0.2 ? 1 : 0, p: (a._hop || 0) > 0.5 ? 1 : 0 };
      var o = catSent[c.n];
      if(full || !o || Math.abs(o.x - c.x) > 0.04 || Math.abs(o.z - c.z) > 0.04 || Math.abs(o.r - c.r) > 0.15 ||
         o.i !== c.i || o.h !== c.h || o.p !== c.p || (o.v > 0.05) !== (c.v > 0.05)){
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
    try{ var tt = G.worldToTile(a.pos.x, a.pos.z); a.gx = tt.gx; a.gy = tt.gy; }catch(e){}
    if(a.target && a.target.set) a.target.set(a.pos.x, 0, a.pos.z);   // 혼자가 되면 그 자리에서 다시 스스로 움직여요
    try{ G.poseAnimal(a, gait, turnRate, dt); }catch(e){}
    return true;
  };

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
