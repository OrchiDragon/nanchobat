// a crowded village, the same every time; run in the page
exports.town=`(()=>{ level=18; const C=Math.floor(GRID/2); const set=(x,y,t,v)=>createTile(x,y,t,v);
 for(let y=C-9;y<=C+9;y++) for(let x=C-9;x<=C+9;x++) if(tileAt(x,y)) set(x,y,'grass');
 houses.length=0; const H=(x,y,w,d,l)=>{ const h={id:'h'+x+'_'+y,gx:x,gy:y,lvl:l,fp:{ox:x,oy:y,w,d}}; houses.push(h); set(x,y,'house'); for(let j=0;j<d;j++) for(let i=0;i<w;i++) if(i||j){ set(x+i,y+j,'housepart'); tileAt(x+i,y+j).owner=h.id; } };
 H(C-5,C-5,2,2,3); H(C+2,C-6,3,2,4); H(C-7,C+3,2,1,1);
 [[C-2,C-3],[C-1,C-3],[C+6,C+1]].forEach(([x,y])=>{ set(x,y,'storage'); tileAt(x,y).built=true; });
 [[C+1,C-2,'well'],[C-3,C,'campfire'],[C+4,C+3,'well']].forEach(([x,y,t])=>{ set(x,y,t); tileAt(x,y).built=true; });
 [[C+3,C],[C+4,C],[C-6,C]].forEach(([x,y],i)=>{ set(x,y,'farm'); const f=tileAt(x,y); f.farm=Object.assign(f.farm||{},{c:null,g:0,w:0,last:Date.now(),dead:false,dry:0,made:Date.now()}); if(i<2) f.farm.gh=2; redrawFarm(f); });
 [[C-8,C-2],[C-7,C-2],[C-8,C-7],[C-3,C-7],[C,C-7],[C,C-5],[C+7,C-3],[C+7,C-2],[C+6,C-2],[C+8,C+4],[C+2,C+6],[C-1,C+5],[C-2,C+6],[C-4,C+5],[C-5,C+7],[C+6,C+6],[C-1,C+2],[C+1,C+3]].forEach(([x,y])=>set(x,y,'forest'));
 [[C-4,C-2],[C+2,C+1],[C-2,C+4],[C+5,C-1],[C+7,C+2],[C-6,C-1]].forEach(([x,y])=>set(x,y,'bush'));
 [[C-5,C+1],[C+5,C+5],[C+1,C+5],[C-8,C+1]].forEach(([x,y])=>set(x,y,'rock'));
 [[C+4,C+7],[C+5,C+7],[C+4,C+8],[C+5,C+8],[C-4,C+2],[C-3,C+2]].forEach(([x,y])=>set(x,y,'water'));
 for(let y=C-8;y<=C+8;y++) for(let x=C-8;x<=C+8;x++){ const t=tileAt(x,y), h=((x*73856093)^(y*19349663))>>>0; if(t&&t.type==='grass'&&!(x===C&&y===C)&&h%5===0) set(x,y,['forest','forest','rock','bush','forest'][(h>>5)%5]); }
 ex.deco={}; [[C+1,C-3],[C+2,C-3],[C+3,C-3],[C+4,C-3],[C-6,C+5],[C-7,C+5],[C-8,C+5]].forEach(([x,y])=>ex.deco[decoIdx(x,y)]='fence');
 try{settleTerrain()}catch(e){}; try{refreshDeco&&refreshDeco()}catch(e){}; try{stepDeco(1)}catch(e){} return C })()`;
