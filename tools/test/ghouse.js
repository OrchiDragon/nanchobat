const T=require('./two.js'),W=require('./town.js');(async()=>{const d=process.argv[2];const t=await T.open([d,d]);const p=t.mir;p.on('console',m=>{if(/error|shader/i.test(m.text()))console.log('C',m.text().slice(0,200))});await p.setViewportSize({width:1000,height:600});await p.goto('http://game.test/');await p.ready();
await p.ev(W.town);await p.ev('clockOff=((0.5-dayTime)%1+1)%1;1');
console.log(await p.ev(`(()=>{const C=Math.floor(GRID/2);for(let y=C+1;y<=C+6;y++)for(let x=C-4;x<=C+4;x++)createTile(x,y,'grass');
 const mk=(x,y,gh,c)=>{createTile(x,y,'farm');const f=tileAt(x,y);f.built=true;f.farm={c,g:99*HOUR,w:Date.now()+9e6,last:Date.now(),dead:false,dry:0,made:Date.now(),gh};redrawFarm(f)};
 const A=['cucumber','grape','pepper','paprika'],B=['mango','hallabong','banana','pineapple'],D=['eggplant','fig','chamoe','basil'];
 A.forEach((c,i)=>mk(C-3+i,C+2,2,c));B.forEach((c,i)=>mk(C-3+i,C+4,1,c));D.forEach((c,i)=>mk(C+2+(i%2)*0,C+1+i,1+(i%2),c));
 for(let y=C;y<C+7;y++)for(let x=C-4;x<C+5;x++){const q=tileAt(x,y);if(q&&q.type==='farm')redrawFarm(q)}
 try{settleTerrain()}catch(e){};animals.forEach(a=>{a.mesh.visible=false;a.pos.set(900,0,900)});
 const w=tileToWorld(C-1,C+3);playerState.pos.set(w.x,0,w.z);playerState.target=null;const k=tileToWorld(C-1,C);companionState.pos.set(k.x,0,k.z);return C})()`));
await p.waitForTimeout(3500);await p.evaluate(()=>document.querySelectorAll('#upnotes').forEach(e=>e.remove()));await p.screenshot({path:'gh_a.png'});
const C=await p.ev('Math.floor(GRID/2)');
for(const [n,x,y] of [['b',C-2,C+2],['c',C-2,C+4],['d',C+2,C+2]]){ await p.ev(`(()=>{walkTo(findApproachTile(${x},${y}),'near',{gx:${x},gy:${y}});gatherTarget={gx:${x},gy:${y},type:'farm'};return 1})()`);await p.ev('(()=>{for(let i=0;i<900&&playerState.target;i++)stepPlayer(1/30);return 1})()');await p.waitForTimeout(3500);
 console.log(n,await p.ev(`JSON.stringify({at:worldToTile(playerState.pos.x,playerState.pos.z),want:[${x},${y}],ax:ghShape(tileAt(${x},${y})).key,clear:ghClear.toFixed(2)})`));await p.ev('zoomBy(1.5)');await p.waitForTimeout(800);await p.screenshot({path:'gh_'+n+'.png'});await p.ev('zoomBy(1/1.5)'); }
console.log(await p.ev('JSON.stringify([ex.ghBox,farmSeeds])'));console.log(p.errs);await t.b.close()})()
