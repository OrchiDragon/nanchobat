// two phones: 난초 opens a cat's card, pets and feeds it; does the cat wait on BOTH screens?
const T=require('./two.js'); const dir=process.argv[2];
(async()=>{ const t=await T.open([dir,dir]); const {mir,nan}=t; await mir.goto('http://game.test/'); await mir.ready(); await mir.ev('tgSync(false)'); await mir.waitForTimeout(1500); await nan.goto('http://game.test/'); await nan.ready(); await nan.waitForTimeout(4000);
 console.log(await mir.ev('GAME_VERSION'), 'me', await mir.ev('myPerson()'), await nan.ev('myPerson()'), 'live', await mir.ev('!!window.__nanchoLive.peerPos()'), await nan.ev('!!window.__nanchoLive.peerPos()'));
 const name=await mir.ev(`(()=>{ rainOn=false; shelterSpotFor=()=>null; ex.cq=null; orders.length=0; const a=animals.find(a=>a.def.key==='cat'); return a.def.name })()`); await nan.ev('rainOn=false;ex.cq=null;1');
 const cat=`animals.find(a=>a.def.name===${JSON.stringify(name)})`; const out=[];
 for(const act of ['card','pet','feed']) for(let n=0;n<4;n++){
  // the cat sets off on a stroll on 미르's phone, 난초 stands beside it
  const at=JSON.parse(await mir.ev(`(()=>{ const a=${cat}; a.heedT=0; a.onsenJob=a.parkJob=a.warmPath=a.farmJob=null; a.stroll=null; for(let i=0;i<40&&!startStroll(a);i++); return JSON.stringify([a.pos.x,a.pos.z,!!a.stroll]) })()`));
  await nan.ev(`(()=>{ const a=${cat}; playerState.pos.set(${at[0]}+1.1,0,${at[1]}); playerState.target=null; player.position.x=${at[0]}+1.1; player.position.z=${at[1]}; a.prof.petAt=0; res.food=res.fish=9; return 1 })()`); await nan.waitForTimeout(700);
  await nan.ev(act==='card'?`openAnimalCard(${cat});1`:act==='pet'?`petAnimal(${cat});1`:`feedAnimal(${cat});1`); await nan.waitForTimeout(3500);
  const q=p=>`(()=>{ const a=${cat}, P=${p}; const h=headingFor(P.x-a.pos.x,P.z-a.pos.z); return JSON.stringify({x:a.pos.x,z:a.pos.z,dist:+Math.hypot(P.x-a.pos.x,P.z-a.pos.z).toFixed(2),deg:Math.round(Math.abs(Math.atan2(Math.sin(h-a.mesh.rotation.y),Math.cos(h-a.mesh.rotation.y)))*57.3)}) })()`;
  const M=JSON.parse(await mir.ev(q('companion.position'))), N=JSON.parse(await nan.ev(q('playerState.pos'))); out.push([act,at[2],M.dist,M.deg+'°',N.dist,N.deg+'°']); await nan.ev('closeJournal();1'); await mir.ev(`${cat}.heedT=0;1`); }
 console.log('행동, 산책중, 미르화면 거리·각도, 난초화면 거리·각도'); out.forEach(o=>console.log(o.join(' '))); console.log('오류',mir.errs.slice(0,3),nan.errs.slice(0,3)); await t.b.close(); })().catch(e=>{console.log('ERR',e.message.slice(0,900));process.exit(1)})
