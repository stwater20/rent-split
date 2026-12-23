const test=require('node:test'),a=require('node:assert/strict'),E=require('../engine.js');
const sum=E.sum;
let seed=20261223;const rnd=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return Math.floor(seed/4294967296*n)};
function bids(n,R,spiky){
  if(spiky&&rnd(3)===0){const v=Array(n).fill(0);v[rnd(n)]=R;return v}
  const cuts=Array.from({length:n-1},()=>rnd(R+1)).sort((x,y)=>x-y);
  return [...cuts,R].map((c,i)=>c-(i?cuts[i-1]:0));
}
const perms=n=>n===1?[[0]]:perms(n-1).flatMap(p=>Array.from({length:n},(_,i)=>[...p.slice(0,i),n-1,...p.slice(i)]));
const near=(x,y,m)=>a.ok(Math.abs(x-y)<1e-5,`${m||''} ${x} vs ${y}`);
const least=(v,room,p)=>Math.min(...room.map((r,i)=>v[i][r]-p[r]));

// 不使用引擎的推導：窮舉所有分配與以 1/n 元為格點的房租，找出無羨慕且最差者最好的結果。
function brute(v,R){
  const n=v.length,out={any:-Infinity,plain:-Infinity};
  for(const room of perms(n)){
    const p=Array(n);
    const go=(k,left)=>{
      if(k===n-1){
        p[k]=left/n;
        if(Math.max(...E.envies(v,room,p))>1e-9)return;
        const u=least(v,room,p);out.any=Math.max(out.any,u);if(Math.min(...p)>=-1e-9)out.plain=Math.max(out.plain,u);
        return;
      }
      for(let x=-R*n;x<=2*R*n;x++){p[k]=x/n;go(k+1,left-x)}
    };
    go(0,R*n);
  }
  return out;
}

