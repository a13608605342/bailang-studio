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
// Revised dialogue can add a speaker before the asset list is regenerated.
// A manually curated cast and offscreen-only voices retain precedence.
export function castForRevision(p){
 const names=new Set(p.people),off=new Set(),on=new Set();
 for(const line of p.lines){
  const n=dialogue(line);
  if(!n)continue;
  if(/^(?:画外音|旁白|内心独白)$/.test(n)||/^[^：:]+[（(]\s*(?:画外|旁白|内心|OS|VO|O\.S\.|V\.O\.)/i.test(line))off.add(n);
  else{on.add(n);if(!p.edited?.includes('people'))names.add(n)}
 }
 return [...names].filter(n=>!p.info?.assets?.some(a=>a.name===n&&a.voiceOnly)&&
  (!off.has(n)||on.has(n)||p.lines.some(l=>!dialogue(l)&&l.includes(n))))
}
export const roster=(p,lines=p.lines)=>stamp([castForRevision({...p,lines}),p.props,p.info?.assets?.filter(a=>a.voiceOnly).map(a=>a.name)||[]]);
// Keep a count per cast name / model family. A later manual removal or hide
// is not permission to put that object back when another line changes.
export const claim=(name,row)=>stamp(row?['model',['phone','ringbox'].includes(row.role)?row.role:row.id]:['actor',name]);
export function inventory(s,byId,prior=[]){
 const counts=new Map(prior);
 const seen=new Map();
 for(const o of Object.values(s.items)){
  const row=byId.get(o.asset?.id||'builtin_'+o.kind);
  if(o.hide||!actor(o)&&!row)continue;
  const key=claim(o.name,row),n=(seen.get(key)||0)+1;
  seen.set(key,n);counts.set(key,Math.max(n,counts.get(key)||0))
 }
 return [...counts].slice(-100)
}
export function revisionPending(p,s){
 const record=s?.rehearsal;
 if(!record||record.part!==p.uid||record.stage!==s.uid)return false;
 const body=!!(p.info?.body&&(record.useBody||stamp(p.info.body)!==record.body));
 const input=scriptInput(p,body);
 return record.source!==input.all||!!record.roster&&record.roster!==roster(p,input.lines)
}
export function intent(input,o,row,part,id){
 const names=[o.name,o.name.replace(/\s+\d+$/,''),row?.name,...row?.aliases||[],
  ...part.bindings.filter(b=>b.item===id).map(b=>b.name)].filter(Boolean);
 return stamp(input.actions.flatMap(line=>line.match(/[^。！？；]+[。！？；]?/g)||[]).filter(line=>names.some(n=>line.includes(n))))
}
export function initialRecord(s,p,byId,drafts){
 const input=scriptInput(p);
 return {version:1,stage:s.uid,part:p.uid,source:input.all,body:stamp(p.info?.body||''),useBody:false,roster:roster(p),inventory:inventory(s,byId),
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
 const extra={};
 if(raw.roster!==undefined||raw.inventory!==undefined){
  check(sig(raw.roster)&&Array.isArray(raw.inventory)&&raw.inventory.length<=100);
  extra.roster=raw.roster;
  extra.inventory=raw.inventory.map(pair=>{
   check(Array.isArray(pair)&&pair.length===2&&sig(pair[0])&&Number.isInteger(pair[1])&&pair[1]>0&&pair[1]<=50&&!keys.has(pair[0]));
   keys.add(pair[0]);return [...pair]
  });
  keys.clear()
 }
 return {...extra,version:1,stage:raw.stage,part:raw.part,source:raw.source,body:raw.body,useBody:raw.useBody,
  items:entries(raw.items,50),shots:entries(raw.shots,24)}
}
