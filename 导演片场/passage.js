import {hall} from './landmarks.js';
import {breadth} from './scale.js';
import {round,sample} from './motion.js';
import {schedule,distance,heading,fixedPaths,stationary} from './space-traffic.js';

const move=/走向|走到|跑向|跑到|冲向|奔向|来到|朝.{1,10}(?:走去|跑去|走远)|往.{1,10}(?:走|跑)/;
const follow=/跟上|追上去|紧跟|跟着走/;
const unplayed=/没有|并未|没再|并不|不要|准备|正要|打算|想要/;
const speed=text=>/跑|冲|奔/.test(text)?2:/快步|急步/.test(text)?1.52:1.18;
const waitTime=text=>{
 const word=text.match(/(?:等|停|迟疑|过)(?:了)?\s*(半|[一二两三四五六七八九十]|\d+(?:\.\d+)?)\s*秒/)?.[1];
 if(word==null)return .8;
 if(word==='半')return .5;
 if(word==='两')return 2;
 return /^\d/.test(word)?Number(word):'零一二三四五六七八九十'.indexOf(word)
};
const mark=text=>/公告栏|布告栏|公示栏|宣传栏|通知栏/.test(text)?'board':
 /楼梯口|楼梯间|楼梯边|入口|楼梯上来/.test(text)?'entry':
 /教室门|门口|门边/.test(text)?'door':/长椅|长凳/.test(text)?'bench':
 /窗前|窗旁|窗边/.test(text)?'window':/礼堂|尽头|另一端|远端/.test(text)?'exit':null;

function cuesFor(scene,cast,notes){
 const text=scene.lines.map(l=>l.text).join('。');
 const actors=cast.map(a=>({a,spot:null,from:null,to:null,speed:1.18}));
 let followCue,unassigned;
 for(const line of scene.lines)for(const part of line.text.split(/[。；！？]/)){
  const hits=actors.map(c=>({c,i:part.indexOf(c.a.name)})).filter(h=>h.i>=0).sort((a,b)=>a.i-b.i);
  if(!hits.length&&move.test(part)&&!unplayed.test(part))unassigned={part,line};
  for(const [{c,i},next] of hits.map((h,j)=>[h,hits[j+1]])){
   const words=part.slice(i+c.a.name.length,next?.i);
   if(unplayed.test(words))continue;
   if(follow.test(words)){followCue={c,wait:waitTime(words),line};continue}
   const action=words.search(move);
   if(action>=0){
    c.from=mark(words.slice(0,action))||c.spot||'entry';
    c.to=mark(words.slice(action));
    c.line=line;c.speed=speed(words)
   }else if(mark(words))c.spot=mark(words)
  }
 }
 const landmark=mark(text);
 const spread=/隔着?半|相距半|隔开半|两头|两端/.test(text);
 let leader,second;
 if(actors.length===2&&followCue){
  second=followCue.c;leader=actors.find(c=>c!==second);
  if(!leader.to&&unassigned){
   leader.to=mark(unassigned.part);leader.line=unassigned.line;leader.speed=speed(unassigned.part);
   notes.push('代词试排为'+leader.a.name+'先走，请核对')
  }
  if(!leader.to){leader.to='exit';notes.push('跟随方向未指定，暂按走廊尽头试排')}
  leader.from=leader.from||leader.spot||landmark||'board';
  second.from=second.spot||'entry';second.to=leader.to;
  second.speed=Math.max(1.52,leader.speed+.25);
  leader.wait=0;second.wait=followCue.wait;
  actors.sort((a,b)=>Number(a===second)-Number(b===second))
 }else if(followCue)notes.push('跟随对象不唯一，请手动指定走位');
 if(/礼堂/.test(text))notes.push('礼堂在景外，先排到走廊尽头');
 if(/(?:走|跑|冲|奔)?[上下](?:了)?楼梯/.test(text))notes.push('只排到平层，台阶上的动作需手动补充');
 for(const [i,c] of actors.entries()){
  if(c.from&&!c.to){
   c.spot=c.from;c.from=null;notes.push(c.a.name+' · 未找到终点，仅排起步站位')
  }
  if(!c.spot)c.spot=spread&&i?'entry':landmark||'board'
 }
 const dialogue=leader?.line&&scene.p.lines.slice(0,leader.line.line-1).some(l=>cast.some(a=>l.startsWith(a.name+'：')||l.startsWith(a.name+':')));
 return {actors,spread,leader,second,intro:dialogue&&!scene.p.drafts?.length?8:0}
}

