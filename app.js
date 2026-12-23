(function(){
  'use strict';
  const E=RentSplit,$=id=>document.getElementById(id),SAVE='rent-split:v1',GUEST='rent-split:guest';
  const TAG={window:'有窗',bath:'套房',balcony:'陽台',double:'雙人床'},NUM=['','','兩','三','四','五','六','七','八'];
  const nt=x=>(x<0?'-':'')+'NT$\u00a0'+Math.abs(x).toLocaleString('en-US'),plain=x=>x.toLocaleString('en-US');
  const signed=x=>(x>0?'+':x<0?'-':'')+Math.abs(x).toLocaleString('en-US');
  // 中文和英數相接時補一個空格，名字是 Ruby 或阿哲都好讀。
  const tie=(...parts)=>parts.reduce((s,x)=>s+(/[A-Za-z0-9]$/.test(s)&&/^[\u3400-\u9fff]/.test(x)||/[\u3400-\u9fff]$/.test(s)&&/^[A-Za-z0-9]/.test(x)?' ':'')+x);
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>(b%36).toString(36)).join('');
  let state,lastKey='',storage=true;

  // 所有使用者文字都經由 textContent 放進畫面。
  function h(tag,props,...kids){
    const e=document.createElement(tag);
    for(const [k,v] of Object.entries(props||{})){
      if(v===undefined||v===null||v===false)continue;
      if(k==='on')for(const t in v)e.addEventListener(t,v[t]);
      else if(k==='class')e.className=v;
      else if(k in e&&k!=='list'&&typeof v!=='string')e[k]=v;
      else e.setAttribute(k,v===true?'':v);
    }
    e.append(...kids.flat().filter(x=>x!==null&&x!==undefined&&x!==false));return e;
  }
  const button=(text,run,cls,more)=>h('button',{type:'button',class:cls,on:{click:run},...more},text);

  const room=(name,tags,size,note='')=>({name,tags,size,note});
  function demo(){
    const people=[['阿哲',[16000,11500,8000,6500]],['小安',[14500,13500,8000,6000]],['Ruby',[13000,11500,10000,7500]],['大偉',[13500,10500,9000,9000]]];
    return {v:1,id:id(),demo:true,open:true,rent:42000,unit:100,
      rooms:[room('主臥',['window','bath','double'],9),room('面街的房間',['window','balcony'],7,'早上有太陽'),room('小房間',['window'],5),room('靠廚房那間',[],6,'沒有對外窗')],
      people:people.map(([name,bids])=>({key:id(),name,bids,done:true}))};
  }
  function blank(){return {v:1,id:id(),demo:false,open:false,rent:0,unit:10,rooms:[1,2,3].map(i=>room('房間 '+i,[],0)),people:[1,2,3].map(()=>({key:id(),name:'',bids:null,done:false}))}}

  function save(){
    try{localStorage.setItem(SAVE,JSON.stringify(state))}
    catch{if(storage){storage=false;$('saved').textContent='瀏覽器不允許存檔，關掉分頁資料就會消失'}}
  }
  function load(){try{return E.readState(JSON.parse(localStorage.getItem(SAVE)))}catch{return null}}

  const who=i=>state.people[i].name||`室友 ${i+1}`;
  const gap=p=>p.bids?state.rent-E.sum(p.bids):null;
  const ready=p=>p.done&&state.rent>0&&gap(p)===0;
  const solved=()=>state.people.every(ready)?E.solve(state.people.map(p=>p.bids),state.rent,state.unit):null;

  // 回覆連結通常會開在新分頁，原本的分頁要跟著換成最新內容。
  let behind=false;
  function refresh(){if(box.open){behind=true;return}behind=false;const next=load();if(next){state=next;setup();render()}}
  addEventListener('storage',e=>{if(e.key===SAVE)refresh()});

  /* 對話框 */
  const box=$('box');let onClose=null;
  function open(title,cls,...kids){
    box.className=cls||'';$('boxTitle').textContent=title;$('boxBody').replaceChildren(...kids);$('close').hidden=cls==='cover';
    if(!box.open)box.showModal();box.scrollTop=0;$('boxBody').scrollTop=0;
  }
  function shut(){onClose=null;if(box.open)box.close()}
  $('close').addEventListener('click',()=>box.close());
  box.addEventListener('close',()=>{if(box.open)return;const f=onClose;onClose=null;$('boxBody').replaceChildren();f?.();if(behind)refresh()});
  box.addEventListener('click',e=>{if(e.target===box&&box.className!=='cover')box.close()});
  function ask(title,text,yes,run,cls='primary'){
    open(title,'small',h('p',{},text),h('div',{class:'buttons end'},button('取消',shut),button(yes,()=>{shut();run()},cls)));
  }
  function tell(title,text){open(title,'small',h('p',{},text),h('div',{class:'buttons end'},button('知道了',shut,'primary')))}
  let timer;
  function toast(text){const t=$('toast');t.textContent=text;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{t.hidden=true},2600);(box.open?box:document.body).append(t)}
  async function copy(text,done){
    try{await navigator.clipboard.writeText(text)}
    catch{
      const a=h('textarea',{readonly:true,class:'offscreen','aria-hidden':'true'});a.value=text;(box.open?box:document.body).append(a);a.select();
      const ok=document.execCommand('copy');a.remove();if(!ok)return toast('複製失敗，請長按連結自己複製');
    }
    toast(done);
  }

  /* 出價表，召集人、輪流填和受邀填寫共用 */
  const spec=r=>[r.size?`${r.size} 坪`:'',...r.tags.map(t=>TAG[t]),r.note].filter(Boolean).join('、');
  function bidForm({rooms,rent,bids,done,label,cancel}){
    const now=bids?bids.slice():E.even(rent,rooms.length),step=rent>=5000?100:rent>=500?10:1,rows=[];
    const bar=h('div',{class:'fill','aria-hidden':'true'}),left=h('strong',{class:'left'}),level=button('把差額平均補上',()=>{E.balance(now,rent).forEach((x,i)=>now[i]=x);sync();});
    const form=h('form',{class:'bidForm',novalidate:true,on:{submit:e=>{e.preventDefault();if(rent!==E.sum(now)){left.classList.remove('nudge');void left.offsetWidth;left.classList.add('nudge');note.textContent='每間加起來要剛好等於總房租，才能完成。';level.focus();return}done(now.slice())}}});
    const note=h('p',{class:'problem',role:'alert'});
    const shades=['#0d2f6e','#2d62bd','#6d9ae3','#16489c','#8fb2ec','#3f77d0','#0a2557','#a9c5f3'];
    function sync(except){
      const diff=rent-E.sum(now);
      rows.forEach((r,i)=>{if(except!==r.text)r.text.value=now[i]?plain(now[i]):'0';r.range.value=now[i];r.range.style.setProperty('--at',Math.min(100,now[i]/rent*100)+'%');r.range.setAttribute('aria-valuetext',nt(now[i]))});
      left.textContent=diff>0?`還差 ${nt(diff)}`:diff<0?`多了 ${nt(-diff)}`:'剛好分完';left.dataset.state=diff?'off':'ok';level.hidden=!diff;level.textContent=diff>0?'把差額平均補上':'把多的平均扣掉';if(!diff)note.textContent='';
      const base=Math.max(rent,E.sum(now));bar.replaceChildren(...now.map((x,i)=>{const s=h('i');s.style.cssText=`width:${x/base*100}%;background:${shades[i]}`;return s}));bar.classList.toggle('over',diff<0);
    }
    const set=(i,x)=>{now[i]=Math.min(rent,Math.max(0,Math.round(x)||0))};
    rooms.forEach((r,i)=>{
      const text=h('input',{inputmode:'numeric',autocomplete:'off',maxlength:10,'aria-label':`${r.name}，最多願意付`,on:{
        input:()=>{set(i,Number(text.value.replace(/[^\d]/g,'')));sync(text)},blur:()=>sync(),focus:()=>text.select()}});
      const range=h('input',{type:'range',min:'0',max:String(rent),step:String(step),'aria-label':`${r.name}，用滑桿調整`,on:{input:()=>{set(i,Number(range.value));sync()}}});
      rows.push({text,range});const about=spec(r);
      form.append(h('div',{class:'bid'},h('div',{class:'bidName'},h('b',{},r.name),about&&h('small',{},about)),range,h('span',{class:'money'},h('i',{},'NT$'),text)));
    });
    form.append(h('div',{class:'settle'},bar,h('div',{class:'settleRow'},h('span',{role:'status'},left,h('small',{},`總房租 ${nt(rent)}`)),level),note,
      h('div',{class:'buttons end'},cancel&&button(bids?'取消':'先不填',cancel),h('button',{type:'submit',class:'primary'},label))));
    sync();return form;
  }
  const bidIntro=(n)=>h('p',{class:'lead'},`把總房租分到${NUM[n]}間房。越想住的填越高，沒興趣的可以填 0。最後付的錢不會超過你對那間的出價，頂多差一點取整的零頭。`);

  function needRent(){if(state.rent>0)return true;toast('先填每月總房租');$('rent').focus();return false}
  function store(i,bids){state.people[i].bids=bids;state.people[i].done=true;save();render()}
  function edit(i){
    if(!needRent())return;
    open(`${who(i)}，每間最多願意付多少？`,'wide',bidIntro(state.rooms.length),bidForm({rooms:state.rooms,rent:state.rent,bids:E.sum(state.people[i].bids||[])?state.people[i].bids:null,label:'完成',cancel:shut,done:b=>{store(i,b);shut();toast(tie(who(i),'的出價收好了'))}}));
  }

  /* 傳手機：每次只露出一個人的表 */
  function passAround(){
    if(!needRent())return;
    let queue=state.people.map((p,i)=>i).filter(i=>!ready(state.people[i]));if(!queue.length)queue=state.people.map((p,i)=>i);
    state.open=false;save();render();const total=queue.length;let at=0;
    onClose=()=>{if(at<total)toast('先停在這裡，填好的都有留著')};
    const hand=()=>{
      const i=queue[at];
      open('把手機交給','cover',h('div',{class:'coverBody'},keyTag(who(i)),h('p',{},at?'上一位的出價已經收起來了。':'其他人先不要看。填完按完成，畫面會收起來再換下一位。'),
        h('p',{class:'mid'},`第 ${at+1} 位，共 ${total} 位`),button(tie('我是',who(i))+'，開始填',()=>fill(i),'tagButton'),button('先停在這裡',()=>box.close(),'ghost')));
      $('boxTitle').append(h('span',{class:'quiet'},who(i)));$('boxBody').querySelector('button').focus();
    };
    const fill=i=>{
      open(`${who(i)}，每間最多願意付多少？`,'wide lock',bidIntro(state.rooms.length),bidForm({rooms:state.rooms,rent:state.rent,bids:E.sum(state.people[i].bids||[])?state.people[i].bids:null,label:at+1<total?'完成，換下一位':'完成',done:b=>{store(i,b);at++;at<total?hand():finish()}}));
    };
    const finish=()=>{
      open('大家都填好了','cover',h('div',{class:'coverBody'},h('p',{},'結果已經畫在平面圖上。每個人的出價預設收著，要攤開來看請先問過大家。'),button('看結果',()=>{shut();scrollTo({top:0});$('live').textContent=summary()},'tagButton')));
      $('boxBody').querySelector('button').focus();
    };
    hand();
  }
  function keyTag(text){
    const s=h('span',{class:'bigTag'});s.append(h('i',{'aria-hidden':'true'}),text);return s;
  }

  /* 邀請與回覆 */
  const home=()=>location.origin+location.pathname.replace(/index\.html$/,'');
  function linkBox(link,label,shareText){
    const a=h('textarea',{readonly:true,rows:3,class:'link','aria-label':label,on:{focus:()=>a.select()}});a.value=link;
    return [a,h('div',{class:'buttons end'},navigator.share?button('用其他 App 傳送',()=>navigator.share({text:shareText,url:link}).catch(()=>{})):null,button('複製連結',()=>copy(link,'連結已複製'),'primary'))];
  }
  function invite(i){
    if(!needRent())return;const p=state.people[i];
    open(tie('邀請',who(i),'填出價'),'medium',h('p',{},`${tie('這條連結只給',who(i))}。裡面有總房租和房間資料，沒有其他人的出價。`),
      ...linkBox(home()+'#'+E.invite(state,{key:p.key,name:who(i)}),'邀請連結',`${who(i)}，幫我填一下每間房你願意付多少`),
      h('p',{class:'mid'},'對方填完會拿到一條回覆連結。你在這個瀏覽器打開它，或用「貼上回覆連結」放進來。寄出後若改了房租或房間，舊連結就會失效。'));
  }
  const WRONG={broken:['連結讀不出來','可能在傳送時被截斷了。請對方再複製一次完整的連結。'],other:['這裡沒有對應的分租圖','請在當初建立分租圖的瀏覽器打開。通訊軟體內建的瀏覽器看不到你原本的資料，可以把連結複製回去，用「貼上回覆連結」放進來。'],gone:['這位室友已經不在名單上','名單在寄出邀請後改過了。請重新邀請。'],stale:['這份回覆對不上現在的房租或房間','寄出邀請後，房租或房間改過了。請重新傳一次邀請，讓對方照新的內容填。']};
  function receive(data){
    const m=E.matchReply(state,data);if(m.error)return tell(...WRONG[m.error]);
    const i=m.person,old=ready(state.people[i]);
    ask(tie('收到',who(i),'的出價'),old?tie('放進來會取代',who(i),'目前的出價。'):'要放進目前的分租圖嗎？數字不會直接顯示出來。',old?'取代':'放進來',()=>{state.open=state.demo?state.open:false;store(i,data.bids.slice());toast(tie(who(i),'的出價收好了'))});
  }
  function pasteReply(){
    const a=h('textarea',{rows:4,class:'link',id:'replyText',maxlength:7000}),p=h('p',{class:'problem',role:'alert'});
    open('貼上回覆連結','medium',h('label',{for:'replyText'},'室友傳回來的整條連結'),a,p,h('div',{class:'buttons end'},button('取消',shut),button('讀取',()=>{
      const f=E.find(a.value);if(f?.kind==='invite'&&f.data){p.textContent='這是邀請連結，要請室友打開它填寫，再把回覆連結傳給你。';return}
      if(!f?.data){p.textContent='讀不出來，'+WRONG.broken[1];return}
      const m=E.matchReply(state,f.data);if(m.error){p.textContent=WRONG[m.error][1];return}receive(f.data);
    },'primary')));a.focus();
  }

  let guest=null;
  function keepGuest(){try{guest?sessionStorage.setItem(GUEST,JSON.stringify(guest)):sessionStorage.removeItem(GUEST)}catch{}}
  function showGuest(){
    $('home').hidden=true;$('data').hidden=true;$('toast').hidden=true;const g=$('guest');g.hidden=false;
    const b=guest.box,head=[h('p',{class:'from'},'你收到一份合租出價表'),h('h2',{},`${b.name}，每間最多願意付多少？`)];
    const leave=button('關閉這份邀請',()=>{guest=null;keepGuest();g.hidden=true;g.replaceChildren();$('home').hidden=$('data').hidden=false;render();scrollTo({top:0})},'text');
    if(guest.sent){
      g.replaceChildren(h('section',{class:'guest'},h('h2',{tabindex:'-1'},'填好了，把回覆傳回去'),h('p',{class:'lead'},'把下面的連結傳給找你填寫的人，對方打開就能收下你的出價。'),...linkBox(home()+'#'+E.reply(b,guest.bids),'回覆連結','我的合租出價填好了'),
        h('p',{class:'mid'},'連結裡有你的出價，只是編碼、沒有加密。請私訊給召集人，不要貼在群組。'),h('div',{class:'buttons'},button('修改出價',()=>{guest.sent=false;keepGuest();showGuest()}),leave)));
      g.querySelector('h2').focus();return;
    }
    g.replaceChildren(h('section',{class:'guest'},...head,bidIntro(b.rooms.length),bidForm({rooms:b.rooms,rent:b.rent,bids:guest.bids,label:'完成，產生回覆連結',done:x=>{guest.bids=x;guest.sent=true;keepGuest();showGuest();scrollTo({top:0})}}),
      h('p',{class:'mid'},'這一頁看不到其他人的出價，也沒有把你的資料傳到伺服器。'),leave));
  }
  function readHash(){
    if(!/^#[ir]=/.test(location.hash))return;
    const f=E.find(location.hash);history.replaceState(null,'',location.pathname+location.search);
    if(!f?.data)return tell(...WRONG.broken);
    if(f.kind==='invite'){if(box.open)shut();guest={box:f.data,bids:null,sent:false};keepGuest();showGuest();scrollTo({top:0})}
    else{if(guest){guest=null;keepGuest();$('guest').hidden=true;$('home').hidden=$('data').hidden=false;render()}receive(f.data)}
  }

  /* 房子和室友 */
  function setup(){
    $('count').textContent=`${state.rooms.length} 間`;$('less').disabled=state.rooms.length<=E.MIN;$('more').disabled=state.rooms.length>=E.MAX;
    $('rooms').replaceChildren(...state.rooms.map((r,i)=>{
      const title=h('b',{},r.name),about=h('small',{});
      const refresh=()=>{title.textContent=r.name;about.textContent=spec(r)||'可以補坪數、窗戶'};refresh();
      const change=()=>{refresh();save();render()};
      const name=h('input',{value:r.name,maxlength:12,autocomplete:'off',on:{input:()=>{r.name=E.clean(name.value,12)||`房間 ${i+1}`;change()},blur:()=>{name.value=r.name}}});name.value=r.name;
      const size=h('input',{inputmode:'decimal',autocomplete:'off',maxlength:4,placeholder:'不填也可以',on:{input:()=>{r.size=E.cleanRoom({size:size.value},i).size;change()},blur:()=>{size.value=r.size||''}}});size.value=r.size||'';
      const note=h('input',{maxlength:20,autocomplete:'off',placeholder:'例如 有冷氣',on:{input:()=>{r.note=E.clean(note.value,20);change()}}});note.value=r.note;
      const chips=h('div',{class:'chips',role:'group','aria-label':'房間特色'},E.TAGS.map(t=>{const b=button(TAG[t],()=>{r.tags=E.TAGS.filter(x=>x===t?!r.tags.includes(t):r.tags.includes(x));b.setAttribute('aria-pressed',String(r.tags.includes(t)));change()},'',{'aria-pressed':String(r.tags.includes(t))});return b}));
      return h('details',{},h('summary',{},title,about),h('div',{class:'roomEdit'},h('label',{},'名稱',name),h('label',{},'坪數',size),chips,h('label',{class:'full'},'其他備註',note)));
    }));
    $('people').replaceChildren(...state.people.map((p,i)=>{
      const e=h('input',{maxlength:12,autocomplete:'off',placeholder:`室友 ${i+1}`,'aria-label':`第 ${i+1} 組室友的名字`,on:{input:()=>{p.name=E.clean(e.value,12);save();render()}}});e.value=p.name;return e;
    }));
    $('rent').value=state.rent?plain(state.rent):'';$('unit').value=state.unit;
  }
  $('rent').addEventListener('input',()=>{state.rent=Math.min(E.TOP,Number($('rent').value.replace(/[^\d]/g,''))||0);save();render()});
  $('rent').addEventListener('blur',()=>{$('rent').value=state.rent?plain(state.rent):''});
  $('unit').addEventListener('change',()=>{state.unit=Number($('unit').value);save();render()});
  $('more').addEventListener('click',()=>{
    state.rooms.push(room(`房間 ${state.rooms.length+1}`,[],0));
    for(const p of state.people){p.bids?.push(0);p.done=false}
    state.people.push({key:id(),name:'',bids:null,done:false});save();setup();render();toast('多了一間房和一位室友，出價要重新確認');
  });
  $('less').addEventListener('click',()=>{
    const pick=(items,label)=>{const s=h('select',{},items.map((t,i)=>h('option',{value:String(i)},t)));s.value=String(items.length-1);return [s,h('label',{},label,s)]};
    const [r,rl]=pick(state.rooms.map(x=>x.name),'拿掉哪一間？'),[p,pl]=pick(state.people.map((_,i)=>who(i)),'哪一位不住了？');
    open('少一間房','small',h('p',{},'房間和室友要一樣多，所以會各拿掉一個。其他人的出價要重新確認。'),rl,pl,h('div',{class:'buttons end'},button('取消',shut),button('拿掉',()=>{
      state.rooms.splice(+r.value,1);state.people.splice(+p.value,1);for(const x of state.people){x.bids?.splice(+r.value,1);x.done=false}
      save();shut();setup();render();
    },'primary')));
  });
  $('start').addEventListener('click',()=>{state=blank();save();setup();render();$('rent').focus()});
  $('data').addEventListener('click',()=>open('資料與清除','small',h('p',{},'房租、名字和出價只存在這個瀏覽器，沒有上傳。清除之後無法復原，也救不回還沒收下的回覆。'),
    h('div',{class:'buttons end'},button('改看範例',()=>{const go=()=>{state=demo();save();setup();render();shut()};state.demo||!state.rent?go():ask('換成範例？','你目前填的內容會被取代。','換成範例',go,'danger')}),button('清除全部資料',()=>{state=blank();guest=null;keepGuest();try{localStorage.removeItem(SAVE)}catch{}setup();render();shut();toast('已清除')},'danger'))));

  /* 結果 */
  function summary(){
    const s=solved();if(!s)return '';
    return `分房結果：${s.room.map((r,i)=>`${tie(who(i),'住',state.rooms[r].name)}，每月 ${nt(s.price[r])}`).join('；')}。`;
  }
  function shareText(s){
    return [`合租分房結果（每月共 ${nt(state.rent)}）`,...s.room.map((r,i)=>`${who(i)}：${state.rooms[r].name}，${nt(s.price[r])}`),'依每個人自己填的出價計算，供討論用，不含水電和押金。',home()].join('\n');
  }
  $('copy').addEventListener('click',()=>{const s=solved();if(s)copy(shareText(s),'分房結果已複製')});
  $('next').addEventListener('click',()=>{if(!state.rent)needRent();else passAround()});
  $('pass').addEventListener('click',passAround);$('paste').addEventListener('click',pasteReply);

  function notices(s){
    const out=[];
    if(s.negative){
      const names=state.rooms.filter((_,r)=>s.price[r]<0).map(r=>r.name).join('、');
      out.push(['負房租',`${names}算出來是負的，意思是要其他人倒貼才有人願意住。原因是太多人只想要同樣幾間。這組數字雖然沒有人想換，實際上很難執行，建議請大家重新想想其他房間對自己值多少，或直接坐下來談。`]);
    }
    if(s.maxEnvy>0){
      const i=s.envy.indexOf(s.maxEnvy);
      out.push(['取整的零頭',`房租取到 ${state.unit} 元之後，${tie(who(i),'換一間')}最多還能多划算 ${nt(s.maxEnvy)}。${state.unit>1?'改用更小的單位可以再縮小。':'這是除不盡留下的差額。'}`]);
    }
    if(s.ways>1)out.push(['不只一種分法','總出價一樣高的分法不只一種，這裡列出其中一種。看對照表，如果兩個人都覺得對方那間和自己這間一樣划算，就可以互換，每間的房租不變。']);
    return out.map(([t,x])=>h('div',{class:'notice'},h('b',{},t),h('p',{},x)));
  }
  function track(bar,zero){const t=h('span',{class:'track','aria-hidden':'true'},bar);t.style.setProperty('--zero',zero+'%');return t}
  function results(s){
    const even=state.rent/state.rooms.length,rows=s.room.map((r,i)=>h('tr',{},h('th',{scope:'row'},who(i)),h('td',{},state.rooms[r].name),h('td',{class:'num'},h('b',{},nt(s.price[r]))),h('td',{class:'num'},signed(Math.round(s.price[r]-even)))));
    const wants=E.equalSplit(state.people.map(p=>p.bids),s.room),many=wants.filter(x=>x.length).length,left=s.envy.filter(x=>x>0).length;
    const out=[...notices(s),h('div',{class:'split'},
      h('table',{class:'pay'},h('thead',{},h('tr',{},['室友','房間','每月付','和均分比'].map((t,k)=>h('th',{scope:'col',class:k>1?'num':''},t)))),h('tbody',{},rows)),
      h('div',{class:'versus'},h('h3',{},'有誰會想換房？'),
        h('div',{class:'score'},h('div',{class:'ours'},h('strong',{},left?`${left} 組`:'沒有人'),h('span',{},'照這個分法')),h('div',{},h('strong',{},many?`${many} 組`:'沒有人'),h('span',{},`同樣的房間，每人均分 ${nt(Math.round(even))}`))),
        h('p',{},left?'差距只剩取整的零頭，金額寫在上面。':'以每個人自己的出價來看，現在這間扣掉房租後都最划算，換到別間不會更好。')))];
    const names=state.rooms.map(r=>r.name);
    if(!state.open)out.push(h('div',{class:'gate'},h('div',{},h('h3',{},'每個人怎麼看每間房'),h('p',{},'這張對照表看得出所有人的出價，先問過大家再打開。')),button('打開對照表',()=>{state.open=true;save();render();$('views')?.focus()})));
    else{
      const all=s.surplus.flat(),high=Math.max(0,...all),low=Math.min(0,...all),wide=high-low||1,zero=-low/wide*100;
      out.push(h('div',{class:'views',id:'views',tabindex:'-1'},h('div',{class:'row'},h('h3',{},'每個人怎麼看每間房'),button('收起來',()=>{state.open=false;save();render()},'text')),
        h('p',{class:'lead'},'數字是「自己的出價減掉那間的房租」，越高越划算。'+(left?'除了取整留下的零頭，每個人分到的房間都是自己這幾間裡最高的。':'每個人分到的房間，都是自己這幾間裡最高的。')),
        h('table',{class:innerWidth<=700||state.rooms.length>5&&innerWidth<1180?'matrix stack'+(state.rooms.length>5?' many':''):state.rooms.length>5?'matrix many':'matrix'},h('thead',{},h('tr',{},h('th',{scope:'col'},'室友'),state.rooms.map((r,k)=>h('th',{scope:'col'},r.name,h('small',{},nt(s.price[k])))))),
          h('tbody',{},s.surplus.map((row,i)=>h('tr',{},h('th',{scope:'row'},who(i)),row.map((x,r)=>{
            const mine=s.room[i]===r,b=h('i',{class:x<0?'bar minus':'bar','aria-hidden':'true'}),w=Math.abs(x)/wide*100;b.style.cssText=`width:${w}%;left:${x<0?zero-w:zero}%`;
            return h('td',{class:mine?'mine':''},h('span',{class:'roomName'},names[r]),h('b',{},signed(x)),mine&&h('em',{},'住這間'),h('small',{},`出 ${plain(state.people[i].bids[r])}，付 ${signed(s.price[r]).replace('+','')}`),track(b,zero));
          })))))));
      if(many)out.push(h('div',{class:'swap'},h('h3',{},'如果每個人都付一樣多'),h('ul',{},wants.map((w,i)=>w.length?h('li',{},h('b',{},who(i)),'會想換到',h('b',{},w.map(x=>names[x.room]).join('、')),`，最多覺得值得多付 ${nt(w[0].gap)}`):null))));
    }
    out.push(h('div',{class:'fine'},h('h3',{},'參考之前'),h('ul',{},h('li',{},'這是依大家自填的出價算出的建議，不是契約。簽約前請再和室友、房東確認。'),h('li',{},'知道別人的出價，就有機會靠亂填佔便宜。請各填各的，算完再攤開。'),h('li',{},'水電、網路、押金和管理費沒有算進來，請另外分。'))));
    $('answer').replaceChildren(...out);
  }

  function render(){
    if(!$('guest').hidden)return;
    const s=solved(),n=state.rooms.length,count=state.people.filter(ready).length;
    $('sheetTitle').textContent=`${NUM[n]}間房的分租圖`;$('sample').hidden=!state.demo;$('demo').hidden=!state.demo;
    $('blockRent').textContent=state.rent?nt(state.rent):'還沒填';$('blockEven').textContent=state.rent?nt(Math.round(state.rent/n)):'—';
    const verdict=!state.rent?'先填總房租':!s?`${count} / ${n} 組已出價`:s.negative?'出現負房租':s.maxEnvy?'幾乎沒有人想換':'沒有人想換房';
    $('verdict').textContent=verdict;$('stage').textContent=s?'結果':'進度';$('copy').hidden=!s;$('next').hidden=!!s;$('next').textContent=state.rent?'繼續填出價':'填總房租';
    const tags=Array(n).fill(null);if(s)s.room.forEach((r,i)=>{tags[r]={name:who(i),price:s.price[r],share:s.negative?null:Math.round(s.price[r]/state.rent*1000)/10}});
    const text=s?summary():'',key=JSON.stringify([text]),label=s?text:`${NUM[n]}間房的平面示意圖，還沒算出結果。`;
    RentPlan.draw($('plan'),state.rooms,tags,label,s&&key!==lastKey&&lastKey!=='');
    if(key!==lastKey){if(lastKey)$('live').textContent=text;lastKey=key}

    const off=state.people.filter(p=>p.done&&p.bids&&gap(p)!==0).length;$('fix').hidden=!off||!state.rent;
    if(off&&state.rent)$('fix').replaceChildren(h('p',{},`總房租改了，${off} 組的出價加起來對不上。`),button('照原比例換算',()=>{for(const p of state.people)if(p.done&&p.bids&&gap(p)!==0)p.bids=E.rescale(p.bids,state.rent);save();render();toast('已照比例換算，請大家再看一次')}));
    $('bids').replaceChildren(...state.people.map((p,i)=>{
      const ok=ready(p),status=ok?'已出價':p.done?'要重新對齊':p.bids?'要重新確認':'還沒填';
      return h('li',{class:ok?'ok':''},h('span',{class:'dot','aria-hidden':'true'}),h('div',{},h('b',{},who(i)),h('small',{},status)),button(ok?'修改':'填寫',()=>edit(i),'',{'aria-label':tie(ok?'修改':'填寫',who(i),'的出價')}),button('邀請',()=>invite(i),'text',{'aria-label':tie('邀請',who(i),'填寫')}));
    }));
    if(s)results(s);else $('answer').replaceChildren(h('p',{class:'empty'},!state.rent?'填好總房租和每個人的出價，結果會畫在平面圖上。':`還差 ${n-count} 組出價。都填好之後，這裡會列出每個人住哪間、付多少。`));
  }

  state=load()||demo();
  try{const g=JSON.parse(sessionStorage.getItem(GUEST));if(g?.box){const again=E.find(E.invite({id:g.box.id,rent:g.box.rent,rooms:g.box.rooms.map(E.cleanRoom)},{key:g.box.key,name:g.box.name}))?.data;if(again){const ok=Array.isArray(g.bids)&&g.bids.length===again.rooms.length&&g.bids.every(Number.isInteger)&&E.sum(g.bids)===again.rent;guest={box:again,bids:ok?g.bids:null,sent:ok&&g.sent===true}}}}catch{}
  setup();render();if(guest)showGuest();readHash();
  addEventListener('hashchange',readHash);
  let width=0;new ResizeObserver(()=>{const w=$('plan').clientWidth;if(w&&w!==width){width=w;requestAnimationFrame(render)}}).observe($('plan'));
  document.fonts?.ready.then(render);
})();
