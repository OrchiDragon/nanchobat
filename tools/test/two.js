// two phones in one browser process: separate storage, one fake server, one fake live channel
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const fs=require('fs'),path=require('path');
exports.open=async(roots,seed)=>{ const srv={}; if(seed) srv['worlds/together']=seed; const phones=[]; const log=[];
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 for(const [i,who] of ['mir','nancho'].entries()){ const R=roots[i]; const c=await b.newContext({viewport:{width:360,height:560},hasTouch:true,isMobile:true,locale:'ko-KR',timezoneId:'Asia/Seoul'}); const p=await c.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.who=who;
  await p.exposeFunction('__busOut',m=>{ phones.forEach(q=>{ if(q!==p) q.evaluate(m=>window.__busIn&&window.__busIn(m),m).catch(()=>{}); }); });
  await p.route('**/*',async r=>{ const u=new URL(r.request().url()); if(u.pathname.includes('/rpc/')){ const j=JSON.parse(r.request().postData()||'{}'); if(u.pathname.endsWith('put_village')){ srv[j.p_doc]=j.p_value; log.push([who,j.p_value.rev,j.p_value.ver]); return r.fulfill({status:204,body:''}); } return r.fulfill({contentType:'application/json',body:JSON.stringify(srv[j.p_doc]??null)}); }
   if(u.host!=='game.test') return r.abort(); const f=path.join(R,u.pathname==='/'?'index.html':u.pathname); if(!fs.existsSync(f)) return r.fulfill({status:404,body:''}); let body=fs.readFileSync(f);
   if(f.endsWith('config.js')) body='window.NANCHO_CONFIG={supabaseUrl:"http://srv.test",supabaseAnonKey:"sb_test"};'; if(f.endsWith('index.html')){ const h=body.toString(),k=h.lastIndexOf('})();'); let a=h.slice(0,k); body=a+'\nwindow.__ev=(s)=>eval(s);\n'+h.slice(k); }
   r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.json')?'application/json':f.endsWith('html')?'text/html; charset=utf-8':undefined,body}); });
  await c.addInitScript(w=>{ localStorage['nancho-web-who']=w; localStorage['nancho-village-key']='test-test-test-test'; localStorage['woodland-intro-v1']='1'; localStorage['nancho-tips-v1']='1'; const L=[]; window.__busIn=m=>L.forEach(f=>f(m)); window.__NANCHO_TEST_BUS={send:m=>window.__busOut(m),on:f=>L.push(f)}; },who);
  p.ev=s=>p.evaluate(s=>window.__ev(s),s); p.ready=async()=>{ await p.waitForFunction(()=>window.__ev&&getComputedStyle(document.getElementById('loading')).display==='none',null,{timeout:120000}); await p.waitForTimeout(1500); await p.evaluate(()=>document.querySelectorAll('#upnotes').forEach(e=>e.style.display='none')); };
  phones.push(p); }
 return {b,mir:phones[0],nan:phones[1],srv,log}; };
