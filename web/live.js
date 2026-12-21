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
  var live = { drive: function(){ return false; }, act: function(){}, saved: function(){} };
  window.__nanchoLive = live;

  var cfg = window.NANCHO_CONFIG || {};
  var KEY = null;
  try{ KEY = localStorage.getItem("nancho-village-key"); }catch(e){}
  var testBus = window.__NANCHO_TEST_BUS || null;
  if(!KEY || (!testBus && !(cfg.supabaseUrl && cfg.supabaseAnonKey))) return;

  var SESSION = Math.random().toString(36).slice(2, 10);
  var G = null, me = null, other = null, send = function(){}, ready = false;
  var peer = null, wasLive = false, swimK = 0, lastSend = 0, lastSent = null, syncT = null;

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
