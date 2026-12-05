(function(root){
  'use strict';
  const {el,mountInline,visit}=root.NudgeFacilityScene,world=root.NudgeGrowthWorld,role=document.body.dataset.observatoryScene;
  const label={observatory:'試用虛擬裝置',planet:'今日委託和星球',builder:'規劃星球建築',yearbook:'翻開成長年鑑',achievements:'打開獎盃櫃'}[role];
  const main=document.querySelector('main');
  const dayKey=['observatory','planet'].includes(role)?new URLSearchParams(root.location.search).get('day'):null;
  let navigation;
  const scene=mountInline({main,title:'天文台・'+label,npc:'stella',
    line:'點一顆星，看看那天的紀錄。',background:'assets/scenes/observatory/observatory_room.webp',
    objects:[{label,x:44,y:72,onSelect:()=>{
      const href=navigation?.hrefFor('demo');
      if(href)root.location.assign(href);else visit(main);
    }}]});
  const host=scene.stage.closest('.facility-inline-scene');
  if(role!=='observatory')main.before(host);
  const dayView=el('section',null,{class:'observatory-day-view',hidden:''});
  if(dayKey){
    for(const item of main.children)item.dataset.sectionHidden='';
    main.prepend(dayView);
  }else if(role==='observatory'&&root.NudgeSectionPages){
    main.append(host);
    navigation=root.NudgeSectionPages.mount({main,indexLabel:'回天文台',scene:host,art:'assets/scenes/observatory/observatory_wide.webp',entries:[
      {id:'demo',label:'試用虛擬裝置',selector:'.observatory-demo, .observatory-devices, .observatory-controls'},
      {id:'devices',label:'我的裝置',selector:'.device-bindings'},
      {id:'achievements',label:'成就星圖',href:'achievements.html'},
      {id:'yearbook',label:'成長年鑑',href:'personal-trends.html'},
      {id:'planet',label:'自律星球',href:'planet.html'},
    ]});
  }
  const nav=el('nav',null,{class:'observatory-links','aria-label':'天文台房間'});for(const [href,text]of [['observatory.html','每週星圖'],['achievements.html','成就星圖室'],['personal-trends.html','成長年鑑'],['planet.html','星球成果']])if(!root.location.pathname.endsWith(href))nav.append(el('a',text,{href}));if(role!=='observatory')host.append(nav);
  const status=el('p','正在讀取紀錄。',{class:'facility-status',role:'status','aria-live':'polite'});scene.stage.append(status);
  let model=null,ctx=null,version=0;const lit=()=>[...stars.querySelectorAll('.observatory-star.is-lit')].map(n=>[parseFloat(n.style.left),parseFloat(n.style.top)+-8]);
  const stars=el('div',null,{class:'observatory-stars','aria-label':role==='achievements'?'成就星圖':'七天成果星座'});scene.stage.append(stars);
  const scope=el('img',null,{src:'assets/scenes/observatory/telescope.webp',alt:'',class:'observatory-telescope'});scene.stage.append(scope);
  const life=root.NudgeObservatoryLife.mount(scene.stage,lit);
  // Everything stands on a spot of the painting, so it stays inside the window
  // and on the floor however the painting is cropped.
  const FOCUS=.3,PLACES={tall:{art:[720,960],scope:[.72,.79,.3],npc:[.47,.75],week:i=>[.2+i*.1,[.27,.23,.2,.19,.2,.23,.27][i]],badge:i=>[.23+i%4*.18,.17+Math.floor(i/4)*.062]},wide:{art:[1440,960],scope:[.5,.69,.12],npc:[.3,.7],week:i=>[.26+i*.08,[.27,.23,.2,.19,.2,.23,.27][i]],badge:i=>[.255+i%8*.07,.19+Math.floor(i/8)*.08]}};
  function arrange(){
    const stage=scene.stage,w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    const place=PLACES[stage.dataset.layout]||PLACES.tall,[aw,ah]=place.art,k=Math.max(w/aw,h/ah),ox=(w-aw*k)/2,oy=(h-ah*k)*FOCUS;
    const at=(u,v)=>[ox+u*aw*k,oy+v*ah*k];stage.style.backgroundPosition='50% '+FOCUS*100+'%';
    const [sx,sy]=at(place.scope[0],place.scope[1]),sw=place.scope[2]*aw*k;Object.assign(scope.style,{left:sx-sw/2+'px',top:sy-sw*327/240+'px',width:sw+'px'});
    const sign=stage.querySelector('.facility-object');if(sign){sign.style.right='auto';sign.style.left=Math.min(sx-sign.offsetWidth/2,w-sign.offsetWidth-8)+'px';sign.style.top=Math.min(sy+6,h-sign.offsetHeight-6)+'px';}
    const npc=stage.querySelector('.facility-npc'),[nx,ny]=at(...place.npc);if(npc){npc.style.left=nx-npc.offsetWidth/2+'px';npc.style.top=ny-npc.offsetHeight+30+'px';}
    [...stars.children].forEach((n,i)=>{const spot=n.matches('.observatory-star')?place.week(i):n.matches('.observatory-badge-star')?place.badge(i):null;if(!spot)return;const [x,y]=at(...spot);n.style.left=x+'px';n.style.top=y+'px';});
    life.redraw();
  }
  new ResizeObserver(arrange).observe(scene.stage);new MutationObserver(arrange).observe(stars,{childList:true});root.addEventListener('resize',arrange);
  function showDay(content){if(!dayKey)return;const back=el('a','← 回星圖',{href:root.location.pathname,class:'section-page-back'});dayView.replaceChildren(back,content);dayView.hidden=false;}
  function clear(){++version;model=null;stars.replaceChildren();showDay(el('p','正在讀取紀錄。'));status.textContent='正在讀取紀錄。';scene.setGuideLine('正在讀取星圖…');life.redraw();}
  document.addEventListener('growth-clear',clear);
  function daily(d){const page=el('section',null,{class:'observatory-day'});page.append(el('h3',Number(d.date.slice(5,7))+' 月 '+Number(d.date.slice(8))+' 日的日誌'),el('p',d.recorded?'已完成的活動':'這天還沒有紀錄。'));const list=el('dl');for(const [k,title,unit]of [['focus','專注／學習','分鐘'],['exercise','運動','分鐘'],['sleep','已記錄睡眠','小時'],['steps','步數','步'],['tasks','完成委託','件']])list.append(el('dt',title),el('dd',String(d[k])+' '+unit));page.append(list);return page;}
  async function load(){clear();const own=version,scope=ctx;if(!scope?.user){status.textContent='登入後看看自己的星圖。';showDay(el('a','登入查看紀錄',{href:'login.html',class:'w-btn'}));return;}status.textContent='正在載入星圖…';try{
      const range=root.NudgeLibrarySceneCore.range(new Date(),1),now=new Date(range.end),[rows,snap]=await Promise.all([world.sessions(scope,range.start,range.end),scope.db.collection('users').doc(scope.user.uid).get({source:'server'})]);world.confirmed(snap);if(!scope.alive()||version!==own)return;if(!snap.exists)throw Error('No owner profile');model=root.NudgeObservatorySceneCore.model(rows,snap.data(),now);
      model.week.days.forEach((d,i)=>{const b=el('a',null,{class:'observatory-star'+(d.recorded?' is-lit':''),href:root.location.pathname.split('/').pop()+'?day='+encodeURIComponent(d.date),'aria-label':d.date+(d.recorded?'，有紀錄，查看日誌':'，還沒有紀錄，查看日誌')});b.append(el('span',d.recorded?'★':'☆',{'aria-hidden':'true'}),el('time',Number(d.date.slice(5,7))+'/'+Number(d.date.slice(8)),{datetime:d.date}));stars.append(b);});
      if(dayKey){
        const saved=model.week.days.find(day=>day.date===dayKey);
        showDay(saved?daily(saved):el('p','這天不在本週星圖上。'));
      }
      status.textContent='本週有 '+model.activeDays+' 天留下紀錄。';
      life.redraw();
    }catch(_){if(!scope.alive()||version!==own)return;clear();status.textContent='資料沒有讀完整，請檢查網路後再試一次。';const retry=el('button','重試讀取',{type:'button',class:'w-btn'});retry.addEventListener('click',load);if(dayKey)showDay(retry);else stars.append(retry);}}
  if(['observatory','planet'].includes(role)){world.connect(c=>{ctx=c;load();return clear;});}
  else if(role==='achievements'){
    status.textContent='正在讀取你的徽章…';const host=document.getElementById('achievementContent'),dialog=document.getElementById('achievementDialog');let selected=null;
    const paintStars=()=>{stars.replaceChildren();const buttons=[...host.querySelectorAll('.achievement-trophy')];status.textContent=buttons.length?'點星星，看這枚徽章怎麼拿到的。':'還沒讀到你的徽章。';buttons.forEach((original,i)=>{const name=original.querySelector('strong').textContent,lit=!original.classList.contains('is-locked'),b=el('button',lit?'★':'☆',{type:'button',class:'observatory-badge-star'+(lit?' is-lit':''),'aria-label':name+(lit?'，已點亮':'，尚未解鎖')});b.title=name;b.addEventListener('click',()=>{selected=b;original.click();});stars.append(b);});scene.setGuideLine(buttons.length?'這些星光來自已確認的徽章取得日期，不根據本機進度補發。':'等紀錄讀好，星星就會亮起來。');};const observer=new MutationObserver(paintStars);const observe=()=>{observer.observe(host,{childList:true,subtree:true});paintStars();};observe();root.addEventListener('pageshow',observe);dialog.addEventListener('close',()=>selected?.isConnected&&selected.focus({preventScroll:true}));root.addEventListener('pagehide',()=>{observer.disconnect();selected=null;stars.replaceChildren();});
  }else{status.textContent=role==='builder'?'先想好下週要蓋什麼，完成目標就更有感。':'這本年鑑記著你完成的事。點書開始翻閱。';}
})(typeof globalThis!=='undefined'?globalThis:this);
