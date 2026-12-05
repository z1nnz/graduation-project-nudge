(function(root){
  'use strict';
  const steps=[
    {title:'問題與定位',text:'從一件做得到的小事開始。Nudge 把日常行動、陪伴與回顧放在同一個循環，使用者保留自己的步調。'},
    {title:'日常行動',text:'由你自己選任務、開始活動；動畫不會代替你完成。'},
    {title:'關係與同意',text:'家庭與團體只看本人同意分享的摘要。管理者能提出共同目標，不能替別人完成活動。'},
    {title:'成長回顧',text:'紀錄館整理你完成的活動，也能排下一步；它不是健康或性格診斷。'},
    {title:'驗收與限制',text:'展示時說明使用的版本、資料來源和測試結果；還沒驗證的項目，老實標成待驗。'}
  ];
  function scenarioDraft(title,body){
    if(typeof title!=='string'||!title.trim()||title.trim().length>120||typeof body!=='string'||!body.trim()||body.trim().length>8000)throw Error('請填標題（120 字內）和內容（8000 字內）。');
    return '講稿草稿\n\n'+title.trim()+'\n\n'+body.trim()+'\n';
  }
  function catalogRows(docs){
    return docs.filter(d=>d.data?.status==='published').map(d=>({id:d.id,name:String(d.data.name||'未命名商品'),type:String(d.data.type||'未提供')}));
  }
  const api={steps,scenarioDraft,catalogRows};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const $=id=>document.getElementById(id);
  function node(tag,text){const e=document.createElement(tag);if(text!=null)e.textContent=String(text);return e;}
  function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),0);}
  if($('scenarioForm')){
    let draft=null;
    $('scenarioForm').addEventListener('submit',e=>{e.preventDefault();try{draft=scenarioDraft($('scenarioTitle').value,$('scenarioBody').value);$('scenarioOutput').textContent=draft;$('scenarioDownload').disabled=false;$('scenarioStatus').textContent='草稿好了，記得下載。';}catch(e){$('scenarioStatus').textContent=e.message;}});
    for(const input of $('scenarioForm').querySelectorAll('input,textarea'))input.addEventListener('input',()=>{$('scenarioDownload').disabled=true;draft=null;$('scenarioStatus').textContent='內容改過了，請重新整理成草稿再下載。';});
    $('scenarioDownload').addEventListener('click',()=>{if(draft)download('nudge-presentation-draft.txt',draft);});
  }
  if($('presentationSteps')){
    let current=0,revision=0;
    const paint=()=>{$('presentationTitle').textContent=steps[current].title;$('presentationText').textContent=steps[current].text;for(const [i,b]of [...$('presentationSteps').children].entries())b.setAttribute('aria-pressed',String(i===current));};
    for(const [i,step]of steps.entries()){const b=node('button',step.title);b.type='button';b.addEventListener('click',()=>{current=i;revision++;paint();});$('presentationSteps').append(b);}
    $('presentationNext').addEventListener('click',()=>{current=(current+1)%steps.length;revision++;paint();$('presentationTitle').tabIndex=-1;$('presentationTitle').focus();});
    $('presentationCopy').addEventListener('click',async()=>{const own=revision;try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(steps[current].title+'\n'+steps[current].text);if(own===revision)$('presentationStatus').textContent='已複製這一段。';}catch(_){$('presentationStatus').textContent='瀏覽器不讓我複製，請直接選取文字，或下載整份講稿。';}});
    $('presentationDownload').addEventListener('click',()=>download('nudge-presentation.txt',steps.map(s=>s.title+'\n'+s.text).join('\n\n')));paint();
  }
  // Keep labels and horizontal scrolling usable on the inherited admin forms.
  for(const group of document.querySelectorAll('.admin-form-group')){
    const label=group.querySelector('label'),fields=[...group.querySelectorAll('input,select,textarea')];
    fields.forEach((field,i)=>{if(!field.id)field.id='adminField_'+Math.random().toString(36).slice(2);if(label&&fields.length===1)label.htmlFor=field.id;else if(label&&!field.getAttribute('aria-label'))field.setAttribute('aria-label',label.textContent.trim()+(i?' '+(i+1):''));});
  }
  let started=false,authOff=null,docOff=null,dataOff=null,epoch=0;
  const isAdmin=document.body.dataset.townTool==='admin';
  const stopData=()=>{++epoch;docOff?.();docOff=null;dataOff?.();dataOff=null;if(isAdmin)root.clearAdminWorkbench?.('帳號換了，請重新整理頁面。');if($('toolCatalogList'))$('toolCatalogList').replaceChildren();};
  function boot(){
    if(started||!root.firebase?.apps?.length||(!isAdmin&&!$('toolCatalogList')))return;started=true;
    authOff=root.firebase.auth().onAuthStateChanged(user=>{
      stopData();const own=epoch;
      if(isAdmin)for(const form of document.querySelectorAll('#adminWorkbench form'))form.reset();
      if(!user||user.isAnonymous){if($('toolCatalogStatus'))$('toolCatalogStatus').textContent='請先登入。';return;}
      if(isAdmin){
        docOff=root.firebase.firestore().collection('users').doc(user.uid).onSnapshot({includeMetadataChanges:true},snap=>{
          if(own!==epoch)return;
          if(!snap.exists||snap.metadata.fromCache||snap.metadata.hasPendingWrites){root.clearAdminWorkbench('正在確認權限。');return;}
          const data=snap.data();
          if(data.developerAccess!==true&&!['developer','operator','admin'].includes(data.staffRole)){root.clearAdminWorkbench('這個帳號沒有後台權限。');return;}
          root.enforceAdminAccess();
        },()=>{if(own===epoch)root.clearAdminWorkbench('讀不到權限，請稍後再試。');});
      }else{
        dataOff=root.firebase.firestore().collection('shop_items').where('status','==','published').onSnapshot({includeMetadataChanges:true},snap=>{
          if(own!==epoch)return;$('toolCatalogList').replaceChildren();
          if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){$('toolCatalogStatus').textContent='商品目錄讀取中。';return;}
          const rows=catalogRows(snap.docs.map(d=>({id:d.id,data:d.data()})));
          $('toolCatalogStatus').textContent=rows.length?'這些是已上架的商品，包含還沒開賣或已結束的。':'目前沒有上架的商品。';
          for(const row of rows){const card=node('article');card.append(node('h3',row.name),node('p','商品 ID：'+row.id+'；類型：'+row.type));$('toolCatalogList').append(card);}
        },()=>{if(own===epoch){$('toolCatalogList').replaceChildren();$('toolCatalogStatus').textContent='讀不到商品，請檢查網路後再試。';}});
      }
    });
  }
  document.addEventListener('firebase-ready',boot);document.addEventListener('DOMContentLoaded',boot);
  root.addEventListener('pagehide',()=>{stopData();authOff?.();authOff=null;started=false;});
  root.addEventListener('pageshow',boot);boot();
})(typeof globalThis!=='undefined'?globalThis:this);
