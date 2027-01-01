const T=require('./two.js'),W=require('./town.js');(async()=>{const d=process.argv[2],ks=process.argv[3];const t=await T.open([d,d]);const p=t.mir;p.on('console',m=>{if(/error|shader|warn/i.test(m.type()+m.text()))console.log('C',m.text().slice(0,300))});await p.setViewportSize({width:760,height:420});await p.goto('http://game.test/');await p.ready();
await p.evaluate(()=>localStorage.setItem('nancho-notes-seen','x'));await p.ev('try{localStorage.setItem(NOTES_KEY,GAME_VERSION)}catch(e){};1');await p.evaluate(()=>{document.querySelectorAll('#upnotes').forEach(e=>e.remove());});await p.ev(W.town);
await p.ev('ex.ores={coal:3,iron:2,copper:4,crystal:1,clay:2};ex.minDex={};minBook();MIN_EXTRA.forEach(k=>ex.minDex[k]="2027-01-01");1');
const L=JSON.parse(await p.ev('JSON.stringify(MINERALS.map(m=>m.k))'));
for(const k of L){ if(ks&&!ks.split(',').includes(k)) continue; await p.ev(`openMineral('${k}');1`);await p.waitForTimeout(2200);await p.screenshot({path:`mi_${k}.png`}); }
if(!ks){ await p.ev('closeMineral();1'); await p.setViewportSize({width:390,height:760}); await p.ev(`openMineral('garnet');1`);await p.waitForTimeout(1800);await p.screenshot({path:'mi_port.png'});await p.ev('closeMineral();delete ex.minDex.calcite;delete ex.minDex.fluorite;1');
await p.ev(`(()=>{const C=Math.floor(GRID/2);createTile(C+1,C,'cave');openCaveInside(tileAt(C+1,C));return 1})()`);await p.waitForTimeout(3500);await p.screenshot({path:'mi_cave.png'});
await p.ev(`openMineral('calcite');1`);await p.waitForTimeout(1500);await p.screenshot({path:'mi_unk.png'});
await p.ev(`(()=>{closeMineral();closeCaveInside();openJournal('friends');return 1})()`).catch(e=>console.log(e.message.slice(0,200)));await p.waitForTimeout(2500);await p.evaluate(()=>{const e=document.querySelector('.minalbum');e&&e.scrollIntoView({block:'center'})});await p.waitForTimeout(1500);await p.screenshot({path:'mi_book.png'}); }
console.log(p.errs);await t.b.close()})()
