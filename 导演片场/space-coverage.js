import {hall} from './landmarks.js';
import {pointAt} from './project.js';
import {round,sample,shotStart} from './motion.js';
import {breadth,stature} from './scale.js';

const rad=Math.PI/180;
const wrap=x=>(x+540)%360-180;
const actor=o=>o.kind==='a'||o.kind==='b';
const face=o=>stature(o)*.87;
const flat=(x,z)=>({x,z});
const xy=(origin,o)=>flat(o.x-origin.x,o.z-origin.z);
const cross=(v,q)=>v.x*q.z-v.z*q.x;
const dot=(v,q)=>v.x*q.x+v.z*q.z;

export function obstacle(o,row){
 const [w,h,d]=row.size.map(v=>v*o.size);
 const c=Math.cos(o.yaw*rad),s=Math.sin(o.yaw*rad);
 const local=p=>[(p.x-o.x)*c-(p.z-o.z)*s,(p.x-o.x)*s+(p.z-o.z)*c,p.y-o.y];
 return {o,w,d,top:h+o.y,span:Math.max(w,d),gap(p){
  const [x,z]=local(p);
  return Math.hypot(Math.max(0,Math.abs(x)-w/2),Math.max(0,Math.abs(z)-d/2))
 },blocks(a,b){
  // A phone or envelope can be thinner than the padding of the supporting table.
  if(Math.min(a.y,b.y)>o.y+h+.0001||Math.max(a.y,b.y)<o.y)return false;
  const from=local(a),to=local(b),min=[-w/2-.02,-d/2-.02,0],max=[w/2+.02,d/2+.02,h+.0001];
  let start=0,end=.999;
  for(let i=0;i<3;i++){
   const v=to[i]-from[i];
   if(Math.abs(v)<1e-8){if(from[i]<min[i]||from[i]>max[i])return false;continue}
   const l=(min[i]-from[i])/v,r=(max[i]-from[i])/v;
   start=Math.max(start,Math.min(l,r));end=Math.min(end,Math.max(l,r));
   if(end<start)return false
  }
  return true
 }}
}
// Include every cut boundary and turn, not only the composed pose at the mark.
function samples(cast,from,to){
 const ticks=new Set([from,round(to-.01)]);
 for(const a of cast)for(const [j,k] of (a.keys||[]).entries()){
  const next=a.keys[j+1];if(!next||k.time>=to||next.time<=from)continue;
  for(let t=Math.max(k.time,from);t<Math.min(next.time,to);t=round(t+.08))ticks.add(t);
  if(next.time<to)ticks.add(next.time)
 }
 return [...ticks].sort((a,b)=>a-b).map(time=>({time,poses:cast.map(a=>({a,...sample(a,time)}))}))
}
function hidden(cam,focus,target,poses,blocks){
 if(blocks.some(b=>b.o!==target&&b.blocks(cam,focus)))return true;
 const ray=xy(cam,focus);
 for(const p of poses){
  if(p.a===target)continue;
  const v=xy(cam,p),u=Math.min(1,Math.max(0,dot(ray,v)/(dot(ray,ray)||1)));
  if(cam.y+(focus.y-cam.y)*u>p.y+stature(p.a))continue;
  if(Math.hypot(v.x-ray.x*u,v.z-ray.z*u)<breadth(p.a)/2+.035)return true
 }
 return false
}
function gate(cam,p,ratio){
 const x=p.x-cam.x,z=p.z-cam.z,y=p.y-cam.y,phi=cam.tilt*rad,theta=cam.yaw*rad;
 const forward=-x*Math.sin(theta)-z*Math.cos(theta);
 const depth=forward*Math.cos(phi)+y*Math.sin(phi);
 if(depth<=.06)return 100;
 return Math.max(Math.abs(x*Math.cos(theta)-z*Math.sin(theta))/ratio,Math.abs(y*Math.cos(phi)-forward*Math.sin(phi)))*cam.mm/(depth*10.125)
}
export function wideView(shell,cast,blocks,ratio,sec){
 const {w,d,h}=shell;
 const z=round(d/2+Math.max(w/ratio,d*.85,h)*.55);
 const ticks=samples(cast,0,sec);
 function evaluate(x,y,mm,depth=z){
  const cam={name:'空间全景',framing:'全景',x:round(x),y:round(y),z:round(depth),mm,sec};
  pointAt(cam,0,1,0);
  let blocked=0,cropped=0,margin=0,occlusion=0,extent=0;
  const ux=Math.cos(cam.yaw*rad),uz=-Math.sin(cam.yaw*rad);
  for(const {poses} of ticks)for(const p of poses){
   const head={x:p.x,y:p.y+face(p.a),z:p.z},height=stature(p.a),half=breadth(p.a)*.33;
   const point=(f,side=0)=>({x:p.x+side*ux*half,y:p.y+height*f,z:p.z+side*uz*half});
   const faceLost=hidden(cam,head,p.a,poses,blocks);
   // A clear line to the eyes is insufficient when another performer masks the torso.
   const body=[point(.70,-1),point(.7,1),point(.55),point(.36),point(.17)].filter(q=>hidden(cam,q,p.a,poses,blocks)).length;
   if(faceLost||body>0)blocked++;
   occlusion+=body*body+(faceLost?12:0);
   const edge=Math.max(gate(cam,point(1),ratio),gate(cam,point(.02),ratio),gate(cam,point(.7,-1),ratio),gate(cam,point(.7,1),ratio));
   extent=Math.max(extent,edge);
   if(edge>1)cropped++;
   margin+=Math.max(0,edge-.91)
  }
  // The projected envelope scales linearly with focal length. Leave headroom
  // and room for the stride, especially with an elevated camera on an open set.
  if(cast.length>1&&extent>0&&extent<.86)cam.mm=Math.max(mm,Math.min(35,Math.floor(mm*.86/extent)));
  return {cam,blocked,cropped,score:(blocked+cropped)*80+occlusion+margin+Math.abs(x)/w+Math.abs(y-h*.82)*.5+Math.abs(22-mm)*.1+Math.abs(z-depth)}
 }
 const initial=evaluate(0,h*.82,22);
 let best=initial;
 if(best.blocked||best.cropped){
  const tryView=(x,y,depth)=>{
   const next=evaluate(x,y,22,depth);
   if(next.score<best.score)best=next;
   if(next.cropped){
    const wider=evaluate(x,y,18,depth);
    if(wider.score<best.score)best=wider
   }
  };
  for(const yaw of [0,.18,-.18,.34,-.34,.47,-.47,.63,.8])for(const height of [.82,.58,.96,1.22])tryView(w*yaw,h*height,z);
  if(best.blocked||best.cropped){
   for(const side of [0,.16,-.16,.32,.44,.55,.7])for(const depth of [.76,.5,.29,.1])for(const height of [1.28,1.55,1.8,2.1])tryView(w*side,h*height,d*depth)
  }
 }
 return {shot:best.cam,initial:initial.blocked+initial.cropped,remaining:best.blocked+best.cropped,samples:ticks.length}
}
// Dolly along the open axis, following the rearmost actor. The camera moves
// only at authored turns and starts/stops. Score the interpolated track too.
function passageMaster(cast,blocks,ratio,from,sec){
 const stop=round(from+sec-.01),ticks=samples(cast,from,from+sec);
 const cues=new Set([from,stop]);
 for(const o of cast)for(const k of o.keys||[])if(k.time>from&&k.time<stop)cues.add(k.time);
 const knots=[...cues].sort((a,b)=>a-b).map(time=>({
  time:round(time-from),z:cast.length?Math.max(...cast.map(a=>sample(a,time).z)):0
 }));
 let n=1;
 const path=ticks.map(t=>{
  const time=round(t.time-from);
  while(n<knots.length-1&&knots[n].time<time)n++;
  const a=knots[n-1],b=knots[n];
  return {...t,z:a.z+(b.z-a.z)*(time-a.time)/(b.time-a.time)}
 });
 let best,initial;
 const moving=knots.some(k=>Math.abs(k.z-knots[0].z)>.02);
 for(const offset of [3.6,4.5,5.6,7])for(const x of [0,.8,-.8,1.52,-1.45])for(const y of [1.63,2.26,2.93]){
  const rear=Math.max(...knots.map(k=>k.z))+offset-hall.d/2;
  if(rear>hall.landing-.25||rear>0&&x<.22&&y<1.12+Math.min(1.6,rear*.56))continue;
  const cam={x,y,z:offset,mm:28};
  pointAt(cam,0,1,-.7);
  let extent=0,blocked=0,margin=0;
  for(const {poses,z} of path){
   cam.z=z+offset;
   if(cameraInFurniture(cam,blocks))blocked++;
   for(const p of poses){
    const h=stature(p.a),r=breadth(p.a)*.52;
    const point=(u,side=0)=>({x:p.x+side*r,y:p.y+h*u,z:p.z});
    if([point(.89),point(.68,-.7),point(.68,.7),point(.48),point(.22)].some(q=>hidden(cam,q,p.a,poses,blocks)))blocked++;
    extent=Math.max(extent,gate(cam,point(1.03),ratio),gate(cam,point(-.035),ratio),
     gate(cam,point(.7,-1),ratio),gate(cam,point(.7,1),ratio));
    margin+=Math.abs(cam.z-p.z-4)/path.length
   }
  }
  const mm=Math.max(18,Math.min(36,Math.floor(28*.87/(extent||1))));
  const crop=extent*mm/28>.97?1:0;
  const score=100*(blocked+crop)+margin+Math.abs(mm-28)*.08+Math.abs(x)*.18+Math.abs(y-1.9);
  initial??=blocked+crop;
  if(best&&best.score<=score)continue;
  const frames=knots.map(k=>({...cam,z:round(k.z+offset),mm,time:k.time,ease:'linear'}));
  const shot={name:moving?'走廊跟移':'走廊全景',framing:'全景',sec,...cam,mm,z:frames[0].z};
  if(moving)shot.frames=frames;
  best={score,shot,remaining:blocked+crop}
 }
 return {shot:best.shot,remaining:best.remaining,initial,samples:ticks.length}
}
// Shared by inserts and moving props. Query in the object's local frame so
// rotation, thin objects on a support and changes of model height are respected.
export function objectFrame(cam,volume,pose,people,blocks,ratio){
 const {o,w,d}=volume;
 const angle=pose.yaw*rad,sn=Math.sin(angle),cs=Math.cos(angle);
 const h=(volume.frameTop??volume.top)-o.y;
 let lost=0,out=0,extent=0,total=0;
 for(const u of [-.42,0,.42])for(const v of [-.42,0,.42])for(const y of [.12,.5,.94]){
  const p={x:pose.x+u*w*cs+v*d*sn,z:pose.z+v*d*cs-u*w*sn,y:pose.y+h*y};
  const edge=gate(cam,p,ratio);
  extent=Math.max(extent,edge);
  if(edge>1)out++;
  if(hidden(cam,p,o,people,blocks))lost++;
  total++
 }
 return {extent,blocked:lost/total,cropped:out/total}
}

