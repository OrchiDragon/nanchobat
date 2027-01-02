// other room screens: cook, walls, house tab, two floors, tent, small phone, desktop
const T=require('./two.js'),W=require('./town.js');(async()=>{const d=process.argv[2];
for(const [nm,vw,vh] of [['s',360,560],['l',667,375],['p',1280,800]]){ const t=await T.open([d,d]);const p=t.mir; await p.setViewportSize({width:vw,height:vh});await p.goto('http://game.test/');await p.ready();
await p.ev(W.town);await p.ev('clockOff=((0.5-dayTime)%1+1)%1;gmMode=false;res.wood=res.stone=res.food=20;if(notesEl)notesEl.style.display="none";1');
const go=async(l,items,f,name,w=1300)=>{await p.ev(`(()=>{if(roomOpen)closeRoom();houses.length=0;const C=Math.floor(GRID/2);houses.push({id:'w${l}',gx:C,gy:C,lvl:${l},fp:{ox:C,oy:C,w:HOUSE_FP[${l}][0],d:HOUSE_FP[${l}][1]}});openRoom(C,C);const r=curRoom(),B=roomB();r.items=[];${JSON.stringify(items)}.forEach(([k,x,z,q,v])=>r.items.push({k,x:B.x0+x,z:B.z0+z,r:q||0,v:v||0}));rebuildRoom();renderRoomUI();${f};document.getElementById('toasts').innerHTML='';return 1})()`);await p.waitForTimeout(w);await p.evaluate(()=>document.getElementById('toasts').innerHTML='');await p.screenshot({path:`w_${nm}_${name}.png`});
 const o=await p.evaluate(()=>[...document.querySelectorAll('.rm-ui button,#rm-exit,#room .closet-head button,.rm-held button')].filter(b=>{const r=b.getBoundingClientRect();return r.width&&getComputedStyle(b).visibility!=='hidden'&&(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)}).map(b=>b.id||b.textContent));if(o.length)console.log(nm,name,'밖',o);};
const F=[['m_bed',0,0,0,2],['stove',6,0,0],['m_sofa',4,5,2,2]];
await go(3,F,'setRoomMode("cook")','cook');await go(3,F,'roomTab="style";enterBuild(-1);roomTab="style";renderRoomUI()','style');await go(3,F,'enterBuild(-1);roomTab="house";renderRoomUI()','house');
await go(7,[['m_sofa',14,14,0,1]],'1','two');await go(7,[['m_sofa',14,14,0,1]],'enterBuild(0)','twob');await go(0,[['cushion',12,11]],'1','tent');await go(0,[],'enterBuild(-1);startPend("cushion")','tentb');
await go(5,[['t_mod',2,1,0,1]],'enterBuild(-1);startPend("frame")','wall');
await go(3,[['lamp',5,5]],'enterBuild(0);roomLow=true;fitRoomCam();rebuildRoom();renderRoomUI()','low');
console.log(nm,p.errs);await t.b.close()}})()