// Snap acting marks to the reachable component, then solve every route with
// stationary actors blocked and the other moving actors reserved in time.
export function passageRoutes(scene,cast,blocks,notes,reachable){
 const held=a=>scene.retake?.held.has(a.uid);
 const {actors,spread,leader,second,intro}=cuesFor(scene,cast.filter(a=>!held(a)),notes);
 const bay=hall.bays[scene.bay??1],board={x:hall.boardX,z:bay.board};
 const marks={board:{x:board.x+1.06,z:board.z},entry:hall.entry,exit:hall.exit,
  door:{x:-1.08,z:bay.door},window:{x:1.34,z:bay.board},bench:{x:-.48,z:-1.65}};
 const stop=scene.stop||'board';
 if(stop!=='board')marks.board=marks[stop];
 const bounds={w:hall.walkWidth,d:hall.walkDepth};
 const occupied=[],starts=[],ends=[],jobs=[];
 for(const a of cast.filter(held)){
  starts.push(sample(a,0));ends.push(sample(a,scene.retake.length));
  if(stationary(a))occupied.push([sample(a,0)])
 }
 function snap(nav,p,used,name){
  let goal,cost=Infinity;
  for(const q of nav.queue){
   if(used.some(o=>distance(o,q)<1.08))continue;
   const d=distance(q,p);
   if(d<cost){cost=d;goal=q}
  }
  if(!goal)throw Error(name+' 缺少安全停靠位置，请另选站位');
  if(cost>1.1)notes.push(name+' · 原位置不通，请核对替代站位');
  return {x:goal.x,z:goal.z}
 }
 for(const c of actors.filter(c=>!c.from).concat(actors.filter(c=>c.from))){
  const {a,from,to,spot}=c;
  const radius=breadth(a)/2+.09;
  const graph=p=>reachable(bounds,blocks,occupied,radius,p);
  // An actor waiting by the stairs can occupy the usual flood-fill seed.
  const seed=[.08,-1.12,1.08].map(x=>({x,z:hall.entry.z}))
   .find(p=>occupied.every(row=>row.every(q=>distance(p,q)>=radius+.42)));
  if(!seed)throw Error('楼梯口已满，请调整起步站位');
  let nav=graph(seed);
  const preferred={...marks[from||spot]};
  const peers=actors.filter(other=>(other.from||other.spot)===(from||spot));
  if(peers.length>1){
   const order=peers.indexOf(c)-(peers.length-1)/2;
   if((from||spot)==='entry')preferred.x=order*1.3;
   else preferred.z+=order*1.42
  }
  if(spread&&from==='board'&&stop==='board')preferred.z-=hall.boardWidth*.44;
  if(spread&&(from||spot)==='entry')preferred.x=1.14;
  const start=snap(nav,preferred,starts,a.name);
  starts.push(start);c.start=start;
  let goal=start;
  if(from){
   nav=graph(start);
   const target={...marks[to]};
   if(c===second){target.x+=1.14;target.z+=to==='exit'?1.52:-1.52}
   goal=snap(nav,target,ends,a.name);
   if(distance(goal,start)<.45)notes.push(a.name+' · 起终点相近，请调整停靠位置');
   else{
    const cell=nav.queue.find(p=>p.x===goal.x&&p.z===goal.z);
    jobs.push({a,path:nav.path(cell),valid:nav.valid,speed:c.speed,wait:c.wait})
   }
  }else occupied.push([goal]);
  ends.push(goal);Object.assign(a,goal,{y:0})
 }
 for(const c of actors){
  const other=actors.find(o=>o!==c);
  const look=other?.a||(c.to||c.spot)==='board'&&stop==='board'&&board;
  c.a.yaw=look?heading(c.a,look):180
 }
 const limit=(scene.retake?.length||scene.p.drafts?.reduce((n,c)=>n+c.sec,0)||28)-intro-.14;
 const plans=leader&&jobs.length!==2?[]:schedule(jobs,limit,fixedPaths(scene,cast));
 if(!plans.length){
  notes.push('现有时长或路线无法满足走位与等待，仅排终点，原镜头保留');
  return schedule([],0)
 }
 for(const plan of plans){
  plan.beat=leader?.line||actors.find(c=>c.line)?.line;
  if(plan.end+.4<=limit)for(const t of plan.tracks){
   const end=t.keys.at(-1);
   end.yaw=t.keys.at(-2).yaw;
   if(Math.abs(end.yaw-t.a.yaw)<8)continue;
   end.action='turn';
   t.keys.push({x:end.x,y:0,z:end.z,time:round(end.time+.4),yaw:t.a.yaw});
   plan.end=Math.max(plan.end,t.keys.at(-1).time)
  }
  if(!intro||!plan.tracks.length)continue;
  // Leave dialogue and reaction shots at the opening positions. Only the
  // subsequent movement shot starts the walk and the follower's countdown.
  plan.intro=intro;plan.end=round(plan.end+intro);plan.time+=intro;
  for(const t of plan.tracks){
   const b=actors.find(c=>c.a!==t.a);
   for(const k of t.keys)k.time=round(k.time+intro);
   const key={...t.keys[0],yaw:heading(t.keys[0],b.start)};
   t.keys.unshift({...key,time:0,action:'hold'},{...key,time:intro-.4,action:'turn'})
  }
 }
 return plans
}
