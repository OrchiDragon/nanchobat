// decorate a room with a finger, tall and wide: new piece, drag, wall, turn, size, colour, undo, people
const T=require('./two.js'),W=require('./town.js');(async()=>{const d=process.argv[2],tag=process.argv[3]||'new';let bad=0;
for(const [nm,vw,vh] of [['v',390,844],['h',844,390]]){ const t=await T.open([d,d]);const p=t.mir; await p.setViewportSize({width:vw,height:vh});await p.goto('http://game.test/');await p.ready();
const cdp=await p.context().newCDPSession(p);const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
const drag=async(a,b,n=12)=>{await touch('touchStart',a[0],a[1]);for(let i=1;i<=n;i++){await touch('touchMove',a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n);await p.waitForTimeout(30);}await p.waitForTimeout(80);if(nm&&drag.shot){await p.screenshot({path:drag.shot});drag.shot=null}await touch('touchEnd');await p.waitForTimeout(500);};
const ck=(n,v)=>{if(!v)bad++;console.log(nm,v?'ok ':'BAD',n,v===true||v===false?'':JSON.stringify(v));}; let n=1;const shot=async()=>p.screenshot({path:`u_${tag}_${nm}${n++}.png`});
await p.ev(W.town);await p.ev('clockOff=((0.5-dayTime)%1+1)%1;gmMode=false;res.wood=res.stone=res.food=20;1').catch(e=>console.log('res',e.message));await p.ev('if(notesEl)notesEl.style.display="none";1');
await p.ev(`(()=>{if(roomOpen)closeRoom();houses.length=0;const C=Math.floor(GRID/2);houses.push({id:'u1',gx:C,gy:C,lvl:3,fp:{ox:C,oy:C,w:HOUSE_FP[3][0],d:HOUSE_FP[3][1]}});openRoom(C,C);const r=curRoom(),B=roomB();r.items=[];[['m_bed',0,0,0,2],['m_stack',6,0,0],['m_sofa',11,5,2,2],['m_table',11,8,0],['m_rack',20,0,0]].forEach(([k,x,z,q,v])=>r.items.push({k,x:B.x0+x,z:B.z0+z,r:q||0,v:v||0}));rebuildRoom();renderRoomUI();document.getElementById('toasts').innerHTML='';return 1})()`);
await p.waitForTimeout(3000);await p.waitForFunction(()=>window.__ev('notesOpen()'),null,{timeout:9000}).catch(()=>{});await p.ev('if(notesEl)notesEl.style.display="none";1');await p.evaluate(()=>document.getElementById('toasts').innerHTML='');await shot();
const at=i=>p.ev(`(()=>{const o=roomItems.children.find(o=>o.userData.idx===${i});const b=new THREE.Box3().setFromObject(o);const s=toScreen((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2);return [s.x,s.y]})()`);
await p.ev('["a","b"].forEach((k,i)=>{roomWrap[k].position.set(-2.4+i*0.7,0,1.2);roomWalk[k].path=[];roomWalk[k].wait=99});1');
await p.waitForFunction(()=>window.__ev('notesOpen()'),null,{timeout:9000}).catch(()=>{});await p.ev('if(notesEl)notesEl.style.display="none";1');await p.waitForTimeout(200);let q=await at(2);await p.touchscreen.tap(q[0],q[1]);for(let i=0;i<20&&!await p.ev('!!roomBub');i++)await p.waitForTimeout(150);await p.waitForTimeout(450);ck('가구를 누르면 말풍선',await p.ev('!!roomBub'));await shot();
await p.evaluate(()=>{const b=[...document.querySelectorAll('#rm-bub button')].find(b=>/같이/.test(b.textContent));b.click()});await p.waitForTimeout(9000);ck('둘이 앉음',await p.ev('!!(roomWalk.a.act&&roomWalk.b.act)'));await shot();
await p.tap('#rm-edit');await p.waitForTimeout(1200);ck('꾸미기 모드',await p.ev('roomMode==="build"'));await shot();
const n0=await p.ev('curRoom().items.length'),w0=await p.ev('JSON.stringify([res.wood,res.food])');
await p.evaluate(()=>[...document.querySelectorAll('.furn-cards .chip')].find(c=>/책장/.test(c.textContent)&&!/네모|키/.test(c.textContent)).click());await p.waitForTimeout(700);ck('새 가구가 바로 나타남',await p.ev('!!roomPend&&roomPend.ok'));await shot();
// drag it against the east wall
let g=await p.ev('(()=>{const s=toScreen(roomGhost.position.x,0.3,roomGhost.position.z),e=toScreen(roomB().W*CELL/2-0.15,0.3,0.3);return [s.x,s.y,e.x,e.y]})()');drag.shot=`u_${tag}_${nm}${n++}.png`;await drag([g[0],g[1]],[g[2],g[3]]);
ck('벽에 등을 돌림 r=1',await p.ev('roomPend.r===1'));await p.tap('#rm-ok');await p.waitForTimeout(500);ck('놓임',await p.ev('curRoom().items.length')===n0+1);ck('재료 냄',await p.ev('JSON.stringify([res.wood,res.food])')!==w0);
await p.tap('#rm-undo');await p.waitForTimeout(400);ck('되돌리기: 개수·재료',await p.ev('curRoom().items.length')===n0&&await p.ev('JSON.stringify([res.wood,res.food])')===w0);
await p.tap('#rm-redo');await p.waitForTimeout(400);ck('다시 하기',await p.ev('curRoom().items.length')===n0+1);
// an unselected piece can be dragged at once
q=await at(3);const b0=await p.ev('JSON.stringify([curRoom().items[3].x,curRoom().items[3].z])');await drag(q,[q[0]+40,q[1]+30]);ck('고르지 않고 바로 끌기',b0!==await p.ev('JSON.stringify([curRoom().items[3].x,curRoom().items[3].z])'));
await p.ev('roomSel=2;rebuildRoom();renderRoomUI();1');await p.waitForTimeout(500);await shot();
await p.tap('#rm-rot');await p.waitForTimeout(400);ck('돌리기 2→3',await p.ev('curRoom().items[2].r===3'));
await p.evaluate(()=>document.querySelectorAll('.rm-step button')[1].click());await p.waitForTimeout(300);ck('크기 110',await p.ev('curRoom().items[2].sc===110'));
await p.evaluate(()=>document.querySelectorAll('.rm-sw')[0].click());await p.waitForTimeout(300);ck('색',await p.ev('curRoom().items[2].v===0'));
const gr=await p.evaluate(()=>{const r=document.getElementById('rm-grip').getBoundingClientRect();return [r.left+25,r.top+25]});const x0=await p.ev('curRoom().items[2].x*100+curRoom().items[2].z');await drag(gr,[gr[0]-50,gr[1]-10]);ck('손잡이로 옮기기',x0!==await p.ev('curRoom().items[2].x*100+curRoom().items[2].z'));
await p.tap('#rm-topv');await p.waitForTimeout(900);await shot();await p.tap('#rm-topv');await p.waitForTimeout(600);
await p.tap('#rm-end');await p.waitForTimeout(1200);ck('끝내면 살기',await p.ev('roomMode==="live"'));
await p.ev('["a","b"].forEach((k,i)=>{endRoomAct(k);roomWrap[k].position.set(-2.4+i*1.5,0,1.2);roomWalk[k].path=[];roomWalk[k].wait=99});1');await p.waitForTimeout(300);
g=await p.ev('(()=>{const P=roomWrap.b.position,s=toScreen(P.x,0.5,P.z);return [s.x,s.y]})()');await p.touchscreen.tap(g[0],g[1]);for(let i=0;i<20&&!await p.ev('!!roomBub');i++)await p.waitForTimeout(150);await p.waitForTimeout(450);ck('사람을 누르면 말풍선',await p.ev('!!roomBub&&document.getElementById("rm-bub").textContent'));await shot();
await p.evaluate(()=>[...document.querySelectorAll('#rm-bub button')].find(b=>/인사/.test(b.textContent)).click());let ok=false;for(let i=0;i<20&&!ok;i++){await p.waitForTimeout(400);ok=await p.ev('!!(roomWalk.a.act&&roomWalk.b.act)')}ck('인사',ok);await shot();
ck('겹침 없음',await p.ev('curRoom().items.every((it,i)=>{const f=footprint(it);return cellsFree(it.x,it.z,f.w,f.d,FURN[it.k].flat,i)})'));
ck('화면 밖 버튼 없음',await p.evaluate(()=>[...document.querySelectorAll('.rm-ui button,#rm-exit')].filter(b=>b.offsetParent||getComputedStyle(b).position==='fixed').filter(b=>{const r=b.getBoundingClientRect();return r.width&&(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)}).map(b=>b.id||b.textContent).length===0));
console.log('errs',p.errs);if(p.errs.length)bad++;await t.b.close()}console.log('BAD',bad)})()
