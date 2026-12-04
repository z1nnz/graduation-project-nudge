(function(root){
  'use strict';
  function mount(ctx){
    const {host,ui,uid,db,alive}=ctx,{node,button,message}=ui;
    const content=node('div'),controls=node('div',null,{class:'museum-row'});host.append(controls,content);
    let stopped=false,busy=false,off=null,version=0;const live=()=>!stopped&&alive();
    const empty=text=>{content.replaceChildren(node('h2','身分書尚未就緒'),node('p',text));};
    function render(raw){
      const snapshot=root.NudgeDisciplineIdentityContract.parseDisciplineIdentity(uid,raw);
      content.replaceChildren();
      const intro=node('section',null,{class:'museum-panel'});
      intro.append(node('h2',snapshot.persona.title),node('p',snapshot.persona.description),node('p','只有你看得到；不會公開給好友、家庭或團體。'));
      content.append(intro);
      if(snapshot.metrics.completedSessions===0)content.append(node('p','此觀察窗尚無已完成活動；不補入範例。',{class:'museum-empty'}));
      const grid=node('section',null,{class:'museum-grid','aria-label':'身分書的數字'});
      for(const [key,label]of [['activeDays','活躍的自律日'],['completedSessions','已完成活動'],['focusMinutes','專注分鐘'],['exerciseMinutes','運動分鐘']]){
        const card=node('article',null,{class:'museum-panel'});card.append(node('h3',label),node('strong',snapshot.metrics[key]));grid.append(card);
      }
      content.append(grid);
      const next=node('section',null,{class:'museum-panel'});next.append(node('h2','為下一步留一點空間'),node('p',snapshot.recovery.message),
        node('p','可以先專注 '+snapshot.recovery.recommendedFocusMinutes+' 分鐘。'),
        node('a','到專注書桌',{href:'focus-desk.html'}));content.append(next);
      const source=node('details');source.append(node('summary','資料來源與觀察窗'),node('code','discipline_identity_snapshots/'+uid),
        node('p',snapshot.window.startedAt+' — '+snapshot.window.endedAt),node('p','最後更新：'+snapshot.updatedAt),
        node('p','整理最近 28 天完成的行動（每天早上 5 點換日）；會跟著新的行動改變，不是性格或健康診斷。'));content.append(source);
      message('這是你最新的身分書。');
    }
    const refresh=button('用最新紀錄更新',async()=>{
      if(busy||!live())return;busy=true;refresh.disabled=true;const ownVersion=version;
      try{
        const result=await ctx.functions.httpsCallable('refreshDisciplineIdentity')({});
        if(live()&&ownVersion===version)render(result?.data?.snapshot);
      }catch(_){if(live()){empty('更新未完成，請確認登入、網路與網站驗證後重試。');message('這次沒有讀到身分書，請再試一次。');}}
      finally{busy=false;if(live())refresh.disabled=false;}
    });refresh.id='refreshDisciplineIdentityBtn';controls.append(refresh);
    empty('正在讀取你的身分書…');
    off=db.collection('discipline_identity_snapshots').doc(uid).onSnapshot({includeMetadataChanges:true},snap=>{
      if(!live())return;++version;
      if(snap.metadata?.fromCache||snap.metadata?.hasPendingWrites){empty('目前只有快取或尚待同步；請連線後重試。');message('還沒有讀到，請再試一次。');return;}
      if(!snap.exists){empty('按上面的「用最新紀錄更新」，就會整理出第一份。');message('你還沒有身分書。');return;}
      try{render(snap.data());}catch(_){empty('這份身分書讀不出來，請重新更新。');message('讀不到這份身分書。');}
    },()=>{if(live()){empty('讀不到，請檢查網路後再試一次。');message('身分書讀取失敗，請再試一次。');}});
    return()=>{stopped=true;off?.();content.replaceChildren();};
  }
  root.NudgeGrowthIdentity={mount};
})(typeof globalThis!=='undefined'?globalThis:this);
