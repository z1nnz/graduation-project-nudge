const test=require('node:test'),assert=require('node:assert/strict');
const {target,destinationForProfile,initialProfile,ensureProfile}=require('../web_dashboard/assets/town_gate_auth.js');
test('gate returns only to the town and initializes no reward balance or authority',()=>{
 assert.equal(target,'town.html');const p=initialProfile({uid:'user_a',email:'a@example.test'},'stamp');
 assert.deepEqual(p.tasks,[]);assert.deepEqual(p.dailySummaries,[]);
 for(const field of ['disciplineCoins','avatarExperienceLedger','developerAccess','staffRole'])assert.equal(field in p,false);
});
test('profile setup preserves existing account data and retries without duplication',async()=>{
 let saved=null,writes=0;
 const db={collection:()=>({doc:()=>({})}),runTransaction:async fn=>fn({get:async()=>({exists:!!saved,data:()=>saved}),set:(_r,v)=>{saved=v;writes++;}})};
 const args={db,user:{uid:'user_a',email:'a@example.test'},stamp:()=>1,alive:()=>true};
 await ensureProfile(args);saved.tasks=[{id:'keep',title:'Existing task'}];await ensureProfile(args);
 assert.equal(writes,1);assert.equal(saved.tasks[0].id,'keep');
 await assert.rejects(ensureProfile({...args,alive:()=>false}));assert.equal(writes,1);
 await assert.rejects(ensureProfile({...args,user:{uid:'anonymous',isAnonymous:true}}));
});
test('only missing characters open onboarding in the town window',()=>{
 assert.equal(destinationForProfile({}),'onboarding.html');
 assert.equal(destinationForProfile({avatarProfile:{faceShapeIndex:0}}),'town.html');
 assert.equal(destinationForProfile({avatarProfile:{faceShapeIndex:15}}),'town.html');
 assert.equal(destinationForProfile({avatarProfile:{faceShapeIndex:'0'}}),'onboarding.html');
});
test('sign-in errors are shown in plain Chinese, never raw Firebase text',()=>{
 const {authErrorText}=require('../web_dashboard/assets/town_gate_auth.js');
 assert.equal(authErrorText({code:'auth/wrong-password',message:'Firebase: The password is invalid'}),'信箱或密碼不正確。');
 assert.equal(authErrorText({code:'auth/invalid-credential'}),'信箱或密碼不正確。');
 assert.equal(authErrorText({code:'auth/user-not-found'}),'信箱或密碼不正確。');
 assert.equal(authErrorText({code:'auth/invalid-email'}),'信箱格式不正確。');
 assert.equal(authErrorText({code:'auth/email-already-in-use'}),'這個信箱已經註冊過了，請直接登入。');
 assert.equal(authErrorText({code:'auth/weak-password'}),'密碼至少要 6 個字元。');
 assert.equal(authErrorText({code:'auth/too-many-requests'}),'嘗試次數太多，請稍後再試。');
 assert.equal(authErrorText({code:'auth/network-request-failed'}),'網路連線中斷，請確認網路後再試。');
 assert.equal(authErrorText({code:'auth/popup-closed-by-user'}),'登入視窗已關閉。');
 assert.equal(authErrorText({code:'auth/some-new-code',message:'Firebase: weird'}),'登入失敗，請重試。');
 assert.equal(authErrorText(new Error('請用自己的帳號登入。')),'請用自己的帳號登入。');
});
test('after login, people return to the page they opened, including a simple #section',()=>{
 const {safeReturn}=require('../web_dashboard/assets/town_gate_auth.js');
 assert.equal(safeReturn('cabin.html#collection'),'cabin.html#collection');
 assert.equal(safeReturn('rooms.html?room=abc#chat'),'rooms.html?room=abc#chat');
 assert.equal(safeReturn('cabin.html#<script>'),null);
 assert.equal(safeReturn('https://evil.test/x.html'),null);
 assert.equal(safeReturn('login.html'),null);
 assert.equal(safeReturn('town.html#x'),null);
});
