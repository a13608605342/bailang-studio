import {sample,shotStart,round,clamp} from './motion.js';
const coords=['x','y','z'],fields=[...coords,'yaw','tilt','mm'];
const wrap=x=>(x+540)%360-180;
const optics=o=>Object.fromEntries(fields.map(k=>[k,o[k]]));
export const lastTime=s=>round(s.sec-.01);
export const localTime=(d,t,i=d.at)=>clamp(round(t-shotStart(d,i)),0,lastTime(d.shots[i]));
export const movements={push:'推进',pull:'拉远',panL:'左摇',panR:'右摇',left:'左移',right:'右移',up:'升起',down:'下降'};
export const speeds={smooth:'缓入缓出',linear:'匀速',hold:'保持'};
export function readCamera(s,c,items,version){
 if(c.follow===undefined&&c.frames===undefined)return s;
 const check=ok=>{if(!ok)throw Error('摄影机关键帧或跟拍对象无效')};
 check(version>=6);
 if(c.follow!==undefined){
  check(typeof c.follow==='string'&&['a','b'].includes(items[c.follow]?.kind));s.follow=c.follow
 }
 if(c.frames!==undefined){
  check(Array.isArray(c.frames)&&c.frames.length>0&&c.frames.length<=3000);
  let prev=-1;
  s.frames=c.frames.map(f=>{
   check(f&&Number.isFinite(f.time)&&f.time===round(f.time)&&f.time>prev&&f.time<=lastTime(s));
   prev=f.time;
   const limits={x:[-100,100],y:[-20,25],z:[-100,100],yaw:[-180,180],tilt:[-89,89],mm:[18,105]};
   for(const [k,[a,b]] of Object.entries(limits))check(Number.isFinite(f[k])&&f[k]>=a&&f[k]<=b);
   check(typeof f.ease==='string'&&Object.hasOwn(speeds,f.ease));
   return {...optics(f),time:f.time,ease:f.ease}
  })
 }
 return s
}
function interpolated(s,t){
 const list=s.frames;
 if(!list)return s;
 if(list.length&&t<=list[0].time)return list[0];
 let a=s,at=0;
 for(const b of list){
  if(b.time>t){
   let u=(t-at)/(b.time-at);
   if(a.ease==='hold')u=0;
   else if(a.ease!=='linear')u=u*u*(3-2*u);
   const p=optics(a);
   for(const k of fields)p[k]=k==='yaw'?wrap(a.yaw+wrap(b.yaw-a.yaw)*u):a[k]+(b[k]-a[k])*u;
   return p
  }
  a=b;at=b.time
 }
 return a
}
// A follow shot rides the actor's translation. Store optical poses relative
// to the actor's displacement since this cut, independent of scene time.
function offset(d,i,t){
 const actor=d.items[d.shots[i].follow];
 if(!actor)return {x:0,y:0,z:0};
 const start=shotStart(d,i),a=sample(actor,start),b=sample(actor,start+t);
 return {x:b.x-a.x,y:b.y-a.y,z:b.z-a.z}
}
export function cameraAt(d,t,i=d.at,precise=false){
 const s=d.shots[i];if(!s.frames&&!s.follow)return s;
 const u=localTime(d,t,i),p=optics(interpolated(s,u)),delta=offset(d,i,u);
 for(const k of coords)p[k]=clamp(p[k]+delta[k],k==='y'?-20:-100,k==='y'?25:100);
 if(!precise)for(const k of fields)p[k]=round(p[k]);
 return {...s,...p}
}
export function insertFrame(s,time){
 const list=s.frames??=[],found=list.find(f=>f.time===time);
 if(found)return found;
 if(!list.length&&time>0)list.push({...optics(s),time:0,ease:'smooth'});
 const prev=list.findLast(f=>f.time<time);
 const f={...optics(interpolated(s,time)),time,ease:prev?.ease||'smooth'};
 list.push(f);list.sort((a,b)=>a.time-b.time);return f
}
export function editCamera(d,t,fn){
 const s=d.shots[d.at],u=localTime(d,t);
 if(!s.frames&&!s.follow){fn(s);return}
 const p=cameraAt(d,t),old=optics(p),delta=offset(d,d.at,u);
 fn(p);
 const dest=s.frames?insertFrame(s,u):s;
 for(const k of fields)if(p[k]!==old[k]){
  dest[k]=coords.includes(k)?round(clamp(p[k]-delta[k],k==='y'?-20:-100,k==='y'?25:100)):p[k]
 }
 s.name=p.name
}
export function removeFrames(s,frames,t){
 const pose=optics(interpolated(s,t));
 s.frames=s.frames.filter(f=>!frames.includes(f));
 if(!s.frames.length){Object.assign(s,pose);delete s.frames}
}
export function resizeShot(s,sec){
 const list=s.frames||[];
 // One hundredth of a second is the editor's minimum time step.
 if(list.length>Math.round(sec*100))return false;
 let prev=-1;
 list.forEach((f,i)=>{
  f.time=round(clamp(f.time*lastTime({sec})/lastTime(s),prev+.01,sec-(list.length-i)*.01));prev=f.time
 });
 if(s.outSec!==undefined){
  s.inSec=round(Math.min(sec-.1,s.inSec*sec/s.sec));
  s.outSec=round(Math.max(s.inSec+.1,s.outSec*sec/s.sec))
 }
 s.sec=sec;return true
}
export function changeFollow(d,i,t,id){
 const s=d.shots[i],u=localTime(d,t,i),before=offset(d,i,u);
 if(id)s.follow=id;else delete s.follow;
 const after=offset(d,i,u);
 for(const p of [s,...s.frames||[]])for(const k of coords)
  p[k]=round(clamp(p[k]+before[k]-after[k],k==='y'?-20:-100,k==='y'?25:100))
}
export function motionLabel(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,rad=a.yaw*Math.PI/180;
 const f=-dx*Math.sin(rad)-dz*Math.cos(rad),r=dx*Math.cos(rad)-dz*Math.sin(rad);
 const yaw=wrap(b.yaw-a.yaw);
 if(a.ease==='hold')return '保持';
 const names=[];
 if(Math.max(Math.abs(f),Math.abs(r),Math.abs(dy))>.005){
  if(Math.abs(dy)>Math.hypot(r,f))names.push(dy>0?'升起':'下降');
  else if(Math.abs(r)>Math.abs(f))names.push(r>0?'右移':'左移');
  else names.push(f>0?'推进':'拉远')
 }
 if(Math.abs(yaw)>.01)names.push(yaw>0?'左摇':'右摇');
 else if(Math.abs(b.tilt-a.tilt)>.01)names.push(b.tilt>a.tilt?'上摇':'下摇');
 if(a.mm!==b.mm)names.push('变焦');
 return names.join(' + ')||'固定'
}
export function moveEnd(a,kind,amount){
 const yaw=a.yaw*Math.PI/180,tilt=a.tilt*Math.PI/180;
 const forward=(kind==='push'?1:kind==='pull'?-1:0)*amount;
 const side=(kind==='right'?1:kind==='left'?-1:0)*amount;
 const dy=(kind==='up'?1:kind==='down'?-1:0)*amount;
 const pan=(kind==='panL'?1:kind==='panR'?-1:0)*amount;
 return {...optics(a),x:round(a.x+side*Math.cos(yaw)-forward*Math.sin(yaw)*Math.cos(tilt)),
  z:round(a.z-side*Math.sin(yaw)-forward*Math.cos(yaw)*Math.cos(tilt)),
  y:round(a.y+dy+forward*Math.sin(tilt)),yaw:round(wrap(a.yaw+pan))}
}
