import {interactionCue,matches} from './space-interactions.js';
import library from './layouts.json' with {type:'json'};
import {dialogue,breakdown} from './script-data.js';
import {identify} from './cuts.js';
import {sceneMatch,catalog} from './catalog.js';

export {library};
const profiles=[
 [/病房|急诊|诊室|诊所|卫生室|医疗室|医务室|抢救室/,'medical_bay','public'],
 [/会议|议事室|研讨室|董事会/,'office_meeting','office'],
 [/办公室|值班室|工作室|警署|派出所|编辑部|总裁办|调度室|书房/,'office','office'],
 [/卧房|卧室|客房|酒店房|出租屋|卧铺/,'bedroom_set','home'],
 [/厨房|后厨|料理间/,'kitchen_run','home'],
 [/咖啡|茶馆|茶室/,'reception','home',['dining_set']],
 [/餐厅|餐馆|饭厅|饭馆|食堂/,'dining_set','home'],
 [/教室|课室|课堂/,'classroom','public'],
 [/古代|王府|宫殿|书斋|古宅|府邸|宗门|古风/,'ancient_study','public'],
 [/客厅|起居室|公寓|会客|接待室|休息室|等候室|大堂/,'reception','home']
];
// The built-in primitives have no GLB revision. Keep their native kinds in the saved take.
export const primitives=[
 ['letter','信封',['信件'],[.4,.015,.26],'table'],
 ['blueEnvelope','蓝色信封',['蓝信封'],[.4,.015,.26],'table'],
 ['report','报告',['文件','报告书'],[.31,.025,.41],'table'],
 ['bag','书包',['背包'],[.4,.54,.24],'floor'],
 ['box','纸箱',['纸箱子'],[.59,.49,.47],'floor']
].map(([kind,name,aliases,size,place])=>({kind,id:'builtin_'+kind,name,aliases,size,category:'prop',placement:{allowed:[place]}}));
export const rowFor=(byId,o)=>byId.get(o.asset?.id||'builtin_'+o.kind);
const bad=new Set(['卡片','电话','屏幕','箱子','戒指','信封','输入设备','植物','药盒']);
const clean=v=>String(v).normalize('NFKC').toLowerCase().replace(/\s/g,'');
const counts={'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
function dictionary(rows){
 const names=new Map();
 for(const row of rows)for(const alias of [row.name,...row.aliases||[]]){
  const n=clean(alias);
  if(n.length<2||(!row.kind&&bad.has(n)))continue;
  if(!names.has(n)||alias===row.name)names.set(n,row)
 }
 const closed=rows.find(r=>r.name==='闭合的戒指盒');
 if(closed)names.set('戒指盒',closed);
 const pattern=new RegExp([...names.keys()].sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|'),'gu');
 return line=>{
  const text=clean(line),found=[];
  for(const m of text.matchAll(pattern)){
   const row=names.get(m[0]),before=text.slice(0,m.index).split(/[，,；;。！？、]/).pop();
   if(/(?:没有|不见|无|不再有|并无|空无|想起|提及|回忆起|找不到|撤走了?)(?:任何|一[张把个台只])?$/.test(before))continue;
   const q=before.match(/([一二两三四五六七八九1-9])(?:张|把|排|只|个|台|盏|瓶|组|架|辆|套|部|盆|封|份|本|件|杯)?$/)?.[1];
   const after=text.slice(m.index+m[0].length).split(/[，,；;。！？、]/)[0];
   const hint=before.split(/走向|走到|跑向|跑到|冲向|退到|移到|赶到|奔向|来到|去往|绕到/).pop().slice(-9)+(after.match(/^(?:在|放在|紧贴|摆在|靠|紧靠|位于|置于).{0,4}/)?.[0]||'');
   const placement=before.split(/走向|走到|跑向|跑到|冲向|移到/).pop().slice(-18);
   const side=/左边|左侧/.test(placement)?'left':/右边|右侧/.test(placement)?'right':'';
   const zone=/左边|左侧|左墙|窗边|窗旁|窗下|靠窗/.test(hint)?'left':/右边|右侧|右墙/.test(hint)?'right':/后墙|尽头|靠墙/.test(hint)?'back':/正中|中央|中间/.test(hint)?'center':'';
   found.push({row,word:m[0],q:counts[q]||Number(q)||1,zone:zone||(row.placement.allowed.includes('table')?side:''),before,after})
  }
  return found
 }
}
function evidence(p,n,scan){
 const wants=new Map(),notes=[],lines=[];
 const skip=new Set((p.relay?.props||[]).filter(a=>a.scope!=='seen'&&!p.relay.props.some(b=>b.name===a.name&&b.scope==='seen')).map(a=>clean(a.name)));
 function add(text,line){
  let host,matched=false;
  for(const a of scan(text)){
   const {row,word,zone,q,before,after}=a;
   if(skip.has(word)||skip.has(clean(row.name)))continue;
   matched=true;
   const previous=wants.get(row.id);
   const support=host&&/上|放|搁|摆|堆|置/.test(before)?host:undefined;
   const need={row,word,zone:zone||previous?.zone||'',q:Math.max(previous?.q||1,q),support:support||previous?.support,line:line||previous?.line||0,text:line?text:previous?.text||text};
   wants.set(row.id,need);
   if(row.anchors?.some(a=>a.type==='support'&&a.id==='top')&&/上|旁|放|搁|摆|堆|置/.test(after))host=row.id
  }
  return matched
 }
 p.lines.forEach((text,i)=>{
  if(!dialogue(text)&&!/^旁白[：:]|^画外音[：:]/.test(text)){
   lines.push({line:i+1,text});add(text,i+1)
  }
 });
 for(const name of p.props){
  if(skip.has(clean(name))||p.info?.assets?.some(a=>a.name===name&&a.voiceOnly))continue;
  if(p.lines.some(t=>dialogue(t)&&t.includes(name))&&!lines.some(l=>l.text.includes(name)))continue;
  if(lines.some(l=>l.text.includes(name)&&scan(l.text).some(a=>a.word.includes(clean(name)))))continue;
  if(!add(name,0))
   notes.push('未匹配 · '+name)
 }
 return {p,n,lines,wants,notes}
}
export function readDirections(p,rows){
 const scene=evidence(p,1,dictionary(rows));
 scene.interaction=interactionCue(scene);
 return scene
}
export function planScript(original,rows){
 const project=structuredClone(original),story=project.story;
 if(!story?.source?.trim())throw Error('请先输入剧本，建议每场以场号、地点和时段开头');
 if(!story.parts?.length){
  story.parts=breakdown(story.source);story.parsed=story.source
 }else if(story.parsed!==story.source)throw Error('原稿已修改，请先重新分场并核对旧片场');
 identify(project);
 rows=[...rows,...primitives];
 const sites=new Map(),scan=dictionary(rows);
 for(const [i,p] of story.parts.entries()){
  if(p.link)continue;
  if(!sites.has(p.site))sites.set(p.site,{id:p.site,title:p.place,scenes:[],door:'left',window:true,extra:0});
  sites.get(p.site).scenes.push(evidence(p,i+1,scan))
 }
 if(!sites.size)throw Error('没有待生成的场次。已建立的片场会保留。');
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const site of sites.values()){
  const {title,scenes}=site,p=scenes[0].p;
  const match=sceneMatch(title),template=catalog[match.index];
  const outside=p.space==='外'||(!p.space&&(template?.tags.includes('外景')||/户外|露天|街道|街头|广场|公园/.test(title)));
  site.sets=(project.sets||[]).filter(s=>s.site===site.id);
  const existing=story.parts.some(q=>q.site===site.id&&q.link);
  for(const scene of scenes)scene.interaction=interactionCue(scene);
  const jobs=scenes.map(t=>t.interaction).filter(c=>c?.assetId);
  const byWindow=jobs.some(c=>c.window);
  const profile=profiles.find(([re])=>re.test(title));
  const actions=scenes.flatMap(s=>s.lines.map(l=>l.text)).join(' ');
  site.use=profile?.[2]||'public';
  site.door=/右侧入口|门在右|右边的门|右侧的门/.test(actions)?'right':'left';
  site.window=!/无窗|没有窗|不透光的密室/.test(actions);
  if(byWindow&&site.window&&!/左侧入口|门在左|左边的门|左侧的门/.test(actions))site.door='right';
  site.preset=match.index;
  site.fixed=site.sets.length===1?site.sets[0]:null;
  site.notes=[];
  if(['未分场','未命名场景'].includes(title))site.notes.push('未识别明确地点，建议先核对分场');
  if(existing&&!site.fixed)site.notes.push('已有同地片场，请核对布景或从原场定版后再生成');
  if(site.sets.length>1)site.notes.push('同地有多个定版，请选择版本');
  site.outside=outside;
  site.template=outside||(!profile&&template&&match.kind==='exact');
  if(outside&&(!template||!template.tags.includes('外景'))){
   site.preset=catalog.findIndex(t=>t.key==='street');
   site.notes.push('外景未命中，暂用街道参考，需核对场地')
  }
  site.groups=[];
  if(profile&&!outside){
   // Choose among plausible layouts for this location using requested objects
   // and the affordances required by the action, before adding loose items.
   const allowed=[profile[1],...profile[3]||[]].map(id=>'cluster_'+id);
   const wanted=new Set(scenes.flatMap(s=>[...s.wants.keys()]));
   const candidates=library.groups.filter(g=>allowed.includes(g.id)).flatMap(g=>g.variants.map(v=>{
    const activity=jobs.filter(cue=>v.items.some(o=>matches(cue,byId.get(o.id))));
    const score=v.items.reduce((sum,o)=>sum+(wanted.has(o.id)?1:-.4),0)+activity.length*5-(g.id===allowed[0]?0:3);
    return {id:g.id,v,score,beside:site.window&&activity.some(c=>c.window)}
   }));
   if(candidates.length){
    const {id,v,beside}=candidates.sort((a,b)=>b.score-a.score)[0];
    site.groups.push({id,variant:v.v,zone:beside?'left':/dining|meeting/.test(id)?'center':'back',yaw:beside?90:0})
   }else site.notes.push('此模型库没有相应的家具组合，请核对单件或手动选景')
  }
  site.selected=!site.notes.length||!!site.fixed;
  site.active=0
 }
 const casting=new Map();
 for(const p of story.parts)if(p.link){
  const prior=project.scenes.find(s=>s.uid===p.link);
  for(const o of Object.values(prior?.items||{}))if(!o.hide&&['a','b'].includes(o.kind)&&!casting.has(o.name))casting.set(o.name,o.kind)
 }
 for(const p of story.parts)for(const name of p.people)if(!casting.has(name)){
  const other=p.people.find(n=>casting.has(n));
  casting.set(name,other?(casting.get(other)==='a'?'b':'a'):(casting.size%2?'b':'a'))
 }
 return {project,sites:[...sites.values()],rows,byId,casting,skipped:story.parts.filter(p=>p.link).length}
}
