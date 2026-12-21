import * as T from 'three';
import {breadth,stature} from './scale.js';
import {round,shotStart,itemPose,movesAtTime,route} from './motion.js';
import {stateAt} from './prop-state.js';
import {loaded} from './atoms.js';

// Measure the actual local meshes without the floor shadow or the selection guides.
export function localBounds(root){
 if(!root?.visible)return;
 root.updateWorldMatrix(true,true);
 const local=root.matrixWorld.clone().invert(),bounds=new T.Box3();
 root.traverseVisible(m=>{
  if(!m.isMesh||m.material?.depthWrite===false)return;
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  const relative=new T.Matrix4().multiplyMatrices(local,m.matrixWorld);
  bounds.union(m.geometry.boundingBox.clone().applyMatrix4(relative))
 });
 if(bounds.isEmpty())return;
 const centre=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
 return {x:centre.x,z:centre.z,bottom:bounds.min.y,w:size.x,d:size.z,h:size.y}
}
const actor=o=>['a','b'].includes(o.kind);
function measure(a,o,p,box,radius,height){
 const dx=a.x-p.x,dz=a.z-p.z;
 if(actor(o)){
  if(a.y+height<=p.y||p.y+stature(o)<=a.y)return;
  return {depth:radius+breadth(o)/2-Math.hypot(dx,dz),x:dx,z:dz}
 }
 const f=o.size,base=p.y+box.bottom*f;
 if(base+box.h*f<=a.y+.025||base>=a.y+height)return;
 if(a.seated>.55&&['chair','sofa','bench','pupil'].includes(o.kind))return;
 const theta=p.yaw*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
 const x=dx*c-dz*s-box.x*f,z=dx*s+dz*c-box.z*f;
 const u=Math.abs(x)-box.w*f/2,v=Math.abs(z)-box.d*f/2;
 const distance=Math.min(Math.max(u,v),0)+Math.hypot(Math.max(0,u),Math.max(0,v));
 const nx=u>=v?Math.sign(x)||1:0,nz=u<v?Math.sign(z)||1:0;
 return {depth:radius-distance,x:nx*c+nz*s,z:nz*c-nx*s}
}
function checkpoints(s){
 const end=shotStart(s,s.shots.length),ticks=new Set([0,end]);
 for(let i=0;i<end*10;i++)ticks.add(i/10);
 for(const o of Object.values(s.items)){
  if(o.hide)continue;
  for(const k of o.states||[])if(k.time<=end){ticks.add(k.time);ticks.add(round(k.time-.01))}
  const path=route(o);
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j];
   if(a.time>=end)break;
   const count=Math.min(Math.ceil((b.time-a.time)*100),Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.07)));
   for(let k=0;k<=count;k++){
    const t=round(a.time+(b.time-a.time)*k/count);
    if(t<=end)ticks.add(t)
   }
  }
 }
 return [...ticks].sort((a,b)=>a-b)
}
async function inspect(s,id,view,active){
 const cast=s.items[id],radius=breadth(cast)/2,tracks=[],issues=[],missing=new Set();
 for(const [key,o] of Object.entries(s.items)){
  if(o.hide||id===key||o.kind==='lamp')continue;
  const box=actor(o)||o.asset?null:view.bounds(key);
  if(!actor(o)&&!box&&!o.asset)continue;
  tracks.push({key,o,box,moving:movesAtTime(s.items,key),current:null})
 }
 let since=performance.now();
 for(const t of checkpoints(s)){
  if(performance.now()-since>18){
   await new Promise(ok=>requestAnimationFrame(ok));if(!active())return;
   since=performance.now()
  }
  const a=itemPose(s.items,id,t),height=stature(cast)*(1-.25*(a.seated||0));
  for(const track of tracks){
   const {o,key}=track,p=track.moving?itemPose(s.items,key,t):o;
   let box=track.box;
   if(o.asset){
    const row=loaded(stateAt(o,t).asset)?.row;
    if(!row){missing.add(key);track.current=null;continue}
    if(a.seated>.55&&/chair|sofa|bench/.test(row.role)){track.current=null;continue}
    const [w,h,d]=row.size;box={w,h,d,x:0,z:0,bottom:0}
   }
   const contact=measure(a,o,p,box,radius,height);
   if(!contact||contact.depth<=.005){track.current=null;continue}
   if(!track.current){
    track.current={key,start:t,peak:-1,first:t,last:t};issues.push(track.current)
   }
   const r=track.current;r.end=t;
   if(contact.depth>r.peak+.001){
    r.peak=contact.depth;r.first=t;r.last=t;r.normal=contact
   }else if(Math.abs(r.peak-contact.depth)<=.001&&t-r.last<=.101)r.last=t
  }
 }
 return {issues,missing}
}
export async function walkReport(scene,view,timeline,displayName){
 timeline.stop();
 const id=scene.sel,modal=document.createElement('dialog');
 modal.className='aiDialog';modal.id='walkReport';
 modal.innerHTML='<div class="aiRow"><h2>整场走位检查</h2><div class="spacer"></div><button id="walkClose">关闭</button></div>'+
  '<p>正在按表演时间检查…</p><section></section><small>按人物体宽和陈设外框估算，每 0.1 秒采样，快速位移会加密。仅检查可选对象，固定墙体、精细肢体和坐姿接触需人工核对。点击冲突定位，人物保持原有走位。</small>';
 document.body.append(modal);modal.showModal();modal.onclose=()=>modal.remove();
 modal.querySelector('button').onclick=()=>modal.close();
 const info=modal.querySelector('p'),list=modal.querySelector('section');
 try{
  const result=await inspect(scene,id,view,()=>modal.open);
  if(!modal.open||!result)return;
  const {issues,missing}=result;
  // Keep sub-contacts discoverable, but suggest one direction for a single obstruction.
  const groups=[];
  for(const hit of issues.sort((a,b)=>a.start-b.start||b.end-a.end||b.peak-a.peak)){
   const parent=groups.at(-1);
   if(parent&&hit.end<=parent.end&&hit.peak<parent.peak)parent.also.push(hit);
   else groups.push({...hit,also:[]})
  }
  info.textContent=displayName(id)+'　·　'+(issues.length?'发现 '+groups.length+' 段疑似重叠':'采样时刻未发现重叠')+
   (missing.size?'　·　缺失模型未检查：'+[...missing].map(displayName).join('、'):'');
  for(const r of groups){
   const t=round((r.first+r.last)/2),b=document.createElement('button'),title=document.createElement('b');
   title.textContent=r.start.toFixed(2)+' – '+r.end.toFixed(2)+' s　·　'+displayName(r.key);
   const n=r.normal,sign=Math.abs(n.x)>Math.abs(n.z)?(n.x>0?'+X':'−X'):(n.z>0?'+Z':'−Z');
   b.dataset.obstacle=r.key;b.dataset.at=t;
   b.append(title,document.createTextNode('定位到 '+t.toFixed(2)+' 秒　·　可尝试沿 '+sign+' 绕行，再复查'));
   b.onclick=()=>{modal.close();timeline.seek(t)};list.append(b)
   if(r.also.length){
    const detail=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='时段内还涉及 '+[...new Set(r.also.map(a=>displayName(a.key)))].join('、');
    detail.append(summary);
    for(const hit of r.also){
     const aux=document.createElement('button'),at=round((hit.first+hit.last)/2);
     aux.textContent=displayName(hit.key)+' · '+hit.start.toFixed(2)+' – '+hit.end.toFixed(2)+' s';
     aux.dataset.obstacle=hit.key;aux.onclick=()=>{modal.close();timeline.seek(at)};
     detail.append(aux)
    }
    list.append(detail)
   }
  }
  list.dataset.done='true'
 }catch(e){info.textContent='未完成检查 · '+e.message}
}
