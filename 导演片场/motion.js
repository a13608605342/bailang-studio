export const names={slide:'平移',walk:'行走',run:'跑步',turn:'转身',sit:'坐下',rise:'起身',hand:'抬手',pull:'推拉',hold:'停留'};
export const propNames={slide:'平移',glide:'缓动',spin:'旋转',hold:'停留'};
export const isProp=o=>!!o?.kind&&!['a','b','lamp','pupil'].includes(o.kind);
export const actionNames=o=>isProp(o)?propNames:names;
export const moving=k=>['slide','walk','run'].includes(k);
export const round=n=>Math.round(n*100)/100;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const end=c=>round(c.start+c.duration);
export const shotStart=(s,i=s.at)=>round(s.shots.slice(0,i).reduce((t,c)=>t+c.sec,0));
export function shotAt(s,t){
 let sum=0;
 for(let i=0;i<s.shots.length;i++)if(t<round(sum+=s.shots[i].sec))return i;
 return s.shots.length-1
}
export function readMoves(list){
 const valid=ok=>{if(!ok)throw Error('人物动作数据无效')};
 valid(Array.isArray(list)&&list.length<=128);
 let edge=0;
 return list.map(c=>{
  const num=(v,a,b)=>{valid(Number.isFinite(v)&&v>=a&&v<=b&&v===round(v));return v};
  valid(c&&typeof c.kind==='string'&&Object.hasOwn(names,c.kind));
  const cue={kind:c.kind,start:num(c.start,edge,720),duration:num(c.duration,.1,720)};
  edge=end(cue);valid(edge<=720);
  if(moving(c.kind)){
   cue.x=num(c.x,-100,100);cue.z=num(c.z,-100,100);
   if(c.via!==undefined)cue.via={x:num(c.via.x,-100,100),z:num(c.via.z,-100,100)}
  }
  if(c.kind==='turn')cue.angle=num(c.angle,-360,360);
  return cue
 })
}
const rad=Math.PI/180;
const ease=t=>t*t*(3-2*t);
const wrap=a=>((a+180)%360+360)%360-180;
const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
export const distance=(a,c)=>c.via?length(a,c.via)+length(c.via,c):length(a,c);
// Pure time sampling. A cut or a seek never depends on which frame was played last.
function templatePose(o,t){
 const p={x:o.x,y:o.y,z:o.z,yaw:o.yaw,seated:+!!o.sit,arm:0,stride:0,phase:0,running:false};
 for(const c of o.moves||[]){
  if(t<=c.start)break;
  const u=clamp((t-c.start)/c.duration,0,1),smooth=ease(u);
  if(moving(c.kind)){
   const dist=distance(p,c),travelled=u*dist;
   let a=p,b=c,f=u,from=p.yaw,turnTime=u*c.duration;
   if(c.via){
    const first=length(p,c.via),second=length(c.via,c);
    if(travelled<first||!second){b=c.via;f=first?travelled/first:1}
    else{
     if(first){from=Math.atan2(c.via.x-p.x,c.via.z-p.z)/rad;turnTime=(travelled-first)/dist*c.duration}
     a=c.via;f=(travelled-first)/second
    }
   }
   if(c.kind!=='slide'){
    const ready=ease(Math.min(1,u*4,u*c.duration/.27));
    p.seated*=1-ready;
    if(dist>.001){
     const heading=Math.atan2(b.x-a.x,b.z-a.z)/rad;
     p.yaw=wrap(from+wrap(heading-from)*ease(Math.min(1,turnTime/.16+Math.max(0,u*5-4))));
     p.running=c.kind==='run';
     p.phase=travelled*Math.PI*2/(p.running?1.85:1.14);
     p.stride=ready*ease(Math.min(1,(1-u)*6,(1-u)*c.duration/.16))*Math.min(1,dist/.45)
    }
   }
   p.x=a.x+(b.x-a.x)*f;p.z=a.z+(b.z-a.z)*f;
   if(u===1){p.x=c.x;p.z=c.z}
  }else if(c.kind==='turn')p.yaw=wrap(p.yaw+c.angle*smooth);
  else if(c.kind==='sit'||c.kind==='rise')p.seated+=((c.kind==='sit'?1:0)-p.seated)*smooth;
  else if(c.kind==='hand')p.arm=ease(Math.min(1,u*3,(1-u)*3));
  if(u<1)break
 }
 return p
}
export const animated=o=>!!(o?.moves?.length||o?.keys?.length);
export function readKeys(keys,allowed=names){
 if(!Array.isArray(keys)||keys.length>512)throw Error('人物关键帧无效');
 let last=-1;
 return keys.map(k=>{
  const valid=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi&&round(n)===n;
  if(!k||!valid(k.time,0,720)||k.time<=last||!valid(k.x,-100,100)||!valid(k.y,-20,25)||!valid(k.z,-100,100)||!valid(k.yaw,-180,180))throw Error('人物关键帧无效');
  last=k.time;
  const frame={time:k.time,x:k.x,y:k.y,z:k.z,yaw:k.yaw};
  if(k.action!==undefined){
   if(typeof k.action!=='string'||!Object.hasOwn(allowed,k.action)||k===keys.at(-1))throw Error('关键帧动作无效');
   frame.action=k.action
  }
  return frame
 })
}
// Build the same ordered anchors for the path overlay and for playback.
// Manual keys take precedence at coincident times. Never blend past a waypoint.
export function route(o){
 const nodes=[],keys=o.keys||[];
 let index=0;
 function append(time,p){
  const node={time,x:p.x,z:p.z};
  if(nodes.at(-1)?.time===time)nodes.pop();
  nodes.push(node)
 }
 function through(time){
  while(index<keys.length&&keys[index].time<=time){
   const k=keys[index++];append(k.time,k)
  }
 }
 append(0,o);
 for(const c of o.moves||[])if(moving(c.kind)){
  through(c.start);
  const from=nodes.at(-1),last=end(c);
  append(c.start,from);
  if(c.via){
   const viaTime=c.start+c.duration*length(from,c.via)/Math.max(.00001,distance(from,c));
   if(viaTime>c.start&&viaTime<last){
    through(viaTime);
    if(nodes.at(-1).time!==viaTime)append(viaTime,c.via)
   }
  }
  through(last);
  if(nodes.at(-1).time!==last)append(last,c)
 }
 through(Infinity);
 return nodes
}
function baseSample(o,t){
 const p=templatePose(o,t);
 if(!o.keys?.length)return p;
 let a=null,b=null;
 for(const k of o.keys){
  if(k.time===t)return Object.assign(p,{x:k.x,y:k.y,z:k.z,yaw:k.yaw});
  if(k.time<t)a=k;else{b=k;break}
 }
 const nodes=route(o);
 let leftPoint=nodes[0],rightPoint;
 for(const n of nodes)if(n.time<=t)leftPoint=n;else{rightPoint=n;break}
 for(const prop of ['x','z'])p[prop]=rightPoint?leftPoint[prop]+(rightPoint[prop]-leftPoint[prop])*(t-leftPoint.time)/(rightPoint.time-leftPoint.time):leftPoint[prop];
 const before=a&&templatePose(o,a.time),after=b&&templatePose(o,b.time);
 for(const prop of ['y','yaw']){
  const angle=prop==='yaw',diff=v=>angle?wrap(v):v;
  let left=a?.time??0,right=b?.time??Infinity;
  let lo=a?diff(a[prop]-before[prop]):0,hi=b?diff(b[prop]-after[prop]):lo;
  for(const c of o.moves||[]){
   if(!angle||!['walk','run'].includes(c.kind))continue;
   const at=end(c);
   if(at<=t&&at>left){left=at;lo=0;if(!b)hi=0}
   if(at>t&&at<right){right=at;hi=0}
  }
  for(const c of o.moves||[]){
   if(!angle||!['walk','run'].includes(c.kind))continue;
   if(c.start>left&&c.start<right&&(right===end(c)||!lo&&right<=end(c)))left=c.start
  }
  const f=Number.isFinite(right)?clamp((t-left)/(right-left),0,1):0;
  p[prop]=diff(p[prop]+lo+diff(hi-lo)*f)
 }
 return p
}
// A frame owns the transition to its immediate successor. Timing and travel
// come from the two keys, so retiming either one never leaves a detached cue.
export function sample(o,t){
 const p=baseSample(o,t),list=o.keys;
 if(!list?.some(k=>k.action))return p;
 let seated=null,postureTime=-1;
 for(let i=0;i<list.length-1;i++){
  const a=list[i],b=list[i+1],kind=a.action;
  if(t<a.time)break;
  if(!kind)continue;
  if(t>=b.time){
   if(['sit','rise','walk','run'].includes(kind)){
    seated=kind==='sit'?1:0;postureTime=b.time
   }
   continue
  }
  if(o.moves?.some(c=>c.start>=postureTime&&c.start<a.time&&['sit','rise','walk','run'].includes(c.kind)))seated=null;
  if(seated!==null)p.seated=seated;
  const u=(t-a.time)/(b.time-a.time),smooth=ease(u);
  const amount=kind==='hold'?0:kind==='pull'?ease(clamp((u-.2)/.6,0,1)):kind==='turn'||kind==='glide'?smooth:u;
  if(kind==='pull'){
   p.reach=ease(Math.min(1,u*5,(1-u)*5));
   p.sideStep=Math.sin(amount*Math.PI)*Math.sign((b.x-a.x)*Math.cos(a.yaw*rad)-(b.z-a.z)*Math.sin(a.yaw*rad))
  }
  for(const k of ['x','y','z'])p[k]=a[k]+(b[k]-a[k])*amount;
  const arc=wrap(b.yaw-a.yaw);
  p.yaw=wrap(a.yaw+((kind==='turn'||kind==='spin')&&!arc?360:arc)*amount);
  if(kind==='sit'||kind==='rise')p.seated+=((kind==='sit'?1:0)-p.seated)*smooth;
  if(kind==='hand')p.arm=ease(Math.min(1,u*3,(1-u)*3));
  if(kind==='walk'||kind==='run'){
   const dist=length(a,b),blend=ease(Math.min(1,u*5,(1-u)*5));
   p.seated*=1-ease(Math.min(1,u*4));
   p.running=kind==='run';
   p.phase=(dist>.001?dist/(p.running?1.85:1.14):(b.time-a.time)*(p.running?1.65:1))*u*2*Math.PI;
   p.stride=blend;
   if(dist>.001){
    const heading=Math.atan2(b.x-a.x,b.z-a.z)/rad;
    p.yaw=wrap(heading+wrap((u<.5?a:b).yaw-heading)*(1-blend))
   }
  }
  return p
 }
 if(seated!==null&&!o.moves?.some(c=>c.start>=postureTime&&c.start<t&&['sit','rise','walk','run'].includes(c.kind)))p.seated=seated;
 return p
}
export function removeKeys(o,targets){
 const removed=new Set(targets);
 for(let i=1;i<o.keys.length;i++)if(removed.has(o.keys[i]))delete o.keys[i-1].action;
 o.keys=o.keys.filter(k=>!removed.has(k));
 if(!o.keys.length)delete o.keys
}
export function putKey(o,time,value=sample(o,time)){
 const list=o.keys??=[];
 let k=list.find(p=>p.time===time);
 if(!k){
  if(list.length>=512)throw Error('每个人物最多 512 个关键帧');
  const prior=list.filter(q=>q.time<time).at(-1);
  k={time};if(prior?.action)k.action=prior.action;
  list.push(k);list.sort((a,b)=>a.time-b.time)
 }
 Object.assign(k,{x:round(clamp(value.x,-100,100)),y:round(clamp(value.y,-20,25)),z:round(clamp(value.z,-100,100)),yaw:round(wrap(value.yaw))});
 return k
}
// Keep a resting letter attached to the table until it has its own track.
export function onTable(l,t){
 return !!l&&!!t&&Math.abs(l.y-t.y-.495*t.size)<=.015&&Math.hypot(l.x-t.x,l.z-t.z)<=.79*t.size
}
export function movesAtTime(items,id){
 return animated(items[id])||id==='letter'&&animated(items.table)&&onTable(items.letter,items.table)
}
export function itemPose(items,id,time){
 const o=items[id];
 if(id!=='letter'||animated(o)||!animated(items.table)||!onTable(o,items.table))return sample(o,time);
 const t=items.table,p=sample(t,time),a=(p.yaw-t.yaw)*rad,x=o.x-t.x,z=o.z-t.z;
 return {x:p.x+x*Math.cos(a)+z*Math.sin(a),z:p.z+z*Math.cos(a)-x*Math.sin(a),
  y:p.y+o.y-t.y,yaw:wrap(o.yaw+p.yaw-t.yaw)}
}
import {stateAt} from './prop-state.js';
export function itemsAt(scene,t){
 return Object.fromEntries(Object.entries(scene.items).map(([k,base])=>{
  const o=stateAt(base,t);
  if(!movesAtTime(scene.items,k))return [k,o];
  const p=itemPose(scene.items,k,t);
  return [k,{...o,...p,sit:p.seated>.5}]
 }))
}
