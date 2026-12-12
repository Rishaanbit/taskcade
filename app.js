'use strict';
const $=id=>document.getElementById(id);
const palette=['#f669be','#70e2ed','#ffe276','#ad91ff','#92e7a2','#ffad7a'];
const themes=[{id:'classic',name:'Midnight candy',color:'#3d2867',sky:'#171536',cost:0},{id:'ocean',name:'Electric tide',color:'#1c555f',sky:'#092c3c',cost:80},{id:'sunset',name:'Cherry bomb',color:'#652546',sky:'#301329',cost:120}];
const samples=[['Practice piano for 20 minutes','personal'],['Prep the club meeting agenda','clubs'],['Finish the math worksheet','school'],['Pack my soccer bag','sports'],['Plan the club fundraiser','clubs'],['Read for 15 minutes','personal']];
const validTask=t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&t.title.trim().length&&['personal','clubs','school','sports'].includes(t.category);
let state={tasks:samples.map((t,i)=>({id:'sample-'+i,title:t[0],category:t[1]})),active:null,tokens:0,tickets:0,completed:0,themes:['classic'],theme:'classic',sound:false};
try{const raw=localStorage.getItem('taskcade-v2')||localStorage.getItem('taskcade-v1');const old=JSON.parse(raw);if(old&&Array.isArray(old.tasks)){state.tasks=old.tasks.filter(validTask);state.active=validTask(old.active)?old.active:null;for(const k of ['tokens','tickets','completed'])if(Number.isFinite(old[k])&&old[k]>=0)state[k]=old[k];state.themes=Array.isArray(old.themes)?old.themes.filter(id=>themes.some(t=>t.id===id)):['classic'];if(!state.themes.includes('classic'))state.themes.push('classic');state.theme=state.themes.includes(old.theme)?old.theme:'classic';state.sound=!!old.sound;state.days=old.days;state.effects=old.effects;state.freezes=old.freezes;state.frozen=old.frozen;state.explained=old.explained===true;}}catch{}
function save(){try{localStorage.setItem('taskcade-v2',JSON.stringify(state));}catch{notify('Your browser cannot save your progress, so it will only last while this page stays open.');}}
let toastTimer;
function notify(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3200);}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
let audio;
function sound(kind='move'){if(!state.sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume();const notes=kind==='win'?[523,659,784,1047]:kind==='catch'?[440,660,880]:kind==='miss'?[240,160]:[330];notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.12;o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.18);});}catch{}}
const canvas=$('game'),ctx=canvas.getContext('2d');
const W=960,H=440,ground=398;
let currentView='arcade',currentGame='claw';
function isGameBusy(){return phase!=='aim'||!!window.arcadeGames?.isBusy();}
function focusGame(){(currentGame==='claw'?canvas:$(currentGame==='darts'?'darts-game':'wheel-game')).focus();}
let balls=[],particles=[],keys=new Set(),phase='aim',phaseTime=0,clawX=480,clawY=83,held=null,clawClosed=false,carryStart=480,lastTime=0,misses=0;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function rebuildBalls(){balls=state.tasks.slice(0,30).map((task,i)=>({id:task.id,x:190+(i%10)*73+Math.random()*10,y:ground-29-Math.floor(i/10)*52,r:25+(i%3)*3,vx:0,vy:0,color:palette[i%palette.length],angle:(Math.random()-.5)*.6}));}
function addBall(task){if(balls.length>=30)return;balls.push({id:task.id,x:200+Math.random()*650,y:-35,r:27,vx:(Math.random()-.5)*90,vy:0,color:palette[(state.tasks.length-1)%palette.length],angle:0});}
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function line(points,color,width=4){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='miter';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();}
function pixelBall(b){ctx.save();ctx.translate(Math.round(b.x),Math.round(b.y));ctx.rotate(b.angle);const r=b.r;ctx.beginPath();ctx.moveTo(-r+10,-r);ctx.lineTo(r-10,-r);ctx.lineTo(r,-r+10);ctx.lineTo(r,r-10);ctx.lineTo(r-10,r);ctx.lineTo(-r+10,r);ctx.lineTo(-r,r-10);ctx.lineTo(-r,-r+10);ctx.closePath();ctx.fillStyle=b.color;ctx.fill();ctx.save();ctx.clip();rect(-r,3,r*2,r,'#e4e5f2');rect(-r,3,r*2,5,'#fff7fa');rect(-r,r-8,r*2,8,'#a4a3bd');rect(r-9,-r,9,r*2,'#00000022');rect(-r+8,-r+7,15,6,'#ffffffbb');rect(-r+7,-r+13,7,8,'#ffffff88');rect(-r,0,r*2,4,'#332644');ctx.restore();ctx.strokeStyle='#161126';ctx.lineWidth=4;ctx.stroke();rect(-5,-3,10,11,'#342342');rect(-3,-1,6,6,'#fff9df');ctx.restore();}
function draw(){const theme=themes.find(t=>t.id===state.theme)||themes[0];ctx.clearRect(0,0,W,H);rect(0,0,W,H,theme.sky);const gradient=ctx.createLinearGradient(0,0,0,H);gradient.addColorStop(0,'#54318522');gradient.addColorStop(1,'#9d3f9b44');ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
 for(let x=20;x<W;x+=72){rect(x,30,2,H-60,'#8d72cd13');}for(let y=45;y<H;y+=50)rect(0,y,W,1,'#b08aef0c');
 [[85,115],[790,95],[310,193],[855,230],[625,170],[121,278]].forEach(([x,y],i)=>{rect(x,y,3,11,i%2?'#ae7eea55':'#7ac7eb55');rect(x-4,y+4,11,3,i%2?'#ae7eea55':'#7ac7eb55');});
 rect(0,17,W,12,'#423d61');rect(0,17,W,3,'#b5a5d4');rect(0,30,W,3,'#0c0a1b');for(let x=25;x<W;x+=80)rect(x,19,7,5,'#e8dfff');
 // The prize chute and illuminated floor.
 rect(0,ground+13,W,30,'#1a112b');rect(0,ground+7,W,5,'#cf6ad2');rect(0,ground+12,W,3,'#53304f');for(let x=8;x<W;x+=22)rect(x,ground+21,9,5,'#765382');
 rect(15,315,105,ground-300,'#100d20');rect(18,315,99,4,'#675179');rect(113,310,9,ground-295,'#75e7ee');rect(116,312,3,ground-298,'#dcfbff');ctx.fillStyle='#ffe46c';ctx.font='bold 11px monospace';ctx.textAlign='center';ctx.fillText('PRIZE',64,360);ctx.fillText('OUT',64,376);line([[63,260],[63,292],[52,282],[63,293],[74,282]],'#ffe46c',5);
 // Aim guide follows the actual hit position.
 if(phase==='aim'&&!state.active&&balls.length){ctx.setLineDash([5,10]);line([[clawX,clawY+38],[clawX,ground]],'#65edff33',2);ctx.setLineDash([]);line([[clawX-12,ground+1],[clawX+12,ground+1]],'#7cf1f6',3);}
 balls.forEach(pixelBall);if(held)pixelBall(held);
 rect(clawX-3,28,6,clawY-28,'#68627b');rect(clawX-2,28,2,clawY-28,'#d7cfe6');for(let y=32;y<clawY;y+=8)rect(clawX-3,y,6,2,'#32283e');
 rect(clawX-18,17,36,16,'#aaa3b9');rect(clawX-12,20,24,8,'#ede7fa');rect(clawX-15,clawY-9,30,19,'#aba1c1');rect(clawX-10,clawY-6,20,10,'#f1e8fc');rect(clawX-4,clawY-4,8,6,'#ff70c6');
 const spread=clawClosed?15:32;line([[clawX-12,clawY+7],[clawX-spread,clawY+24],[clawX-spread+3,clawY+42],[clawX-10,clawY+48]],'#100c20',11);line([[clawX+12,clawY+7],[clawX+spread,clawY+24],[clawX+spread-3,clawY+42],[clawX+10,clawY+48]],'#100c20',11);line([[clawX-12,clawY+7],[clawX-spread,clawY+24],[clawX-spread+3,clawY+42],[clawX-10,clawY+48]],'#d8d0e8',6);line([[clawX+12,clawY+7],[clawX+spread,clawY+24],[clawX+spread-3,clawY+42],[clawX+10,clawY+48]],'#a99bc2',6);
 particles.forEach(p=>rect(p.x,p.y,p.size,p.size,p.color));
}
function physics(dt){for(const b of balls){b.vy+=700*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=Math.pow(.3,dt);if(b.y+b.r>ground){b.y=ground-b.r;b.vy=Math.abs(b.vy)>28?-b.vy*.32:0;}if(b.x-b.r<135){b.x=135+b.r;b.vx=Math.abs(b.vx)*.5;}if(b.x+b.r>W-12){b.x=W-12-b.r;b.vx=-Math.abs(b.vx)*.5;}}
 for(let n=0;n<3;n++)for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.01,min=a.r+b.r+1;if(d<min){const nx=dx/d,ny=dy/d,over=(min-d)*.5;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rel<0){a.vx+=rel*nx*.55;a.vy+=rel*ny*.55;b.vx-=rel*nx*.55;b.vy-=rel*ny*.55;}}}
}
function setStatus(title,detail){$('status').textContent=title;$('substatus').textContent=detail;}
function sync(){window.arcadeGames?.sync();const busy=isGameBusy();$('tokens').textContent=state.tokens;$('tickets').textContent=state.tickets;$('task-count').textContent=state.tasks.length;$('machine-count').textContent=state.tasks.length;$('score').textContent='WINS '+String(state.completed).padStart(3,'0');$('drop').disabled=busy||(!state.tasks.length&&!state.active);$('drop').innerHTML=state.active?'QUEST <span>⚑</span>':busy?'…':'DROP <span>↓</span>';$('left').disabled=$('right').disabled=busy||!!state.active||!balls.length;$('active-button').hidden=!state.active;$('empty').hidden=!!state.tasks.length||!!state.active;$('screen-caption').textContent=state.active?'TASK IN PROGRESS':busy?'':'AIM AT A CAPSULE';document.documentElement.style.setProperty('--cabinet',(themes.find(t=>t.id===state.theme)||themes[0]).color);$('sound').setAttribute('aria-pressed',String(state.sound));$('sound').setAttribute('aria-label',state.sound?'Mute sound':'Enable sound');$('sound').querySelector('span').hidden=state.sound;if(state.active)setStatus('TASK SELECTED','Press QUEST to view the selected task.');}
function drop(){if(currentView!=='arcade'||currentGame!=='claw'||isGameBusy())return;if(state.active){openQuest();return;}if(!balls.length){$('task-input').focus();return;}keys.clear();phase='down';phaseTime=0;clawClosed=false;sound();setStatus('LOWERING CLAW','Controls are paused until the grab finishes.');sync();}
function burst(x,y){if(reduced)return;for(let i=0;i<36;i++)particles.push({x,y,vx:(Math.random()-.5)*300,vy:-60-Math.random()*220,life:1.5,size:4+Math.random()*4,color:palette[i%6]});}
function tick(time){const dt=Math.min((time-lastTime)/1000||0,.035);lastTime=time;const modal=!!document.querySelector('dialog[open]');if(!modal&&currentView==='arcade'&&currentGame==='claw'&&!document.hidden){physics(dt);phaseTime+=dt;if(phase==='aim'&&!state.active){const direction=(keys.has('right')?1:0)-(keys.has('left')?1:0);clawX=Math.max(150,Math.min(915,clawX+direction*310*dt));}else if(phase==='down'){clawY+=210*dt;const target=balls.filter(b=>Math.abs(b.x-clawX)<b.r*.78&&clawY+42>=b.y-b.r*.55).sort((a,b)=>a.y-b.y)[0];if(target){held=target;balls=balls.filter(b=>b!==target);clawClosed=true;phase='up';sound('catch');setStatus('CAPSULE CAUGHT','Moving the capsule to the chute.');}else if(clawY>=ground-48){phase='up';clawClosed=true;sound('miss');}}else if(phase==='up'){clawY=Math.max(83,clawY-230*dt);if(held){held.x=clawX;held.y=clawY+49;}if(clawY===83){if(held){phase='carry';carryStart=clawX;phaseTime=0;}else{phase='aim';clawClosed=false;misses++;setStatus('NO CAPSULE CAUGHT','Try lining up the dotted guide with the center of a capsule.');sync();}}}else if(phase==='carry'){const p=Math.min(phaseTime/1,1);clawX=carryStart+(65-carryStart)*(p*p*(3-2*p));held.x=clawX;held.y=clawY+49;if(p===1){phase='deliver';phaseTime=0;clawClosed=false;}}else if(phase==='deliver'){held.y+=330*dt;if(held.y>350){burst(65,330);const task=state.tasks.find(t=>t.id===held.id);held=null;if(task){state.active=task;state.tasks=state.tasks.filter(t=>t.id!==task.id);save();}phase='aim';clawX=480;clawY=83;rebuildBalls();sync();openQuest();}}}
 particles=particles.filter(p=>p.life>0);for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=350*dt;p.life-=dt;}if(currentView==='arcade'&&currentGame==='claw')draw();requestAnimationFrame(tick);}
