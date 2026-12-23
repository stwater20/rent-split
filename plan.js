// 依房間數、坪數與標籤畫出俯視平面圖。單位就是畫面像素，字級不會跟著縮放。
(function(){
  'use strict';
  const NS='http://www.w3.org/2000/svg',BLUE='#123f8f';
  const pen=document.createElement('canvas').getContext('2d');
  const FONT='Work,"PingFang TC","Microsoft JhengHei",sans-serif';
  const el=(parent,tag,attrs={},text)=>{
    const e=document.createElementNS(NS,tag);
    for(const k in attrs)e.setAttribute(k,attrs[k]);
    if(text!==undefined)e.textContent=text;
    parent.append(e);return e;
  };
  const measure=(s,size,weight=600)=>{pen.font=`${weight} ${size}px ${FONT}`;return pen.measureText(s).width};
  const fit=(s,size,max,weight)=>{
    if(measure(s,size,weight)<=max)return s;
    const c=Array.from(s);while(c.length>1&&measure(c.join('')+'…',size,weight)>max)c.pop();
    return c.join('')+'…';
  };
  const money=x=>(x<0?'-':'')+'NT$\u00a0'+Math.abs(x).toLocaleString('en-US');

  /* 家具。u 沿著外牆，d 往室內。 */
  function bed(g,u,d,w,l){
    el(g,'rect',{x:u,y:d,width:w,height:l,rx:3});
    const n=w>50?2:1,p=(w-6-(n-1)*4)/n;
    for(let i=0;i<n;i++)el(g,'rect',{x:u+3+i*(p+4),y:d+4,width:p,height:11,rx:3});
    el(g,'path',{d:`M${u} ${d+23}H${u+w}M${u+w} ${d+38}L${u+w-15} ${d+23}`});
  }
  function desk(g,u,d,w,l,chairSide){
    el(g,'rect',{x:u,y:d,width:w,height:l,rx:1});
    if(chairSide==='u')el(g,'circle',{cx:u+w+10,cy:d+l/2,r:7});else el(g,'circle',{cx:u+w/2,cy:d+l+10,r:7});
  }
  function bath(g,u,d,w,l){
    el(g,'rect',{x:u+w-23,y:d+6,width:17,height:7,rx:2});el(g,'ellipse',{cx:u+w-14.5,cy:d+20,rx:7,ry:8});
    el(g,'rect',{x:u+7,y:d+6,width:20,height:20,rx:2});el(g,'path',{d:`M${u+7} ${d+6}l20 20m0-20l-20 20`});
    el(g,'rect',{x:u+7,y:d+l-15,width:16,height:9,rx:3});
  }
  function window_(over,thin,u,len){
    el(over,'rect',{x:u,y:-4.6,width:len,height:9.2,fill:BLUE,stroke:'none'});
    el(thin,'path',{d:`M${u} -3.5H${u+len}M${u} 0H${u+len}M${u} 3.5H${u+len}M${u} -3.5V3.5M${u+len} -3.5V3.5`,'stroke-width':1.3});
  }
  function balcony(over,thin,u,len,depth){
    el(over,'rect',{x:u+8,y:-4.6,width:len-16,height:9.2,fill:BLUE,stroke:'none'});
    const mid=u+len/2;
    el(thin,'path',{d:`M${u+8} -1.5H${mid+4}M${mid-4} 1.5H${u+len-8}`,'stroke-width':1.5});
    el(thin,'path',{d:`M${u} -4V${-depth}H${u+len}V-4M${u+4} -4V${-depth+4}H${u+len-4}V-4`});
    for(let x=u+14;x<u+len-6;x+=12)el(thin,'path',{d:`M${x} ${-depth}v4`});
  }

  function weights(rooms){
    const known=rooms.filter(r=>r.size>0),avg=known.reduce((s,r)=>s+r.size,0)/(known.length||1);
    return rooms.map(r=>r.size>0?Math.min(1.3,Math.max(.8,1+.5*(r.size/avg-1))):1);
  }
  const split=(ws,total)=>{const s=ws.reduce((a,b)=>a+b,0);return ws.map(w=>w/s*total)};

  function layout(rooms,W){
    const n=rooms.length,w=weights(rooms),boxes=[],walls=[];
    if(W<640){
      const m=25,mid=38,col=(W-2*m-mid)/2,a=Math.ceil(n/2),each=W<350?186:160,least=each-8,need=Math.max(a*each,(n-a)*each+84),top=30,H=top+need+30;
      const place=(ids,x,len,outer)=>{let y=top;split(ids.map(i=>w[i]),len-least*ids.length).forEach((more,k)=>{const h=least+more;boxes[ids[k]]={x,y,w:col,h,outer};if(k)walls.push([x,y,x+col,y]);y+=h});return y};
      const A=rooms.map((_,i)=>i).slice(0,a),B=rooms.map((_,i)=>i).slice(a);
      place(A,m,need,'left');
      const end=place(B,W-m-col,need-84,'right');walls.push([W-m-col,end,W-m,end]);
      walls.push([m+col,top,m+col,top+need],[W-m-col,top,W-m-col,top+need],[m,top,W-m,top],[W-m,top,W-m,top+need],[W-m,top+need,m,top+need],[m,top+need,m,top]);
      return {small:true,W,H,boxes,walls,shared:{x:W-m-col,y:end,w:col,h:84},hall:{x:m+col,y:top,w:mid,h:need}};
    }
    const mx=46,top=58,a=n===2?2:Math.ceil(n/2),b=n-a,cell=b?124:0,band=182,strip=b?92:156;
    const PW=Math.min(W-2*mx,Math.max(a*310,b*310+cell)),x0=(W-PW)/2,H=top+band+strip+(b?band:0)+(b?58:36);
    const row=(from,to,len,y,outer)=>{let x=x0;split(w.slice(from,to),len).forEach((rw,k)=>{boxes[from+k]={x,y,w:rw,h:band,outer};if(k)walls.push([x,y,x,y+band]);x+=rw});return x};
    row(0,a,PW,top,'top');
    const y1=top+band,y2=y1+strip,bottom=b?y2+band:y2;let shared;
    walls.push([x0,y1,x0+PW,y1]);
    if(b){const end=row(a,n,PW-cell,y2,'bottom');walls.push([x0,y2,x0+PW,y2],[end,y2,end,y2+band]);shared={x:end,y:y2,w:x0+PW-end,h:band}}
    else{shared={x:x0+PW-124,y:y1,w:124,h:strip,side:true};walls.push([shared.x,y1,shared.x,y2])}
    walls.push([x0,top,x0+PW,top],[x0+PW,top,x0+PW,bottom],[x0+PW,bottom,x0,bottom],[x0,bottom,x0,top]);
    return {small:false,W,H,boxes,walls,shared,hall:{x:x0,y:y1,w:b?PW:PW-124,h:strip}};
  }
  const turn={top:b=>`matrix(1 0 0 1 ${b.x} ${b.y})`,bottom:b=>`matrix(1 0 0 -1 ${b.x} ${b.y+b.h})`,left:b=>`matrix(0 1 1 0 ${b.x} ${b.y})`,right:b=>`matrix(0 1 -1 0 ${b.x+b.w} ${b.y})`};

  function draw(host,rooms,tags,label,swing){
    const W=Math.max(280,Math.floor(host.clientWidth)),L=layout(rooms,W);
    const svg=document.createElementNS(NS,'svg');
    for(const [k,v] of Object.entries({viewBox:`0 0 ${W} ${L.H}`,width:W,height:L.H,role:'img','aria-label':label}))svg.setAttribute(k,v);
    const g=(cls,attrs={})=>el(svg,'g',{class:cls,fill:'none',stroke:'#fff','stroke-linecap':'round','stroke-linejoin':'round',...attrs});
    const furniture=g('furniture',{'stroke-width':1.2,'stroke-opacity':.72});
    for(const [w,c] of [[8,'#fff'],[4.6,BLUE]]){
      const wall=g('walls',{stroke:c,'stroke-width':w,'stroke-linecap':'square'});
      for(const [x1,y1,x2,y2] of L.walls)el(wall,'line',{x1,y1,x2,y2});
    }
    const cuts=g('cuts'),thin=g('openings',{'stroke-width':1.2}),words=el(svg,'g',{fill:'#fff','font-family':FONT});
    const say=(x,y,s,size,weight=500,anchor='start',opacity=1)=>el(words,'text',{x,y,'font-size':size,'font-weight':weight,'text-anchor':anchor,'fill-opacity':opacity},s);
    // 牆上的門洞：vertical 表示牆是直的，swingTo 是門扇打開的方向。
    const door=(x,y,size,vertical,swingTo,hinge)=>{
      if(vertical){
        el(cuts,'rect',{x:x-4.6,y,width:9.2,height:size,fill:BLUE,stroke:'none'});
        const h=hinge?y+size:y,o=hinge?y:y+size;
        el(thin,'path',{d:`M${x-3.8} ${y}h7.6M${x-3.8} ${y+size}h7.6M${x} ${h}h${swingTo*size}A${size} ${size} 0 0 ${(swingTo>0)===!!hinge?0:1} ${x} ${o}`});
      }else{
        el(cuts,'rect',{x,y:y-4.6,width:size,height:9.2,fill:BLUE,stroke:'none'});
        const h=hinge?x+size:x,o=hinge?x:x+size;
        el(thin,'path',{d:`M${x} ${y-3.8}v7.6M${x+size} ${y-3.8}v7.6M${h} ${y}v${swingTo*size}A${size} ${size} 0 0 ${(swingTo>0)===!!hinge?1:0} ${o} ${y}`});
      }
    };

    rooms.forEach((room,i)=>{
      const b=L.boxes[i],has=t=>room.tags.includes(t),t={transform:turn[b.outer](b)};
      const f=el(furniture,'g',t),over=el(cuts,'g',t),line=el(thin,'g',t),wide=has('double');
      if(L.small){
        const bw=wide?50:36;bed(f,9,8,bw,has('bath')?Math.min(56,b.w-72):56);
        if(has('bath')){
          el(cuts,'path',{...t,d:`M52 ${b.w-4}V${b.w-24}M52 ${b.w-44}V${b.w-54}H4`,stroke:'#fff','stroke-width':1.6});
          const q=el(f,'g');el(q,'rect',{x:7,y:b.w-47,width:14,height:16,rx:2});el(q,'path',{d:`M7 ${b.w-47}l14 16m0-16l-14 16`});
          el(q,'ellipse',{cx:36,cy:b.w-17,rx:8,ry:6.5});el(q,'rect',{x:28,y:b.w-45,width:15,height:9,rx:3});
        }else desk(f,8,b.w-52,16,38,'u');
        const mid=Math.min(b.h-42,104);
        if(has('window'))window_(over,line,has('balcony')?14:mid-22,has('balcony')?30:44);
        if(has('balcony'))balcony(over,line,mid-34,Math.min(72,b.h-mid+26),17);
        door(b.outer==='left'?b.x+b.w:b.x,b.y+b.h-37,26,true,b.outer==='left'?-1:1,true);
      }else{
        const right=has('bath')?76:0,bw=wide&&b.w-right>104?62:Math.min(42,b.w-right-22);if(bw>28)bed(f,14,9,bw,66);
        if(has('bath')){
          el(cuts,'path',{...t,d:`M${b.w-76} 4V44M${b.w-76} 62V66H${b.w-4}`,stroke:'#fff','stroke-width':1.8});
          el(line,'path',{d:`M${b.w-76} 62h-18a18 18 0 0 1 18 -18`});
          bath(f,b.w-76,3,73,62);
        }
        const from=14+bw+24,to=b.w-right-(has('bath')?30:14);
        if(to-from>56)desk(f,has('bath')?from:to-58,9,54,22);
        const space=(from+to)/2;
        if(has('balcony')){
          const len=Math.min(130,Math.max(70,to-from+8));
          balcony(over,line,Math.max(from-6,to-len),len,24);
          if(has('window'))window_(over,line,14+bw/2-22,44);
        }else if(has('window'))window_(over,line,Math.max(16,space-32),64);
        const top=b.outer==='top';door(b.x+b.w-46,top?b.y+b.h:b.y,32,false,top?-1:1,true);
      }

      const end=b.outer==='right',x=end?b.x+b.w-13:b.x+(L.small?13:17),y=b.outer==='bottom'?b.y+27:b.y+(L.small?84:103),size=L.small?13:15;
      const space=b.w-(L.small?26:b.outer==='bottom'?66:30),full=measure(room.name,size,600),ping=room.size&&full+7+measure(`${room.size} 坪`,12,450)<=space;
      const title=say(x,y,fit(room.name,size,space,600),size,600,end?'end':'start');
      if(ping)el(title,'tspan',{dx:7,'font-size':12,'font-weight':450,'fill-opacity':.82},`${room.size} 坪`);
      const tag=tags[i],h=L.small?23:26,ty=y+(L.small?9:10);
      if(tag){
        const s=L.small?13:14,name=fit(tag.name,s,b.w-(L.small?62:68),650),w=measure(name,s,650)+(L.small?33:37),tx=end?x-w:x;
        const k=el(el(words,'g',{transform:`translate(${tx} ${ty})`}),'g',{class:swing?'tag swing':'tag'});
        el(k,'path',{d:`M${h/2} 0H${w-4}a4 4 0 0 1 4 4V${h-4}a4 4 0 0 1 -4 4H${h/2}L0 ${h*.72}V${h*.28}Z`,fill:'#ff9433'});
        el(k,'circle',{cx:h*.45,cy:h/2,r:3.4,fill:BLUE});
        el(k,'path',{d:`M${h*.45} ${h/2}C${h*.1} ${h*.2} ${-h*.1} ${h*.1} ${-h*.1} ${-h*.12}`,fill:'none',stroke:'#fff','stroke-width':1.3});
        el(k,'text',{x:h*.88,y:h/2+s*.36,'font-size':s,'font-weight':650,fill:'#211100'},name);
        const cost=money(tag.price),room4=b.w-(L.small?26:b.outer==='top'?70:32),big=L.small?18:24;
        say(x,ty+h+(L.small?22:28),cost,Math.max(14,Math.min(big,Math.floor(big*room4/measure(cost,big,600)))),600,end?'end':'start');
      }else{
        const w=L.small?68:78;
        el(words,'rect',{x:end?x-w:x,y:ty,width:w,height:h,rx:4,fill:'none',stroke:'#fff','stroke-dasharray':'4 4','stroke-opacity':.75});
        say((end?x-w:x)+w/2,ty+h/2+4.6,'待出價',13,500,'middle');
      }
      if(!L.small&&tag&&tag.share!==null){
        const dy=b.outer==='top'?b.y-40:b.y+b.h+40,x1=b.x,x2=b.x+b.w,s=`房租的 ${tag.share}%`,half=measure(s,12.5,500)/2+9,c=(x1+x2)/2;
        el(thin,'path',{d:`M${x1} ${dy}H${c-half}M${c+half} ${dy}H${x2}M${x1-4} ${dy+4}l8 -8M${x2-4} ${dy+4}l8 -8M${x1} ${dy-7}v14M${x2} ${dy-7}v14`,'stroke-width':1,'stroke-opacity':.8});
        say(c,dy+4.4,s,12.5,500,'middle');
      }
    });

    /* 共用空間 */
    const s=L.shared,q=el(furniture,'g'),h=L.hall;
    if(L.small){
      el(q,'rect',{x:s.x+s.w-34,y:s.y+10,width:24,height:26,rx:2});el(q,'path',{d:`M${s.x+s.w-34} ${s.y+10}l24 26m0-26l-24 26`});
      el(q,'rect',{x:s.x+s.w-26,y:s.y+s.h-16,width:16,height:7,rx:2});el(q,'ellipse',{cx:s.x+s.w-18,cy:s.y+s.h-24,rx:7,ry:8});
      say(s.x+13,s.y+27,'共用衛浴',12,500,'start',.9);
      door(s.x,s.y+42,26,true,1,true);
      door(h.x+6,h.y+h.h,26,false,-1,false);
      const t=say(h.x+h.w/2,h.y+h.h/2-26,'',12,500,'middle',.85);Array.from('走道').forEach((c,k)=>el(t,'tspan',{x:h.x+h.w/2,dy:k?18:0},c));
    }else{
      const x=s.x+s.w,y=s.y;
      if(s.side){el(q,'rect',{x:x-42,y:y+9,width:32,height:34,rx:2});el(q,'path',{d:`M${x-42} ${y+9}l32 34m0-34l-32 34`});el(q,'rect',{x:s.x+12,y:y+9,width:26,height:14,rx:4});el(q,'rect',{x:x-27,y:y+s.h-15,width:18,height:7,rx:2});el(q,'ellipse',{cx:x-18,cy:y+s.h-24,rx:8,ry:9});say(s.x+50,y+s.h/2+15,'共用衛浴',12.5,500,'start',.9);door(s.x,y+s.h-52,32,true,1,true)}
      else{const b=y+s.h;el(q,'rect',{x:x-46,y:b-46,width:36,height:36,rx:2});el(q,'path',{d:`M${x-46} ${b-46}l36 36m0-36l-36 36`});el(q,'rect',{x:s.x+13,y:b-16,width:18,height:7,rx:2});el(q,'ellipse',{cx:s.x+22,cy:b-26,rx:8,ry:9});el(q,'rect',{x:x-24,y:b-92,width:14,height:28,rx:4});say(s.x+16,y+74,'共用衛浴',12.5,500,'start',.9);door(s.x+16,y,32,false,1,false)}
      const cy=h.y+h.h/2,tall=h.h>120;
      door(h.x,cy-17,34,true,1,true);
      const sx=h.x+h.w*.3,sy=tall?h.y+h.h-46:cy-15;
      el(q,'rect',{x:sx-48,y:sy,width:96,height:32,rx:5});el(q,'path',{d:`M${sx-40} ${sy}v22h80v-22M${sx} ${sy}v22`});
      if(tall)el(q,'rect',{x:sx-26,y:sy-36,width:52,height:20,rx:3});
      const tx=h.x+h.w*.62;el(q,'rect',{x:tx-34,y:cy-14,width:68,height:28,rx:3});
      for(const [dx,dy] of [[-18,-23],[18,-23],[-18,23],[18,23]])el(q,'circle',{cx:tx+dx,cy:cy+dy,r:6});
      const kx=h.x+h.w-24;el(q,'path',{d:`M${kx} ${h.y+5}V${h.y+h.h-5}`});for(const k of [.3,.52])el(q,'circle',{cx:kx+11,cy:h.y+h.h*k,r:5});el(q,'rect',{x:kx+5,y:h.y+h.h*.68,width:12,height:15,rx:2});
      say((sx+tx)/2+7,cy+5,'客廳',13,500,'middle',.9);
    }
    host.replaceChildren(svg);
  }
  window.RentPlan={draw};
})();
