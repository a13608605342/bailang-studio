import {hall} from './landmarks.js';
import SAT from 'sat';
import {library,rowFor} from './space-intent.js';
import {box,footprintBox} from './space-geometry.js';
import {solve} from './layout-search.js';
import {rules,roomSize,scaleDefaults} from './scale.js';
import {createScene,decode} from './project.js';
import {locationOf,catalog} from './catalog.js';
import {uuid,identify} from './cuts.js';
import {startFromSet} from './continuity.js';
import {castActors,timeLight} from './staging.js';
import {dressProps} from './space-actions.js';
import {directSpace,accessibleMarks} from './space-direct.js';
import {initialRecord} from './space-record.js';
import {canPerform,matches,interactionPlan,rememberInteraction} from './space-interactions.js';

const k=rules.furnishingScale,rad=Math.PI/180;
const clean=n=>n.replace(/[<>&"\u0000-\u001f]/g,'').trim().slice(0,28);
export {atom,standing,mount};
const atom=(row,o={})=>({...(row.kind?{kind:row.kind}:{kind:'atom',asset:row.ref}),name:row.name,origin:uuid(),x:k*(o.x||0),y:k*(o.y||0),z:k*(o.z||0),yaw:o.yaw||0,size:k*(o.size||1)});
function standing(row){
 return row.placement.allowed.includes('floor')&&(row.category!=='prop'||!row.placement.allowed.includes('table')||/包/.test(row.name))
}
function ground(site,byId,notes,casting){
 const demand=new Map(),groups=[],counts=new Map();
 for(const scene of site.scenes)for(const [id,w] of scene.wants){
  const prior=demand.get(id);
  demand.set(id,{...w,q:Math.max(w.q,prior?.q||1),zone:prior?.zone||w.zone})
 }
 const count=id=>counts.get(id)||0;
 for(const spec of site.groups){
  const v=library.groups.find(g=>g.id===spec.id).variants.find(r=>r.v===spec.variant);
  const items=[];
  for(const o of v.items){
   const row=byId.get(o.id);
   if(!row)throw Error('缺少预制组合的指定模型');
   // Loose props are supplied by each take, never by a room default.
   if(row.category==='prop'&&!/键盘|台灯|电视/.test(row.name))continue;
   items.push(atom(row,o));counts.set(row.id,count(row.id)+1)
  }
  const hint=items.map(o=>demand.get(o.asset.id)?.zone).find(Boolean);
  groups.push({...spec,zone:spec.locked?spec.zone:hint||spec.zone,items})
 }
 for(const [id,w] of demand){
  if(!standing(w.row))continue;
  for(let j=count(id);j<w.q;j++){
   const zone=w.zone||(/桌|床|岛台/.test(w.row.name)?'center':'back');
   groups.push({id,zone,yaw:zone==='left'?90:zone==='right'?-90:0,items:[atom(w.row)]})
  }
 }
 if(!groups.length)notes.push('未识别固定陈设，先建立空场。可在预览里加组合');
 if(groups.length>20||groups.reduce((n,g)=>n+g.items.length,0)>46)throw Error('布景超过单场容量，请减少组合或拆分场次');
 const row=o=>rowFor(byId,o);
 const size=roomSize(groups,site.use,.36,site.door,row);
 // Keep the operator's step alongside a moving object inside the room, even before a take is selected.
 const jobs=site.scenes.map(t=>t.interaction).filter(c=>c?.assetId&&!c.carry);
 const shape=(o,type,gap)=>{
  const asset=row(o),b=footprintBox(o,type,gap,asset);
  if(type!=='reserve'||!jobs.some(c=>matches(c,asset)))return b;
  const depth=asset.size[2]*o.size;
  const extra=Math.max(0,depth*.94+1.22-b.d);
  return box(b.x-extra/2*Math.sin(o.yaw*rad),b.z-extra/2*Math.cos(o.yaw*rad),b.w,b.d+extra,o.yaw,type)
 };
 const checks=jobs.filter(c=>c.actor&&casting.has(c.actor)&&!(c.length<.1||c.length>1.5)).map(cue=>({cue,actor:scaleDefaults(casting.get(cue.actor))}));
 const people=Math.max(...site.scenes.map(s=>s.p.people.length));
 let fallback;
 for(let i=0;i<=6;i++){
  const w=+(size.w+i*.7+site.extra).toFixed(1),d=+(size.d+i*.6+site.extra+Math.max(0,Math.ceil((people-3)/4))*.8).toFixed(1);
  if(w>18||d>18)break;
  const shell={w,d,h:size.h,door:site.door,window:site.window,furnishingScale:k};
  const sign=site.door==='left'?-1:1;
  const blocked=[box(sign*(w/2-1),-d/2+.75,1.4,1.5),box(sign*(w/2-.59),0,1,d),
   box(0,d/2-.84,Math.min(w-2,Math.max(1.8,people*.83)),1.22)];
  try{
   // Bound the search. If a locked group prevents an action, retain the
   // best ordinary layout and report the exact obstruction in that take.
   let attempts=0;
   const accept=checks.length?groups=>{
    const placed=groups.flatMap(r=>r.placed);
    fallback??={shell,placed};
    if(++attempts>8)return null;
    return canPerform(shell,placed,byId,checks,accessibleMarks)
   }:null;
   const placed=solve(groups,shell,blocked,shape,.36,accept).flatMap(r=>r.placed);
   return {shell,placed}
  }catch(e){if(i===6&&!fallback)throw e}
  if(fallback&&i>=2)break
 }
 if(fallback)return fallback;
 throw Error('布景超出可用空间，请减少或旋转组合')
}
function mount(need,objects,lookup,slots,key,usable=()=>true){
 const {row,support}=need;
 if(!row.placement.allowed.includes('table'))return;
 const saved=slots.get(key);
 const side=need.zone==='left'?-1:need.zone==='right'?1:0;
 const hosts=objects.filter(o=>o.asset&&(!support||o.asset.id===support)&&usable(o))
  .sort((a,b)=>Number(b.origin===saved?.host)-Number(a.origin===saved?.host)||Number(/桌|茶几|台/.test(b.name))-Number(/桌|茶几|台/.test(a.name)));
 const [width,height,depth]=row.size.map(v=>v*k);
 for(const h of hosts){
  const top=lookup(h)?.anchors?.find(a=>a.type==='support'&&a.id==='top'&&a.usableXZ);
  if(!top||h.y+top.position[1]*h.size>1.5)continue;
  const c=Math.cos(h.yaw*rad),s=Math.sin(h.yaw*rad);
  const [x,y,z]=top.position.map(v=>v*h.size),[w,d]=top.usableXZ.map(v=>v*h.size);
  if(w<width||d<depth)continue;
  const horizontal=side?[side*.55,side*.95,0,-side*.5,-side*.95]:[0,.5,-.5,.95,-.95];
  const positions=[0,.8,-.8].flatMap(v=>horizontal.map(u=>({a:x+u*(w-width)/2,b:z+v*(d-depth)/2})));
  // Fixed slots can miss a narrow free interval left by a hand-placed prop.
  // Also try the usable bounds and the projected edges of neighbours in
  // host-local coordinates. The same exact overlap test applies below.
  const xs=new Set([x,x+(w-width)/2,x-(w-width)/2]),zs=new Set([z,z+(d-depth)/2,z-(d-depth)/2]);
  for(const p of objects){
   const r=lookup(p);
   if(p===h||p.hide||!r||p.y+r.size[1]*p.size<=h.y+y+.0001||h.y+y+height<=p.y)continue;
   const u=(p.x-h.x)*c-(p.z-h.z)*s,v=(p.x-h.x)*s+(p.z-h.z)*c;
   const angle=(p.yaw-h.yaw)*rad,ca=Math.abs(Math.cos(angle)),sa=Math.abs(Math.sin(angle));
   const [pw,,pd]=r.size.map(t=>t*p.size+.06);
   const dx=(ca*pw+sa*pd+width+.03)/2+.001,dz=(ca*pd+sa*pw+depth+.03)/2+.001;
   if(Math.abs(u-x)>dx+w/2||Math.abs(v-z)>dz+d/2)continue;
   xs.add(u-dx);xs.add(u+dx);zs.add(v-dz);zs.add(v+dz)
  }
  const edges=[...xs].flatMap(a=>[...zs].map(b=>({a,b})));
  const cost=p=>Math.abs(p.a-x-side*(w-width)/2)+Math.abs(p.b-z);
  positions.push(...edges.sort((a,b)=>cost(a)-cost(b)));
  // Keep a position in host-local metres, without sharing mutable prop state between scenes.
  if(saved?.host===h.origin&&(!side||side*(saved.a-x)>0))positions.unshift(saved);
  for(const {a,b} of positions){
   if(Math.abs(a-x)>(w-width)/2+.0001||Math.abs(b-z)>(d-depth)/2+.0001)continue;
   const o={...atom(row),x:h.x+a*c+b*s,y:h.y+y,z:h.z+b*c-a*s,yaw:h.yaw};
   const f=box(o.x,o.z,width+.03,depth+.03,o.yaw);
   if(objects.some(p=>{
    const r=lookup(p);
    if(p===h||p.hide||!r||p.y+r.size[1]*p.size<=o.y+.0001||o.y+height<=p.y)return false;
    return SAT.testPolygonPolygon(f.poly,footprintBox(p,'old',0,r).poly)
   }))continue;
   if(!saved)slots.set(key,{a,b,host:h.origin,uid:h.uid});
   return o
  }
 }
}
function populate(s,scene,base,byId,notes,slots){
 const put=o=>{
  if(Object.keys(s.items).length>=50)throw Error('该场超过 50 个对象，请精简组合');
  s.items['extra'+(++s.seq)]=structuredClone(o)
 };
 const lookup=o=>rowFor(byId,o);
 if(base){
  s.shell={...base.shell};s.aisle=base.shell.door;
  const count=new Map();
  for(const o of base.placed){
   const r=lookup(o),n=count.get(r.id)||0;
   if(r.category==='prop'&&standing(r)&&n>=(scene.wants.get(r.id)?.q||0))continue;
   if(r.kind==='bag'&&s.items.bag?.hide)s.items.bag=structuredClone(o);
   else put(o);
   count.set(r.id,n+1)
  }
 }
 for(const [id,w] of scene.wants){
  const existing=Object.values(s.items).filter(o=>!o.hide&&(lookup(o)?.id===id||o.name===w.word||!base&&o.name.endsWith(w.word)));
  for(let j=existing.length;j<w.q;j++){
   const prop=base&&mount(w,Object.values(s.items),lookup,slots,id+'#'+j);
   if(prop){put(prop);continue}
   notes.push(w.word+' · '+(!base?'需在原布景核对':w.row.placement.allowed.includes('wall')?'需墙面安装':'缺少可用台面'));
   break
  }
 }
}
export function generateSite(plan,site){
 const {byId,project}=plan;
 const common=[...site.notes];
 const base=site.template||site.fixed?null:ground(site,byId,common,plan.casting);
 const preset=site.template?site.preset:locationOf('neutral');
 const templateOrigins=new Map(),slots=new Map(),finishes=new Map();
 const history=[];
 if(base&&site.scenes.some(t=>t.interaction)){
  const jobs=site.scenes.map(t=>t.interaction).filter(c=>c?.assetId);
  const targets=base.placed.filter(o=>jobs.some(c=>matches(c,rowFor(byId,o)))).sort((a,b)=>a.x-b.x||a.z-b.z);
  for(const name of new Set(targets.map(o=>o.name))){
   const same=targets.filter(o=>o.name===name);
   if(same.length>1)same.forEach((o,i)=>o.name=o.name.slice(0,24)+' '+(i+1))
  }
 }
 return site.scenes.map(scene=>{
  const {p,n}=scene,notes=[...common,...scene.notes];
  if(site.fixed){
   const s=startFromSet(project,p,site.fixed);
   notes.push('沿用定版，人物站位与新增道具请在片场核对');
   return {s,n,notes,scene}
  }
  const s=createScene(preset);
  s.name=clean(p.place).slice(0,20)+' · '+String(n).padStart(2,'0');
  s.uid=uuid();s.site=site.id;s.sel='cam';
  if(site.template){
   // Keep the old hall template intact when opening an existing project.
   if(s.template==='hall')s.items['extra'+(++s.seq)]={kind:'hallStair',name:'楼梯间',size:1,x:0,y:0,z:(hall.d+hall.landing)/2,yaw:0};
   notes.push('沿用「'+catalog[preset].name+'」的空间和陈设');
   for(const [id,o] of Object.entries(s.items)){
    if(['lamp','a','b'].includes(o.kind))continue;
    if(!templateOrigins.has(id))templateOrigins.set(id,uuid());
    o.origin=templateOrigins.get(id);
    if(['bag','letter','phone','report','blueEnvelope'].includes(o.kind)&&!p.props.includes(o.name))o.hide=true
   }
  }
  const names=p.people.filter(n=>!p.info?.assets?.some(a=>a.name===n&&a.voiceOnly));
  for(const id of ['xia','yu']){
   const slot=s.items[id],n=names.find(n=>plan.casting.get(n)===slot.kind);
   if(n){slot.name=n;names.splice(names.indexOf(n),1)}
   else if(p.people.includes(slot.name))slot.name='备用演员'
  }
  castActors(s,p);
  for(const [id,o] of Object.entries(s.items)){
   if(o.hide||!['a','b'].includes(o.kind)||plan.casting.get(o.name)===o.kind)continue;
   const kind=plan.casting.get(o.name);
   if(!kind)continue;
   if(['xia','yu'].includes(id)){
    if(Object.keys(s.items).length>=50)throw Error('本场没有足够的演员位置');
    s.items['extra'+(++s.seq)]={...o,kind,...scaleDefaults(kind)};
    o.hide=true
   }else Object.assign(o,{kind,...scaleDefaults(kind)})
  }
  timeLight(s,{when:p.when,info:true});
  populate(s,scene,base,byId,notes,slots);
  if(base)dressProps(s,scene,byId,finishes);
  const interaction=base?interactionPlan(s,scene,byId,history,notes,accessibleMarks):null;
  if(!base&&scene.interaction)notes.push('请在片场核对预置物件和动作');
  const options=directSpace(s,scene,byId,notes,project.story.brief?.ratio,interaction);
  const best=options.find(t=>t.first===scene.priority)||options[0];
  const take={...best,n,scene,options};
  rememberInteraction(take,history);
  return take
 })
}
export function acceptSpaces(plan){
 const project=structuredClone(plan.project),added=[];
 for(const site of plan.sites.filter(t=>t.selected)){
  if(!site.result||site.error)throw Error('请处理未生成的地点，或取消勾选');
  added.push(...site.result.filter(t=>!t.scene.omit))
 }
 if(!added.length)throw Error('请至少勾选一个地点');
 added.sort((a,b)=>a.n-b.n);
 project.active=project.scenes.length;project.version=Math.max(13,project.version);
 for(const {s,n} of added){
  const p=project.story.parts[n-1];
  if(s.takeFrom?.item&&!added.some(t=>t.s.uid===s.takeFrom.stage&&t.s.site===s.site)){
   throw Error('沿用的物件来源已取消，请重新预览')
  }
  if(p.link||p.site!==s.site)throw Error('场次已变化，请重新预览');
  delete p.drafts;p.link=s.uid;p.bindings=[];
  const items=Object.entries(s.items).filter(([,o])=>!o.hide);
  for(const name of p.props){
   const matching=items.filter(([,o])=>{
    const row=rowFor(plan.byId,o);
    return row&&[o.name,row.name,...row.aliases||[]].includes(name)
   });
   if(matching.length===1&&!p.bindings.some(b=>b.item===matching[0][0]))p.bindings.push({name,type:'props',item:matching[0][0]})
  }
  project.scenes.push(structuredClone(s))
 }
 identify(project);
 const result=decode(JSON.stringify(project));
 for(const {n,scene} of added){
  const p=result.story.parts[n-1],s=result.scenes.find(t=>t.uid===p.link);
  if(s.shell||s.template==='hall')s.rehearsal=initialRecord(s,p,plan.byId,scene.p.drafts?.length||s.setVersion)
 }
 return {project:result,first:added[0].n-1,count:added.length}
}
