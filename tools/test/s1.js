const T=require('./two.js'); const [,,ra,rb,tag]=process.argv;
(async()=>{ const t=await T.open([ra,rb]); const {mir,nan}=t;
 await mir.goto('http://game.test/'); await mir.ready();
 // 미르가 밭에 유리 온실, 근처에 온천과 탕을 지음
 const r=await mir.ev(`(()=>{ level=18; const g=[]; const cx=Math.floor(GRID/2)-6, cy=Math.floor(GRID/2)+3; for(let i=0;i<5;i++) createTile(cx+i,cy,'grass'); g.push([cx,cy]);
   if(!g.length) return 'no place'; const [x,y]=g[0]; createTile(x,y,'farm'); const f=tileAt(x,y); f.farm=f.farm||{}; Object.assign(f.farm,{c:null,g:0,w:0,last:Date.now(),dead:false,made:Date.now(),dry:0,gh:2,lamp:true}); redrawFarm(f); window.__g=[x,y]; save(); return JSON.stringify(g[0]); })()`);
 console.log('온실 자리',r); await mir.ev('tgSync(false)'); await mir.waitForTimeout(1500);
 console.log('서버 온실', JSON.stringify(t.srv['worlds/together']&&t.srv['worlds/together'].data['woodland-demo-save-v1'].builds.filter(b=>b.type==='farm').map(b=>[b.gx,b.gy,b.f.gh])));
 await nan.goto('http://game.test/'); await nan.ready(); const g=JSON.parse(r);
 const see=`(()=>{const f=tileAt(${g[0]},${g[1]}); return JSON.stringify({ver:typeof GAME_VERSION!=='undefined'?GAME_VERSION:'?',칸:f&&f.type,온실값:f&&f.farm&&f.farm.gh,온실그림:!!(f&&f.decor&&f.decor.userData.gh)})})()`;
 console.log('미르 화면',await mir.ev(see)); console.log('난초 화면',await nan.ev(see));
 await nan.ev('save();tgSync(false)'); await nan.waitForTimeout(2500); console.log('난초가 저장한 뒤 서버', JSON.stringify(t.srv['worlds/together'].data['woodland-demo-save-v1'].builds.filter(b=>b.type==='farm').map(b=>[b.gx,b.gy,b.f.gh])), JSON.stringify(t.log));
 await mir.ev('tgSync(false)'); await mir.waitForTimeout(2500); console.log('미르 폰이 맞춘 뒤 서버', JSON.stringify(t.srv['worlds/together'].data['woodland-demo-save-v1'].builds.filter(b=>b.type==='farm').map(b=>[b.gx,b.gy,b.f.gh])),'미르 화면',await mir.ev(see)); await nan.ev('save();tgSync(false)'); await nan.waitForTimeout(2000); await mir.ev('tgSync(false)'); await mir.waitForTimeout(2000); console.log('한 번 더', JSON.stringify(t.srv['worlds/together'].data['woodland-demo-save-v1'].builds.filter(b=>b.type==='farm').map(b=>[b.gx,b.gy,b.f.gh])));
 // 난초가 탕에 들어감, 미르는 바로 곁에 서 있음
 const mk=`(()=>{ const x=${g[0]}+2,y=${g[1]}; hsKindAt=()=>'hs_rock'; hsWarm=()=>true; hsGroup=()=>[[x,y]]; hsGroupBase=()=>0; hsWaterOf=()=>'clear'; return Object.keys(HS).join() })()`; console.log(await nan.ev(mk));
 const near=async(d)=>{ await mir.ev(`(()=>{const w=tileToWorld(${g[0]}+2,${g[1]}); playerState.pos.set(w.x+${d},0,w.z); player.position.x=w.x+${d}; player.position.z=w.z; if(playerState.path) playerState.path=[]; playerState.target&&playerState.target.copy&&playerState.target.copy(playerState.pos); return 1})()`); await nan.waitForTimeout(4500); };
 const cnt=`JSON.stringify({물속미르:soakSt?soakSt.figs.filter(f=>f.key==='a').length:0,서있는미르:companion.visible?1:0,나:soakSt?'물속':'밖'})`;
 await near(1.2); await nan.ev(`startSoak({gx:${g[0]}+2,gy:${g[1]}});1`); await nan.waitForTimeout(2500); console.log('미르가 곁에:',await nan.ev(cnt)); await nan.screenshot({path:'s1_'+tag+'.png'});
 await near(14); console.log('미르가 멀리 감:',await nan.ev(cnt)); await nan.ev('endSoak();1'); await nan.waitForTimeout(800); console.log('나온 뒤:',await nan.ev(cnt));
 console.log('오류',mir.errs.slice(0,3),nan.errs.slice(0,3)); await t.b.close(); })().catch(e=>{console.log('ERR',e.message.slice(0,600));process.exit(1)})
