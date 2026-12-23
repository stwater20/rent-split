// 合租分房的計算與連結格式。沒有畫面相依，瀏覽器與 Node 都能載入。
(function(root,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.RentSplit=api;
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const MIN=2,MAX=8,TOP=9999999,EPS=1e-7;
  const sum=a=>a.reduce((x,y)=>x+y,0);

  // 總出價最高的分配。同分時取編號最小的組合，重算不會換人。
  function assign(values){
    const n=values.length,full=(1<<n)-1,best=new Float64Array(1<<n),ways=new Float64Array(1<<n);
    const count=mask=>{let c=0;while(mask){c+=mask&1;mask>>=1}return c};
    ways[full]=1;
    for(let used=full-1;used>=0;used--){
      const person=count(used);let top=-Infinity,number=0;
      for(let r=0;r<n;r++){
        if(used>>r&1)continue;
        const next=used|1<<r,score=values[person][r]+best[next];
        if(score>top){top=score;number=ways[next]}else if(score===top)number+=ways[next];
      }
      best[used]=top;ways[used]=number;
    }
    const room=[];let used=0;
    for(let i=0;i<n;i++)for(let r=0;r<n;r++){
      if(used>>r&1)continue;
      if(values[i][r]+best[used|1<<r]===best[used]){room.push(r);used|=1<<r;break}
    }
    return {room,total:best[0],ways:ways[0]};
  }

  // 每個人的羨慕程度：換到最喜歡的別間，能比現在多划算多少。
  function envies(values,room,price){
    return values.map((v,i)=>{
      const own=v[room[i]]-price[room[i]];let gap=0;
      for(let r=0;r<v.length;r++)gap=Math.max(gap,v[r]-price[r]-own);
      return gap;
    });
  }

  // 無羨慕房租裡，讓最不划算的那個人盡量划算的一組（maximin）。
  function exactPrices(values,rent,room){
    const n=values.length,own=i=>values[i][room[i]];
    const L=values.map((v,i)=>room.map((r,j)=>i===j?0:v[r]-own(i)));
    for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(L[i][k]+L[k][j]>L[i][j])L[i][j]=L[i][k]+L[k][j];
    const cap=L.map((row,i)=>Math.min(...row.map((d,j)=>own(j)-d)));
    let slack=(sum(cap)-rent)/n,p=cap.map(m=>m-slack),negative=false;
    if(p.some(x=>x<-EPS)){
      const floor=p.map((_,i)=>Math.max(0,...L.map(row=>row[i])));
      if(sum(floor)<=rent){
        slack=Math.min(slack,...cap.map((m,i)=>m-floor[i]));
        const high=cap.map(m=>m-slack),a=sum(floor),b=sum(high),k=b-a>EPS?(rent-a)/(b-a):0;
        p=floor.map((x,i)=>x+k*(high[i]-x));
      }else negative=true;
    }
    const price=Array(n);room.forEach((r,i)=>{price[r]=Math.abs(p[i])<EPS?0:p[i]});
    return {price,negative};
  }

  // 取整到指定單位。房租總和不變，除不盡的零頭集中在一間，並選羨慕最小的取法。
  function roundPrices(values,rent,room,price,unit,negative){
    const n=price.length,rest=((rent%unit)+unit)%unit;let best=null;
    for(let carry=0;carry<(rest?n:1);carry++){
      const extra=price.map((_,r)=>rest&&r===carry?rest:0);
      const low=price.map((p,r)=>extra[r]+unit*Math.floor((p-extra[r])/unit+EPS));
      const ups=Math.round((rent-sum(low))/unit);
      if(ups<0||ups>n)continue;
      for(let mask=0;mask<1<<n;mask++){
        let bits=0;for(let m=mask;m;m>>=1)bits+=m&1;
        if(bits!==ups)continue;
        const q=low.map((x,r)=>x+(mask>>r&1?unit:0));
        if(!negative&&q.some(x=>x<0))continue;
        const envy=Math.max(...envies(values,room,q));
        const over=Math.max(0,...room.map((r,i)=>q[r]-values[i][r]));
        const drift=sum(q.map((x,r)=>Math.abs(x-price[r])));
        if(!best||envy<best.envy||envy===best.envy&&(over<best.over||over===best.over&&drift<best.drift-EPS))best={price:q,envy,over,drift};
      }
    }
    return best;
  }

  function check(values,rent){
    const n=values?.length;
    if(!(n>=MIN&&n<=MAX))throw new RangeError('組數要在 2 到 8 之間');
    if(!Number.isInteger(rent)||rent<1||rent>TOP)throw new RangeError('總房租不正確');
    for(const row of values){
      if(row.length!==n||row.some(x=>!Number.isInteger(x)||x<0))throw new RangeError('出價要是 0 以上的整數');
      if(sum(row)!==rent)throw new RangeError('每個人的出價加起來要等於總房租');
    }
  }

  function solve(values,rent,unit=1){
    check(values,rent);
    const pick=assign(values),raw=exactPrices(values,rent,pick.room);
    const done=roundPrices(values,rent,pick.room,raw.price,unit,raw.negative);
    const envy=envies(values,pick.room,done.price);
    return {room:pick.room,price:done.price,exact:raw.price,negative:raw.negative,envy,maxEnvy:Math.max(...envy),overpay:done.over,
      ways:pick.ways,surplus:values.map(v=>v.map((x,r)=>x-done.price[r]))};
  }

  // 同樣的房間、每人付一樣多時，誰會想換到哪一間。
  function equalSplit(values,room){
    return values.map((v,i)=>v.map((x,r)=>({room:r,gap:x-v[room[i]]})).filter(x=>x.gap>0).sort((a,b)=>b.gap-a.gap||a.room-b.room));
  }

  function even(total,n){const base=Math.floor(total/n),left=total-base*n;return Array.from({length:n},(_,i)=>base+(i<left?1:0))}

  // 把差額平均分到各間。要往下扣時，已經是 0 的房間不再扣。
  function balance(bids,rent){
    const out=bids.map(x=>Math.max(0,Math.round(Number(x)||0)));
    let diff=rent-sum(out);
    if(diff>0)return even(diff,out.length).map((x,i)=>out[i]+x);
    while(diff<0){
      const open=out.map((x,i)=>i).filter(i=>out[i]>0),part=even(-diff,open.length);
      open.forEach((r,k)=>{const cut=Math.min(out[r],part[k]);out[r]-=cut;diff+=cut});
    }
    return out;
  }

  // 房租改變時，照原比例換算既有出價。
  function rescale(bids,rent){
    const old=sum(bids);if(!old)return even(rent,bids.length);
    const raw=bids.map(x=>x*rent/old),out=raw.map(Math.floor);
    let left=rent-sum(out);
    raw.map((x,i)=>[x-out[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).slice(0,left).forEach(([,i])=>out[i]++);
    return out;
  }

  /* 連結資料 */
  const TAGS=['window','bath','balcony','double'];
  // 去掉控制字元與會改變文字方向的隱形字元。
  const clean=(s,max)=>Array.from(String(s??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g,' ').replace(/\s+/g,' ').trim()).slice(0,max).join('');
  const okId=x=>typeof x==='string'&&/^[a-z0-9]{6,16}$/.test(x);
  const okRent=x=>Number.isInteger(x)&&x>=1&&x<=TOP;

  function cleanRoom(r,i){
    r=r&&typeof r==='object'?r:{};
    const size=Math.round(Number(r.size)*10)/10;
    return {name:clean(r.name,12)||`房間 ${i+1}`,tags:TAGS.filter(t=>Array.isArray(r.tags)&&r.tags.includes(t)),size:size>0&&size<=99?size:0,note:clean(r.note,20)};
  }
  // 房租或房間改過，舊連結就不該再用。
  function print(rent,rooms){
    let h=2166136261;
    for(const c of JSON.stringify([rent,rooms.map(r=>[r.name,r.tags,r.size,r.note])])){h^=c.codePointAt(0);h=Math.imul(h,16777619)}
    return (h>>>0).toString(36);
  }
  function toText(data){
    const bytes=new TextEncoder().encode(JSON.stringify(data));let s='';
    for(const b of bytes)s+=String.fromCharCode(b);
    return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function fromText(text){
    if(typeof text!=='string'||text.length<8||text.length>6000||!/^[\w-]+$/.test(text))return null;
    try{
      const s=atob(text.replace(/-/g,'+').replace(/_/g,'/'));
      return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(s,c=>c.charCodeAt(0))));
    }catch{return null}
  }
  const invite=(state,person)=>'i='+toText([1,state.id,state.rent,state.rooms.map(r=>[r.name,r.tags.map(t=>TAGS.indexOf(t)),r.size,r.note]),person.key,person.name]);
  const reply=(box,bids)=>'r='+toText([1,box.id,box.key,print(box.rent,box.rooms),bids]);

  function readInvite(text){
    const d=fromText(text);
    if(!Array.isArray(d)||d[0]!==1||!okId(d[1])||!okRent(d[2])||!Array.isArray(d[3])||d[3].length<MIN||d[3].length>MAX||!okId(d[4]))return null;
    const rooms=d[3].map((r,i)=>Array.isArray(r)?cleanRoom({name:r[0],tags:Array.isArray(r[1])?r[1].map(k=>TAGS[k]):[],size:r[2],note:r[3]},i):null);
    if(rooms.includes(null))return null;
    return {id:d[1],rent:d[2],rooms,key:d[4],name:clean(d[5],12)||'室友'};
  }
  function readReply(text){
    const d=fromText(text);
    if(!Array.isArray(d)||d[0]!==1||!okId(d[1])||!okId(d[2])||typeof d[3]!=='string'||d[3].length>8||!Array.isArray(d[4])||d[4].length<MIN||d[4].length>MAX||d[4].some(x=>!Number.isInteger(x)||x<0||x>TOP))return null;
    return {id:d[1],key:d[2],print:d[3],bids:d[4]};
  }
  // 貼上的可能是整條網址，也可能只有後半段。
  function find(text){
    const m=/(?:^|#)([ir])=([\w-]+)\s*$/.exec(String(text||'').trim());
    if(!m)return null;
    const data=m[1]==='i'?readInvite(m[2]):readReply(m[2]);
    return {kind:m[1]==='i'?'invite':'reply',data};
  }
  function matchReply(state,data){
    if(!data)return {error:'broken'};
    if(data.id!==state.id)return {error:'other'};
    const person=state.people.findIndex(p=>p.key===data.key);
    if(person<0)return {error:'gone'};
    if(data.print!==print(state.rent,state.rooms)||data.bids.length!==state.rooms.length||sum(data.bids)!==state.rent)return {error:'stale'};
    return {person};
  }
  function readState(d){
    if(!d||typeof d!=='object'||d.v!==1||!okId(d.id)||!Array.isArray(d.rooms)||!Array.isArray(d.people)||d.rooms.length!==d.people.length||d.rooms.length<MIN||d.rooms.length>MAX)return null;
    const n=d.rooms.length;
    return {v:1,id:d.id,demo:d.demo===true,open:d.open===true,rent:okRent(d.rent)?d.rent:0,unit:[1,10,50,100].includes(d.unit)?d.unit:1,rooms:d.rooms.map(cleanRoom),
      people:d.people.map((p,i)=>{
        const bids=Array.isArray(p?.bids)&&p.bids.length===n&&p.bids.every(x=>Number.isInteger(x)&&x>=0&&x<=TOP)?p.bids.slice():null;
        return {key:okId(p?.key)?p.key:'p'+Math.random().toString(36).slice(2,9).padEnd(7,'0'),name:clean(p?.name,12),bids,done:!!bids&&p.done===true};
      })};
  }
  return {MIN,MAX,TOP,TAGS,sum,assign,envies,solve,equalSplit,even,balance,rescale,clean,cleanRoom,print,invite,reply,find,matchReply,readState};
});