// walk one tap to its end and describe it
exports.run=`((taps)=>{ const C=Math.floor(GRID/2), out=[]; let S=1234567; const rnd=()=>{ S=(S*1103515245+12345)&0x7fffffff; return S/0x7fffffff; };
 const stepRest=['stepGather','stepWild','stepRiver','stepCompass','stepDeco'];
 const shut=()=>{ try{closeStash()}catch(e){} try{ if(roomOpen) closeRoom() }catch(e){} try{ if(_panelOff) _panelOff() }catch(e){} try{closeCloset()}catch(e){} fishing=null; pendingAction=null; try{ document.getElementById('build-sheet')&&closeBuildSheet() }catch(e){} };
 animals.forEach(a=>{ a.mesh.visible=false; a.pos.set(900,0,900); a.mesh.position.set(900,0,900); }); player.visible=true;
 const start=()=>{ for(let k=0;k<200;k++){ const x=C-7+Math.floor(rnd()*15), y=C-7+Math.floor(rnd()*15), t=tileAt(x,y); if(t&&t.type==='grass'&&!solidOf(t)) return tileToWorld(x,y); } };
 const W=innerWidth,H=innerHeight; const dt=1/30;
 for(let n=0;n<taps;n++){ shut(); const p0=start(); playerState.pos.set(p0.x,0,p0.z); playerState.target=null; playerState.path=[]; playerState.vel=0; player.rotation.y=rnd()*6.28; if(playerState.faceTo) playerState.faceTo=null;
  player.position.set(p0.x,player.position.y,p0.z); camTarget.set(p0.x,camTarget.y,p0.z); camYaw=rnd()*6.28; tiltBy(-9); tiltBy(rnd()*1.0); zoomBy(.01); zoomBy(1.2+rnd()*1.6); for(let q=0;q<6;q++) try{easeCamera(1)}catch(e){} updateCamera(); camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
  const X=W*(.1+.8*rnd()), Y=H*(.2+.6*rnd()); 
  // what is really under the finger: the first thing drawn there
  ndcFromEvent({clientX:X,clientY:Y}); raycaster.setFromCamera(pointerNdc,camera); const gh=raycaster.intersectObjects(groundGroup.children,false)[0]; if(!gh){ n--; if(rnd()<0) break; continue; }
  let seen=null, sd=gh.distance; for(let y=0;y<GRID;y++) for(let x=0;x<GRID;x++){ const t=tiles[y][x]; if(!t.decor||t.type==='water'||t.type==='grass'||t.type==='farm'&&!t.farm.gh) continue; const h=raycaster.intersectObject(t.decor,true).filter(q=>q.object.visible)[0]; if(h&&h.distance<sd){ sd=h.distance; seen=t; } }
  if(raycaster.intersectObjects([player,companion],true).length) { continue; }
  const g=gh.object.userData; let want=seen||tiles[g.gy][g.gx]; const T0=performance.now();
  handleTap({clientX:X,clientY:Y}); const plan=performance.now()-T0; const act=pendingAction?pendingAction.action:null; const pa=pendingAction?[pendingAction.targetGx,pendingAction.targetGy]:null; const gt=gatherTarget?[gatherTarget.gx,gatherTarget.gy]:null;
  const moved=!!playerState.target; let len=0,t=0,slip=0,turnSum=0,stuck=0,lastR=player.rotation.y,moveT=0,moon=0,arr=false,kin=0; let px=playerState.pos.x,pz=playerState.pos.z,lh=null; const x0=px,z0=pz;
  while(playerState.target&&t<30){ stepPlayer(dt); t+=dt; const dx=playerState.pos.x-px,dz=playerState.pos.z-pz,d=Math.hypot(dx,dz); len+=d; if(d<.004&&playerState.target) stuck+=dt; else { moveT+=dt; const h=Math.atan2(dx,dz); let a=Math.abs(Math.atan2(Math.sin(h-player.rotation.y),Math.cos(h-player.rotation.y))); if(a>.7) moon+=dt; if(lh!=null){ const e=Math.abs(Math.atan2(Math.sin(h-lh),Math.cos(h-lh))); if(d/dt>1.0) turnSum+=e; if(e>.35&&d/dt>1.0) kin++; } lh=h; } px=playerState.pos.x; pz=playerState.pos.z; }
  const endT=t; for(let k=0;k<20;k++) stepPlayer(dt);
  // did it end up where the finger pointed?
  const wt=want; const hh=houseOfTile(wt); const tg=(hh?interactDist(hh.gx,hh.gy):playerDistTo(wt.gx,wt.gy)); const wp=seen?null:gh.point; const off=wp?Math.hypot(playerState.pos.x-wp.x,playerState.pos.z-wp.z):null;
  let face=null; if(seen||wt.type!=='grass'){ const c=hh?houseCenter(hh):tileToWorld(wt.gx,wt.gy); const h=Math.atan2(c.x-playerState.pos.x,c.z-playerState.pos.z); face=Math.abs(Math.atan2(Math.sin(h-player.rotation.y),Math.cos(h-player.rotation.y))); }
  out.push({n,want:wt.type,seen:!!seen,act,moved,len,t:endT,stuck,moon,turn:turnSum,kin,tg,off,face,plan,hang:endT>=29.9,air:Math.hypot(playerState.pos.x-x0,playerState.pos.z-z0),solid:!!solidOf(wt),from:[+x0.toFixed(2),+z0.toFixed(2)],to:[wt.gx,wt.gy]}); }
 shut(); return JSON.stringify(out); })`;