function anglesFor(target,other,blocks,ticks,shell,ratio,mm,radius,focus){
 const {w,d}=shell,person=actor(target),options=[];
 const base=person?target.yaw:0;
 const volume=!person&&blocks.find(b=>b.o===target);
 const p={x:target.x,y:focus,z:target.z};
 for(const delta of [25,-25,36,-36,16,-16,0,52,-52,74,-74,94,-94,120,-120,150,-150,180]){
  const angle=wrap(base+delta);
  const cam={x:round(p.x+Math.sin(angle*rad)*radius),z:round(p.z+Math.cos(angle*rad)*radius),
   y:round(person?focus+.08:Math.min(2.35,focus+Math.min(.72,radius))),mm};
  if(cam.x<=-w/2+.1||cam.z<=-d/2+.1)continue;
  if(shell===hall&&(Math.abs(cam.x)>hall.walkWidth/2-.1||cam.z< -hall.walkDepth/2+.1))continue;
  pointAt(cam,p.x,p.y,p.z);
  let cost=person?Math.abs(Math.abs(delta)-28)+Math.max(0,Math.abs(delta)-65)*4:Math.abs(delta-30);
  if(cameraInFurniture(cam,blocks,target))continue;
  if(ticks.some(({poses})=>hidden(cam,p,target,poses,blocks)))continue;
  if(person&&gate(cam,{...p,y:stature(target)},ratio)>.93)continue;
  if(volume){
   const frames=ticks.map(({time,poses})=>objectFrame(cam,volume,sample(target,time),poses,blocks,ratio));
   const edge=Math.max(...frames.map(f=>f.extent));
   const lost=Math.max(...frames.map(f=>f.blocked));
   if(edge>.92)cam.mm=Math.max(18,Math.floor(mm*.92/edge));
   if(lost>.25||edge*cam.mm/mm>1)continue;
   cost+=lost*400+(mm-cam.mm)*.4
  }
  if(other){
   const axis=xy(target,other),v=xy(target,cam);
   const facing=dot(axis,v)/(Math.hypot(axis.x,axis.z)*radius||1);
   cost+=Math.abs(facing-.86)*15;
   if(Math.abs(cross(axis,v))<.1)cost+=35
  }
  options.push({cam,cost,delta})
 }
 return options.sort((a,b)=>a.cost-b.cost)
}
// Compose the entire interaction from one angle, including the first and last grip.
export function interactionView(s,a,o,keys,propKeys,byId,ratio,start){
 const {w,d,h}=s.shell;
 const others=Object.values(s.items).filter(b=>!b.hide&&b!==a&&b!==o);
 const blocks=others.flatMap(p=>{
  const row=byId.get(p.asset?.id||'builtin_'+p.kind);
  return row?[obstacle(p,row)]:[]
 });
 const row=byId.get(o.asset?.id||'builtin_'+o.kind),volume=obstacle(o,row),height=row.size[1]*o.size;
 const times=[start,propKeys[1].time,(propKeys[1].time+propKeys[2].time)/2,propKeys[2].time,keys.at(-1).time];
 const marks=times.map(t=>{
  const p=sample({...a,keys},t),q=sample({...o,keys:propKeys},t);
  const poses=others.filter(actor).map(b=>({...sample(b,t),a:b}));
  const back={x:q.x-.42*Math.sin(o.yaw*rad)*row.size[2]*o.size,y:height*.92,z:q.z-.42*Math.cos(o.yaw*rad)*row.size[2]*o.size};
  return {p,q,poses,back}
 });
 const {p,q}=marks[2],x=(p.x+q.x)/2,z=(p.z+q.z)/2;
 const axis=xy(p,q);
 let best;
 for(let angle=0;angle<360;angle+=15)for(const r of [1.9,2.4,3.1,3.8])for(const y of [1.34,1.8,2.25]){
  const cam={x:round(x+r*Math.sin(angle*rad)),z:round(z+r*Math.cos(angle*rad)),y,mm:18};
  if(Math.abs(cam.x)>w/2-.1||Math.abs(cam.z)>d/2-.1||y>h-.12||cameraInFurniture(cam,blocks,o))continue;
  pointAt(cam,x,1.03,z);
  let margin=0,blocked=false,occlusion=0;
  for(const {p,q,poses,back} of marks){
   const head={...p,y:face(a)};
   if(hidden(cam,head,a,poses,blocks)||hidden(cam,back,o,[...poses,{...p,a}],blocks)||
     hidden(cam,{...q,y:height*.62},o,[...poses,{...p,a}],blocks)){blocked=true;break}
   const view=objectFrame(cam,volume,q,[...poses,{...p,a}],blocks,ratio);
   if(view.blocked>.25){blocked=true;break}
   margin=Math.max(margin,view.extent);
   occlusion+=view.blocked*12+view.cropped*20;
   if(hidden(cam,{...p,y:.8},a,poses,blocks))occlusion+=3;
   for(const b of poses)if(gate(cam,{...b,y:face(b.a)},ratio)<1.22&&dot(xy(cam,b),xy(b,p))>0)occlusion+=2;
   for(const pt of [{...p,y:stature(a)},back,{...q,y:.18},{...p,y:.76}])margin=Math.max(margin,gate(cam,pt,ratio))
  }
  if(blocked||margin>.96)continue;
  cam.mm=Math.max(18,Math.min(55,Math.floor(18*.84/margin)));
  const side=Math.abs(dot(axis,xy(p,cam)))/(Math.hypot(axis.x,axis.z)*r||1);
  const front=dot(axis,xy(p,cam))/(Math.hypot(axis.x,axis.z)*r||1);
  const cost=occlusion+side*1.7+Math.max(0,-front)*2+Math.abs(cam.mm-28)*.018+Math.abs(y-1.55)*.28;
  if(!best||cost<best.cost)best={cam,cost}
 }
 return best?.cam
}

