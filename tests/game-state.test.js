'use strict';
// Run with `node tests/game-state.test.js`. No packages or browser required.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const nodes = new Map();
const listeners = new Map();
const paint = new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(target,key)=>key in target?target[key]:()=>{}});
function element(id) {
 if (!nodes.has(id)) nodes.set(id, {
  id, open:false, hidden:false, disabled:false, value:'', textContent:'', innerHTML:'', width:960,height:520, tagName:'BUTTON',dataset:{},
  style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},attrs:{},events:{},
  setAttribute(k,v){this.attrs[k]=v},querySelector(){return element(id+'-child')},getContext:()=>paint,
  addEventListener(k,f){(this.events[k]??=[]).push(f)},focus(){},showModal(){this.open=true},
  close(){this.open=false;for(const f of this.events.close||[])f()},setPointerCapture(){},
  closest(){return null},getBoundingClientRect(){return {left:0,top:0,width:this.width,height:this.height}}
 });
 return nodes.get(id);
}
const choices=['claw','darts','wheel'].map(game=>{const e=element(game+'-choice');e.dataset.game=game;return e});
let stored=null;
const document={hidden:false,documentElement:element('root'),getElementById:element,querySelector:()=>[...nodes.values()].find(n=>n.open)||null,
 querySelectorAll:s=>s==='[data-game]'?choices:[],addEventListener(k,f){(listeners.get(k)||listeners.set(k,[]).get(k)).push(f)}};
const window={matchMedia:()=>({matches:false}),addEventListener(){}};
const context=vm.createContext({document,window,localStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v},requestAnimationFrame(){},setTimeout:()=>0,clearTimeout(){},console,Math});
const source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
vm.runInContext(source,context);
const games=fs.readFileSync(path.join(__dirname,'..','games.js'),'utf8');
vm.runInContext(games.replace('window.arcadeGames = {', 'window.probe = {dart,wheel,throwDart,beginCharge,releaseSpin,updateDarts,updateWheel,selectedWedge,captureQuest,switchGame,syncExtras,drawDarts,drawWheel};\n  window.arcadeGames = {'),context);
const run=code=>vm.runInContext(code,context);
function check(name,code){assert.equal(run(code),true,name);console.log('PASS '+name)}
check('existing queue initializes both games',`window.probe.dart.balloons.length===6 && window.probe.wheel.slots.length===6`);
run(`window.probe.switchGame('darts');window.probe.dart.aim={x:0,y:0};window.probe.throwDart();window.probe.updateDarts(.25);window.probe.updateDarts(.7);`);
check('miss does not consume a task or award rewards',`state.tasks.length===6 && !state.active && state.tokens===0 && window.probe.dart.mode==='aim'`);
run(`window.probe.dart.aim={x:window.probe.dart.balloons[0].x,y:window.probe.dart.balloons[0].y};window.probe.throwDart();window.probe.switchGame('wheel');`);
check('game switching is locked during a throw',`currentGame==='darts' && isGameBusy()`);
run(`window.probe.updateDarts(.25);window.probe.updateDarts(.8);`);
check('hit reveals exactly one task in the quest dialog',`!!state.active && state.tasks.length===5 && $('quest-dialog').open`);
run(`const activeId=state.active.id;window.probe.captureQuest(state.tasks[0].id);`);
check('another game cannot overwrite an active task',`state.active.id===activeId && state.tasks.length===5`);
run(`complete();complete();$('win-dialog').close();`);
check('first flame explains rewards', "!$('first-flame').hidden && JSON.parse(localStorage.getItem('taskcade-v2')).explained");
check('completion credits rewards once',`state.tokens===10 && state.tickets===20 && state.completed===1`);
run(`window.probe.switchGame('wheel');window.probe.beginCharge();window.probe.updateWheel(.7);window.probe.releaseSpin();`);
check('charged wheel has angular velocity',`window.probe.wheel.mode==='spin' && window.probe.wheel.velocity>10`);
run(`for(let i=0;i<600 && window.probe.wheel.mode==='spin';i++)window.probe.updateWheel(1/60);const expectedWheelId=window.probe.wheel.slots[window.probe.wheel.winner].id;window.probe.updateWheel(1);`);
check('wheel captures the task visibly beneath its pointer',`state.active.id===expectedWheelId && state.tasks.length===4`);
run(`putBack();`);
check('returned tasks reappear across games and cost five tokens',`!state.active && state.tokens===5 && state.tasks.length===5 && window.probe.dart.balloons.length===5 && window.probe.wheel.slots.length===5`);
run(`window.probe.beginCharge();switchView('tasks');`);
check('leaving a charging wheel safely cancels its charge',`window.probe.wheel.mode==='idle' && !isGameBusy()`);
run(`switchView('arcade');state.tasks=[{id:'only',title:'One remaining task',category:'school'}];sync();window.probe.beginCharge();window.probe.releaseSpin();for(let i=0;i<600&&!state.active;i++)window.probe.updateWheel(1/60);`);
check('single-task wheel selects that task without duplicating the queue',`state.active.id==='only' && state.tasks.length===0`);
run(`complete();$('win-dialog').close();`);
check('empty queue disables both games',`$('throw-dart').disabled && $('spin-wheel').disabled && !$('darts-empty').hidden && !$('wheel-empty').hidden`);
check('stored progress matches reward accounting',`JSON.parse(localStorage.getItem('taskcade-v2')).tokens===15 && JSON.parse(localStorage.getItem('taskcade-v2')).completed===2`);
run(`window.probe.drawDarts();window.probe.drawWheel();`);
console.log('PASS canvas drawing with an empty queue');

