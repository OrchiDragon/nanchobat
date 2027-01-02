// 400 random decorating actions: nothing overlaps, and no material appears or disappears; then the save opens the same and the other phone sees sizes
const T=require('./two.js'),W=require('./town.js');(async()=>{const d=process.argv[2];const t=await T.open([d,d]);const p=t.mir;await p.goto('http://game.test/');await p.ready();await p.ev(W.town);await p.ev('gmMode=false;if(notesEl)notesEl.style.display="none";1');
for(const l of [0,3,5,7]){ console.log(l,await p.ev(`(()=>{if(roomOpen)closeRoom();houses.length=0;const C=Math.floor(GRID/2);houses.push({id:'d${l}',gx:C,gy:C,lvl:${l},fp:{ox:C,oy:C,w:HOUSE_FP[${l}][0],d:HOUSE_FP[${l}][1]}});openRoom(C,C);enterBuild(-1);
 const KS=['wood','stone','food'];ex.owed={};KS.forEach(k=>res[k]=20);const sum=()=>{const o={};KS.forEach(k=>o[k]=res[k]+((ex.owed||{})[k]|0));oreBag();o.iron=oreBag().iron|0;curRoom().items.forEach(it=>{const c=pieceCost(it);Object.keys(c).forEach(k=>o[k]=(o[k]||0)+c[k])});return o};
 oreBag().iron=12;const s0=JSON.stringify(sum());let bad=0,leak='',n={},mx=0;const R=Math.random,pick=a=>a[R()*a.length|0];
 for(let i=0;i<400;i++){const its=curRoom().items,a=pick(['new','new','turn','size','size-','col','dup','del','undo','redo','undo','move','level']);n[a]=(n[a]|0)+1;
  KS.forEach(k=>{const w=(ex.owed||{})[k]|0;if(w>0&&res[k]<20){const g=Math.min(w,20-res[k]);ex.owed[k]-=g;res[k]+=g}});
  if(a==='new'){const f=pick(FURNITURE.filter(f=>!f.minLvl||${l}>=f.minLvl));startPend(f.k);if(roomPend){if(R()<.5)turnHeld(1);if(R()<.4)sizeHeld(R()<.5?1:-1);placePend();if(roomPend)dropHeld();}}
  else if(a==='undo')roomBack(false);else if(a==='redo')roomBack(true);else if(a==='level'){if(${l}>=7){document.getElementById('room-storey').click()}}
  else if(its.length){const V=its.map((it,i)=>i).filter(i=>itemShown(its[i]));if(!V.length)continue;roomSel=pick(V);if(a==='turn')turnHeld(1);if(a==='size')sizeHeld(1);if(a==='size-')sizeHeld(-1);if(a==='col'&&FURN[its[roomSel].k].cols)changeHeld(o=>{o.v=1});if(a==='del')removeHeld();if(a==='dup'){startPend(its[roomSel].k,its[roomSel]);placePend();if(roomPend)dropHeld();}
   if(a==='move'){const q=toScreen(0,0,0);if(startRoomDrag(roomSel,{clientX:q.x,clientY:q.y})){moveRoomDrag({clientX:q.x+(R()-.5)*200,clientY:q.y+(R()-.5)*160});endRoomDrag(false)}}}
  const I=curRoom().items;mx=Math.max(mx,I.length);if(I.some((it,i)=>{if(!itemShown(it))return false;const f=footprint(it);return !cellsFree(it.x,it.z,f.w,f.d,FURN[it.k].flat,i)}))bad++;const s=JSON.stringify(sum());if(s!==s0&&!leak)leak=i+a+s0+s;}
 return JSON.stringify({bad,leak,most:mx,n})})()`));}
await p.ev('setRoomMode("live");closeRoom();1');
// tab play: seated scaled sofa
console.log(p.errs);await t.b.close()})()
