const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const core=require('../web_dashboard/assets/observatory_scene_core.js');
test('weekly sky uses only actual confirmed input, deduplicates activity and never invents a starter planet',()=>{
 const rows=[{id:'f1',type:'focus',value:25,endedAt:'2026-11-23T23:00:00.000Z'},{id:'f1',type:'focus',value:25,endedAt:'2026-11-23T23:00:00.000Z'},{id:'future',type:'task',value:1,endedAt:'2026-11-29T23:00:00.000Z'}];
 const m=core.model(rows,{unlockedPlanets:['新手星球','綠洲星球']},'2026-11-24T17:00:00.000Z');assert.equal(m.week.days.length,7);assert.equal(m.activeDays,1);assert.equal(m.week.focus,25);assert.equal(m.base,true);assert.equal(m.planets.count,1);
 const empty=core.model([],{},'2026-11-24T17:00:00.000Z');assert.equal(empty.base,false);assert.equal(empty.activeDays,0);assert.equal(empty.planets.count,0);assert.equal(empty.week.empty,true);
 const legacy=core.model([],{planetCount:2},'2026-11-24T17:00:00.000Z');assert.equal(legacy.base,false);assert.equal(legacy.planets.nodes[0].name,'星球（類型未記錄）');
});
test('multiple growth surfaces share one bootstrap; a failed injected script can retry',()=>{
 const scripts=[],doc={head:{append(n){scripts.push(n);}},createElement(){return {setAttribute(k,v){this[k]=v;},remove(){scripts.splice(scripts.indexOf(this),1);}};},querySelector(){return scripts.find(s=>s.src.startsWith('assets/app.js'))||null;},addEventListener(){},getElementById(){return null;}};
 const root={document:doc,addEventListener(){}};vm.runInNewContext(fs.readFileSync('web_dashboard/assets/growth_world.js','utf8'),root);root.NudgeGrowthWorld.connect(()=>{});root.NudgeGrowthWorld.connect(()=>{});assert.equal(scripts.length,1);scripts[0].onerror();root.NudgeGrowthWorld.connect(()=>{});assert.equal(scripts.length,1);
});
test('the sky only joins days that have records',()=>{
 const calls=[];const g=new Proxy({},{get:(_,k)=>(...a)=>{calls.push(k);}});
 const stage={kids:[],prepend(n){this.kids.unshift(n);},getBoundingClientRect:()=>({width:360,height:680})};let removed=false;
 const root={document:{documentElement:{},createElement:()=>({setAttribute(){},getContext:()=>g,remove(){removed=true;}})},getComputedStyle:()=>({getPropertyValue:()=>''})};
 vm.runInNewContext(fs.readFileSync('web_dashboard/assets/observatory_life.js','utf8'),root);
 let points=[[1,1]];const life=root.NudgeObservatoryLife.mount(stage,()=>points);assert.equal(calls.includes('stroke'),false,'one day has nothing to join');
 points=[[1,1],[5,5],[9,2]];life.redraw();assert.equal(calls.filter(k=>k==='lineTo').length,2);assert.ok(calls.includes('stroke'));life.destroy();assert.ok(removed);
});
