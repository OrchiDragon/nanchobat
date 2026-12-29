const T=require('./two.js'),W=require('./town.js'); (async()=>{ const t=await T.open([process.argv[2],process.argv[2]]); const p=t.mir; await p.setViewportSize({width:390,height:760}); await p.goto('http://game.test/'); await p.ready(); const c=await p.ev(W.town); await p.evaluate(()=>document.querySelectorAll('#upnotes').forEach(e=>e.remove()));
 const st=()=>p.ev(`JSON.stringify([res.wood,curBox()&&curBox().wood])`);
 await p.ev(`(()=>{ boxesTidy(); res.wood=24; res.stone=9; openStash(${c}-2,${c}-3); curBox().wood=5; curBox().fish=1; syncStashTotal(); renderStash(); return 1})()`); await p.waitForTimeout(400);
 const row=n=>p.locator('#stash .stash-row').nth(n); console.log('처음',await st());
 await row(0).getByText('넣기').tap(); await p.locator('#stash-num').fill('7'); await p.waitForTimeout(200); await p.screenshot({path:'box.png'}); await p.locator('.stash-go').tap(); console.log('7개 넣은 뒤',await st());
 await row(0).getByText('꺼내기').tap(); await p.locator('.stash-pick .quick').getByText('1개',{exact:true}).tap(); await p.locator('.stash-pick .step').nth(1).tap(); await p.locator('.stash-pick .step').nth(1).tap(); console.log('버튼 글자',await p.locator('.stash-go').textContent()); await p.locator('.stash-go').tap(); console.log('3개 꺼낸 뒤',await st());
 await row(0).getByText('넣기').tap(); await p.locator('#stash-num').fill('999'); await p.locator('.stash-go').tap(); console.log('999개 넣기(가진 만큼만)',await st());
 await row(0).getByText('꺼내기').tap(); await p.ev(`(()=>{ curBox().wood=2; return 1})()`); await p.locator('.stash-pick .quick').getByText('전부').tap(); await p.locator('.stash-go').tap(); console.log('여는 사이 상대가 꺼내 2개만 남았을 때',await st());
 await p.setViewportSize({width:760,height:360}); await row(0).getByText('넣기').tap().catch(e=>console.log(e.message.slice(0,80))); await p.waitForTimeout(300); await p.screenshot({path:'box2.png'});
 console.log('errs',p.errs); await t.b.close(); })()
