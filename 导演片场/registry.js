import {unitKinds} from './atlas.js';
const uuid=()=>crypto.randomUUID();
export const kinds=['a','b','box','plant','bench','bag','car','lamp','officeDesk','cafeTable','chair','table','letter','sofa','lectern','pupil','report','monitor','cup','chiefDesk','divider','phone','blueEnvelope','hallStair',...unitKinds];
export const tag=(kind,name)=>kind+'|'+name.trim().normalize().toLowerCase();
// Source labels identify new entries only. Published versions refer to immutable IDs.
export function indexAssets(project){
 const rows=project.registry??=[],byName=new Map(rows.map(r=>[tag(r.kind,r.name),r]));
 const register=(kind,name)=>{
  const key=tag(kind,name);
  if(!byName.has(key)){
   const row={uid:uuid(),kind,name,versions:[],selected:''};
   byName.set(key,row);rows.push(row)
  }
  return byName.get(key).uid
 };
 for(const p of project.story?.parts||[]){
  p.site=p.siteAs||register('place',p.place);
  p.cast=p.people.map(n=>register('people',n));
  p.objects=p.props.map(n=>register('props',n))
 }
 const links=new Map((project.story?.parts||[]).filter(p=>p.link).map(p=>[p.link,p]));
 for(const s of project.scenes){
  const part=links.get(s.uid);
  s.site=part?.site||s.site||register('place',s.name);
  for(const o of Object.values(s.items))o.uid??=uuid()
 }
 project.registry=rows
}
export function readIndex(raw,project,unique){
 const fail=()=>{throw Error('场地或资产记录不完整')};
 if(!Array.isArray(raw.registry))fail();
 const byId=new Map(),tags=new Set();
 project.registry=raw.registry.map(r=>{
  if(!r||!['place','people','props'].includes(r.kind)||typeof r.name!=='string'||!Array.isArray(r.versions)||tags.has(tag(r.kind,r.name)))fail();
  tags.add(tag(r.kind,r.name));byId.set(r.uid,r.kind);
  const versions=r.versions.map(v=>{
   if(typeof v.title!=='string'||typeof v.path!=='string'||!/^04_资产\//.test(v.path)||v.path.split('/').some(x=>!x||x==='..'||x==='.')||/[\\:\x00-\x1f]/.test(v.path))fail();
   const row={uid:unique(v.uid),title:v.title,path:v.path};
   for(const k of ['shot','stage'])if(v[k]!==undefined){if(typeof v[k]!=='string')fail();row[k]=v[k]}
   return row
  });
  if(r.selected!==''&&!versions.some(v=>v.uid===r.selected))fail();
  return {uid:unique(r.uid),kind:r.kind,name:r.name,versions,selected:r.selected}
 });
 const ref=(v,kind)=>{if(byId.get(v)!==kind)fail();return v};
 const sets=new Set();
 for(const set of project.sets||[]){
  sets.add(unique(set.uid));ref(set.site,'place')
 }
 for(const [i,s] of project.scenes.entries()){
  const source=raw.scenes[i];s.site=ref(source.site,'place');
  if(source.setVersion!==undefined){
   if(!sets.has(source.setVersion))fail();
   s.setVersion=source.setVersion
  }
  for(const [key,o] of Object.entries(s.items))o.uid=unique(source.items[key].uid)
 }
 for(const [i,p] of (project.story?.parts||[]).entries()){
  const row=raw.story.parts[i];p.site=ref(row.site,'place');
  if(row.siteAs!==undefined){
   if(raw.version<14||row.siteAs!==p.site)fail();
   p.siteAs=p.site
  }
  if(!Array.isArray(row.cast)||!Array.isArray(row.objects)||row.cast.length!==p.people.length||row.objects.length!==p.props.length)fail();
  p.cast=row.cast.map(id=>ref(id,'people'));p.objects=row.objects.map(id=>ref(id,'props'))
 }
}
export function versionAsset(project,id,path,title,origin){
 const row=project.registry?.find(r=>r.uid===id);if(!row)return;
 const version={uid:uuid(),path,title};
 if(origin?.camera.uid)version.shot=origin.camera.uid;
 if(origin?.stage.uid)version.stage=origin.stage.uid;
 row.versions.push(version);return version
}