function openDialog(id){keys.clear();const dialog=$(id);if(!dialog.open)dialog.showModal();}
function openQuest(){if(!state.active)return;$('quest-title').textContent=state.active.title;$('quest-label').textContent='YOUR NEXT QUEST · '+state.active.category.toUpperCase();$('reroll').disabled=state.tokens<5;$('reroll').textContent=state.tokens>=5?'Put it back · 5 tokens':'Put it back · 5 tokens needed';openDialog('quest-dialog');}
function complete(){
 if(!state.active)return;
 state.active=null;
 state.completed++;
 const result=recordDay(localDay());
 const explain=result.fresh&&!state.explained;
 $('first-flame').hidden=!explain;
 if(explain)state.explained=true;
 state.tokens+=10;
 state.tickets+=20+result.bonus;
 save();
 $('quest-dialog').close();
 sound('win');
 if(state.effects)burst(480,150);
 sync();
 renderStreak();
 $('streak-win').hidden=!result.fresh;
 $('win-art').innerHTML=result.fresh?'<span class="fire big-fire"></span>':'★';
 $('win-dialog').classList.toggle('ignite',result.fresh&&state.effects&&!reduced);
 $('day-gain').textContent=result.count+'-day streak';
 $('bonus').textContent=result.bonus?'Milestone bonus · +'+result.bonus+' tickets':'';
 setStatus('TASK COMPLETED','10 tokens and '+(20+result.bonus)+' tickets were added to your balance.');
 openDialog('win-dialog');
 if(explain){
  $('win-heading').tabIndex=-1;
  $('win-heading').focus({preventScroll:true});
 }
 $('win-dialog').scrollTop=0;
}

