import SAT from 'sat';
import {actor,claim} from './space-record.js';
import {rowFor} from './space-intent.js';
import {validName} from './project.js';
import {atom,mount,standing} from './script-space.js';
import {canPerform,matches} from './space-interactions.js';
import {accessibleMarks,approachTest} from './space-direct.js';
import {dressProps} from './space-actions.js';
import {scaleDefaults} from './scale.js';
import {box,footprintBox} from './space-geometry.js';
import {hall} from './landmarks.js';
import {uuid} from './cuts.js';
import {sample} from './motion.js';

const visible=o=>!o.hide&&o.kind!=='lamp';
const voice=(p,n)=>p.info?.assets?.some(a=>a.name===n&&a.voiceOnly);
const moving=o=>o.keys?.length||o.moves?.length;
const intersects=(a,b)=>Math.abs(a.x-b.x)<(a.w+a.d+b.w+b.d)/2&&
 Math.abs(a.z-b.z)<(a.w+a.d+b.w+b.d)/2&&SAT.testPolygonPolygon(a.poly,b.poly);

function reserves(s,objects,lookup,total){
 const blocked=[];
 if(s.shell){
  const {w,d,door}=s.shell;
  const sign=door==='left'?-1:1;
  if(door)blocked.push(box(sign*(w/2-1),-d/2+.75,1.4,1.5));
  if(s.aisle||door)blocked.push(box((s.aisle==='left'?-1:s.aisle==='right'?1:sign)*(w/2-.59),0,1,d))
 }else{
  blocked.push(box(.18,0,1.04,hall.walkDepth));
  for(const b of hall.bays)blocked.push(box(-1.32,b.door,1.2,1.5));
  for(const p of [hall.entry,hall.exit])blocked.push(box(0,p.z,hall.walkWidth,1.55))
 }
 for(const o of objects){
  const row=lookup(o)||(!s.shell&&hall.furniture[o.kind]?{size:hall.furniture[o.kind]}:undefined);
  const add=pose=>blocked.push(footprintBox({...o,...pose},'old',.05,row));
  add(o);
  if(!moving(o))continue;
  // Protect every original path, even when the director later deselects
  // its replacement. Avoid storing thousands of duplicate waiting poses.
  let last;
  for(let i=0;i<=Math.ceil(total*10);i++){
   const p=sample(o,i/10);
   if(last&&Math.hypot(last.x-p.x,last.z-p.z)<.06&&Math.abs(last.yaw-p.yaw)<5)continue;
   add(p);last=p
  }
 }
 return blocked
}
function onFloor(s,need,blocked,objects,byId,job,approach){
 const {row,zone}=need,o=atom(row);
 const {w,d,h}=s.shell||{w:hall.walkWidth,d:hall.walkDepth,h:3};
 if(row.size[1]*o.size>h)return;
 const choices=[],desired=zone||(/桌|床|岛台/.test(row.name)?'center':'back');
 const direction=desired==='left'?90:desired==='right'?-90:0;
 for(const yaw of [direction,0,90,-90,180].filter((v,i,a)=>a.indexOf(v)===i)){
  const [a,,b]=row.size.map(v=>v*o.size);
  const width=Math.abs(yaw)===90?b:a,depth=Math.abs(yaw)===90?a:b;
  const X=(w-width)/2-.11,Z=(d-depth)/2-.11;
  if(X<0||Z<0)continue;
  const aimX=desired==='left'?-X:desired==='right'?X:0,aimZ=desired==='back'?-Z:0;
  const nx=Math.max(1,Math.ceil(X*2/.32)),nz=Math.max(1,Math.ceil(Z*2/.32));
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   const x=X*(2*i/nx-1),z=Z*(2*j/nz-1);
   choices.push({x,z,yaw,cost:Math.hypot(x-aimX,z-aimZ)+(yaw===direction?0:.54)})
  }
 }
 choices.sort((a,b)=>a.cost-b.cost);
 let tried=0;
 const checked=new Set();
 for(const {x,z,yaw} of choices){
  const candidate={...o,x,z,yaw};
  const f=footprintBox(candidate,'old',.05,row);
  if(blocked.some(b=>intersects(b,f)))continue;
  if(approach||job){
   const key=[x,z,job?yaw:Math.abs(yaw)%180].join('/');
   if(checked.has(key))continue;
   checked.add(key);
   if(++tried>80)break;
   if(approach&&!approach(candidate))continue
  }
  if(job){
   if(!canPerform(s.shell,[...objects,candidate],byId,[job],accessibleMarks))continue
  }
  return candidate
 }
}

