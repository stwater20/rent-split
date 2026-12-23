const {chromium}=require('playwright'),a=require('node:assert/strict');
const HOME=process.env.TEST_URL||'http://127.0.0.1:8080/',KEY='rent-split:v1';
(async()=>{const b=await chromium.launch({channel:process.env.PW_CHANNEL||undefined});try{
const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',locale:'zh-TW'}),errs=[];
c.on('page',p=>{p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.setDefaultTimeout(6000)});
await c.grantPermissions(['clipboard-read','clipboard-write']);
const p=await c.newPage(),text=s=>p.innerText(s).then(x=>x.replace(/\u00a0/g,' ')),saved=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
await p.goto(HOME);

// 範例：一打開就看得到結果，四間加起來等於總房租。
a.equal(await text('#verdict'),'沒有人想換房');a.match(await text('#sample'),/虛構範例/);
const paid=async()=>(await p.locator('.pay td:nth-child(3)').allInnerTexts()).map(x=>Number(x.replace(/[^\d-]/g,'')));
a.deepEqual(await paid(),[14400,11900,8400,7300]);
a.equal(await p.locator('.matrix .mine').count(),4);
for(const row of await p.locator('.matrix tbody tr').all()){
  const all=(await row.locator('td b').allInnerTexts()).map(x=>Number(x.replace(/[,+]/g,''))),mine=Number((await row.locator('.mine b').innerText()).replace(/[,+]/g,''));
  a.equal(mine,Math.max(...all));
}
await p.click('#copy');const copied=await p.evaluate(()=>navigator.clipboard.readText());a.match(copied,/阿哲：主臥，NT\$\s14,400/);a.ok(!copied.includes('16,000'));
await p.selectOption('#unit','1');a.deepEqual(await paid(),[14375,11875,8375,7375]);

// 自己的資料：沒填總房租不能出價，名字裡的標籤只是文字。
await p.click('#start');a.equal(await text('#verdict'),'先填總房租');await p.click('#pass');a.match(await text('#toast'),/總房租/);
await p.fill('#rent','24,000');await p.selectOption('#unit','1');
await p.locator('#people input').nth(0).fill('<img src=x onerror=alert(1)>');await p.locator('#people input').nth(1).fill('Mia');await p.locator('#people input').nth(2).fill('阿宏');
a.equal(await p.locator('#home img').count(),0);a.match(await text('#bids'),/<img src=x/);
await p.locator('#rooms summary').first().click();await p.locator('#rooms details').first().getByLabel('名稱').fill('大房間');await p.locator('#rooms details').first().getByLabel('坪數').fill('8.5');await p.click('#rooms details:first-child [aria-pressed]:has-text("套房")');
a.match(await text('#rooms details:first-child summary'),/大房間[\s\S]*8.5 坪、套房/);
await p.locator('#people input').nth(0).fill('小夏');

// 傳手機：上一位的數字不會留在交接畫面，差額不為零不能完成。
await p.click('#pass');a.match(await text('#box'),/小夏/);await p.click('.coverBody .tagButton');
const bid=async(where,values)=>{for(const [i,x] of values.entries())await where.locator('.bid .money input').nth(i).fill(String(x))};
await bid(p,[9500,8500,5000]);await p.click('.bidForm [type=submit]');a.match(await text('.problem'),/剛好等於總房租/);a.match(await text('.left'),/還差 NT\$ 1,000/);
await p.locator('.bid .money input').nth(2).fill('6000');a.equal(await text('.left'),'剛好分完');await p.click('.bidForm [type=submit]');
a.match(await text('#box'),/Mia/);a.ok(!(await p.innerHTML('#box')).includes('9,500'));a.ok(!(await text('#bids')).includes('9,500'));
await p.click('.coverBody .ghost');a.equal((await saved()).people[0].done,true);a.match(await text('#verdict'),/1 \/ 3/);

// 邀請連結：不含別人的出價；回覆在新分頁打開後，原分頁也會更新。
await p.click('#bids li:nth-child(2) .text');const link=await p.inputValue('.link');await p.click('#close');
const inside=Buffer.from(link.split('#i=')[1],'base64url').toString();a.match(inside,/Mia/);a.ok(!/9500|小夏|阿宏/.test(inside));
const other=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),g=await other.newPage();g.on('pageerror',e=>errs.push(e.message));
await g.goto(link);a.equal(new URL(g.url()).hash,'');a.match(await g.innerText('#guest'),/Mia，每間最多願意付多少/);a.equal(await g.isVisible('#home'),false);
await g.reload();a.match(await g.innerText('#guest'),/Mia/);
await bid(g,[10500,7500,0]);await g.click('#guest .settleRow button');a.equal(await g.innerText('.left'),'剛好分完');
await bid(g,[10500,7500,6000]);await g.click('#guest [type=submit]');const answer=await g.inputValue('.link');
a.equal(await g.evaluate(k=>localStorage.getItem(k),KEY),null);
await g.goto(answer);a.match(await g.innerText('#box'),/沒有對應的分租圖/);await other.close();
const tab=await c.newPage();await tab.goto(answer);a.equal(new URL(tab.url()).hash,'');a.match(await tab.innerText('#box'),/收到 Mia 的出價/);await tab.click('#box .primary');
a.match(await tab.innerText('#verdict'),/2 \/ 3/);await tab.close();
await p.waitForFunction(()=>document.querySelector('#verdict').textContent.startsWith('2 / 3'));

// 貼上回覆：亂碼與過期連結都會說明原因。
await p.click('#paste');await p.fill('#replyText','隨便一段文字');await p.click('#box .primary');a.match(await text('.problem'),/截斷/);
await p.fill('#replyText',link);await p.click('#box .primary');a.match(await text('.problem'),/邀請連結/);await p.click('#close');
await p.click('#bids li:nth-child(3) button');await bid(p,[8000,8500,7500]);await p.click('.bidForm [type=submit]');
a.equal(await text('#verdict'),'沒有人想換房');a.deepEqual(await paid(),[7667,9667,6666]);a.match(await text('#answer'),/2 組/);
a.equal(await p.locator('.matrix').count(),0);await p.click('.gate button');a.equal(await p.locator('.matrix .mine').count(),3);
await p.reload();a.deepEqual(await paid(),[7667,9667,6666]);

// 改房租：舊回覆失效，按比例換算後恢復結果。
await p.fill('#rent','27000');a.match(await text('#fix'),/3 組/);await p.click('#paste');await p.fill('#replyText',answer);await p.click('#box .primary');a.match(await text('.problem'),/改過了/);await p.click('#close');
await p.click('#fix button');a.equal((await paid()).reduce((x,y)=>x+y),27000);

// 增減房間、負房租與清除。
await p.click('#more');a.match(await text('#verdict'),/0 \/ 4/);await p.click('#less');await p.locator('#box select').nth(0).selectOption('3');await p.locator('#box select').nth(1).selectOption('0');await p.click('#box .primary');
a.equal((await saved()).people.length,3);a.ok(!(await text('#bids')).includes('小夏'));
await p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k)),R=12000;s.rent=R;s.unit=1;s.rooms=[...s.rooms,s.rooms[0]].map((r,i)=>({...r,name:'房'+i}));s.people=[[R,0,0,0],[R,0,0,0],[0,R,0,0],[0,R,0,0]].map((bids,i)=>({key:'person'+i,name:'人'+i,bids,done:true}));localStorage.setItem(k,JSON.stringify(s))},KEY);
await p.reload();a.equal(await text('#verdict'),'出現負房租');a.match(await text('.notice'),/房2、房3/);a.deepEqual(await paid(),[9000,-3000,9000,-3000]);
await p.click('#data');await p.click('#box .danger');a.equal(await text('#verdict'),'先填總房租');a.equal((await saved())?.rent??0,0);
await p.evaluate(k=>localStorage.setItem(k,'{壞掉'),KEY);await p.reload();a.match(await text('#sample'),/虛構範例/);
await p.goto(HOME+'#r=AAAAAAAAAAAA');a.match(await text('#box'),/連結讀不出來/);
a.deepEqual(errs,[]);console.log('journey ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