test('分配取總出價最高的組合，並與窮舉一致',()=>{
  for(let k=0;k<400;k++){
    const n=2+rnd(5),R=1+rnd(60),v=Array.from({length:n},()=>bids(n,R,true)),s=E.assign(v);
    const totals=perms(n).map(p=>sum(p.map((r,i)=>v[i][r]))),top=Math.max(...totals);
    a.equal(s.total,top);a.equal(sum(s.room.map((r,i)=>v[i][r])),top);a.equal(new Set(s.room).size,n);a.equal(s.ways,totals.filter(t=>t===top).length);
  }
});
test('隨機案例：沒有人羨慕、總和相符、不超過自己的出價',()=>{
  let negatives=0;
  for(let k=0;k<3000;k++){
    const n=2+rnd(7),R=1000+rnd(60000),v=Array.from({length:n},()=>bids(n,R,k%2)),s=E.solve(v,R,1);
    near(sum(s.exact),R);a.ok(Math.max(...E.envies(v,s.room,s.exact))<1e-5);
    s.room.forEach((r,i)=>a.ok(s.exact[r]<=v[i][r]+1e-5));
    if(s.negative)negatives++;else a.ok(Math.min(...s.exact)>=-1e-6);
    a.equal(sum(s.price),R);a.ok(s.price.every(Number.isInteger));a.ok(s.maxEnvy<=1);
    if(!s.negative)a.ok(Math.min(...s.price)>=0);
    if(s.maxEnvy===0)a.equal(s.overpay,0);
  }
  a.ok(negatives>0,'樣本要包含負房租的情況');
});
test('與獨立窮舉比較：最不划算的人已經盡量划算',()=>{
  const cases=[...Array(60)].map(()=>[2,1+rnd(8)]).concat([...Array(50)].map(()=>[3,1+rnd(5)]),[...Array(4)].map(()=>[4,1+rnd(2)]));
  for(const [n,R] of cases){
    const v=Array.from({length:n},()=>bids(n,R,true)),s=E.solve(v,R,1),b=brute(v,R);
    if(s.negative){a.equal(b.plain,-Infinity,JSON.stringify(v));near(least(v,s.room,s.exact),b.any,JSON.stringify(v))}
    else near(least(v,s.room,s.exact),b.plain,JSON.stringify(v));
  }
});
test('手算案例：兩人兩房',()=>{
  // 甲 (7000,3000)、乙 (5500,4500)：甲住第一間；兩人的划算程度相同時房租為 6250 與 3750。
  const s=E.solve([[7000,3000],[5500,4500]],10000);
  a.deepEqual(s.room,[0,1]);a.deepEqual(s.price,[6250,3750]);a.deepEqual(s.envy,[0,0]);
});
test('出價完全相同時照出價收，任何人換房都一樣',()=>{
  const v=Array(3).fill([5000,3000,1000]),s=E.solve(v,9000);
  a.deepEqual(s.price,[5000,3000,1000]);a.deepEqual(s.room,[0,1,2]);a.equal(s.ways,6);a.equal(s.maxEnvy,0);
  a.deepEqual(E.solve(v,9000),s);
});
test('都想要同一間，其他房間可以是零元',()=>{
  const s=E.solve([[900,0,0],[900,0,0],[900,0,0]],900);
  a.deepEqual(s.price,[900,0,0]);a.equal(s.negative,false);
});
test('可以避免負房租時就避免',()=>{
  const s=E.solve([[900,0,0],[0,900,0],[450,450,0]],900);
  a.equal(s.negative,false);a.deepEqual(s.price,[450,450,0]);a.equal(s.maxEnvy,0);
});
test('兩組人各搶一間時，沒有負房租就無法不羨慕',()=>{
  const R=12000,s=E.solve([[R,0,0,0],[R,0,0,0],[0,R,0,0],[0,R,0,0]],R);
  a.equal(s.negative,true);a.equal(sum(s.price),R);a.equal(s.maxEnvy,0);a.deepEqual(s.price,[9000,9000,-3000,-3000]);
});
test('取整：總和不變，零頭只在一間，選羨慕最小的取法',()=>{
  for(let k=0;k<300;k++){
    const n=2+rnd(5),R=5000+rnd(50000),v=Array.from({length:n},()=>bids(n,R,false));
    for(const unit of [10,50,100]){
      const s=E.solve(v,R,unit);a.equal(sum(s.price),R);
      a.ok(s.price.filter(x=>x%unit).length<=(R%unit?1:0));
      s.price.forEach((x,r)=>a.ok(Math.abs(x-s.exact[r])<=unit+1e-5));a.ok(s.maxEnvy<2*unit);
    }
  }
  const s=E.solve([[5005,4998],[5000,5003]],10003,100);
  a.equal(sum(s.price),10003);a.equal(s.price.filter(x=>x%100).length,1);a.equal(s.maxEnvy,Math.max(...s.envy));
});
test('八個人在一秒內算完',()=>{
  const v=Array.from({length:8},()=>bids(8,88001,false)),t=performance.now(),s=E.solve(v,88001,100);
  a.ok(performance.now()-t<1000);a.equal(sum(s.price),88001);
});
test('均分比較列出想換的房間',()=>{
  a.deepEqual(E.equalSplit([[7000,3000],[5500,4500]],[0,1]),[[],[{room:0,gap:1000}]]);
});
test('補平差額與按比例換算',()=>{
  a.deepEqual(E.balance([0,0,0],100),[34,33,33]);a.deepEqual(E.balance([100,5,0],60),[60,0,0]);a.deepEqual(E.balance([10,20,30],60),[10,20,30]);
  for(let k=0;k<500;k++){const n=2+rnd(7),R=1+rnd(50000),v=Array.from({length:n},()=>rnd(20000));for(const f of [E.balance,E.rescale]){const o=f(v,R);a.equal(sum(o),R);a.ok(o.every(x=>Number.isInteger(x)&&x>=0))}}
});
test('不合規的輸入會被拒絕',()=>{
  a.throws(()=>E.solve([[1,2],[3,1]],4));a.throws(()=>E.solve([[5]],5));a.throws(()=>E.solve([[-1,5],[2,2]],4));a.throws(()=>E.solve([[1.5,2.5],[2,2]],4));
});
test('邀請與回覆連結可還原，內容有上限',()=>{
  const state=E.readState({v:1,id:'abc123xy',rent:24000,unit:10,rooms:[{name:'主臥 <b>',tags:['bath','window'],size:8.25,note:'有冷氣'},{name:'次臥\u202e\n',tags:['nope'],size:-3}],people:[{key:'k11111',name:'小安',bids:[1,2],done:false},{key:'k22222',name:'阿哲'}]});
  a.equal(state.rooms[1].name,'次臥');a.deepEqual(state.rooms[1].tags,[]);a.equal(state.rooms[0].size,8.3);
  const link='https://rent-split.sectools.tw/#'+E.invite(state,state.people[1]),box=E.find(link).data;
  a.deepEqual(box.rooms,state.rooms);a.equal(box.name,'阿哲');a.ok(!JSON.stringify(box).includes('小安'));a.ok(!JSON.stringify(box).includes('bids'));
  const back=E.find('#'+E.reply(box,[14000,10000]));a.equal(back.kind,'reply');a.deepEqual(E.matchReply(state,back.data),{person:1});
  a.deepEqual(E.matchReply({...state,rent:25000},back.data),{error:'stale'});a.deepEqual(E.matchReply({...state,id:'zzz123xy'},back.data),{error:'other'});
  a.deepEqual(E.matchReply({...state,people:[state.people[0]]},back.data),{error:'gone'});
  const wrong=E.find('#'+E.reply(box,[1,1]));a.deepEqual(E.matchReply(state,wrong.data),{error:'stale'});
  for(const bad of ['r=','i=@@@@','r=AAAAAAAAAAAA','i='+'A'.repeat(7000),'x=abcdefghij','javascript:alert(1)',''])a.ok(!E.find('#'+bad)?.data);
});
test('存檔內容損壞時不採用',()=>{
  a.equal(E.readState(null),null);a.equal(E.readState({v:1,id:'abc123',rooms:[{}],people:[{}]}),null);
  const s=E.readState({v:1,id:'abc123',rent:'x',rooms:[{},{}],people:[{bids:[1,'2'],done:true},{bids:[1,2],done:true}]});
  a.equal(s.rent,0);a.equal(s.people[0].done,false);a.equal(s.people[1].done,true);
});