// Fill deficits on a private copy. No existing actor slot, set version,
// support surface or shot changes identity during a retake.
export function supplement(project,s,scene,byId,total,notes){
 const {p,interaction:cue}=scene,added=new Map();
 const lookup=o=>rowFor(byId,o);
 const visibleItems=()=>Object.values(s.items).filter(visible);
 const known=new Map(s.rehearsal?.inventory);
 const bound=(type,names)=>p.bindings.filter(b=>b.type===type&&names.includes(b.name)).map(b=>s.items[b.item]);
 const capacity=()=>Object.keys(s.items).length<50&&s.seq<999999;
 function put(o,info){
  o.uid=uuid();
  s.items['extra'+(++s.seq)]=o;
  added.set(o.uid,info)
 }
 for(const name of new Set(p.people)){
  const assigned=bound('people',[name]);
  const found=assigned.length?assigned:visibleItems().filter(o=>actor(o)&&o.name===name);
  if(found.length>1){notes.push(name+' · 演员重名，请核对绑定');continue}
  if(found.length||known.has(claim(name))){
   if(!found[0]||!visible(found[0]))notes.push(name+' · 已移除或隐藏，未重新加入');
   continue
  }
  if(!validName(name)){notes.push(name+' · 名称不适用，请核对演员');continue}
  if(!capacity()){notes.push(name+' · 本场对象已满');continue}
  const prior=project.scenes.flatMap(t=>Object.values(t.items)).find(o=>visible(o)&&actor(o)&&o.name===name);
  const kind=prior?.kind||(visibleItems().filter(actor).length%2?'b':'a');
  const size=prior?{size:prior.size,...(prior.bodyWidth?{bodyWidth:prior.bodyWidth}:{})}:scaleDefaults(kind);
  put({kind,name,...size,x:0,y:0,z:0,yaw:0},{word:name})
 }
 const objects=visibleItems().filter(o=>!added.has(o.uid));
 const wanted=[...scene.wants.values()].sort((a,b)=>Number(standing(b.row))-Number(standing(a.row)));
 let blocked;
 for(const need of wanted){
  const {row,word,q}=need,names=[word,row.name,...row.aliases||[]];
  if(names.some(n=>voice(p,n)))continue;
  const key=claim(word,row);
  const assigned=bound('props',names);
  if(assigned.length>1&&q===1){notes.push(word+' · 绑定不唯一，请核对道具');continue}
  const exact=objects.filter(o=>!actor(o)&&names.includes(o.name));
  const matching=objects.filter(o=>lookup(o)&&claim(o.name,lookup(o))===key);
  const present=[...new Set([...matching,...exact,...assigned.filter(o=>o&&visible(o))])];
  if(!assigned.length&&exact.length>1&&q===1)notes.push(word+' · 有多个同名物件，请核对绑定');
  if(assigned.some(o=>!o||!visible(o))||present.length<(known.get(key)||0)){
   notes.push(word+' · 有已隐藏或移除的实例，保留导演选择');continue
  }
  for(let j=present.length;j<q;j++){
   if(!capacity()){notes.push(word+' · 本场对象已满');break}
   const floor=standing(row);
   let prop,host;
   if(floor){
    blocked??=reserves(s,objects,lookup,total);
    const performer=cue&&!cue.carry&&s.shell&&matches(cue,row)&&visibleItems().find(o=>actor(o)&&o.name===cue.actor);
    const visitor=s.shell&&!performer&&visibleItems().find(o=>actor(o)&&scene.lines.some(l=>
     l.text.split(/[。；！？]/).some(t=>t.includes(o.name)&&t.includes(word)&&/走到|跑到|走向|跑向|冲向|站在|来到|赶到|靠近/.test(t))));
    prop=onFloor(s,need,blocked,objects,byId,performer?{cue,actor:performer}:null,
     visitor?approachTest(s.shell,objects,lookup,visitor):null)
   }else{
    const slots=new Map();
    prop=mount(need,objects,lookup,slots,key,o=>!moving(o)&&!(cue&&matches(cue,lookup(o))));
    host=objects.find(o=>o.uid&&o.uid===slots.get(key)?.uid)
   }
   if(!prop){
    notes.push(word+' · '+(floor?'没有避开入口、原布景和动线的落点':row.placement.allowed.includes('table')?'缺少可用的固定台面':'需要手动安装')+'，未补入');
    break
   }
   const requested=p.props.filter(n=>names.includes(n)&&validName(n));
   if(requested.length===1)prop.name=requested[0];
   let n=1;
   while(visibleItems().some(o=>o.name===prop.name))prop.name=row.name.slice(0,24)+' '+(++n);
   put(prop,{word,host:host?.name,requires:added.has(host?.uid)?[host.uid]:[]});
   objects.push(prop);
   if(floor)blocked.push(footprintBox(prop,'old',.05,row))
  }
 }
 dressProps({items:Object.values(s.items).filter(o=>added.has(o.uid))},scene,byId,new Map());
 return added
}
