import {itemsAt,shotStart} from './motion.js';
import {createScene,decode,validName} from './project.js';
import {locationOf} from './catalog.js';
import {stageDrafts,timeLight} from './staging.js';
import {identify,uuid} from './cuts.js';
import {aspect} from './format.js';

// Sample the performance, independent of edit order. The new scene owns every track.
export function continuation(project,part,source,edge='end',relight=false){
 const parts=project.story?.parts||[];
 const prior=parts.find(p=>p.link&&p.link===source?.uid);
 if(!parts.includes(part)||part.link||!prior||!project.scenes.includes(source)||
    !prior.site||part.site!==prior.site||!['start','end'].includes(edge))
  throw Error('来源或目标场次有变化，请重新选择同一地点的场次');
 const time=edge==='end'?shotStart(source,source.shots.length):0;
 const s=structuredClone(source),pose=itemsAt(source,time),base=createScene(s.location);
 delete s.folder;delete s.cut;delete s.rehearsal;s.at=0;s.uid=uuid();s.sel='cam';
 s.name=(validName(part.place)?part.place:base.name).slice(0,21)+' · '+String(parts.indexOf(part)+1).padStart(2,'0');
 s.takeFrom={stage:source.uid,name:source.name,edge,time};
 for(const [id,o] of Object.entries(s.items)){
  if(!['a','b','lamp'].includes(o.kind))o.origin??=o.uid;
  delete o.uid;delete o.keys;delete o.moves;delete o.states;
  const p=pose[id];
  if(p.asset)o.asset={...p.asset};
  if(p.flipped)o.flipped=true;
  else delete o.flipped;
  for(const k of ['x','y','z','yaw','sit'])if(p[k]!==undefined)o[k]=p[k];
 }
 if(relight){
  for(const key of ['sun','ambient','lightDir','elevation','sunTemp','sunSoft'])s[key]=base[key];
  for(const o of Object.values(s.items))if(o.kind==='lamp')o.hide=true;
  const custom=s.custom;
  delete s.custom;timeLight(s,{when:part.when,info:true});
  if(custom)s.custom=true
 }
 const seed=source.shots[0];
 s.shots=[{name:'续拍全景',sec:3,x:seed.x,y:seed.y,z:seed.z,yaw:seed.yaw,tilt:seed.tilt,mm:seed.mm}];
 return direct(project,part,s)
}

function direct(project,part,s){
 const draft=structuredClone(part);
 if(!draft.drafts?.length)draft.drafts=[{name:'续拍起始镜',sec:3,mm:s.shots[0].mm}];
 stageDrafts(s,draft,aspect(project.story.brief?.ratio),true);
 return s
}

export function fixedSet(source,title,ids){
 if(!validName(title)||!source.uid||!source.site)throw Error('请为布景命名，最多 28 字');
 const set={uid:uuid(),site:source.site,source:source.uid,title,template:source.template,seq:source.seq,items:{}};
 for(const k of ['kit','shell','aisle'])if(source[k]!==undefined)set[k]=structuredClone(source[k]);
 for(const [id,o] of Object.entries(itemsAt(source,0))){
  if(!ids.includes(id)||o.hide||['a','b','lamp'].includes(o.kind))continue;
  const a={origin:o.origin||o.uid};
  for(const k of ['kind','name','x','y','z','yaw','size','asset','clearTop','look'])if(o[k]!==undefined)a[k]=structuredClone(o[k]);
  set.items[id]=a
 }
 return set
}
export function startFromSet(project,part,set){
 const parts=project.story?.parts||[];
 if(!parts.includes(part)||part.link||!project.sets?.includes(set)||set.site!==part.site)throw Error('请选择当前地点的定版布景');
 const s=createScene(locationOf(set.template));
 s.uid=uuid();s.site=set.site;s.setVersion=set.uid;
 s.name=set.title.slice(0,21)+' · '+String(parts.indexOf(part)+1).padStart(2,'0');
 for(const k of ['kit','shell','aisle','seq'])if(set[k]!==undefined)s[k]=structuredClone(set[k]);
 const {xia,yu,key}=s.items;
 s.items={xia,yu,key,...structuredClone(set.items)};
 if(!s.items.letter&&!s.items.bag&&!s.items.car)s.items.letter={name:'信封',kind:'letter',x:0,y:0,z:0,yaw:0,size:1,hide:true};
 timeLight(s,{when:part.when,info:true});s.custom=true;
 s.at=0;s.sel='cam';s.shots=s.shots.slice(0,1);
 return direct(project,part,s)
}

// Validate the result without mutating the live project or consuming its drafts.
export function validateNewTake(project,part,scene){
 const copy=structuredClone(project),target=copy.story.parts[project.story.parts.indexOf(part)];
 if(!target||target.link||!scene.uid)throw Error('目标已变化，请重新预览');
 delete target.drafts;target.link=scene.uid;target.bindings=[];
 copy.scenes.push(structuredClone(scene));identify(copy);
 return decode(JSON.stringify(copy)).scenes.at(-1)
}
