/* 난초밭의 파수꾼 웹판 연결 코드
 * Claude 앱 안에서는 게임이 Claude의 계정 정보와 공유 저장소를 씁니다.
 * 웹판에서는 그 자리를 이 파일이 대신합니다.
 *  - 누구인지: 이 기기에서 처음 한 번 "미르 / 난초"를 고릅니다. 미르를 고른 기기만 개발자(GM) 칸이 열려요.
 *  - 함께 마을: web/config.js에 Supabase 주소와 공개 키가 있고, 이 기기에 마을 열쇠가 있을 때만 켜져요.
 *    그 전에는 각 기기의 '내 마을'에만 저장돼요.
 * 게임 파일(index.html)은 tools/build.py로 아티팩트에서 다시 만들 수 있고, 이 파일은 그대로 둡니다.
 */
(function(){
  "use strict";
  var LS = window.localStorage;
  var WHO_KEY = "nancho-web-who";            // "mir" | "nancho"
  var VKEY = "nancho-village-key";           // 함께 마을 열쇠 (이 기기에만)
  var AUTO_SOLO = "nancho-web-auto-solo";    // 함께 저장소가 없어서 웹판이 '내 마을'로 정해 둔 표시
  var WORLD_KEY = "woodland-world-v1";       // 게임이 쓰는 키: "solo" | 그 밖 = 함께 마을
  var cfg = window.NANCHO_CONFIG || {};
  var hasServer = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

  function get(k){ try{ return LS.getItem(k); }catch(e){ return null; } }
  function set(k, v){ try{ if(v === null) LS.removeItem(k); else LS.setItem(k, v); }catch(e){} }

  // 링크로 받은 열쇠(#village=...)는 이 기기에 넣고 주소창에서는 지웁니다. #who 는 다시 고르기.
  try{
    var h = decodeURIComponent(location.hash || "");
    var m = h.match(/village=([a-z0-9-]{16,80})/i);
    if(m) set(VKEY, m[1].toLowerCase());
    if(/^#who$/i.test(h)) set(WHO_KEY, null);
    if(m || /^#who$/i.test(h)) history.replaceState(null, "", location.pathname + location.search);
  }catch(e){}

  function villageKey(){ return get(VKEY); }
  function sharedReady(){ return hasServer && !!villageKey(); }

  // 함께 저장소가 아직 없으면 처음 여는 기기는 '내 마을'로 시작합니다.
  // 나중에 함께 저장소가 생기면, 웹판이 정해 둔 기기만 한 번 함께 마을로 옮깁니다.
  var SKIP_KEY = "nancho-web-skip-key";      // "지금은 내 마을만"을 고른 기기
  var askKeyAtBoot = false;
  if(!sharedReady()){
    if(get(WORLD_KEY) === null){ set(WORLD_KEY, "solo"); set(AUTO_SOLO, "1"); }
    // 함께 저장소는 생겼는데 이 기기에 열쇠가 없으면, 처음 열 때 열쇠를 물어봐요
    if(hasServer && get(AUTO_SOLO) === "1" && get(SKIP_KEY) !== "1") askKeyAtBoot = true;
  } else if(get(AUTO_SOLO) === "1"){
    set(AUTO_SOLO, null);
    if(get(WORLD_KEY) === "solo") set(WORLD_KEY, "shared");
  }

  /* ---------- 작은 안내 창 ---------- */
  var css = ".nw-veil{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;" +
    "background:rgba(40,52,40,.55);font:15px -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif;color:#3b3024;" +
    "padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)}" +
    ".nw-card{background:#fffaf0;border:2px solid #e2d6b8;border-radius:18px;padding:20px 18px;width:min(340px,86vw);max-height:86vh;overflow:auto;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.25)}" +
    ".nw-card h2{margin:0 0 6px;font-size:19px}.nw-card p{margin:6px 0 12px;color:#6b5d47;line-height:1.45}" +
    ".nw-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px}" +
    ".nw-btn{border:0;border-radius:14px;padding:12px 18px;font:inherit;font-weight:600;background:#e8935a;color:#fff;min-width:110px}" +
    ".nw-btn.soft{background:#efe4cb;color:#5a2f14}.nw-in{width:100%;box-sizing:border-box;border:2px solid #e2d6b8;border-radius:12px;padding:10px;font:inherit;text-align:center}" +
    ".nw-code{user-select:all;-webkit-user-select:all;background:#f3ead6;border-radius:10px;padding:8px;word-break:break-all;font-size:13px}";
  function addCss(){ if(document.getElementById("nw-css")) return; var s = document.createElement("style"); s.id = "nw-css"; s.textContent = css; document.head.appendChild(s); }
  function card(html){
    addCss();
    var v = document.createElement("div"); v.className = "nw-veil";
    v.innerHTML = '<div class="nw-card">' + html + '</div>';
    document.body.appendChild(v);
    return v;
  }
  function whenBody(fn){ if(document.body) fn(); else document.addEventListener("DOMContentLoaded", fn); }
  function newKey(){
    var a = "abcdefghjkmnpqrstuvwxyz23456789", out = [], r = new Uint32Array(16);
    crypto.getRandomValues(r);
    for(var i = 0; i < 16; i++){ out.push(a[r[i] % a.length]); if(i % 4 === 3 && i < 15) out.push("-"); }
    return out.join("");
  }

  // 누구인지 한 번만 묻기
  var whoWait = null;
  function askWho(){
    if(get(WHO_KEY)) return Promise.resolve(get(WHO_KEY));
    if(whoWait) return whoWait;
    whoWait = new Promise(function(done){
      whenBody(function(){
        var v = card('<h2>누구로 들어올까요?</h2><p>이 기기에서 한 번만 물어봐요.</p>' +
          '<div class="nw-row"><button class="nw-btn" data-w="mir">🐉 미르</button><button class="nw-btn" data-w="nancho">🌸 난초</button></div>');
        v.addEventListener("click", function(e){
          var w = e.target && e.target.getAttribute && e.target.getAttribute("data-w");
          if(!w) return;
          set(WHO_KEY, w); v.remove(); done(w);
        });
      });
    });
    return whoWait;
  }

  // 함께 저장소는 있는데 이 기기에 마을 열쇠가 없을 때
  function askKey(){
    return new Promise(function(done){
      whenBody(function(){
        var other = get(WHO_KEY) === "nancho" ? "미르" : "난초";
        var v = card('<h2>🏡 함께 마을 열쇠</h2><p>' + other + '에게 받은 열쇠나 링크를 붙여 넣어 주세요. 처음 마을을 여는 사람이면 새 열쇠를 만들어요.</p>' +
          '<input class="nw-in" placeholder="xxxx-xxxx-xxxx-xxxx" autocapitalize="off" autocorrect="off" spellcheck="false">' +
          '<div class="nw-row"><button class="nw-btn" data-a="ok">들어가기</button><button class="nw-btn soft" data-a="new">새 열쇠 만들기</button></div>' +
          '<div class="nw-row"><button class="nw-btn soft" data-a="solo">지금은 내 마을만</button></div>');
        var inp = v.querySelector("input");
        v.addEventListener("click", function(e){
          var a = e.target && e.target.getAttribute && e.target.getAttribute("data-a");
          if(a === "ok"){
            var m = String(inp.value || "").match(/([a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}|[a-z0-9-]{16,80})/i);
            if(!m){ inp.style.borderColor = "#e05a4a"; return; }
            set(VKEY, m[1].toLowerCase()); v.remove(); done(true); enterShared();
          } else if(a === "new"){
            var k = newKey(), link = location.origin + location.pathname + "#village=" + k;
            set(VKEY, k);
            v.querySelector(".nw-card").innerHTML = '<h2>새 열쇠를 만들었어요</h2>' +
              '<p>이 열쇠를 ' + other + '에게 보내 주세요. ' + other + '도 처음 열 때 이 칸에 붙여 넣으면 같은 마을에 들어와요.</p>' +
              '<div class="nw-code">' + k + '</div><p style="font-size:13px">링크로 보내도 돼요<br><span class="nw-code" style="display:block;margin-top:4px">' + link + '</span></p>' +
              '<div class="nw-row"><button class="nw-btn" data-a="copy">열쇠 복사</button><button class="nw-btn soft" data-a="go">마을로 가기</button></div>';
          } else if(a === "copy"){
            var key = villageKey();
            if(navigator.clipboard) navigator.clipboard.writeText(key).catch(function(){});
            e.target.textContent = "복사했어요";
          } else if(a === "go"){ v.remove(); done(true); enterShared(); }
          else if(a === "solo"){ set(WORLD_KEY, "solo"); set(AUTO_SOLO, null); set(SKIP_KEY, "1"); v.remove(); location.reload(); }
        });
      });
    });
  }

  // 열쇠가 생기면 함께 마을로 다시 엽니다 (게임은 시작할 때 저장소를 한 번 찾아요)
  function enterShared(){
    set(AUTO_SOLO, null); set(SKIP_KEY, null);
    if(get(WORLD_KEY) === "solo") set(WORLD_KEY, "shared");
    setTimeout(function(){ location.reload(); }, 150);
  }
  if(askKeyAtBoot) whenBody(function(){ askWho().then(askKey); });

  /* ---------- Supabase 저장소 (게임이 쓰던 doc().get/set/onSnapshot 모양 그대로) ---------- */
  // 예전 anon 키(eyJ...)는 Authorization에도 넣고, 새 공개 키(sb_publishable_...)는 apikey에만 넣어요
  function rpcHeaders(){
    var k = cfg.supabaseAnonKey, h = { "apikey": k, "Content-Type": "application/json" };
    if(!/^sb_/.test(k)) h["Authorization"] = "Bearer " + k;
    return h;
  }
  function rpc(name, body){
    return fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: rpcHeaders(),
      body: JSON.stringify(body),
      cache: "no-store"
    }).then(function(r){
      if(!r.ok) return r.text().then(function(t){ throw new Error("supabase " + r.status + " " + t.slice(0, 120)); });
      return r.status === 204 ? null : r.text().then(function(t){ return t ? JSON.parse(t) : null; });
    });
  }
  function snapOf(v){ return { exists: v !== null && v !== undefined, data: function(){ return v; }, metadata: { fromCache: false } }; }
  function makeDb(){
    return {
      doc: function(path){
        return {
          get: function(){ return rpc("get_village", { p_key: villageKey(), p_doc: path }).then(snapOf); },
          set: function(value){ return rpc("put_village", { p_key: villageKey(), p_doc: path, p_value: value }); },
          onSnapshot: function(cb){
            var last = null, stop = false;
            function tick(){
              if(stop) return;
              if(document.visibilityState === "visible"){
                rpc("get_village", { p_key: villageKey(), p_doc: path }).then(function(v){
                  var sig = v ? (v.rev + ":" + v.by + ":" + v.at) : "none";
                  if(last !== null && sig !== last) cb(snapOf(v));
                  last = sig;
                }).catch(function(){});
              }
              setTimeout(tick, 12000);
            }
            tick();
            return function(){ stop = true; };
          }
        };
      }
    };
  }

  /* ---------- 옛 버전 알림 (12월 27일) ----------
   * 폰은 게임을 닫지 않으면 처음 연 버전을 계속 띄워 둬요. 새 버전이 올라왔거나, 함께 마을을 더 새 버전이
   * 저장했으면 화면 위에 작은 띠를 띄우고, 누르면 새로 고침해요. 옛 버전은 마을 저장을 덮지 않아요(index.html 쪽). */
  window.__nlVerNum = function(v){ var m = String(v || "").match(/(\d+)/); return m ? +m[1] : 0; };
  function myVer(){ return window.__nlGameVer || ""; }
  var newerShown = null;
  window.__nlNewer = function(v){
    if(!v || newerShown === v || !myVer()) return;
    if(window.__nlVerNum(v) <= window.__nlVerNum(myVer())) return;
    newerShown = v;
    whenBody(function(){
      addCss();
      var old = document.getElementById("nw-newer"); if(old) old.remove();
      var b = document.createElement("button"); b.id = "nw-newer";
      b.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 8px);z-index:99998;border:0;border-radius:14px;padding:10px 16px;background:#e8935a;color:#fff;font:600 14px -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:92vw";
      b.textContent = "🆕 새 버전 " + v + "이 나왔어요 · 눌러서 새로 고침";
      b.addEventListener("click", function(){ b.textContent = "새로 고치는 중이에요"; location.reload(); });
      document.body.appendChild(b);
    });
  };
  function checkVersion(){
    if(document.visibilityState === "hidden") return;
    fetch("web/version.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){ if(j && j.v) window.__nlNewer(j.v); }).catch(function(){});
  }
  setTimeout(checkVersion, 20000);
  setInterval(checkVersion, 5 * 60000);
  document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") checkVersion(); });

  window.claude = window.claude || {
    use: function(name){
      if(name === "user"){
        return askWho().then(function(w){
          return { isOwner: function(){ return Promise.resolve(w === "mir"); }, name: w === "mir" ? "미르" : "난초" };
        });
      }
      if(name === "db"){
        if(!hasServer) return Promise.reject(new Error("함께 저장소가 아직 없어요"));
        var ready = villageKey() ? Promise.resolve(true) : askWho().then(askKey);
        return ready.then(function(){ return makeDb(); });
      }
      return Promise.reject(new Error("웹판에서는 쓸 수 없어요: " + name));
    }
  };
})();
