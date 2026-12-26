import {round,sample} from './motion.js';
import {breadth} from './scale.js';

export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const heading=(a,b)=>round(Math.atan2(b.x-a.x,b.z-a.z)*180/Math.PI);
const at=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const pos=(path,t)=>{
 const i=path.findIndex(k=>k.time>=t);
 if(i<0)return path.at(-1);
 if(!i)return path[0];
 const a=path[i-1],b=path[i];
 return at(a,b,(t-a.time)/(b.time-a.time))
};
// Between two walk/hold events the relative displacement is linear. Minimise
// its squared length on the interval, including after either actor stops.
export function closest(a,b){
 const times=[...new Set([...a,...b].map(k=>k.time))].sort((x,y)=>x-y);
 const delta=t=>{const x=pos(a,t),y=pos(b,t);return {x:x.x-y.x,z:x.z-y.z}};
 let prev=delta(0),min=Math.hypot(prev.x,prev.z),time=0,t0=0;
 for(const t of times){
  const end=delta(t),x=end.x-prev.x,z=end.z-prev.z;
  const u=Math.min(1,Math.max(0,-(x*prev.x+z*prev.z)/(x*x+z*z||1)));
  const d=Math.hypot(prev.x+x*u,prev.z+z*u);
  if(d<min){min=d;time=t0+u*(t-t0)}
  prev=end;t0=t
 }
 return {min,time}
}
function timed(path,speed,delay=0,stop=0){
 let time=0;
 const track=[];
 for(let i=0;i<path.length;i++){
  if(i)time=round(time+distance(path[i-1],path[i])/speed);
  const {x,z}=path[i],yaw=path[i+1]?heading(path[i],path[i+1]):0;
  if(i===stop&&delay){
   track.push({time,x,y:0,z,yaw,action:'hold'});time=round(time+delay)
  }
  const key={x,y:0,z,yaw,time};
  if(path[i+1])key.action=speed>1.75?'run':'walk';
  track.push(key)
 }
 return track
}
const span=path=>path.reduce((total,p,i)=>total+(i?distance(p,path[i-1]):0),0);
function separation(a,b){return (breadth(a)+breadth(b))/2+.16}
function routeFor(job,reserved,limit,delay){
 const {path,a}=job;
 const safe=keys=>keys.at(-1).time<=limit&&reserved.every(r=>closest(keys,r.keys).min>=separation(a,r.a));
 // An explicit wait belongs to the script. Never quietly swap the leader or shorten it.
 if(job.wait!=null){
  if(job.wait<0||job.wait>=limit-.04)return;
  const speed=Math.max(job.speed,span(path)/(limit-job.wait-.04));
  if(speed>2.6)return;
  const keys=timed(path,speed,job.wait);
  if(safe(keys))return {a,keys,wait:job.wait,detour:false};
  return
 }
 const speed=Math.max(job.speed,span(path)/(limit-.04));
 if(speed>2.6)return;
 // Prefer one purposeful pause over many short stop/start gestures.
 const maxWait=Math.max(0,Math.min(8,limit-span(path)/speed));
 for(let tick=0;tick<=Math.ceil(maxWait*5);tick++){
  const wait=round(Math.min(maxWait,tick*.2));
  if(wait<delay)continue;
  for(let j=0;j<(wait&&!delay?path.length-1:1);j++){
   const keys=timed(path,speed,wait,j);
   if(safe(keys))return {a,keys,wait,turn:j,detour:false}
  }
 }
}
// Move a problematic intermediate waypoint around the conflicting route.
// All candidate chords must clear the static footprint, not only their ends.
function divert(job,reserved,limit,delay){
 const {path,valid,a}=job;
 if(!reserved.length)return;
 let result,score=Infinity;
 for(let i=1;i<path.length;i++){
  const start=path[i-1],end=path[i],d=distance(start,end);
  if(d<.1)continue;
  for(const u of [.5,.25,.75])for(const side of [.6,-.6,1,-1,1.4,-1.4]){
   const p=at(start,end,u);
   p.x=round(p.x+(end.z-start.z)*side/d);
   p.z=round(p.z-(end.x-start.x)*side/d);
   if(!valid(p))continue;
   const clear=q=>{
    const n=Math.ceil(distance(q,p)/.06);
    for(let j=1;j<n;j++)if(!valid(at(q,p,j/n)))return false;
    return true
   };
   if(!clear(start)||!clear(end))continue;
   const points=[...path.slice(0,i),p,...path.slice(i)],length=span(points);
   const speed=Math.max(job.speed,length/(limit-delay-.04));
   if(speed>2.6||limit<=delay+.04)continue;
   for(const wait of [delay,delay+.4,delay+.8]){
    const keys=timed(points,speed,wait);
    const cost=keys.at(-1).time+.25*wait;
    if(cost>=score||keys.at(-1).time>limit)continue;
    if(reserved.every(r=>closest(keys,r.keys).min>=separation(a,r.a))){
     result={a,keys,wait,detour:true};score=cost;break
    }
   }
  }
 }
 return result
}
// Fixed trajectories take part in separation tests only. Never emit them
// in the generated tracks, where waits / turn keys could rewrite them.
export function stationary(a){
 if(!a.keys?.length&&!a.moves?.length)return true;
 const start=sample(a,0);
 return !a.moves?.length&&(!a.keys?.length||a.keys.every(k=>distance(start,k)<.01))
}
export function fixedPaths(scene,cast){
 if(!scene.retake)return [];
 const paths=[];
 for(const a of cast){
  if(!scene.retake.held.has(a.uid)||stationary(a))continue;
  const keys=[],end=Math.min(scene.retake.length,Math.max(a.keys?.at(-1)?.time||0,...(a.moves||[]).map(m=>m.start+m.duration)));
  const times=new Set([0,end,...(a.keys||[]).map(k=>k.time).filter(t=>t<end)]);
  if(a.moves?.length)for(let i=1;i/10<end;i++)times.add(i/10);
  for(const time of [...times].sort((a,b)=>a-b)){
   const {x,z}=sample(a,time);
   keys.push({x,z,time})
  }
  paths.push({a,keys})
 }
 return paths
}
function trial(order,limit,lead,fixed){
 const tracks=[];
 for(const [i,job] of order.entries()){
  const delay=i?lead:0;
  const reserved=fixed.concat(tracks);
  let track=routeFor(job,reserved,limit,delay);
  if(job.wait==null&&(!track||track.wait>1.6)){
   const bypass=divert(job,reserved,limit,delay);
   if(bypass&&(!track||bypass.keys.at(-1).time+.4<track.keys.at(-1).time))track=bypass
  }
  if(!track)return;
  tracks.push(track)
 }
 let nearest=Infinity,time=0;
 for(let i=0;i<tracks.length;i++)for(const b of tracks.slice(i+1)){
  const r=closest(tracks[i].keys,b.keys);
  if(r.min<nearest){nearest=r.min;time=r.time}
 }
 const end=Math.max(0,...tracks.map(t=>t.keys.at(-1).time));
 const score=end+tracks.reduce((n,t)=>n+t.wait*.38+(t.detour?.25:0),0);
 return {tracks,end,nearest,time,score,first:tracks[0]?.a.name}
}
export function schedule(routes,limit,locked=[]){
 const jobs=routes.filter(j=>j.path.length>1);
 if(!jobs.length)return [trial([],limit,0,locked)];
 if(jobs.some(j=>j.wait!=null)){
  const fixed=trial(jobs,limit,0,locked);
  return fixed?[fixed]:[]
 }
 const results=[];
 for(let i=0;i<Math.min(jobs.length,4);i++){
  const order=[jobs[i],...jobs.filter(j=>j!==jobs[i])];
  const plan=trial(order,limit,jobs.length>1?.4:0,locked);
  if(!plan)continue;
  // Retry with a larger separation in time only if the moving view needs it.
  if(jobs.length>1)plan.stagger=delay=>trial(order,limit,delay,locked);
  results.push(plan)
 }
 return results.sort((a,b)=>a.score-b.score)
}