check('two tasks on the same date only count once', 'state.days.length===1 && streakStats(localDay()).count===1');
run('state.days=[]; const firstDay=localDay(new Date(2026,11,30)); recordDay(firstDay); recordDay(firstDay+1);');
check('streak crosses the new year', 'recordDay(localDay(new Date(2027,0,1))).bonus===15');
check('same-day repeat has no bonus', 'recordDay(firstDay+2).bonus===0');
check('streak remains until a full day is missed', 'streakStats(firstDay+3).count===3 && streakStats(firstDay+4).count===0');
run('recordDay(firstDay+4);recordDay(firstDay+5);');
check('reaching a previous milestone does not duplicate the bonus', 'recordDay(firstDay+6).bonus===0');
check('later milestones award once each', 'Array.from({length:27},(_,i)=>recordDay(firstDay+7+i).bonus).reduce((a,b)=>a+b,0)===255 && streakStats(firstDay+33).best===30');
run('state.days=[localDay()-2,localDay()-1];state.active={id:"bonus",title:"Complete a task",category:"school"};const oldTickets=state.tickets;complete()');
check('bonus and date are saved with the normal reward', 'JSON.parse(localStorage.getItem("taskcade-v2")).tickets===oldTickets+35 && JSON.parse(localStorage.getItem("taskcade-v2")).days.length===3');
check('later wins skip the explanation', "$('first-flame').hidden");
run('const today=localDay();state.days=[today];state.tickets=40;buyFreeze();buyFreeze();buyFreeze();');
check('two purchases spend 40 tickets and stop at capacity','state.tickets===0 && state.freezes.length===2');
run('protectDays(today+2);protectDays(today+2)');
check('one skipped day consumes one freeze once','state.freezes.length===1 && state.frozen.length===1 && streakStats(today+2).count===1 && !streakStats(today+2).done');
check('a frozen day does not earn a milestone', 'recordDay(today+2).count===2 && recordDay(today+3).bonus===15');
run('protectDays(today+6)');
check('one freeze cannot protect two days','streakStats(today+6).count===0 && streakStats(today+6).best===3 && state.freezes.length===0');
run('state.days=[today-3];state.frozen=[];state.tickets=20;buyFreeze();protectDays(today);');
check('buying today cannot repair a past gap','state.freezes.length===1 && streakStats(today).count===0');
run('state.days=[];protectDays(today+5)');
check('unused freeze stays stored without a streak','state.freezes.length===1');
