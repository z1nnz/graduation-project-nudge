(function(root) {
  'use strict';
  const routes = Object.freeze([
    {id:'home',file:'personal.html',label:'紀錄館',description:'翻開屬於你的成長篇章。'},
    {id:'trends',file:'personal-trends.html',label:'行動年鑑',description:'看看這一週、這個月完成了什麼。',feature:'review'},
    {id:'weather',file:'personal-weather.html',label:'生活天氣',description:'回顧已發生的行動，不預測你的未來。',feature:'review'},
    {id:'pressure',file:'personal-pressure.html',label:'溫柔整理',description:'回顧最近的步調，為下一步留一點空間。',feature:'review'},
    {id:'skills',file:'personal-skill-tree.html',label:'技能書籤',description:'看看這段期間達成了哪些小里程碑。',feature:'review'},
    {id:'strategy',file:'personal-template.html',label:'下一步工坊',description:'寫下你的下一步，要不要做由你決定。',feature:'tools'},
    {id:'letter',file:'personal-letter.html',label:'未來的信',description:'寫下此刻，保存、修改或帶走。',feature:'tools'},
    {id:'capsules',file:'personal-time-capsule.html',label:'時間膠囊',description:'封存一封只屬於你、到期才能讀的信。',feature:'capsules'},
    {id:'identity',file:'personal-identity.html',label:'自律身分書',description:'依你完成的行動整理，不是性格診斷。',feature:'identity'},
  ]);
  const sources = Object.freeze({
    activity:'activity_sessions: authenticated actor, completed only; Cloud-written',
    identity:'discipline_identity_snapshots: authenticated owner; Cloud-written',
    tools:'users/{authenticated uid}/growth_documents: private owner-authored text',
    capsules:'growthCapsule callable: private server-only content, server unlock time',
    rewards:'Not derived here. Personal rewards and relationship outcomes remain separate.',
  });
  function routeFor(file) { return routes.find(r => r.file === file) || routes[0]; }
  function returnRoute(available) { return 'town.html'; }
  const api = {routes,sources,routeFor,returnRoute};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NudgeGrowthMuseumCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
