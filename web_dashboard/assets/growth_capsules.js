(function(root) {
  'use strict';
  const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(id);
  const knownCodes={
    'functions/failed-precondition':'尚未到開封時間、已取消，或帳號目前無法操作。',
    'functions/unauthenticated':'請重新登入。',
    'functions/permission-denied':'目前沒有這封信的讀取權限。',
    'functions/already-exists':'這封信已經封存過了，請另寫一封。',
    'functions/invalid-argument':'請確認標題、內容，以及未來的開封日期。',
    'functions/resource-exhausted':'膠囊已經放滿了，請先整理舊的。',
  };
  function parseMetadata(id,data,uid) {
    if(!validId(id)||data?.capsuleId!==id||data?.ownerUid!==uid||data.schemaVersion!==1||
      !['sealed','opened','cancelled'].includes(data.status)||typeof data.title!=='string'||
      typeof data.unlockAt!=='string'||!Number.isFinite(Date.parse(data.unlockAt))||'message' in data)return null;
    return {id,...data};
  }
  function mount(ctx) {
    const {host,ui,uid,db,functions,alive}=ctx,{node,button,message,download,day}=ui;
    let stopped=false,off=null,busy=false,sealId=null;
    const live=()=>!stopped&&alive();
    const form=node('form',null,{class:'museum-panel'});
    const title=node('input',null,{required:true,maxlength:120,autocomplete:'off'});
    const date=node('input',null,{type:'date',required:true});
    const body=node('textarea',null,{required:true,maxlength:8000,rows:8,autocomplete:'off'});
    for(const [label,input] of [['膠囊標題',title],['開封日（當天凌晨 12 點可以打開）',date],['想封存的文字',body]]){
      const l=node('label',label);l.append(input);form.append(l);
    }
    const note=node('p','封存後，到開封日才能打開，也不能再修改。');
    const result=node('section',null,{class:'museum-panel','aria-label':'開封結果',hidden:true});
    const output=node('pre');result.append(node('h2','開封的信'),output);
    const list=node('section',null,{'aria-label':'我的時間膠囊'});
    const error=node('p','還沒封存。',{role:'status'});
    async function call(action,id,payload) {
      if(!live()||ctx.demo)throw Error('read-only');
      const response=await functions.httpsCallable('manageGrowthCapsule')({action,capsuleId:id,...payload});
      if(!live())return null;
      const data=response?.data;
      if(!data||typeof data.serverNow!=='string'||
        (action==='delete'?data.status!=='deleted':data.capsule?.ownerUid!==uid||data.capsule?.capsuleId!==id))throw Error('invalid-result');
      return data;
    }
    async function act(fn) {
      if(busy||!live())return;
      busy=true;const buttons=host.querySelectorAll('button');for(const b of buttons)b.disabled=true;
      try{await fn();}
      catch(e){if(live()){error.textContent=knownCodes[e.code]||'這次沒有成功，請檢查網路後再試一次。';message('沒有成功，請再試一次。');}}
      finally{busy=false;if(live())for(const b of host.querySelectorAll('button'))b.disabled=false;}
    }
    const seal=button('確認封存',()=>act(async()=>{
      if(!title.value.trim()||!body.value.trim()||!date.value){error.textContent='請填寫標題、日期與內容。';return;}
      if(!root.confirm('封存後到開封日才能打開，也不能再修改。要封存嗎？'))return;
      if(!sealId){
        if(!root.crypto?.randomUUID)throw Error('no-secure-id');
        sealId='capsule_'+root.crypto.randomUUID().replaceAll('-','_');
      }
      const saved=await call('seal',sealId,{title:title.value,message:body.value,unlockDate:date.value});
      if(!saved||!live())return;
      if(!['sealed','opened'].includes(saved.capsule.status))throw Error('not-sealed');
      title.value='';body.value='';date.value='';sealId=null;
      error.textContent='已封存，到開封日就能打開。';
      message('封存後，內容要等開封那天才看得到。');
    }));
    form.addEventListener('submit',e=>e.preventDefault());
    const fresh=button('寫新的一封',()=>{
      if((title.value||body.value||date.value)&&!root.confirm('清空這份尚未封存的草稿？已封存的信不受影響。'))return;
      title.value='';body.value='';date.value='';sealId=null;error.textContent='新的草稿，尚未封存。';title.focus();
    });
    const row=node('div',null,{class:'museum-row'});row.append(seal,fresh);form.append(note,row,error);host.append(form,result,list);
    if(ctx.demo){seal.disabled=true;message('示範模式不會真的封存。');return()=>{stopped=true;};}
    off=db.collection('users').doc(uid).collection('growth_capsules').onSnapshot({includeMetadataChanges:true},snapshot=>{
      if(!live())return;
      list.replaceChildren(node('h2','我的膠囊櫃'));
      const cached=snapshot.metadata?.fromCache||snapshot.metadata?.hasPendingWrites;
      message(cached?'這是上次看到的清單，正在更新…':'已讀取你的膠囊。到了開封日就能打開。');
      let count=0;
      for(const doc of snapshot.docs){
        const capsule=parseMetadata(doc.id,doc.data(),uid);if(!capsule)continue;count++;
        const card=node('article',null,{class:'museum-panel','data-capsule-state':capsule.status});
        const controls=node('div',null,{class:'museum-row'});
        if(capsule.status!=='cancelled'){
          // Always ask the server; changing Date.now() never unlocks content.
          const open=action=>act(async()=>{
            result.hidden=true;output.textContent='';
            const response=await call(action,capsule.id);
            if(!response||!live())return;
            if(typeof response.capsule.message!=='string')throw Error('missing-body');
            if(action==='export')download('nudge-capsule.txt',response.capsule.title+'\n\n'+response.capsule.message);
            else{result.dataset.openedId=capsule.id;result.hidden=false;output.textContent=response.capsule.title+'\n\n'+response.capsule.message;result.tabIndex=-1;result.focus();}
            error.textContent='這是你寫給自己的內容。';
          });
          controls.append(button('打開膠囊',()=>open('open')),button('下載',()=>open('export')),
            button('取消封存',()=>act(async()=>{
              if(!root.confirm('取消封存？裡面的文字會永久清掉。'))return;
              await call('cancel',capsule.id);
              if(live()){output.textContent='';result.hidden=true;error.textContent='已取消，文字已清掉。';}
            })));
        }
        controls.append(button('刪除膠囊',()=>act(async()=>{
          if(!root.confirm('永久刪除這個膠囊？其他裝置也會一起刪掉。'))return;
          await call('delete',capsule.id);
          if(live()){output.textContent='';result.hidden=true;error.textContent='已刪除膠囊。';}
        })));
        card.append(node('h3',capsule.title),node('p','開封日：'+day(capsule.unlockAt)),node('strong',{sealed:'封存中',opened:'已開封',cancelled:'已取消'}[capsule.status],{class:'museum-state'}),controls);
        list.append(card);
      }
      if(snapshot.docs.length>count)list.append(node('p','有些膠囊暫時讀不出來，請稍後再試。'));
      if(!count&&!snapshot.docs.length)list.append(node('p','還沒有膠囊。',{class:'museum-empty'}));
      if(!snapshot.docs.some(d=>d.id===result.dataset.openedId&&d.data().status==='opened')){output.textContent='';result.hidden=true;}
    },()=>{if(live()){output.textContent='';result.hidden=true;list.replaceChildren(node('p','清單讀取失敗，請重新整理或重新登入。'));message('讀不到膠囊，請檢查網路後再試一次。');}});
    return()=>{stopped=true;off?.();body.value='';title.value='';output.textContent='';result.hidden=true;};
  }
  const api={validId,parseMetadata,mount};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.NudgeGrowthCapsules=api;
})(typeof globalThis!=='undefined'?globalThis:this);