function putBack(){if(!state.active||state.tokens<5)return;state.tokens-=5;state.tasks.push(state.active);state.active=null;save();$('quest-dialog').close();rebuildBalls();sync();setStatus('YOUR QUEST IS BACK IN THE MACHINE.','The task is available in the queue.');notify('Your quest is back in the machine for 5 tokens.');}
function renderTasks(){$('task-list').innerHTML=(state.active?`<li><span>⚑</span><span>${esc(state.active.title)}<br><small>IN PROGRESS</small></span><button id="reopen" aria-label="Open active quest">↗</button></li>`:'')+state.tasks.map(t=>`<li><span>◉</span><span>${esc(t.title)}<br><small>${esc(t.category.toUpperCase())}</small></span><button data-delete="${esc(t.id)}" aria-label="Remove ${esc(t.title)}" ${isGameBusy()?'disabled':''}>×</button></li>`).join('');if(!state.active&&!state.tasks.length)$('task-list').innerHTML='<li>There are no queued tasks.</li>';$('reopen')?.addEventListener('click',openQuest);}
function renderShop(){renderStreak();$('themes').innerHTML=themes.map(t=>`<div class="theme-row"><span class="theme-swatch" style="background:${t.color}"></span><div><b>${t.name}</b><small>${t.cost?t.cost+' tickets':'Your original cabinet'}</small></div><button data-theme="${t.id}" ${state.theme===t.id||(!state.themes.includes(t.id)&&state.tickets<t.cost)?'disabled':''}>${state.theme===t.id?'EQUIPPED':state.themes.includes(t.id)?'EQUIP':'UNLOCK'}</button></div>`).join('');$('trophies').className='trophies';$('trophies').innerHTML=[['★','FIRST WIN',1],['♜','ON A ROLL',5],['♛','ALL-STAR',15]].map(([icon,name,goal])=>`<div class="trophy ${state.completed<goal?'locked':''}">${icon}<small>${name}<br>${Math.min(state.completed,goal)} / ${goal} QUESTS</small></div>`).join('');}
$('add-form').addEventListener('submit',e=>{e.preventDefault();const title=$('task-input').value.trim();if(!title)return;if(isGameBusy()){notify('Wait for the current play to finish before adding a task.');return;}const task={id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),title,category:$('category').value};state.tasks.push(task);save();addBall(task);$('task-input').value='';sync();sound();notify('Task added to the machine.');});
$('drop').addEventListener('click',drop);$('active-button').addEventListener('click',openQuest);$('complete').addEventListener('click',complete);$('reroll').addEventListener('click',putBack);$('start').addEventListener('click',()=>{$('quest-dialog').close();notify('The selected task is available through View quest.');});
function switchView(view){
 currentView=view;keys.clear();window.arcadeGames?.pauseInput();
 for(const [name,tab] of [['arcade','arcade'],['tasks','tasks'],['shop','prizes']]){
  const selected=name===view;
  $(name+'-view').hidden=!selected;
  $(tab+'-tab').classList.toggle('selected',selected);
  $(tab+'-tab').setAttribute('aria-selected',String(selected));
  $(tab+'-tab').tabIndex=selected?0:-1;
 }
 if(view==='tasks')renderTasks();
 if(view==='shop')renderShop();
}
const viewTabs=[['arcade','arcade'],['tasks','tasks'],['shop','prizes']];
viewTabs.forEach(([view,tab],index)=>{
 const button=$(tab+'-tab');
 button.addEventListener('click',()=>switchView(view));
 button.addEventListener('keydown',e=>{
  let next;
  if(e.key==='ArrowRight')next=(index+1)%3;
  if(e.key==='ArrowLeft')next=(index+2)%3;
  if(e.key==='Home')next=0;
  if(e.key==='End')next=2;
  if(next===undefined)return;
  e.preventDefault();e.stopPropagation();
  switchView(viewTabs[next][0]);$(viewTabs[next][1]+'-tab').focus();
 });
});
$('help').addEventListener('click',()=>openDialog('help-dialog'));
$('add-more').addEventListener('click',()=>{switchView('arcade');$('task-input').focus();});
$('task-list').addEventListener('click',e=>{const button=e.target.closest('[data-delete]');if(!button||isGameBusy())return;state.tasks=state.tasks.filter(t=>t.id!==button.dataset.delete);balls=balls.filter(b=>b.id!==button.dataset.delete);save();renderTasks();sync();});
$('themes').addEventListener('click',e=>{const button=e.target.closest('[data-theme]');if(!button)return;const theme=themes.find(t=>t.id===button.dataset.theme);if(!state.themes.includes(theme.id)){if(state.tickets<theme.cost)return;state.tickets-=theme.cost;state.themes.push(theme.id);}state.theme=theme.id;save();renderShop();sync();});
$('sound').addEventListener('click',()=>{state.sound=!state.sound;save();sync();sound('catch');});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('close',()=>{keys.clear();if(currentView==='arcade')focusGame();else{switchView(currentView);$(currentView==='tasks'?'tasks-tab':'prizes-tab').focus();}});});
function directionFor(key){return ['ArrowLeft','a','A'].includes(key)?'left':['ArrowRight','d','D'].includes(key)?'right':null;}
document.addEventListener('keydown',e=>{if(currentView!=='arcade'||currentGame!=='claw'||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName))return;const dir=directionFor(e.key);if(dir){e.preventDefault();keys.add(dir);}if(e.code==='Space'){e.preventDefault();if(!e.repeat)drop();}});document.addEventListener('keyup',e=>{const dir=directionFor(e.key);if(dir)keys.delete(dir);});window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>keys.clear());
for(const dir of ['left','right']){const b=$(dir);b.addEventListener('pointerdown',e=>{if(b.disabled)return;e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(dir);canvas.focus();});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(dir));b.addEventListener('click',e=>{if(e.detail===0&&phase==='aim'&&!state.active){clawX=Math.max(150,Math.min(915,clawX+(dir==='left'?-28:28)));}});}
// Calendar dates are encoded as day numbers so daylight saving never changes the gap.
const dayMs=86400000;
const rewards=[[3,15],[7,35],[14,70],[30,150]];
state.days=Array.isArray(state.days)?[...new Set(state.days.filter(Number.isSafeInteger))].sort((a,b)=>a-b):[];
state.effects=state.effects!==false;
function localDay(now=new Date()){
 return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/dayMs;
}
const freezePrice=20,freezeLimit=2;
state.freezes=Array.isArray(state.freezes)?state.freezes.filter(Number.isSafeInteger).slice(0,freezeLimit):[];
state.frozen=Array.isArray(state.frozen)?[...new Set(state.frozen.filter(Number.isSafeInteger))]:[];
function protectDays(today){
 const last=state.days.filter(d=>d<today).pop();
 if(last===undefined||state.days.includes(today))return;
 let day=last+1;
 while(day<today){
  if(state.frozen.includes(day)){day++;continue;}
  const slot=state.freezes.findIndex(purchased=>purchased<=day);
  if(slot<0)break;
  state.freezes.splice(slot,1);
  state.frozen.push(day++);
  save();
 }
}
function renderInventory(){
 const n=state.freezes.length,full=n>=freezeLimit,short=state.tickets<freezePrice;
 $('inventory').textContent=n+' of '+freezeLimit+' stored'+(!full&&short?' · '+(freezePrice-state.tickets)+' more tickets needed':'');
 $('freeze-count').textContent='❄ '+n+' of '+freezeLimit+' freezes stored';
 $('buy-freeze').disabled=full||short;
 $('buy-freeze').textContent=full?'Fully stocked':'Buy for '+freezePrice+' tickets';
}
function buyFreeze(){
 const today=localDay();
 protectDays(today);
 if(state.tickets<freezePrice||state.freezes.length>=freezeLimit)return;
 state.tickets-=freezePrice;
 state.freezes.push(today);
 save();sync();renderShop();
 notify('Streak freeze purchased for 20 tickets.');
}
$('buy-freeze').addEventListener('click',buyFreeze);
function streakStats(today){

 let count=0,best=0,last;
 const completed=new Set(state.days);
 for(const day of [...new Set([...state.days,...state.frozen])].sort((a,b)=>a-b)){
  if(day>today)break;
  if(day!==last+1)count=0;
  if(completed.has(day))count++;
  best=Math.max(best,count);
  last=day;
 }
 return {count:last>=today-1?count:0,best,done:completed.has(today)};
}
function recordDay(today){
 protectDays(today);
 const before=streakStats(today);
 if(before.done)return {fresh:false,count:before.count,bonus:0};
 state.days.push(today);
 state.days.sort((a,b)=>a-b);
 const count=streakStats(today).count;
 const milestone=rewards.find(([goal])=>goal===count);
 const bonus=milestone && !state.days.some(day=>day>today) && before.best<count?milestone[1]:0;
 return {fresh:true,count,bonus};
}
function renderStreak(){
 const today=localDay();
 protectDays(today);
 renderInventory();
 const {count,best,done}=streakStats(today);
 $('days').textContent=count;
 $('streak').classList.toggle('lit',done);
 $('streak').setAttribute('aria-label','Daily streak, '+count+(count===1?' day':' days')+'. View streak details');
 $('streak-heading').textContent=count+'-day streak';
 $('personal-best').textContent='Personal best · '+best+(best===1?' day':' days');
 const start=today-(new Date(today*dayMs).getUTCDay()+6)%7;
 const week=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((name,i)=>{
  const day=start+i,checked=state.days.includes(day),frozen=state.frozen.includes(day);
  const date=new Date(day*dayMs).toLocaleDateString(undefined,{timeZone:'UTC',month:'short',day:'numeric'});
  return '<div class="'+(checked?'checked ':frozen?'frozen ':'')+(day===today?'today':'')+'" aria-label="'+date+(day===today?', today':'')+(checked?', completed':frozen?', streak protected':'')+'"><span>'+name+'</span><b>'+(checked?'✓':frozen?'❄':new Date(day*dayMs).getUTCDate())+'</b></div>';
 }).join('');
 $('week').innerHTML=$('win-week').innerHTML=week;
 $('milestones').innerHTML=rewards.map(([goal,amount])=>'<div class="'+(best>=goal?'earned':'')+'"><span>'+(best>=goal?'✓ ':'')+goal+' days</span><b>+'+amount+' tickets</b></div>').join('');
 $('effects').checked=state.effects;
}
$('streak').addEventListener('click',()=>{renderStreak();openDialog('streak-dialog')});
$('effects').addEventListener('change',()=>{state.effects=$('effects').checked;save()});
function refreshAtMidnight(){
 renderStreak();
 const next=new Date();
 next.setHours(24,0,0,100);
 setTimeout(refreshAtMidnight,next.getTime()-Date.now());
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderStreak()});
refreshAtMidnight();
rebuildBalls();sync();requestAnimationFrame(tick);

