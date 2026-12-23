import {indexAssets,readIndex} from './registry.js';
import {readRelay} from './relay.js';
import {round,shotStart} from './motion.js';

export const uuid=()=>crypto.randomUUID();
export function identifyPart(part,prior){
 part.uid=prior?.uid||uuid();
 if(prior?.siteAs)part.siteAs=prior.siteAs;
 const pool=new Map();
 prior?.lines.forEach((line,i)=>{
  if(!pool.has(line))pool.set(line,[]);
  pool.get(line).push(prior.lineIds?.[i])
 });
 part.lineIds=part.lines.map(line=>pool.get(line)?.shift()||uuid());
 if(prior?.relay&&prior.place===part.place&&prior.when===part.when&&
    prior.lineIds.length===part.lineIds.length&&prior.lineIds.every((id,i)=>part.lineIds[i]===id))part.relay=structuredClone(prior.relay);
 if(prior?.drafts)part.drafts=prior.drafts
}
// Editing an old project opts into the new fields. Opening it alone is read-only.
export function identify(project){
 project.version=project.version>=14||project.sets||project.story?.parts.some(p=>p.siteAs||p.relay)||
  project.scenes.some(s=>Object.values(s.items).some(o=>o.look||o.states||o.flipped||o.clearTop))?14:
  project.version>=13||project.scenes.some(s=>s.takeFrom||s.rehearsal)?13:
  project.version>=12||project.scenes.some(s=>s.shell||Object.values(s.items).some(o=>o.kind==='atom'))?12:11;
 for(const p of project.story?.parts||[])if(!p.uid)identifyPart(p);
 indexAssets(project);
 for(const s of project.scenes){
  s.uid??=uuid();
  for(const c of s.shots)c.uid??=uuid();
  if(!s.cut)continue;
  const ids=s.shots.map(c=>c.uid),kept=s.cut.filter(id=>ids.includes(id));
  ids.forEach((id,i)=>{
   if(!kept.includes(id))kept.splice(i?kept.indexOf(ids[i-1])+1:0,0,id)
  });
  if(ids.every((id,i)=>kept[i]===id))delete s.cut;
  else s.cut=kept
 }
}
export function orderOf(s){
 return s.cut?s.cut.map(id=>s.shots.findIndex(c=>c.uid===id)):s.shots.map((_,i)=>i)
}
export const takeLength=c=>round((c.outSec??c.sec)-(c.inSec??0));
export const cutLength=s=>round(s.shots.reduce((a,c)=>a+takeLength(c),0));
export function cutStart(s,i){
 let t=0;
 for(const k of orderOf(s)){
  if(k===i)break;
  t+=takeLength(s.shots[k])
 }
 return round(t)
}
export function cutAt(s,time){
 let start=0;
 const order=orderOf(s);
 for(const i of order){
  const c=s.shots[i],end=round(start+takeLength(c));
  if(time<end||i===order.at(-1)){
   const from=shotStart(s,i)+(c.inSec||0);
   const local=Math.min(takeLength(c)-.000001,Math.max(0,time-start));
   return {i,time:from+local}
  }
  start=end
 }
}
export function copyPlanning(shot){
 const out={};
 for(const key of ['uid','name','sec','mm','beat','beatId','note','framing','description','target','dialogue','intention','refs'])
  if(shot[key]!==undefined)out[key]=shot[key];
 return out
}
export function detachPart(p,s){
 if(s){
  p.drafts=orderOf(s).map(i=>copyPlanning(s.shots[i]));
  // Keep the original take separately. Draft copies own their new IDs.
  for(const draft of p.drafts)draft.uid=uuid()
 }
 p.link='';p.bindings=[]
}
export function readPlanning(raw,project,validName){
 const check=ok=>{if(!ok)throw Error('分镜或剪辑数据无效')};
 const id=v=>{check(typeof v==='string'&&/^[\w-]{1,80}$/.test(v));return v};
 const used=new Set();
 function unique(v){id(v);check(!used.has(v));used.add(v);return v}
 if(raw.version>=11)readIndex(raw,project,unique);
 function fields(from,to){
  to.uid=unique(from.uid);
  for(const key of ['dialogue','intention'])if(from[key]!==undefined){check(typeof from[key]==='string');to[key]=from[key]}
  if(from.refs!==undefined){check(Array.isArray(from.refs));to.refs=from.refs.map(id)}
  if(from.inSec!==undefined||from.outSec!==undefined){
   const a=from.inSec??0,b=from.outSec??to.sec;
   check(Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b<=to.sec&&round(b-a)>=.1);
   to.inSec=a;to.outSec=b
  }
  if(from.beatId!==undefined)to.beatId=id(from.beatId);
  for(const k of ['framing','target','description','beat','note'])if(from[k]!==undefined){
   check(typeof from[k]==='string');to[k]=from[k]
  }
 }
 for(const [i,s] of project.scenes.entries()){
  const src=raw.scenes[i];unique(s.uid);
  s.shots.forEach((c,j)=>fields(src.shots[j],c));
  if(src.cut!==undefined){
   check(Array.isArray(src.cut)&&src.cut.length===s.shots.length&&new Set(src.cut).size===src.cut.length);
   check(src.cut.every(x=>s.shots.some(c=>c.uid===x)));s.cut=src.cut.slice()
  }
 }
 for(const [i,p] of (project.story?.parts||[]).entries()){
  const r=raw.story.parts[i];p.uid=unique(r.uid);
  if(typeof r.suggested==='string')p.suggested=r.suggested;
  check(Array.isArray(r.lineIds)&&r.lineIds.length===p.lines.length);p.lineIds=r.lineIds.map(unique);
  if(r.relay!==undefined){check(raw.version>=14);p.relay=readRelay(r.relay,p)}
  if(r.drafts!==undefined){
   check(!p.link&&Array.isArray(r.drafts)&&r.drafts.length<=24);
   p.drafts=r.drafts.map(c=>{
    check(c&&validName(c.name)&&Number.isFinite(c.sec)&&c.sec>=.5&&c.sec<=30&&Number.isFinite(c.mm)&&c.mm>=18&&c.mm<=105);
    const out={name:c.name,sec:c.sec,mm:c.mm};fields(c,out);return out
   })
  }
 }
}
