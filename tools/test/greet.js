// walk up to strolling cats, pet / feed / play, and see whether they stay and look at you
const T=require('./two.js'),W=require('./town.js'); const dir=process.argv[2], n=+process.argv[3]||60;
(async()=>{ const t=await T.open([dir,dir]); const p=t.mir; await p.goto('http://game.test/'); await p.ready(); await p.ev(W.town); await p.waitForTimeout(300); await p.ev('window.requestAnimationFrame=()=>0;1');
 console.log(dir, await p.ev('GAME_VERSION'), await p.ev(`(()=>{ let S=4242; const mr=Math.random; Math.random=()=>{ S=(S*1103515245+12345)&0x7fffffff; return S/0x7fffffff; }; const C=Math.floor(GRID/2), dt=1/30; rainOn=false; ex.cq=null; orders.length=0; catWarmSpots=()=>[]; const sh=shelterSpotFor; shelterSpotFor=()=>null;
  ANIMAL_DEFS.filter(d=>d.key==='cat').forEach(d=>{ if(!animals.some(a=>a.def.name===d.name)) spawnAnimal(d,C,C); }); const cats=animals.filter(a=>a.def.key==='cat'); const open=[]; for(let y=C-6;y<=C+6;y++) for(let x=C-6;x<=C+6;x++){ const q=tileAt(x,y); if(q&&q.type==='grass'&&!solidOf(q)) open.push([x,y]); }
  let opened=null; const oc=openAnimalCard; openAnimalCard=a=>{ opened=a; };
  const ang=(a)=>{ const h=headingFor(playerState.pos.x-a.pos.x,playerState.pos.z-a.pos.z); return Math.abs(Math.atan2(Math.sin(h-a.mesh.rotation.y),Math.cos(h-a.mesh.rotation.y)))*57.3; };
  const dist=a=>Math.hypot(playerState.pos.x-a.pos.x,playerState.pos.z-a.pos.z); const out={};
  for(const act of ['쓰다듬기','먹이','깃털']){ const R={만남시도:0,만남:0,끝까지_곁에:0,떠난거리:0,바라봄1초:0,바라봄2초:0,수첩5초뒤_아직곁:0}; let tries=0;
   while(R.만남시도<${n}&&tries++<${n}*6){ const a=cats[R.만남시도%cats.length]; animals.forEach(b=>{ b.onsenJob=b.farmJob=b.parkJob=b.warmPath=b.stroll=b.via=b.faceAt=null; b.heed=null; b.playT=0; b.dancing=false; const s=open[(Math.random()*open.length)|0],w=tileToWorld(s[0],s[1]); b.pos.set(w.x,0,w.z); b.gx=s[0]; b.gy=s[1]; b.target=b.pos.clone(); b.vel=0; b.nextMove=1+Math.random()*4; b.befriended=(R.만남시도%2===0); b.friendship=20; if(b.prof){ b.prof.petAt=0; b.prof.playAt=0; b.prof.bf=b.befriended; b.prof.fr=20; b.prof.bond=20; } });
    const s=open[(Math.random()*open.length)|0],w=tileToWorld(s[0],s[1]); playerState.pos.set(w.x,0,w.z); playerState.target=null; playerState.path=[]; playerState.goal=null; pendingAction=null; opened=null; res.food=res.fish=20; Object.keys(dishes).forEach(k=>dishes[k]=0);
    if(!startStroll(a)) continue; if(a.stroll.s.k==='you'){ a.stroll=null; continue; } for(let k=0;k<15;k++) stepAnimals(dt);
    if(!a.stroll||dist(a)<INTERACT_DIST) continue; R.만남시도++; let fed=false; const fr0=a.friendship+(a.prof?a.prof.bond:0);
    walkTo(findApproachTile(a.gx,a.gy),(act==='먹이'?'feed:':'look:')+a.id,{gx:a.gx,gy:a.gy});
    for(let k=0;k<30*20&&playerState.target;k++){ stepPlayer(dt); stepAnimals(dt); }
    fed=a.friendship+(a.prof?a.prof.bond:0)>fr0; const met=act==='먹이'?fed:opened===a&&dist(a)<INTERACT_DIST+.4; if(!met) continue; R.만남++;
    if(act!=='먹이'){ // reading the card for five seconds
      for(let k=0;k<150;k++){ stepPlayer(dt); stepAnimals(dt); } if(dist(a)<INTERACT_DIST+.4) R.수첩5초뒤_아직곁++; else continue;
      if(act==='쓰다듬기') petAnimal(a); else playFeather(a); }
    const x0=a.pos.x,z0=a.pos.z; for(let k=0;k<30;k++){ stepPlayer(dt); stepAnimals(dt); } if(ang(a)<40) R.바라봄1초++; for(let k=0;k<30;k++){ stepPlayer(dt); stepAnimals(dt); } if(ang(a)<40) R.바라봄2초++; for(let k=0;k<30;k++){ stepPlayer(dt); stepAnimals(dt); }
    const m=Math.hypot(a.pos.x-x0,a.pos.z-z0); R.떠난거리+=m; if(m<.25) R.끝까지_곁에++; R.한=(R.한||0)+1; }
   R.떠난거리=+(R.떠난거리/Math.max(1,R.한)).toFixed(2); out[act]=R; }
  Math.random=mr; return JSON.stringify(out,null,1); })()`), p.errs.slice(0,3)); await t.b.close(); })().catch(e=>{console.log('ERR',e.message.slice(0,900));process.exit(1)})
