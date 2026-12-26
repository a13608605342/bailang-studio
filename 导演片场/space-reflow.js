import {actor,stamp,scriptInput,intent,inventory,roster,castForRevision} from './space-record.js';
import {supplement} from './space-additions.js';
import {uuid} from './cuts.js';
import {aspect} from './format.js';
import {primitives,readDirections,rowFor} from './space-intent.js';
import {interactionPlan} from './space-interactions.js';
import {directSpace,accessibleMarks} from './space-direct.js';
import {sample,round,shotStart} from './motion.js';
import {breadth} from './scale.js';
import {obstacle,pickupView} from './space-coverage.js';
import {decode} from './project.js';

const optics=['x','y','z','yaw','tilt','mm','frames','follow'];
const poses=['x','y','z','yaw','keys','moves'];
const track=o=>o.keys?.length||o.moves?.length||o.states?.length||0;
const visible=o=>!o.hide&&o.kind!=='lamp';
const changed=(a,b)=>stamp(a)!==stamp(b);
const clone=structuredClone;
const match=(list,test)=>{
 const found=list.filter(test);
 if(found.length===1)return found[0]
};
function projectFields(old,next,fields){
 const out={...old};
 for(const k of fields){
  if(next[k]===undefined)delete out[k];
  else out[k]=clone(next[k])
 }
 return out
}
function source(p,base,useBody){
 const body=useBody??!!(p.info?.body&&(base?.useBody||base&&base.body!==stamp(p.info.body)));
 const input=scriptInput(p,body);
 const lines=input.lines;
 // Revised screenplay paragraphs do not acquire made-up links to original lines.
 const lineIds=body?lines.map(l=>p.lineIds[p.lines.indexOf(l)]):p.lineIds;
 const part={...p,lines,lineIds,drafts:undefined};
 part.people=castForRevision(part);
 return {input,part}
}
function itemStatus(old,group,data){
 const entry=data?.[group].find(([id])=>id===old.uid);
 const reason=!data?'旧档未记录来源':!entry?'导演新增或原分镜':entry[1]!==stamp(old)?'已手调':'';
 return {uid:old.uid,old,reason,prior:entry?.[2],protected:!!data&&!!reason}
}
// Every candidate is computed on a disposable copy. Only a narrow field patch
// can flow back to the current stage. There is no matching by timeline index.
export function planReflow(project,p,rows,useBody){
 if(project.story.source!==project.story.parsed)throw Error('原稿有修改，请先重新分场并确认关联');
 const original=project.scenes.find(s=>s.uid===p.link);
 if(!original||p.site!==original.site)throw Error('请先核对本场关联的片场和地点');
 if(!original.shell&&original.template!=='hall')throw Error('当前模板缺少可计算的空间边界，已保留原片场');
 const base=original.rehearsal;
 if(base&&(base.stage!==original.uid||base.part!==p.uid))throw Error('片场或剧本来源已变化，请先核对场次关联');
 const {input,part}=source(p,base,useBody);
 const work=clone(original),notes=[];
 const all=[...rows,...primitives],byId=new Map(all.map(r=>[r.id,r]));
 const scene=readDirections(part,all);
 const total=shotStart(original,original.shots.length);
 const added=supplement(project,work,scene,byId,total,notes);
 const held=new Set(),objects=Object.entries(work.items).filter(([,o])=>visible(o));
 const items=objects.map(([id,o])=>{
  const r=added.has(o.uid)?{added:true,old:clone(o),uid:o.uid,...added.get(o.uid)}:itemStatus(original.items[id],'items',base);
  const cue=intent(input,o,rowFor(byId,o),part,id);
  if(actor(o)&&!part.people.includes(o.name)){
   held.add(o.uid);
   notes.push(o.name+' · 角色已移出名单，保留原表演供核对')
  }
  if(r.protected||cue===r.prior)held.add(o.uid);
  return {...r,id,cue,label:o.name,type:actor(o)?'人物':'道具'}
 });
 const shots=original.shots.map((c,i)=>({...itemStatus(c,'shots',base),type:'机位',i,
  label:'CAM '+String(i+1).padStart(2,'0')+' · '+c.name,cue:input.all}));
 const result={original,p,base,input,items,shots,total,notes,byId};
 const bindings=new Map(part.bindings.filter(b=>b.type==='props'&&work.items[b.item]&&visible(work.items[b.item])).map(b=>[b.name,work.items[b.item]]));
 scene.retake={held,length:total,shots:original.shots,added,anchors:new Map(),bindings,notes};
 notes.push(...scene.notes);
 if(!base)notes.push('旧档缺少生成记录。请在预览后逐项勾选，未勾选的内容全部保留。');
 if(!items.some(r=>!held.has(r.uid))){
  notes.push(items.some(r=>r.protected&&r.cue!==r.prior)?'相关轨道受保护，请在片场手动调整。':'本场没有新的动作变化。对白修改不改变调度。');
  return result
 }
 // Bind both ends of an interaction before proposing either track. This also
 // covers removal of a previous push / pull, or a change of operator.
 const pair=new Set(items.filter(r=>r.old.keys?.some(k=>k.action==='pull'||k.action==='glide')).map(r=>r.uid));
 const cue=scene.interaction;
 let interaction;
 if(work.shell&&cue&&!cue.carry){
  const previous=items.filter(r=>pair.has(r.uid)&&!actor(r.old)&&rowFor(byId,r.old)?.id===cue.assetId);
  if(previous.length===1)scene.objectId=previous[0].id;
  interaction=interactionPlan(work,scene,byId,[],notes,accessibleMarks);
  if(!interaction?.a){
   notes.push('操作对象或站位未解决，保留当前调度。');return result
  }
  scene.retake.operated=interaction.o;
  pair.add(interaction.a.uid);pair.add(interaction.o.uid)
 }
 if(cue?.carry)notes.push('接戏位置保持原样，未从其他场次重新取值。');
 const pairRows=items.filter(r=>pair.has(r.uid));
 const pairChanged=pairRows.some(r=>!held.has(r.uid));
 if(!pairChanged)interaction=null;
 else if(pairRows.some(r=>r.protected)){
  for(const r of pairRows)if(!r.added){held.add(r.uid);r.reason||='与手调动作联动';r.protected=true}
  notes.push('推拉双方有手调轨道，人物和物件一并保留。');interaction=null
 }else for(const r of pairRows){held.delete(r.uid);r.group='pair'}
 for(const r of items){
  const w=work.items[r.id];
  if(held.has(r.uid))continue;
  if(actor(w)||r.group){delete w.keys;delete w.moves}
  if(!actor(w)&&w.states)delete w.states
 }
 if(work.template==='hall'&&!items.some(r=>actor(r.old))&&!added.size)return result;
 let options;
 try{options=directSpace(work,scene,byId,notes,project.story.brief?.ratio,interaction)}
 catch(e){notes.push(e.message);return result}
 const take=options[0];
 if(!take)throw Error('在现有空间和时长内无法安排动作，原片场已保留');
 notes.push(...take.notes.filter(n=>!notes.includes(n)));
 if(interaction&&!take.interaction?.performed||notes.some(n=>/仅预排终点站位|仅排终点/.test(n)))return result;
 for(const r of items){
  if(held.has(r.uid))continue;
  const proposed=take.s.items[r.id],old=r.old;
  const fields=actor(old)?poses:r.group?['keys','moves']:['asset','states','flipped'];
  const next=r.added?clone(proposed):projectFields(old,proposed,fields);
  if(!r.added&&!changed(next,old))continue;
  if((next.keys?.at(-1)?.time||0)>total||(next.states?.at(-1)?.time||0)>total){
   notes.push(r.label+' · 新动作超过原时长，先调整镜头时长');return resultWithoutChanges(result)
  }
  r.next=next;
  const anchors=scene.retake.anchors.get(r.uid);
  if(anchors)r.requires=anchors.filter(uid=>!r.group||!pair.has(uid))
 }
 // Keep duration, edits, ordering, IDs, descriptions and references. A new
 // camera is never inserted in place of a deleted or unmatched shot.
 const candidates=take.s.shots;
 for(const r of shots){
  const old=r.old;
  if(r.protected||r.prior===input.all&&!added.size)continue;
  const affected=items.filter(t=>t.next&&(!old.target||old.target===t.label||old.follow===t.id));
  if(!affected.length)continue;
  // The wide is solved for the complete new blocking. A close shot only
  // depends on its subject. No new framing can outlive a rejected move.
  r.requires=affected.map(t=>t.uid);
  const same=c=>c.target===old.target&&c.framing===old.framing&&c.name===old.name;
  const c=match(candidates,same);
  if(!c||!match(original.shots,same)){
   notes.push(r.label+' · 新旧构图不能唯一对应，保留原机位');continue
  }
  if(c.frames&&c.sec!==old.sec){notes.push(r.label+' · 运镜时长已变，保留原镜头');continue}
  const next=projectFields(old,c,optics);
  if(c.beatId&&!old.refs?.length){next.beat=c.beat;next.beatId=c.beatId}
  if(changed(next,old))r.next=next
 }
 if(added.size)pickups(result,scene,aspect(project.story.brief?.ratio));
 if(items.some(r=>r.next)&&shots.some(r=>r.protected))notes.push('已保护的机位保持不动，请切到实际取景复核新走位。');
 if(!items.some(r=>r.next)&&!shots.some(r=>r.next))notes.push('未找到可安全采用的调度变化，原片场保持不动。');
 return result
}
function pickups(plan,scene,ratio){
 const {items,shots,original,notes,byId,total,input}=plan;
 const final=selectedStage(plan,new Set(changesOf(plan).map(r=>r.uid)));
 for(const r of items.filter(r=>r.added&&r.next)){
  if(original.shots.some(c=>c.target===r.label))continue;
  if(shots.length>=24){notes.push('已达 24 镜上限，剩余新增对象请复核取景');break}
  const c=pickupView(final,r.id,o=>rowFor(byId,o),ratio,total);
  if(!c){notes.push(r.label+' · 无清晰补镜角度，请手动取景');continue}
  const line=scene.lines.find(l=>l.text.includes(r.word));
  if(line){c.beat=line.text;c.beatId=scene.p.lineIds[line.line-1]}
  c.uid=uuid();
  shots.push({uid:c.uid,added:true,next:c,type:'机位',cue:input.all,requires:[r.uid],label:'补镜 · '+c.name})
 }
}
function resultWithoutChanges(result){
 for(const r of [...result.items,...result.shots])delete r.next;
 return result
}
export const changesOf=plan=>[...plan.items,...plan.shots].filter(r=>r.next);
export const available=(r,ids)=>!r.requires||r.requires.every(uid=>ids.has(uid));
export function chooseChange(plan,ids,uid,enabled){
 const rows=changesOf(plan),item=rows.find(r=>r.uid===uid);
 if(!item||enabled&&!available(item,ids))return;
 for(const r of rows)if(item===r||item.group&&item.group===r.group){
  if(enabled)ids.add(r.uid);else ids.delete(r.uid)
 }
 // A support can be listed after its actor, and the actor before a lens.
 // Drop the whole dependent chain, independently of display order.
 let size;
 do{
  size=ids.size;
  for(const r of rows)if(ids.has(r.uid)&&!available(r,ids)){
   ids.delete(r.uid);
   if(r.group)for(const t of rows)if(t.group===r.group)ids.delete(t.uid)
  }
 }while(size!==ids.size)
}
export function selectedStage(plan,ids){
 const s=clone(plan.original);
 for(const r of changesOf(plan)){
  if(!ids.has(r.uid)||!available(r,ids))continue;
  if(r.id){
   s.items[r.id]=clone(r.next);
   if(r.added)s.seq=Math.max(s.seq,Number(r.id.slice(5)))
  }else if(r.added){
   s.shots.push(clone(r.next));s.cut?.push(r.uid)
  }else s.shots[r.i]=clone(r.next)
 }
 return s
}
export function conflicts(plan,ids,s=selectedStage(plan,ids)){
 const rows=changesOf(plan);
 if(rows.some(r=>ids.has(r.uid)&&!available(r,ids)))return '缺少关联的台面、道具或表演，请核对选择';
 const pair=rows.filter(r=>r.group);
 if(pair.some(r=>ids.has(r.uid))&&pair.some(r=>!ids.has(r.uid)))return '人物与物件的推拉轨道须一起采用';
 const moving=plan.items.filter(r=>ids.has(r.uid)&&r.next);
 if(!moving.length)return '';
 const active=plan.items.filter(r=>s.items[r.id]);
 const people=active.filter(r=>actor(r.old)),obstacles=active.filter(r=>!actor(r.old)&&rowFor(plan.byId,r.old));
 const end=o=>Math.max(o.keys?.at(-1)?.time||0,...(o.moves||[]).map(m=>m.start+m.duration));
 const last=Math.max(0,...active.map(r=>Math.max(end(s.items[r.id]),end(r.old))));
 const count=Math.ceil(Math.min(plan.total,last)/.10);
 for(let j=0;j<=count;j++){
  const t=Math.min(last,round(j*.1));
  for(const a of people){
   const p=sample(s.items[a.id],t);
   for(const b of [...people,...obstacles]){
    if(a===b||!ids.has(a.uid)&&!ids.has(b.uid))continue;
    const isActor=actor(b.old);
    if(!isActor&&!a.added&&!b.added&&!b.group&&!track(b.old))continue;
    const gap=(v,w)=>{
     if(isActor)return Math.hypot(v.x-w.x,v.z-w.z)-(breadth(a.old)+breadth(b.old))/2;
     const row=rowFor(plan.byId,b.old);
     return obstacle({...b.old,...w},row).gap(v)-breadth(a.old)/2
    };
    if(gap(p,sample(s.items[b.id],t))<-.005&&(a.added||b.added||gap(sample(a.old,t),sample(b.old,t))>=-.005))
     return t.toFixed(1)+' 秒 · '+a.label+' 与 '+b.label+' 的动作冲突，请调整选择或在片场手调'
   }
  }
 }
 return ''
}
export function acceptReflow(project,plan,ids){
 const {original,p,base,input}=plan;
 const index=project.scenes.indexOf(original);
 if(index<0||p.link!==original.uid||!project.story.parts.includes(p))throw Error('片场已变化，请重新预览');
 const chosen=changesOf(plan).filter(r=>ids.has(r.uid));
 if(!chosen.length)throw Error('请先选择要采用的改动');
 const s=selectedStage(plan,ids),error=conflicts(plan,ids,s);
 if(error)throw Error(error);
 const next={...project,version:Math.max(project.version,13),scenes:project.scenes.map(c=>c===original?s:c)};
 const checked=decode(JSON.stringify(next)).scenes[index];
 const entries=(list,rows)=>rows.flatMap(r=>{
  if(r.next&&ids.has(r.uid)){
   const value=r.id?checked.items[r.id]:checked.shots.find(c=>c.uid===r.uid);
   return [[r.uid,stamp(value),r.cue]]
  }
  const old=base?.[list].find(a=>a[0]===r.uid);
  return old?[[...old]]:[]
 });
 s.rehearsal={version:1,stage:s.uid,part:p.uid,source:input.all,body:stamp(p.info?.body||''),useBody:input.body,
  roster:roster(p,input.lines),inventory:inventory(s,plan.byId,base?.inventory),
  items:entries('items',plan.items),shots:entries('shots',plan.shots)};
 return s
}
