const T=require('./two.js'),W=require('./town.js'),fs=require('fs'); const dir=process.argv[2], n=+process.argv[3]||300;
(async()=>{ const t=await T.open([dir,dir]); const p=t.mir; await p.setViewportSize({width:760,height:420}); await p.goto('http://game.test/'); await p.ready(); console.log('ver',await p.ev('GAME_VERSION')); await p.ev(W.town); await p.waitForTimeout(500);
 await p.ev('window.__raf=window.requestAnimationFrame; window.requestAnimationFrame=()=>0; 1'); if(process.argv[4]) await p.ev('renderer.render(scene,camera)');
 const o=JSON.parse(await p.ev(W.run+'('+n+')')); fs.writeFileSync('walk_'+dir.replace(/\W/g,'')+'.json',JSON.stringify(o)); await t.b.close();
 const pc=(a,b)=>(100*a/Math.max(1,b)).toFixed(1)+'%'; const mv=o.filter(q=>q.moved), S=o.filter(q=>q.seen), av=(L,k)=>(L.reduce((s,q)=>s+q[k],0)/Math.max(1,L.length)).toFixed(3);
 console.log('taps',o.length,'moved',mv.length,'on objects',S.length);
 console.log('object tap ends beside it', pc(S.filter(q=>q.tg<2.6||(q.want==='house'&&q.tg<2.6)).length,S.length)); const by={}; S.forEach(q=>{ (by[q.want]=by[q.want]||[0,0])[1]++; if(q.tg<2.6) by[q.want][0]++; }); console.log(JSON.stringify(by));
 const G=o.filter(q=>!q.seen&&q.want==='grass'&&!q.solid); console.log('grass taps',G.length,'end within 0.6', pc(G.filter(q=>q.off<.6).length,G.length),'mean off',av(G,'off'));
 console.log('hang(never stops)',pc(mv.filter(q=>q.hang).length,mv.length),'stuck>0.5s',pc(mv.filter(q=>q.stuck>.5).length,mv.length));
 console.log('sideways walking s/walk',av(mv,'moon'),'sharp jerks/walk',av(mv,'kin'),'turning rad/walk',av(mv,'turn'),'length',av(mv,'len'),'time',av(mv.filter(q=>!q.hang),'t'));
 const F=o.filter(q=>q.face!=null&&q.tg<2.6); console.log('faces it at the end (<35deg)',pc(F.filter(q=>q.face<.6).length,F.length)); const pl=o.map(q=>q.plan).sort((a,b)=>a-b); console.log('tap cost ms median',pl[pl.length>>1].toFixed(1),'max',pl.at(-1).toFixed(1)); console.log('blocked/no move', o.filter(q=>!q.moved&&!q.act&&q.want==='grass').length, 'tilt sample'); console.log('worst',JSON.stringify(mv.filter(q=>q.stuck>.5||q.hang).slice(0,5))); console.log('errs',p.errs.slice(0,4)); })()
