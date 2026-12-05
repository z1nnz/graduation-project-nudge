(function(root){
  'use strict';
  function mount(ctx){
    const {host,ui,uid,db,alive}=ctx,{node,button,message}=ui;
    const content=node('div'),controls=node('div',null,{class:'museum-row'});host.append(controls,content);
    let stopped=false,busy=false,off=null,version=0;const live=()=>!stopped&&alive();
    const empty=text=>{content.replaceChildren(node('h2','你的身分書'),node('p',text));};
    function render(raw){
      const snapshot=root.NudgeDisciplineIdentityContract.parseDisciplineIdentity(uid,raw);
      content.replaceChildren();
      const intro=node('section',null,{class:'museum-panel'});
      intro.append(node('h2',snapshot.persona.title),node('p',snapshot.persona.description),node('p','只有你看得到；不會公開給好友、家庭或團體。'));
      content.append(intro);
      if(snapshot.metrics.completedSessions===0)content.append(node('p','最近 28 天還沒有完成的活動。',{class:'museum-empty'}));
      const grid=node('section',null,{class:'museum-grid','aria-label':'身分書的數字'});
      for(const [key,label,unit]of [['activeDays','有活動的日子','天'],['completedSessions','完成的活動','次'],['focusMinutes','專注','分鐘'],['exerciseMinutes','運動','分鐘']]){
        const card=node('article',null,{class:'museum-panel'});card.append(node('h3',label),node('strong',snapshot.metrics[key]+' '+unit));grid.append(card);
      }
      content.append(grid);
      const next=node('section',null,{class:'museum-panel'});next.append(node('h2','為下一步留一點空間'),node('p',snapshot.recovery.message),
        node('p','可以先專注 '+snapshot.recovery.recommendedFocusMinutes+' 分鐘。'),
        node('a','到專注書桌',{href:'focus-desk.html',class:'museum-button'}));content.append(next);
      const source=node('details');source.append(node('summary','這些數字怎麼算'),
        node('p',ui.day(snapshot.window.startedAt)+' 到 '+ui.day(snapshot.window.endedAt)),node('p','上次更新：'+ui.when(snapshot.updatedAt)),
        node('p','整理最近 28 天完成的行動（每天早上 5 點換日）；會跟著新的行動改變，不是性格或健康診斷。'));content.append(source);
      message('這是你最新的身分書。');
    }
    const refresh=button('用最新紀錄更新',async()=>{
      if(busy||!live())return;busy=true;refresh.disabled=true;const ownVersion=version;
      try{
        const result=await ctx.functions.httpsCallable('refreshDisciplineIdentity')({});
        if(live()&&ownVersion===version)render(result?.data?.snapshot);
      }catch(_){if(live()){empty('這次沒有更新成功，請檢查網路後再試一次。');message('這次沒有讀到身分書，請再試一次。');}}
      finally{busy=false;if(live())refresh.disabled=false;}
    });refresh.id='refreshDisciplineIdentityBtn';controls.append(refresh);
    empty('正在讀取你的身分書…');
    off=db.collection('discipline_identity_snapshots').doc(uid).onSnapshot({includeMetadataChanges:true},snap=>{
      if(!live())return;++version;
      if(snap.metadata?.fromCache||snap.metadata?.hasPendingWrites){empty('還沒連上網路，請連線後再試一次。');message('還沒有讀到，請再試一次。');return;}
      if(!snap.exists){empty('按上面的「用最新紀錄更新」，就會整理出第一份。');message('你還沒有身分書。');return;}
      try{render(snap.data());}catch(_){empty('這份身分書讀不出來，請重新更新。');message('讀不到這份身分書。');}
    },()=>{if(live()){empty('讀不到，請檢查網路後再試一次。');message('身分書讀取失敗，請再試一次。');}});
    return()=>{stopped=true;off?.();content.replaceChildren();};
  }
  root.NudgeGrowthIdentity={mount};
})(typeof globalThis!=='undefined'?globalThis:this);