// Supplemental shots play after the original cut, so solve from the actual
// end poses rather than a generated shot's position on a different timeline.
export function pickupView(s,id,lookup,ratio,time){
 const poses=[],blocks=[];
 let target,volume;
 for(const [key,o] of Object.entries(s.items)){
  if(o.hide||o.kind==='lamp')continue;
  const {x,y,z,yaw}=sample(o,time);
  const a={...o,x,y,z,yaw,keys:undefined,moves:undefined};
  if(key===id)target=a;
  if(actor(a))poses.push({a,x,y,z,yaw});
  else{
   const size=lookup(a)?.size||hall.furniture[a.kind];
   if(!size)continue;
   const b=obstacle(a,{size});
   if(key===id)volume=b;
   blocks.push(b)
  }
 }
 if(!target||!actor(target)&&!volume)return;
 const person=actor(target),size=person?0:Math.max(volume.span,volume.top-target.y);
 const focus=person?target.y+stature(target)*.82:(volume.top+target.y)/2;
 const other=person&&poses.find(p=>p.a!==target)?.a;
 const lens=person?[[43,2.2],[32,1.65],[22,1.14]]:[[size<.18?64:50,Math.max(.48,size*2.4)],[32,Math.max(.55,size*1.6)]];
 for(const [mm,distance] of lens){
  const choice=anglesFor(target,other,blocks,[{time:0,poses}],s.shell||hall,ratio,mm,distance,focus)[0];
  if(choice)return {...choice.cam,name:target.name.slice(0,24)+(person?'中近景':'特写'),target:target.name,framing:person?'近景':'特写',sec:3}
 }
}
function cameraInFurniture(cam,blocks,target){
 return blocks.some(b=>b.o!==target&&b.o.y<cam.y&&b.top>cam.y-.16&&b.gap(cam)<.12)
}
export function coverage(s,cast,blocks,ratio,end,notes,priorities=[],passage=null){
 const intro=passage?.intro||0;
 const wide=passage?passageMaster(cast,blocks,ratio,intro,Math.max(4,Math.ceil(end-intro+.6))):wideView(s.shell,cast,blocks,ratio,Math.max(4,Math.ceil(end+.25)));
 s.shots=[wide.shot];
 if(intro){
  const opening={...wide.shot,name:'走廊对望',sec:2};
  delete opening.frames;s.shots=[opening];
  cast=cast.map(o=>({...o,...sample(o,0),keys:undefined}))
 }
 if(wide.remaining)notes.push('全景有遮挡或出画，请拖动时间条复核');
 const actors=cast.slice(0,4),sets=[];
 let cut=s.shots[0].sec;
 for(const a of actors){
  const ticks=samples(cast,cut,cut+3);
  const lens=(mm,radius)=>anglesFor(a,cast.find(o=>o!==a),blocks,ticks,passage?hall:s.shell,ratio,mm,radius,stature(a)*.82);
  const options=lens(43,2.2);
  if(passage)for(const [mm,r] of [[32,1.65],[22,1.14]])options.push(...lens(mm,r).map(c=>({...c,cost:c.cost+(43-mm)*.48})));
  options.sort((a,b)=>a.cost-b.cost);
  sets.push(options);
  if(options.length)cut+=3
 }
 const chosen=sets.map(options=>options[0]);
 if(sets[0]?.length&&sets[1]?.length){
  const [a,b]=actors,axis=xy(a,b);
  const side=c=>cross(axis,xy(a,c.cam));
  let best=Infinity;
  for(const l of sets[0])for(const r of sets[1]){
   if(side(l)*side(r)<=0)continue;
   const cost=l.cost+r.cost+Math.abs(Math.abs(l.delta)-Math.abs(r.delta))*.22;
   if(cost<best){chosen[0]=l;chosen[1]=r;best=cost}
  }
  if(!Number.isFinite(best))notes.push('反打受限，需核对视线轴')
 }
 actors.forEach((a,i)=>{
  const choice=chosen[i];
  if(!choice){notes.push(a.name+' · 视线遮挡，需手动取景');return}
  if(Math.abs(choice.delta)>85)notes.push(a.name+' · 正面空间受限，请检查侧后取景');
  s.shots.push({...choice.cam,name:a.name.slice(0,22)+'中近景',target:a.name,framing:'近景',sec:3})
 });
 if(intro){
  s.shots[0].sec+=intro-cut;
  s.shots.push(wide.shot)
 }
 const small=blocks.filter(b=>b.o.y>.1&&b.top-b.o.y<.55);
 const detail=priorities.map(name=>small.find(b=>b.o.name===name)).find(Boolean)||small.find(b=>!/键盘/.test(b.o.name));
 if(detail){
  const a=detail.o,ticks=samples(cast,cut,cut+3);
  const top=detail.frameTop??detail.top;
  const size=Math.max(detail.span,top-a.y);
  const distance=size<.12?.45:size<.18?.72:1.12;
  const choice=anglesFor(a,null,blocks,ticks,s.shell,ratio,size<.18?64:54,distance,(top+a.y)/2)[0];
  if(choice)s.shots.push({...choice.cam,name:a.name.slice(0,22)+'特写',target:a.name,framing:'特写',sec:3});
  else notes.push(a.name+' · 特写受阻，需手动取景')
 }
 return {wide,shots:s.shots.map((c,i)=>({name:c.name,from:shotStart(s,i),to:shotStart(s,i+1)}))}
}
