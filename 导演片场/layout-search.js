import SAT from 'sat';
const rad=Math.PI/180;
export const zones={auto:'自动分区',center:'中央',left:'左侧',right:'右侧',back:'后墙',front:'前区',near:'靠近上一组',far:'远离上一组'};
const round=n=>Math.round(n*1000)/1000;
function bounds(r){
 const xs=r.poly.calcPoints.map(v=>v.x),zs=r.poly.calcPoints.map(v=>v.y);
 return {...r,l:r.x+Math.min(...xs),r:r.x+Math.max(...xs),t:r.z+Math.min(...zs),b:r.z+Math.max(...zs)}
}
function overlap(a,x,z,b){
 if(a.l+x>=b.r||a.r+x<=b.l||a.t+z>=b.b||a.b+z<=b.t)return false;
 a.poly.pos.x=a.x+x;a.poly.pos.y=a.z+z;
 return SAT.testPolygonPolygon(a.poly,b.poly)
}
function extent(rects){
 const l=Math.min(...rects.map(r=>r.l)),r=Math.max(...rects.map(r=>r.r)),t=Math.min(...rects.map(r=>r.t)),b=Math.max(...rects.map(r=>r.b));
 return {l,r,t,b,w:r-l,d:b-t,cx:(l+r)/2,cz:(t+b)/2}
}
function groupOptions(g,i,shell,blocked,shape){
 const {yaw,origin,zone}=g,c=Math.cos(yaw*rad),s=Math.sin(yaw*rad);
 const members=g.items.map(o=>({...o,x:round(o.x*c+o.z*s),z:round(o.z*c-o.x*s),yaw:round(((o.yaw+yaw+540)%360)-180)}));
 const rects=members.map(o=>bounds(shape(o,'reserve'))),e=extent(rects),area=e.w*e.d;
 const X=shell.w/2-.12,Z=shell.d/2-.12,choices=[];
 const preferred=zone==='auto'?g.id.includes('kitchen')||g.id.includes('bedroom')?'back':i===0?'center':'auto':zone;
 function add(x,z){
  if(e.l+x < -X||e.r+x > X||e.t+z < -Z||e.b+z > Z)return;
  if(rects.some(a=>blocked.some(b=>overlap(a,x,z,b))))return;
  const cx=x+e.cx,cz=z+e.cz;
  const dx=Math.max(0,X-e.w/2),dz=Math.max(0,Z-e.d/2);
  let cost=(cx*cx+cz*cz)*.04;
  if(preferred==='center')cost+=cx*cx+cz*cz;
  if(preferred==='left')cost+=(cx+dx)**2;
  if(preferred==='right')cost+=(cx-dx)**2;
  if(preferred==='back')cost+=(cz+dz)**2;
  if(preferred==='front')cost+=(cz-dz)**2;
  choices.push({x,z,cx,cz,cost})
 }
 if(origin)add(origin.x,origin.z);
 else{
  for(let x=Math.ceil((-X-e.l)*4);x<=Math.floor((X-e.r)*4);x++)
   for(let z=Math.ceil((-Z-e.t)*4);z<=Math.floor((Z-e.b)*4);z++)add(x/4,z/4)
 }
 return {i,area,members,rects,choices,zone,origin}
}
// Enumerate alternatives across groups. Fixed choices are never nudged to make a placement fit.
export function solve(groups,shell,obstacles,shape,gap=0,accept=null){
 const fixed=obstacles.map(bounds);
 const jobs=groups.map((g,i)=>groupOptions(g,i,shell,fixed,shape));
 const failed=jobs.find(j=>!j.choices.length);
 if(failed)throw Error('第 '+(failed.i+1)+' 组'+(failed.origin?'指定位置有冲突，请重新点选或自动选位':'没有可用位置，请旋转组合或调整空间'));
 const order=[...jobs].sort((a,b)=>Number(!!b.origin)-Number(!!a.origin)||Number(['near','far'].includes(a.zone))-Number(['near','far'].includes(b.zone))||b.area-a.area);
 const selected=[],occupied=[];
 let budget=30000;
 function search(k){
  if(k===order.length){
   if(!accept)return true;
   const result=accept(selected);
   if(result===null)budget=0;
   return !!result
  }
  const job=order[k],prev=selected[job.i-1];
  const weighted=job.choices.map(p=>{
   let score=p.cost;
   for(const [i,q] of selected.entries())if(q){
    const dist=Math.hypot(q.cx-p.cx,q.cz-p.cz);
    const relation=q===prev?job.zone:i===job.i+1?jobs[i].zone:'';
    if(relation==='near')score+=dist*4;
    else if(relation==='far')score-=dist*3;
    else score+=4/(.2+dist)
   }
   return {p,score}
  }).sort((a,b)=>a.score-b.score);
  const tried=[];
  for(const {p} of weighted){
   if(--budget<0)return false;
   if(job.rects.some(a=>occupied.some(b=>overlap(a,p.x,p.z,b))))continue;
   if(tried.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.6))continue;
   tried.push(p);
   const placed=job.members.map(o=>({...o,x:round(o.x+p.x),z:round(o.z+p.z)}));
   const start=occupied.length;
   for(const o of placed){
    occupied.push(bounds(shape(o,'new',gap)));
    occupied.push(bounds(shape(o,'reserve')))
   }
   selected[job.i]={...p,placed};
   if(search(k+1))return true;
   occupied.length=start;selected[job.i]=null;
   if(tried.length>=24||budget<0)break
  }
  return false
 }
 if(!search(0))throw Error('组合之间有冲突，未找到可用布局。请减小组间距、调整固定位置或扩大空间');
 return selected
}
