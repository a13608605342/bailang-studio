import {hall} from './landmarks.js';
import {passageRoutes} from './passage.js';
import {prepareStates,placeStates} from './space-actions.js';
import {stageInteraction} from './space-interactions.js';
import {rowFor} from './space-intent.js';
import {obstacle,coverage} from './space-coverage.js';
import {aspect} from './format.js';
import {round,sample,shotStart} from './motion.js';
import {stageDrafts} from './staging.js';
import {breadth} from './scale.js';

import {distance,heading,schedule,fixedPaths,closest,stationary} from './space-traffic.js';
const actor=o=>['a','b'].includes(o.kind)&&!o.hide;
function segment(a,b,valid){
 const steps=Math.ceil(distance(a,b)/.08);
 for(let i=1;i<steps;i++){
  const t=i/steps;
  if(!valid({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},t))return false
 }
 return true
}
// Flood from the threshold, then pull the shortest grid path taut where a swept body fits.
function reachable(shell,blocks,cast,radius,from){
 const {w,d,door}=shell,step=.2;
 const start=from||{x:round((door==='left'?-1:1)*(w/2-1)),z:round(-d/2+.48)};
 const valid=p=>Math.abs(p.x)<w/2-radius&&Math.abs(p.z)<d/2-radius&&
  blocks.every(b=>b.o.y>1.9||b.gap(p)>=radius)&&cast.every(a=>a.every(q=>distance(p,q)>=radius+.42));
 if(!valid(start))throw Error('入口被占用，请更换入口或扩大房间');
 const queue=[start],seen=new Set([start.x+','+start.z]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];
  for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const q={x:round(p.x+dx*step),z:round(p.z+dz*step),prev:p};
   const key=q.x+','+q.z;
   if(seen.has(key))continue;
   seen.add(key);
   if(valid(q))queue.push(q)
  }
 }
 return {queue,start,valid,path(goal){
  const path=[];
  for(let p=goal;p;p=p.prev)path.push(p);
  const result=[start];
  for(let i=path.length-1;i>0;){
   let j=0;
   while(j<i-1&&!segment(path[i],path[j],valid))j++;
   result.push(path[j]);i=j
  }
  return result
 }}
}

