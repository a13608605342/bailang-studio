import {scaleDefaults} from './scale.js';
import {populate} from './atlas.js';
import {kinds} from './registry.js';
import {readPlanning} from './cuts.js';
import {readStory} from './script-data.js';
import {readCamera} from './camera-motion.js';
import {readRecord} from './space-record.js';
import {readKeys,readMoves,isProp,actionNames} from './motion.js';
import {catalog,locationOf,kitChoices} from './catalog.js';
export const locations=catalog.map(t=>t.name);
const item=(name,kind,x,z,yaw=0,y=0)=>({name,kind,x,y,z,yaw,...scaleDefaults(kind)});
export function pointAt(shot,x,y,z){
 const dx=shot.x-x,dz=shot.z-z;
 shot.yaw=+(Math.atan2(dx,dz)*180/Math.PI).toFixed(2);
 shot.tilt=+(Math.atan2(y-shot.y,Math.hypot(dx,dz))*180/Math.PI).toFixed(2)
}
function shot(name,sec,mm,x,y,z,...target){const s={name,sec,mm,x,y,z};pointAt(s,...target);return s}
export function lamp(box=false,n=0){
 return {...item(n?(box?'灯箱 ':'点光 ')+n:'局部灯','lamp',box?1.25:-.1,1.65,0,2.35),
  box,power:box?55:15,temperature:box?5000:3800,tilt:-24,beam:62,soft:box,grid:false}
}
export function createScene(location){
 const template=catalog[location];
 const base={location,template:template.key,name:template.name,at:0,sel:'xia',seq:0,sun:100,ambient:100,lightDir:-58,elevation:45,sunSoft:false,sunTemp:4600};
 const key=lamp();[key.x,key.z]=template.light;
 if(template.family)return populate(base,template,key,item,shot);
 switch(location){
 case 0:return {...base,
 items:{xia:item('林夏','a',-1.29,-.23,83),yu:item('周屿','b',1.3,-.16,-76),letter:item('信封','letter',.035,.23,-13,.494),table:item('茶几','table',0,.18),sofa:item('沙发','sofa',0,-2.12),plant:item('盆栽','plant',3.18,1.1),key},
 shots:[shot('双人全景',4,38,.18,1.49,4.78,0,.98,-.16),shot('林夏过肩',3,55,2.36,1.54,.42,-1.29,1.41,-.64),shot('周屿过肩',3,55,-2.35,1.54,.34,1.3,1.41,-.56),shot('信封特写',2,65,.25,1.48,1.16,.035,.49,.23)]};
 case 1:return {...base,lightDir:59,
 items:{xia:item('林夏','a',-.55,1.0,148),yu:item('周屿','b',.58,-1.23,-29),bag:item('书包','bag',-1.09,.86,34),seat:item('长凳','bench',-1.48,-1.65,90),plant:item('绿植','plant',1.51,-4.98),key},
 shots:[shot('走廊全景',4,32,.7,1.6,5.35,0,1,0),shot('门边中景',3,46,1.54,1.56,-1.66,-.55,1.34,1),shot('周屿近景',3,62,-.02,1.6,.86,.58,1.59,-1.23),shot('书包特写',2,53,-.44,.92,1.84,-1.09,.23,.86)]};
 case 2:return {...base,lightDir:-48,
 items:{xia:item('林夏','a',-2.68,1.42,120),yu:item('周屿','b',-.8,-.55,-34),car:item('轿车','car',1.93,-2.73,0),seat:item('路边长椅','bench',-4.47,-1.28,90),box:item('纸箱','box',-3.28,1.52,17),key},
 shots:[shot('路口全景',4,26,.61,1.65,6.65,-1,1.03,-.26),shot('街边中景',3,42,-.26,1.47,3.66,-2.68,1.2,1.42),shot('对街反打',3,55,-3.31,1.58,1.27,-.8,1.43,-.55),shot('路口俯拍',3,26,.46,6,3.32,-.8,0,.77)]};
 case 3:{
  const desks={};
  for(let r=0;r<4;r++)for(let col=0;col<4;col++){
   desks['desk'+r+col]=item('第 '+(r+1)+' 排 · '+(col+1)+' 号','pupil',[-3.36,-1.46,1.46,3.36][col],-.92+r*1.43)
  }
  return {...base,items:{
   xia:item('林夏','a',-1.18,-2.31,75),yu:item('周屿','b',1.02,-1.96,-70),
   lectern:item('讲台','lectern',0,-3.5),bag:item('书包','bag',-.55,-1.93,18),
   plant:item('绿植','plant',-4,-3.8),...desks,key},
   shots:[shot('教室全景',4,29,.18,1.98,4.14,0,1.18,-2.2),shot('讲台中景',3,44,.57,1.52,-.62,-1.18,1.38,-2.31),shot('周屿近景',3,60,-.86,1.61,-1.48,1.02,1.51,-1.96),shot('书包特写',2,53,.3,.84,-1.13,-.55,.25,-1.93)]}
 }
 case 4:return {...base,items:{
  xia:item('林夏','a',-1.01,.35,82),yu:item('周屿','b',1.1,-.05,-65),
  desk:item('办公桌','officeDesk',0,-.25),seat:item('左侧座椅','chair',-1.51,-.63,90),seatB:item('右侧座椅','chair',1.48,-.52,-90),
  bag:item('书包','bag',-1.52,.65,24),plant:item('绿植','plant',-3.44,-2.61),key},
  shots:[shot('办公室全景',4,33,.16,1.72,4.17,0,1.08,-.1),shot('林夏中景',3,44,1.42,1.59,1.04,-1.01,1.31,.35),shot('周屿近景',3,58,-1.36,1.56,.85,1.1,1.45,-.05),shot('桌面俯拍',2,39,.02,2.86,.77,0,.78,-.25)]};
 case 5:return {...base,lightDir:-42,sunTemp:3800,items:{
  xia:{...item('林夏','a',-.91,.29,90),sit:true},yu:{...item('周屿','b',.91,.29,-90),sit:true},
  round:item('咖啡桌','cafeTable',0,.29),seat:item('靠窗椅','chair',-.98,.29,90),seatB:item('走道椅','chair',.98,.29,-90),
  bag:item('书包','bag',-1.5,.42,18),plant:item('绿植','plant',3.91,-2.8),key},
  shots:[shot('临窗双人',4,39,.16,1.34,4.15,0,.93,.3),shot('林夏过肩',3,55,1.85,1.24,.83,-.91,1.13,.03),shot('周屿过肩',3,55,-1.85,1.25,.83,.91,1.13,.03),shot('咖啡特写',2,55,.08,1.27,1.49,0,.79,.29)]};
 case 6:return {...base,sunSoft:true,sunTemp:5400,items:{
  xia:item('林夏','a',-1.12,0,80),yu:item('周屿','b',1.12,0,-80),
  bag:{...item('书包','bag',-1.68,.51),hide:true},key
 },shots:[shot('双人全景',4,36,0,1.6,4.9,0,.98,0),shot('左侧近景',3,56,1.23,1.58,.84,-1.12,1.49,0),shot('右侧近景',3,56,-1.23,1.58,.84,1.12,1.49,0),shot('站位俯拍',3,28,0,5.2,.5,0,0,0)]};
 case 7:return {...base,sun:89,ambient:94,sunSoft:true,sunTemp:4850,items:{
  xia:{...item('林夏','a',-1.04,0,90),sit:true},yu:{...item('周屿','b',1.04,0,-90),sit:true},
  desk:item('主管桌','chiefDesk',0,0,90),
  seat:item('主管椅','chair',-1.11,0,90),seatB:item('访客椅','chair',1.11,0,-90),
  monitor:item('显示器','monitor',-.04,-.72,-90,.79),
  report:item('报告','report',.04,.12,84,.79),cup:item('咖啡杯','cup',-.29,.69,0,.79),
  bag:{...item('书包','bag',1.45,.41),hide:true},plant:item('琴叶榕','plant',-3.78,2.33),key
 },shots:[shot('会谈全景',4,37,.11,1.46,4.31,0,.89,0),shot('主管过肩',3,54,1.93,1.33,.49,-1.04,1.16,-.14),shot('访客过肩',3,54,-1.93,1.33,.49,1.04,1.16,-.14),shot('报告特写',3,48,.02,1.73,.46,.04,.8,.12)]};
 }
}
export function createProject(name='未寄出的信'){return {format:'bailang-stage',version:2,name,active:0,scenes:locations.slice(0,3).map((_,i)=>createScene(i))}}
function check(condition){if(!condition)throw Error('文件内容不完整或版本不支持')}
export const validName=s=>typeof s==='string'&&s.length<=28&&s.trim().length>0&&!/[<>&"\u0000-\u001f]/.test(s);
function number(n,min,max){check(Number.isFinite(n)&&n>=min&&n<=max);return n}
function index(n,len){check(Number.isInteger(n));return number(n,0,len-1)}
function modelRef(ref){
 check(ref&&[ref.id,ref.release].every(t=>typeof t==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(t))&&typeof ref.sha==='string'&&/^[a-f0-9]{64}$/.test(ref.sha));
 return {id:ref.id,release:ref.release,sha:ref.sha,rev:index(ref.rev,1000000)}
}
function readStates(o,a,version){
 if(o.look!==undefined){
  check(version>=14&&o.kind==='atom');
  const {colors,hidden}=o.look,valid=s=>typeof s==='string'&&s.length>0&&s.length<=160;
  check(Array.isArray(hidden)&&hidden.length<=512&&hidden.every(valid));
  check(Array.isArray(colors)&&colors.length<=128&&new Set(colors.map(t=>t.name)).size===colors.length);
  a.look={hidden:[...new Set(hidden)],colors:colors.map(({name,color})=>{
   check(valid(name)&&typeof color==='string'&&/^#[\da-f]{6}$/i.test(color));return {name,color}
  })}
 }
 if(o.flipped===undefined&&o.states===undefined)return;
 check(version>=14&&['atom','phone'].includes(o.kind));
 if(o.flipped!==undefined){check(o.flipped===true);a.flipped=true}
 if(o.states===undefined)return;
 check(Array.isArray(o.states)&&o.states.length>0&&o.states.length<=256);
 const byModel=o.states[0]?.asset!==undefined;
 if(byModel)check(o.kind==='atom'&&!a.flipped);
 let last=0;
 a.states=o.states.map(k=>{
  const time=number(k.time,0,720);
  check(time>last&&Number(time.toFixed(2))===time);last=time;
  if(byModel){
   const asset=modelRef(k.asset);
   check(asset.release===a.asset.release&&k.flipped===undefined);
   return {time,asset}
  }
  check(k.asset===undefined&&typeof k.flipped==='boolean');
  return {time,flipped:k.flipped}
 })
}
function transform(o){
 check(validName(o.name));
 return {name:o.name,x:number(o.x,-100,100),y:number(o.y,-20,25),z:number(o.z,-100,100),yaw:number(o.yaw,-180,180)}
}
function readSpace(p,r,scene){
  if(r.aisle!==undefined){check(p.version>=12&&['','left','right'].includes(r.aisle));scene.aisle=r.aisle}
  if(r.shell!==undefined){
   const {w,d,h,door,window}=r.shell;
   check(p.version>=12&&scene.template==='neutral'&&['','left','right'].includes(door)&&typeof window==='boolean');
   scene.shell={w:number(w,3,18),d:number(d,3,18),h:number(h,2.5,6),door,window}
   if(r.shell.furnishingScale!==undefined)scene.shell.furnishingScale=number(r.shell.furnishingScale,.8,1.2)
  }
  if(r.kit!==undefined){check(p.version>=10&&kitChoices(scene.template).some(([k])=>k===r.kit));scene.kit=r.kit}
}
function readItems(p,r,s){
  const pairs=Object.entries(r.items);check(pairs.filter(([,o])=>o.kind==='lamp').length<=4);check(pairs.length<=50&&Object.keys(s.items).every(id=>Object.hasOwn(r.items,id)));
  for(const [id,o] of pairs){
   if(Object.hasOwn(s.items,id))check(o.kind===s.items[id].kind);
   else if(o.kind==='atom')check(p.version>=12&&/^extra[1-9]\d*$/.test(id)&&+id.slice(5)<=s.seq);
   else if(p.version>=11)check(/^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(id)&&!(id in Object.prototype)&&kinds.includes(o.kind)&&(!id.startsWith('extra')||(/^extra[1-9]\d*$/.test(id)&&+id.slice(5)<=s.seq)));
   else check(/^extra[1-9]\d*$/.test(id)&&Number(id.slice(5))<=s.seq&&['a','b','box','plant','bench','bag','car','lamp',...(p.version>=10?['officeDesk','cafeTable','chair','table','letter','sofa']:[])].includes(o.kind));
   const a={...transform(o),kind:o.kind,size:number(o.size,.3,3)};
   if(o.origin!==undefined){
    check(p.version>=13&&typeof o.origin==='string'&&/^[\w-]{1,80}$/.test(o.origin));a.origin=o.origin
   }
   if(o.bodyWidth!==undefined){check(['a','b'].includes(o.kind));a.bodyWidth=number(o.bodyWidth,.25,1)}
   if(o.kind==='atom')a.asset=modelRef(o.asset);
   if(o.clearTop!==undefined){check(p.version>=14&&o.kind==='table'&&o.clearTop===true);a.clearTop=true}
   readStates(o,a,p.version);
   if(o.keys!==undefined){
    check(isProp(o)?p.version>=7:p.version>=4&&['a','b'].includes(o.kind));
    a.keys=readKeys(o.keys,actionNames(o));if(p.version<5)check(!a.keys.some(k=>k.action))
   }
   if(o.moves!==undefined){check(p.version>=3&&['a','b'].includes(o.kind));a.moves=readMoves(o.moves)}
   a.keys?.forEach((k,i)=>{if(k.action)check(!a.moves?.some(c=>c.start<a.keys[i+1].time&&+(c.start+c.duration).toFixed(2)>k.time))});
   if(o.hide!==undefined)a.hide=!!o.hide;
   if(o.sit!==undefined)a.sit=!!o.sit;
   if(o.kind==='lamp'){
    a.power=number(o.power,0,150);a.box=!!o.box;
    a.temperature=number(o.temperature??3800,2600,8000);
    a.beam=number(o.beam??62,16,120);a.tilt=number(o.tilt??-24,-89,89);
    a.soft=!!o.soft;a.grid=!!o.grid
   }
   s.items[id]=a
  }
}
// A fixed set has architecture and furnishings only. No performance, people, light or camera.
function readSet(p,r){
 const location=locationOf(r.template);
 check(location>=0&&validName(r.title)&&typeof r.source==='string'&&/^[\w-]{1,80}$/.test(r.source));
 const out={uid:r.uid,site:r.site,source:r.source,title:r.title,template:r.template,seq:index(r.seq,1000000),items:{}};
 readSpace(p,r,out);readItems(p,r,out);
 for(const [id,o] of Object.entries(out.items)){
  check(!['xia','yu','key'].includes(id)&&!['a','b','lamp'].includes(o.kind)&&o.origin&&!o.hide&&!o.keys&&!o.states&&!o.moves&&!o.flipped)
 }
 return out
}
// Reconstruct only known fields. UI names are constrained before they reach templates.
export function decode(text){
 const p=JSON.parse(text);
 check(p?.format==='bailang-stage'&&[1,2,3,4,5,6,7,8,9,10,11,12,13,14].includes(p.version)&&validName(p.name)&&Array.isArray(p.scenes)&&p.scenes.length>0);
 const result=createProject(p.name);if(p.version>=3)result.version=p.version;result.active=index(p.active,p.scenes.length);
 result.scenes=p.scenes.map((r,i)=>{
  const id=p.version===1?index(r.location,3):locationOf(r.template);
  check(id>=0);
  const scene=createScene(id);
  if(p.version>=2){check(validName(r.name));scene.name=r.name}
  if(r.takeFrom!==undefined){
   const {stage,name,edge,time}=r.takeFrom;
   check(p.version>=13&&typeof stage==='string'&&/^[\w-]{1,80}$/.test(stage)&&stage!==r.uid&&validName(name)&&['start','end'].includes(edge));
   scene.takeFrom={stage,name,edge,time:number(time,0,720)}
   if(r.takeFrom.item!==undefined){
    const {origin,name}=r.takeFrom.item;
    check(edge==='end'&&typeof origin==='string'&&/^[\w-]{1,80}$/.test(origin)&&validName(name));
    scene.takeFrom.item={origin,name}
   }
  }
  readSpace(p,r,scene);
  if(r.rehearsal!==undefined){check(p.version>=13);scene.rehearsal=readRecord(r.rehearsal)}
  if(r.folder!==undefined){
   check(typeof r.folder==='string'&&/^S\d+_[^\\/:*?"<>|\x00-\x1f]+$/.test(r.folder)&&!/[. ]$/.test(r.folder));
   scene.folder=r.folder
  }
  return scene
 });
 if(p.story!==undefined){check(p.version>=8);result.story=readStory(p.story)}
 if(p.media!==undefined){
  check(Array.isArray(p.media)&&p.media.every(path=>typeof path==='string'&&/^0[1-7]_[^/]+\//.test(path)&&!/[\\:\x00-\x1f]/.test(path)&&path.split('/').every(t=>t&&t!=='.'&&t!=='..')));
  result.media=[...new Set(p.media)]
 }
 result.scenes.forEach((s,i)=>{
  const r=p.scenes[i];check(Array.isArray(r.shots)&&r.shots.length>=1&&r.shots.length<=24);
  s.seq=index(r.seq,1000000);s.at=index(r.at,r.shots.length);
  s.sun=number(r.sun,0,200);s.ambient=number(r.ambient,0,200);s.lightDir=number(r.lightDir,-180,180);
  s.elevation=number(r.elevation??45,5,89);s.sunSoft=!!r.sunSoft;s.sunTemp=number(r.sunTemp??4600,2600,8000);
  if(r.custom===true){
   check(p.version>=11&&r.items.xia?.kind==='a'&&r.items.yu?.kind==='b'&&r.items.key?.kind==='lamp'&&(r.items.letter||r.items.bag||r.items.car));
   s.items={};s.custom=true
  }
  readItems(p,r,s);
  check(typeof r.sel==='string'&&(['cam','light'].includes(r.sel)||Object.hasOwn(s.items,r.sel)));s.sel=r.sel;
  if(r.uid!==undefined){check(p.version>=8&&typeof r.uid==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(r.uid));s.uid=r.uid}
  s.shots=r.shots.map(c=>{
   const shot=readCamera({...transform(c),tilt:number(c.tilt,-89,89),mm:number(c.mm,18,105),sec:number(c.sec,.5,30)},c,s.items,p.version);
   for(const k of ['beat','note'])if(c[k]!==undefined){check(p.version>=8&&typeof c[k]==='string');shot[k]=c[k]}
   return shot
  })
 });
 if(p.sets!==undefined){
  check(p.version>=14&&Array.isArray(p.sets));
  result.sets=p.sets.map(r=>readSet(p,r))
 }
 if(p.version>=10)readPlanning(p,result,validName);
 return result
}
