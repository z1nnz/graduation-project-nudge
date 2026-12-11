(function(root){
  'use strict';
  const target='town.html';
  function destinationForProfile(profile,next){
    if(next==='weekly-planner')return 'weekly-planner.html';
    if(next==='personal')return 'personal.html';
    return Number.isInteger(profile?.avatarProfile?.faceShapeIndex)&&profile.avatarProfile.faceShapeIndex>=0?target:'onboarding.html';
  }
  function initialProfile(user,stamp){
    return {id:user.uid,email:user.email||'',nickname:'自律使用者',myNudgeId:'NDG_'+user.uid.substring(0,6).toUpperCase(),
      username:'NDG_'+user.uid.substring(0,6).toUpperCase(),planetCount:0,weeklyPlanetEarned:false,tasks:[],dailySummaries:[],createdAt:stamp,updatedAt:stamp};
  }
  async function ensureProfile({db,user,stamp,alive}){
    if(!user?.uid||user.isAnonymous)throw Error('請用自己的帳號登入。');
    const ref=db.collection('users').doc(user.uid);
    const profile=await db.runTransaction(async tx=>{
      const existing=await tx.get(ref);
      if(!alive())throw Error('帳號已切換，請重新操作。');
      if(!existing.exists){const data=initialProfile(user,stamp());tx.set(ref,data);return data;}return existing.data();
    });
    if(!alive())throw Error('帳號已切換，舊回應已忽略。');
    return profile;
  }
  // Firebase errors arrive as English codes; people see a short Chinese reason instead.
  const authMessages={
    'auth/wrong-password':'信箱或密碼不正確。','auth/invalid-credential':'信箱或密碼不正確。','auth/invalid-login-credentials':'信箱或密碼不正確。',
    'auth/user-not-found':'信箱或密碼不正確。','auth/invalid-email':'信箱格式不正確。','auth/missing-password':'請輸入密碼。',
    'auth/email-already-in-use':'這個信箱已經註冊過了，請直接登入。','auth/weak-password':'密碼至少要 6 個字元。',
    'auth/too-many-requests':'嘗試次數太多，請稍後再試。','auth/network-request-failed':'網路連線中斷，請確認網路後再試。',
    'auth/popup-closed-by-user':'登入視窗已關閉。','auth/cancelled-popup-request':'登入視窗已關閉。','auth/popup-blocked':'瀏覽器擋下了登入視窗，請允許彈出視窗後再試。',
    'auth/account-exists-with-different-credential':'這個信箱已用其他方式註冊，請改用原本的登入方式。','auth/user-disabled':'這個帳號已停用。'
  };
  function authErrorText(e){
    if(e?.code&&String(e.code).startsWith('auth/'))return authMessages[e.code]||'登入失敗，請重試。';
    const text=String(e?.message||'');
    return !text||/firebase|\(auth\//i.test(text)?'登入失敗，請重試。':text;
  }
  // Only a same-site page, optionally with a query and a plain #section, is a place to return to.
  function safeReturn(requested){
    const value=String(requested||'');
    return /^[a-z0-9_-]+\.html(?:\?[^#]*)?(?:#[a-z0-9_-]{1,40})?$/i.test(value)&&!/^(?:index|town|login)\.html(?:[?#]|$)/i.test(value)?value:null;
  }
  const api={target,destinationForProfile,initialProfile,ensureProfile,authErrorText,safeReturn};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  if(!document.querySelector('[data-town-gate="login"]'))return;
  const $=id=>document.getElementById(id),form=$('loginForm'),submit=$('submitBtn'),error=$('errorMsg'),note=$('gateAuthStatus');
  let auth=null,db=null,authOff=null,busy=false,started=false,epoch=0;
  const buttons=[...document.querySelectorAll('button')];
  function sayError(text){error.textContent=text;error.hidden=!text;}
  function lock(value){busy=value;buttons.forEach(b=>b.disabled=value||!auth);for(const i of form.querySelectorAll('input'))i.disabled=value;}
  function clearPreview(){
    for(const key of ['nudgePreviewMode','nudgePreviewRole','nudgeActiveDemoUserId','nudgePostLoginRedirect'])localStorage.removeItem(key);
  }
  const modeUrl = new URL(root.location.href);
  const register = modeUrl.searchParams.get('mode') === 'register';
  if (register) modeUrl.searchParams.delete('mode');
  else modeUrl.searchParams.set('mode', 'register');
  $('gateSwitch').href = modeUrl.href;
  $('gateSwitch').textContent = register ? '已有帳號，去登入' : '建立帳號';
  $('gateFormTitle').textContent = register ? '建立 Nudge 帳號' : '登入 Nudge';
  submit.textContent = register ? '建立帳號' : '登入';
  $('groupConfirm').hidden = !register;
  $('inputConfirmPassword').required = register;
  $('inputPassword').autocomplete = register ? 'new-password' : 'current-password';
  document.querySelectorAll('[data-password-toggle]').forEach(b=>b.addEventListener('click',()=>{
    const input=$(b.dataset.passwordToggle),visible=input.type==='password';input.type=visible?'text':'password';b.setAttribute('aria-pressed',String(visible));b.textContent=visible?'隱藏密碼':'顯示密碼';
  }));
  async function finish(user,ownEpoch){
    const profile=await ensureProfile({db,user,stamp:()=>root.firebase.firestore.FieldValue.serverTimestamp(),alive:()=>epoch===ownEpoch&&auth.currentUser?.uid===user.uid});
    const requested = localStorage.getItem('nudgePostLoginRedirect') || '';
    const facility = safeReturn(requested);
    clearPreview();localStorage.setItem('nudgeWebLoggedIn','true');localStorage.setItem('nudgeActiveDemoUserId',user.uid);
    const next = new URLSearchParams(root.location.search).get('next');
    const destination = destinationForProfile(profile,next);
    root.location.assign(destination === target && facility ? facility : destination);
  }
  async function perform(signIn,verification=false){
    if(busy||!auth)return;const ownEpoch=epoch;lock(true);sayError('');note.textContent='正在登入並確認帳號資料…';
    try{
      const result=await signIn();
      if(epoch!==ownEpoch)throw Error('登入畫面已離開，請重新操作。');
      if(verification)result.user.sendEmailVerification().catch(()=>{});
      await finish(result.user,ownEpoch);
    }catch(e){
      if(epoch===ownEpoch){sayError('尚未完成：'+authErrorText(e));note.textContent='尚未進入小鎮。若已登入但同步失敗，可按「以目前帳號進入小鎮」重試。';}
    }finally{if(epoch===ownEpoch)lock(false);}
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();if(!form.reportValidity()||!auth||busy)return;
    const email=$('inputEmail').value.trim(),password=$('inputPassword').value;
    if(register&&password!==$('inputConfirmPassword').value){sayError('兩次輸入的密碼不一致。');return;}
    perform(()=>register?auth.createUserWithEmailAndPassword(email,password):auth.signInWithEmailAndPassword(email,password),register);
  });
  $('btnGoogle').addEventListener('click',()=>perform(()=>auth.signInWithPopup(new root.firebase.auth.GoogleAuthProvider())));
  $('btnFacebook').addEventListener('click',()=>perform(()=>auth.signInWithPopup(new root.firebase.auth.FacebookAuthProvider())));
  $('gateContinue').addEventListener('click',()=>perform(async()=>({user:auth.currentUser})));
  $('gateSignOut').addEventListener('click',async()=>{if(busy)return;lock(true);try{await (root.NudgeSignOut ? root.NudgeSignOut() : auth.signOut());clearPreview();note.textContent='輸入信箱和密碼，或用 Google、Facebook 登入。';}catch(e){sayError(authErrorText(e));}finally{lock(false);}});
  $('gateGuest').addEventListener('click',clearPreview);
  async function boot(){
    if(started||!root.firebase?.apps?.length)return;started=true;auth=root.firebase.auth();db=root.firebase.firestore();
    try{await auth.setPersistence(root.firebase.auth.Auth.Persistence.LOCAL);}catch(_){note.textContent='瀏覽器無法保存登入狀態；本次登入仍可嘗試。';}
    if(!started)return;
    authOff=auth.onAuthStateChanged(user=>{
      $('gateCurrentAccount').hidden=!user||user.isAnonymous;
      document.body.classList.toggle('gate-signed-in',Boolean(user&&!user.isAnonymous));
      if(!busy)note.textContent=user&&!user.isAnonymous?'你已經登入了。':'輸入信箱和密碼，或用 Google、Facebook 登入。';
      if(!user){$('inputPassword').value='';$('inputConfirmPassword').value='';}
    });lock(false);
  }
  document.addEventListener('firebase-ready',boot);document.addEventListener('DOMContentLoaded',boot);
  root.addEventListener('pagehide',()=>{++epoch;authOff?.();authOff=null;started=false;$('inputPassword').value='';$('inputConfirmPassword').value='';lock(true);});
  root.addEventListener('pageshow',()=>{busy=false;boot();});boot();
})(typeof globalThis!=='undefined'?globalThis:this);
