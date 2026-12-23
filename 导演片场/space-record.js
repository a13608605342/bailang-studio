// Provenance is per immutable item / shot ID, never its position in the UI.
// Canonical field order also survives the reader rebuilding objects on load.
import {dialogue} from './script-data.js';

export const actor=o=>o.kind==='a'||o.kind==='b';
export function stamp(value){
 const text=JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 let a=2166136261,b=5381;
 for(let i=0;i<text.length;i++){
  const c=text.charCodeAt(i);
  a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c
 }
 return [text.length,a>>>0,b>>>0].map(n=>n.toString(36)).join('.')
}
export function scriptInput(p,body=false){
 const lines=body?p.info.body.split(/\r?\n/).map(l=>l.trim()).filter(Boolean):p.lines;
 const actions=lines.filter(l=>l!==p.head&&!dialogue(l)&&!/^旁白[：:]|^画外音[：:]/.test(l))
  .map(l=>l.replace(/^[△▲\s]+/,'').replace(/\s/g,'')).filter(Boolean);
 return {actions,lines,body,all:stamp(actions)}
}
export function revisionPending(p,s){
 const record=s?.rehearsal;
 if(!record||record.part!==p.uid||record.stage!==s.uid)return false;
 const body=!!(p.info?.body&&(record.useBody||stamp(p.info.body)!==record.body));
 return record.source!==scriptInput(p,body).all
}
export function intent(input,o,row,part,id){
 const names=[o.name,o.name.replace(/\s+\d+$/,''),row?.name,...row?.aliases||[],
  ...part.bindings.filter(b=>b.item===id).map(b=>b.name)].filter(Boolean);
 return stamp(input.actions.filter(line=>names.some(n=>line.includes(n))))
}
export function initialRecord(s,p,byId,drafts){
 const input=scriptInput(p);
 return {version:1,stage:s.uid,part:p.uid,source:input.all,body:stamp(p.info?.body||''),useBody:false,
  items:Object.entries(s.items).filter(([,o])=>!o.hide&&o.kind!=='lamp').map(([id,o])=>
   [o.uid,stamp(o),intent(input,o,byId.get(o.asset?.id||'builtin_'+o.kind),p,id)]),
  shots:drafts?[]:s.shots.map(c=>[c.uid,stamp(c),input.all])}
}
export function readRecord(raw){
 const check=ok=>{if(!ok)throw Error('片场调度基准无效')};
 const id=x=>typeof x==='string'&&/^[\w-]{1,80}$/.test(x);
 const sig=x=>typeof x==='string'&&/^[0-9a-z]{1,8}(\.[0-9a-z]{1,8}){2}$/.test(x);
 check(raw?.version===1&&id(raw.stage)&&id(raw.part)&&sig(raw.source)&&sig(raw.body)&&typeof raw.useBody==='boolean');
 const keys=new Set();
 function entries(list,max){
  check(Array.isArray(list)&&list.length<=max);
  return list.map(v=>{
   check(Array.isArray(v)&&v.length===3&&id(v[0])&&sig(v[1])&&sig(v[2])&&!keys.has(v[0]));
   keys.add(v[0]);return [...v]
  })
 }
 return {version:1,stage:raw.stage,part:raw.part,source:raw.source,body:raw.body,useBody:raw.useBody,
  items:entries(raw.items,50),shots:entries(raw.shots,24)}
}