function direction(scene,a,objects,byId){
 const cue=scene.cues?.find(c=>c.actor===a.name);
 const snippets=[];
 for(const line of scene.lines){
  for(const sentence of line.text.split(/[。；！？]/)){
   const i=sentence.indexOf(a.name);if(i<0)continue;
   let text=sentence.slice(i+a.name.length);
   for(const other of scene.p.people){
    if(other===a.name)continue;
    const j=text.indexOf(other);
    if(j>=0&&/[，,、]\s*$/.test(text.slice(0,j)))text=text.slice(0,j)
   }
   snippets.push(text)
  }
 }
 const text=snippets.join('。');
 const move=text.match(/从([^。；]{1,18}?)(?:走到|走向|跑到|跑向|来到|移到|退到|冲到|冲向|赶到|赶往|奔向|去往|绕到|穿过.{1,10}?到)([^。；]{1,18})/);
 const find=id=>{
  if(!id)return;
  const matches=objects.filter(o=>rowFor(byId,o)?.id===id);
  if(!scene.retake)return matches[0];
  const {bindings}=scene.retake,need=scene.wants.get(id);
  const bound=bindings.get(need?.word)||bindings.get(need?.row.name);
  if(bound)return bound;
  if(matches.length>1){
   if(scene.interaction?.assetId===id)return scene.retake.operated;
   scene.retake.notes.push(a.name+' · '+(need?.word||matches[0].name)+' 有多个实例，请指定目标，未自动选取');
   return
  }
  return matches[0]
 };
 function place(phrase){
  const mentions=[...scene.wants.values()].filter(w=>phrase.includes(w.word)).sort((u,v)=>phrase.indexOf(u.word)-phrase.indexOf(v.word));
  const object=find(mentions[0]?.row.id);
  if(object)return object;
  if(/窗前|窗边|窗旁|窗下|窗台/.test(phrase))return 'window';
  if(/门口|入口|门边|门前|门旁/.test(phrase))return 'door'
 }
 const enter=cue?.entry??/进门|推门|走进|冲进|跑进|快步进|跨进|进屋|走入|进来/.test(text);
 const start=find(cue?.from)||(['window','door'].includes(cue?.from)?cue.from:null)||place(move?.[1]||'');
 const target=find(cue?.target)||place(move?.[2]||text);
 const from=enter?'door':start&&target&&start!==target?start:null;
 if(scene.retake){
  const anchors=[from,target].filter(o=>o?.uid&&scene.retake.added.has(o.uid));
  if(anchors.length)scene.retake.anchors.set(a.uid,anchors.map(o=>o.uid))
 }
 return {target,from,speed:/跑|冲|奔/.test(text)?2:/快步|急步/.test(text)?1.52:1.18}
}
export function accessibleMarks(shell,blocks,radius){
 const nav=reachable(shell,blocks,[],radius);
 return mark=>nav.valid(mark)&&nav.queue.some(p=>distance(p,mark)<.36&&segment(p,mark,nav.valid))
}
// Reserve a reachable stopping area while choosing the floor position.
// A free footprint behind a row of furniture is not a usable acting mark.
export function approachTest(shell,objects,lookup,person){
 const radius=breadth(person)/2+.09;
 const held=objects.filter(o=>actor(o)&&o!==person&&stationary(o)).map(o=>[sample(o,0)]);
 const blocks=objects.filter(o=>lookup(o)).map(o=>obstacle(o,lookup(o)));
 return candidate=>{
  const target=obstacle(candidate,lookup(candidate));
  let nav;
  try{nav=reachable(shell,blocks.concat(target),held,radius)}
  catch{return false}
  return nav.queue.some(p=>distance(p,nav.start)>1.06&&Math.abs(p.x)<shell.w/2-.48&&
   target.gap(p)<1.18&&segment(p,candidate,(q,t)=>blocks.every(b=>b.gap(q)>.03||t>.9)))
 }
}
function prepareRoutes(s,scene,objects,cast,roomBlocks,notes,byId,interaction){
 const reservedBlocks=interaction?.a?roomBlocks.concat(interaction.swept):roomBlocks;
 const {w,d}=s.shell,occupied=[],starts=[],ends=[],jobs=[];
 const held=a=>scene.retake?.held.has(a.uid);
 const fixed=fixedPaths(scene,cast);
 for(const a of cast.filter(held)){
  const last=sample(a,shotStart(s,s.shots.length));
  starts.push(sample(a,0));
  ends.push(last);
  if(stationary(a))occupied.push([last])
 }
 const commands=cast.map((a,i)=>({a,i})).filter(c=>!held(c.a)).map(c=>({...c,...direction(scene,c.a,objects,byId)}));
 commands.sort((a,b)=>Number(!!a.from)-Number(!!b.from)||Number(!!b.target)-Number(!!a.target));
 const moving=commands.filter(c=>c.from);
 const endpoint=(p,used)=>used.every(q=>distance(p,q)>.84);
 for(const {a,i,target,from,speed} of commands){
  const blocks=interaction?.a===a?roomBlocks:reservedBlocks;
  const radius=breadth(a)/2+.09;
  const reserved=interaction?.a&&interaction.a!==a?occupied.concat([interaction.path]):occupied;
  let nav=reachable(s.shell,blocks,reserved,radius);
  const entrance=nav.start;
  const nearWindow={x:-w/2+.64,z:0};
  const locate=o=>o==='door'?entrance:o==='window'?nearWindow:o;
  if(from){
   const source=locate(from);
   const queue=moving.filter(c=>c.from==='door');
   const ahead=from==='door'?queue.length-1-queue.findIndex(c=>c.a===a):0;
   const pref={x:source.x,z:source.z+Math.min(ahead,2)};
   const options=nav.queue.filter(p=>endpoint(p,starts)&&(from==='door'||distance(p,entrance)>1));
   const start=options.reduce((best,p)=>!best||distance(p,pref)<distance(best,pref)?p:best,null);
   if(!start)throw Error(a.name+' 没有可用的起步位置，请腾出入口');
   if(distance(start,source)>2.2)notes.push(a.name+' · 起点附近陈设过密，请复核');
   starts.push(start);
   nav=reachable(s.shell,blocks,reserved,radius,{x:start.x,z:start.z})
  }
  const focus=locate(target),landmark=typeof target==='string';
  const pref=landmark?focus:{x:(i%3-((Math.min(3,cast.length)-1)/2))*1.6,z:d/2-.94-Math.floor(i/3)*1.05};
  let best=Infinity,goal;
  for(const p of nav.queue){
   if(distance(p,entrance)<(target==='door'&&from&&from!=='door'?0:1.06)||Math.abs(p.x)>w/2-.48||!endpoint(p,ends))continue;
   if(from&&distance(p,nav.start)<.55)continue;
   if(!from&&fixed.some(t=>closest([{x:p.x,z:p.z,time:0}],t.keys).min<radius+breadth(t.a)/2))continue;
   let cost=distance(p,pref);
   if(focus&&!landmark){
    cost=cost*.25+Math.abs(distance(p,focus)-.96)*2+Math.max(0,p.z-focus.z)*.88;
    if(!segment(p,focus,(q,t)=>blocks.every(b=>b.o===focus||b.gap(q)>.04||b.top<1.3||t>.85)))cost+=4
   }
   if(cost<best){best=cost;goal=p}
  }
  if(a===interaction?.a&&nav.valid(interaction.mark)){
   let cost=.36;
   for(const p of nav.queue){
    const gap=distance(p,interaction.mark);
    if(gap<cost&&segment(p,interaction.mark,nav.valid)){
     goal={...interaction.mark,prev:gap<.01?p.prev:p};cost=gap
    }
   }
  }
  if(!goal)throw Error(a.name+' 到表演区不通，请扩大空间或调整组合');
  a.x=goal.x;a.z=goal.z;a.y=0;
  ends.push(goal);
  if(!from)occupied.push([goal]);
  if(focus&&distance(goal,focus)>2.2)notes.push(a.name+' · 目标距离较远');
  if(from)jobs.push({a,speed,path:nav.path(goal),valid:nav.valid})
 }
 const talking=cast.length===2&&scene.p.lines.some(l=>cast.some(a=>l.startsWith(a.name+'：')||l.startsWith(a.name+':')));
 for(const {a,target} of commands){
  const other=cast.find(b=>b!==a);
  const look=talking?other:(typeof target==='object'?target:other);
  a.yaw=look?heading(a,look):0
 }
 const duration=scene.retake?.length||scene.p.drafts?.reduce((sum,c)=>sum+c.sec,0)||26;
 const routes=schedule(jobs,duration-.14,fixed);
 if(!routes.length){
  notes.push('无法在当前空间和时长内安全错开 '+jobs.map(j=>j.a.name).join('、')+'，仅预排终点站位');
  return schedule([],0)
 }
 return routes
}
export function directSpace(s,scene,byId,notes,format,interaction){
 const cues=s.shell?prepareStates(s,scene,byId,notes):[];
 const objects=Object.values(s.items).filter(o=>!o.hide),cast=objects.filter(actor);
 const blocks=objects.filter(o=>rowFor(byId,o)).map(o=>obstacle(o,rowFor(byId,o)));
 // A lid can rise well above the base. Reserve the projected height of every planned variant.
 for(const cue of cues){
  const b=blocks.find(b=>b.o.name===cue.name);
  if(!b)continue;
  for(const event of cue.changes){
   const variant=byId.get(event.value.asset?.id);
   if(variant)b.frameTop=Math.max(b.frameTop||b.top,b.o.y+variant.size[1]*b.o.size)
  }
 }
 const corridor=!s.shell&&s.template==='hall';
 if(corridor)for(const o of objects){
  const size=hall.furniture[o.kind];
  if(size&&!rowFor(byId,o))blocks.push(obstacle(o,{size}))
 }
 const ratio=aspect(format);
 const plans=s.shell?prepareRoutes(s,scene,objects,cast,blocks,notes,byId,interaction):corridor?passageRoutes(scene,cast,blocks,notes,reachable):schedule([],0);
 function stage(plan){
  for(const a of cast)if(!scene.retake?.held.has(a.uid))delete a.keys;
  for(const {a,keys} of plan.tracks){
   a.keys=keys;
   keys.at(-1).yaw=a.yaw
  }
  const local=[...notes];
  const inspection=directShot(s,scene,cast,blocks,ratio,plan.end,local,byId,cues,corridor?plan:null);
  const timing=plan.tracks.map(({a,keys,wait,detour})=>({name:a.name,color:cast.indexOf(a),wait,detour,
   start:keys.find(k=>k.action==='walk'||k.action==='run')?.time||0,end:keys.at(-1).time}));
  return {s:structuredClone(s),notes:[...new Set(local)],timing,first:plan.first,
   nearest:plan.nearest,at:plan.time,inspection,score:plan.score+(inspection?.wide?.remaining||0)*3}
 }
 return plans.map(plan=>{
  let best=stage(plan);
  if(plan.stagger&&best.inspection?.wide?.remaining){
   const wait=Math.max(...best.timing.map(t=>t.start));
   for(const offset of [.4,.8,1.4,2]){
    const alternate=plan.stagger(round(wait+offset));
    if(!alternate)continue;
    const option=stage(alternate);
    if(option.score<best.score)best=option;
    if(!best.inspection.wide.remaining)break
   }
  }
  best.actions=[];
  stageInteraction(best,interaction,scene,byId,ratio);
  if(scene.retake){
   // State events follow the retained cut durations, not regenerated ones.
   const timing={...best.s,shots:scene.retake.shots};
   placeStates({...best,s:timing},cues,{...scene.p,drafts:[{}]})
  }else placeStates(best,cues,scene.p);
  return best
 }).sort((a,b)=>a.score-b.score)
}
function directShot(s,scene,cast,blocks,ratio,end,notes,byId,cues,passage){
 const p=scene.p;
 let inspection;
 const priorities=[...scene.wants.values()].sort((a,b)=>{
  const score=w=>(p.props.some(n=>n===w.row.name||w.row.aliases?.includes(n))?1:0)+(/特写|聚焦/.test(w.text)?2:0);
  return score(b)-score(a)
 }).map(w=>w.row.name);
 priorities.unshift(...cues.filter(c=>c.changes.length).map(c=>c.name));
 if(s.shell||passage)inspection=coverage(s,cast,blocks,ratio,end,p.drafts?.length?[]:notes,priorities,passage);
 else{
  // Retain only the template's establishing angle, never its sample cast or shot list.
  s.shots=[{...s.shots[0],name:'空间全景'}]
 }
 if(!p.drafts?.length){
  for(const shot of s.shots){
   const word=[...scene.wants.values()].find(w=>w.row.name===shot.target)?.word||shot.target;
   const line=word?scene.lines.find(l=>l.text.includes(word)):(shot.frames&&passage?.beat)||scene.lines[0];
   if(line){shot.beat=line.text;shot.beatId=p.lineIds[line.line-1]}
  }
 }else{
  stageDrafts(s,{drafts:structuredClone(p.drafts)},ratio,false,(items,name)=>{
   const exact=items.filter(o=>o.name===name);
   const found=exact.length?exact:items.filter(o=>rowFor(byId,o)?.aliases?.includes(name));
   if(name&&found.length!==1)notes.push(name+' · 分镜主体不唯一或未就位');
   return found.map(o=>({...o,modelSize:rowFor(byId,o)?.size}))
  });
  notes.push('沿用原分镜，逐镜核对取景');
  inspection=null
 }
 return inspection
}
