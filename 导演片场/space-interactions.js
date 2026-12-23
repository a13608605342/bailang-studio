import SAT from 'sat';
import {box} from './space-geometry.js';
import {breadth} from './scale.js';
import {sample,shotStart,round} from './motion.js';
import {distance,heading} from './space-traffic.js';
import {obstacle,interactionView} from './space-coverage.js';

// Bind an affirmative motion to a floor asset already retrieved from the
// active library. An alias may identify a model, never one particular instance.
const windowSide=/窗边|窗旁|窗前|窗下|靠窗|临窗|窗侧/;
const negative=/没有|没能|并未|不曾|不用|不想|不敢|没|别|不要|不再|并不|打算|险些|正要|准备|想要|差点|如果|假如|想起|回忆起|试图|拒绝|不肯|不拉|不把|不能|请勿/;
const motion=/拉开|拉出|抽出|拖开|移开|挪开|推开|推走|推回|推近|拉回|拖动|推动|挪动|移动|(?:往|向|朝)(?:前|后|左|右|外|里|内|一旁|旁边)(?:边|侧|方)?(?:轻轻|慢慢)?(?:推|拉|移|挪|拖)/;
const carry=/^(?:仍然|仍旧|依旧|依然|还是|仍|还|保持着?|维持着?)(?:在|停在|被)?(?:拉在外|拉开|拉出|往外|外面|原先拉开|移开|挪开|推开|移到|挪到|推到|移走|移动后|挪动后|推开后|挪开后|刚才的?位置|之前的?位置|原来的?位置外)/;
function cueForPart(text,scene){
 const t=text.replace(/\s/g,'');
 if(negative.test(t))return;
 const nouns=[];
 for(const {word,row} of scene.wants.values()){
  if(!row.placement.allowed.includes('floor'))continue;
  for(const term of new Set([word,row.name,...row.aliases||[]])){
   if(!term||term.length<2||!t.includes(term))continue;
   const i=t.indexOf(term);
   nouns.push({term,i,row})
  }
 }
 // Exclude asset names from the verb scan. Names can contain verbs themselves.
 const spans=[];
 for(const n of nouns.sort((a,b)=>a.i-b.i||b.term.length-a.term.length)){
  if(!spans.length||n.i>=spans.at(-1).i+spans.at(-1).term.length)spans.push(n)
 }
 const masked=spans.reduce((s,n)=>s.slice(0,n.i)+' '.repeat(n.term.length)+s.slice(n.i+n.term.length),t);
 for(const {term,i,row} of spans){
  const before=t.slice(0,i),after=t.slice(i+term.length);
  if(/^(?:上|里|下面|旁边|旁|背后)的/.test(after))continue;
  const cue={word:term,assetId:row.id,role:row.role,window:windowSide.test(t),part:text};
  if(carry.test(after))return {...cue,carry:true};
  const prior=masked.slice(0,i).match(motion),post=masked.slice(i+term.length).match(motion);
  const acting=post?.index<=4?post:prior&&before.length-prior.index<=12?prior:null;
  if(acting&&/不|未/.test(acting.input.slice(Math.max(0,acting.index-2),acting.index)))continue;
  if(!acting||/门|窗帘|抽屉|柜门|箱盖/.test(before.slice((prior?.index??before.length)+(prior?.[0].length||0)).replace(/门边|门口|门旁/g,'')))continue;
  const people=scene.p.people.filter(n=>before.includes(n));
  const m=t.match(/(\d+(?:\.\d+)?)\s*(厘米|公分|米|cm|m)/i);
  const length=m?round(+m[1]*(/^(米|m)$/i.test(m[2])?1:.01)):undefined;
  const axis=/(向|往|朝)左/.test(t)?'left':/(向|往|朝)右/.test(t)?'right':/(向|往|朝)[后外]/.test(t)?'back':/(向|往|朝)[前里内]|推回|推近|推开|推动/.test(t)?'front':'back';
  return {...cue,actor:people.length===1?people[0]:null,verb:acting[0],axis,length}
 }
}
export function interactionCue(scene){
 const found=[];
 for(const line of scene.lines){
  for(const part of line.text.split(/[。！？；;，,]/)){
   const cue=cueForPart(part,scene);
   if(cue)found.push({...cue,line})
  }
 }
 if(!found.length)return;
 return found.length===1?found[0]:{ambiguous:true}
}
export const matches=(cue,row)=>!!row&&(row.id===cue.assetId||
 (cue.role==='seat'&&row.role==='seat'&&/^(椅子|座椅)$/.test(cue.word)));
const step=(o,dx,dz)=>{
 const a=o.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return {x:round(o.x+dx*c+dz*s),z:round(o.z+dz*c-dx*s),y:round(o.y),yaw:round(o.yaw)}
};
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const poses=(a,b)=>Array.from({length:9},(_,i)=>lerp(a,b,i/8));
const width=(o,row)=>row.size[0]*o.size;
const depth=(o,row)=>row.size[2]*o.size;
function within(shell,p,pad){
 const {w,d,door}=shell;
 if(Math.abs(p.x)+pad>w/2-.1||Math.abs(p.z)+pad>d/2-.1)return false;
 const edge=(door==='left'?-1:1)*(w/2-1);
 return p.z-pad>1.5-d/2||Math.abs(p.x-edge)>pad+.68
}
function clear(shell,blocks,o,row,from,to=from){
 // A translation along a local axis sweeps one rectangle. Test its entire
 // length so even thin obstacles between animation samples count.
 const rad=o.yaw*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
 const x=to.x-from.x,z=to.z-from.z,p=lerp(from,to,.5);
 const w=width(o,row)+Math.abs(c*x-s*z),d=depth(o,row)+Math.abs(s*x+c*z);
 const hx=(Math.abs(w*c)+Math.abs(d*s))/2,hz=(Math.abs(w*s)+Math.abs(d*c))/2;
 if(Math.abs(p.x)+hx>shell.w/2-.1||Math.abs(p.z)+hz>shell.d/2-.1)return false;
 const door=(shell.door==='left'?-1:1)*(shell.w/2-1);
 if(p.z-hz<=1.5-shell.d/2&&Math.abs(p.x-door)<=hx+.68)return false;
 const polygon=box(p.x,p.z,w+.01,d+.01,o.yaw).poly;
 return blocks.every(b=>b.o===o||b.o.y>=row.size[1]*o.size||!SAT.testPolygonPolygon(polygon,b.polygon))
}
function playerMark(shell,blocks,o,row,to,a,reachable){
 const radius=breadth(a)/2+.09;
 const swept=poses(o,to).map(p=>obstacle({...o,...p},row));
 // Stand beside the trailing edge. Check the whole sweep, including the actor's step.
 const candidates=[];
 for(const side of [-1,1]){
  const x=side*(width(o,row)/2+Math.max(radius+.03,.39)),z=-depth(o,row)*.44+side*.19;
  const mark=step(o,x,z),finish=step({...o,...to},x,z);
  const path=poses(mark,finish);
  if(path.some((p,i)=>!within(shell,p,radius)||swept[i].gap(p)<radius||blocks.some(b=>b.o!==o&&b.o.y<1.9&&b.gap(p)<radius)))continue;
  const facing=heading(mark,step(o,0,z));
  candidates.push({mark,finish,facing,path,swept,cost:Math.hypot(finish.x,finish.z)-.4*mark.z})
 }
 if(!candidates.length)return;
 const valid=reachable(shell,blocks,radius);
 return candidates.sort((a,b)=>a.cost-b.cost).find(c=>valid(c.mark))
}

function candidatesFor(shell,items,byId,cue){
 const blocks=[];
 for(const [id,o] of items){
  const row=byId.get(o.asset?.id||'builtin_'+o.kind);
  if(row)blocks.push({id,o,row,...obstacle(o,row),polygon:box(o.x,o.z,width(o,row),depth(o,row),o.yaw).poly})
 }
 const rank=o=>Math.hypot(o.x+shell.w/2,Math.max(0,Math.abs(o.z)-Math.min(shell.d*.29,1.8)));
 const candidates=blocks.filter(b=>b.o.origin&&matches(cue,b.row)&&b.o.y===0)
  .sort((a,b)=>rank(a.o)-rank(b.o)||a.o.z-b.o.z);
 return {blocks,rank,candidates}
}
function movement(shell,blocks,o,row,a,axis,length,reachable){
 const delta={back:[0,-length],front:[0,length],left:[-length,0],right:[length,0]}[axis];
 const end=step(o,...delta);
 if(!clear(shell,blocks,o,row,o,end))return {error:'移动方向空间不足，请缩短距离或调整布景'};
 const stance=playerMark(shell,blocks,o,row,end,a,reachable);
 if(!stance)return {error:'物件旁没有可到达的安全站位，请留出操作空间'};
 return {...stance,end}
}
// Use the same swept footprint and entrance-connected marks during search
// and in the selected take. Unresolved references are left for the director.
export function canPerform(shell,placed,byId,jobs,reachable){
 for(const {cue,actor} of jobs){
  const {blocks,rank,candidates}=candidatesFor(shell,placed.entries(),byId,cue);
  if(!candidates.length||!cue.window&&candidates.length>1)continue;
  const {o,row}=candidates[0];
  if(cue.window&&shell.window&&rank(o)>2.1)return false;
  if(movement(shell,blocks,o,row,actor,cue.axis,cue.length??.45,reachable).error)return false
 }
 return true
}

// The selector belongs to this preview. Carry only a source snapshot matched by
// the shared layout identity. Never copy another scene's actor or animation.
export function interactionPlan(s,scene,byId,history,notes,reachable){
 const cue=scene.interaction;
 if(!cue)return;
 const warn=msg=>{notes.push((cue.word||'物件')+' · '+msg)};
 if(cue.ambiguous)return warn('有多段动作，请在片场逐段安排');
 const items=Object.entries(s.items).filter(([,o])=>!o.hide);
 const {shell}=s;
 const {blocks,rank,candidates}=candidatesFor(shell,items,byId,cue);
 if(!candidates.length)return warn('没有匹配的独立落地物件，请核对组合');
 const menu={cue,choices:candidates.map(({id,o})=>({id,label:o.name+(shell.window?' · 距窗 '+rank(o).toFixed(1)+' m':'')}))};
 const chosen=candidates.find(b=>b.id===scene.objectId);
 const reject=msg=>{warn(msg);return menu};
 if(cue.carry){
  const sources=history.filter(h=>candidates.some(b=>b.o.origin===h.origin)&&(!cue.window||h.window));
  menu.sources=sources;
  const auto=sources.length===1&&!/闪回|回忆|倒叙/.test([scene.p.when,...scene.lines.map(l=>l.text)].join(' '));
  const source=scene.carryFrom===undefined?(auto?sources[0]:null):sources.find(h=>h.n===scene.carryFrom);
  if(!source){
   if(scene.carryFrom===0)return menu;
   return reject(sources.length?'请指定沿用哪一场的收场':'没有可沿用的同地动作，保留基础位置')
  }
  const {o,row,id}=candidates.find(b=>b.o.origin===source.origin);
  if(!clear(shell,blocks,o,row,source.end))return reject('收场位置受阻，已保留基础位置');
  Object.assign(o,source.end);
  s.takeFrom={stage:source.stage,name:source.name,time:source.time,edge:'end',item:{origin:o.origin,name:o.name}};
  return {...menu,id,source}
 }
 if(scene.objectId==='off')return menu;
 if(!chosen){
  if(scene.objectId)return reject('所选物件不在当前组合，请重选');
  if(cue.window&&(!shell.window||rank(candidates[0].o)>2.1))return reject('窗边没有匹配物件，请手动指定');
  if(candidates.length>1&&(!cue.window||Math.abs(rank(candidates[0].o)-rank(candidates[1].o))<.12))return reject('有多个位置接近的同类物件，请手动指定')
 }
 const {id,o,row}=chosen||candidates[0];
 menu.id=id;
 const actor=items.find(([,a])=>['a','b'].includes(a.kind)&&a.name===(scene.operatorName||cue.actor));
 if(!actor)return reject('未明确操作人，请指定演员');
 const [actorId,a]=actor;
 const length=scene.moveLength??cue.length??.45;
 if(length<.1||length>1.5)return reject('距离超出短距离调度范围，请手动指定');
 const axis=scene.moveAxis||cue.axis;
 const target=blocks.find(b=>b.o===o);
 if(blocks.some(b=>b.o!==o&&b.o.y>0&&Math.abs(b.o.y-target.top)<.05&&SAT.testPolygonPolygon(target.polygon,b.polygon))){
  return reject('上方有物件，请先安排承托物的移动')
 }
 const move=movement(shell,blocks,o,row,a,axis,length,reachable);
 if(move.error)return reject(move.error);
 return {...menu,...move,actorId,a,id,o,row,length}
}

const key=(p,time,action)=>({...step(p,0,0),time,...(action?{action}:{})});
export function stageInteraction(option,interaction,scene,byId,ratio){
 if(!interaction)return;
 option.interaction=interaction;
 const {s,notes}=option;
 if(interaction.source){
  option.actions.push({name:s.items[interaction.id].name,label:'沿用第 '+interaction.source.n+' 场收场',time:0,text:interaction.cue.line.text});return
 }
 if(!interaction.a)return;
 const {id,actorId,mark,finish,end,facing,cue}=interaction,o=s.items[id],a=s.items[actorId];
 const fail=msg=>notes.push((interaction.cue.word||'物件')+' · '+msg);
 if(distance(a,mark)>.02)return fail('演员无法抵达物件旁，请调整布景');
 const line=cue.line,beatId=scene.p.lineIds[line.line-1];
 const draft=scene.p.drafts?.length;
 const index=draft?s.shots.findIndex(c=>c.beatId===beatId||c.beat?.includes(cue.part)):1;
 if(index<0||draft&&s.shots[index].sec<2.2)return fail('原分镜缺少足够的动作时间，保留原镜头');
 let time=shotStart(s,index),duration=draft?Math.min(3,s.shots[index].sec):3;
 if(scene.retake){
  const {shots,length}=scene.retake;
  const slot=shots.findIndex(c=>c.target===o.name&&c.framing==='中景');
  time=slot>=0?shotStart({shots},slot):Math.max(a.keys?.at(-1)?.time||0,shots.length>1?shots[0].sec:0);
  duration=Math.min(3,slot>=0?shots[slot].sec:length-time);
  if(duration<2.2)return fail('原时间线没有足够的动作时间，请先调整镜头时长')
 }
 const from=round(time+.42),to=round(time+duration-.48);
 if((a.keys?.at(-1)?.time||0)>time)return fail('演员尚未到位，保留原动作');
 const keys=(a.keys||[key(a,0)]).map(k=>({...k}));
 const add=(k,kind)=>{
  const prev=keys.at(-1);
  if(k.time===prev.time){Object.assign(prev,k);return}
  prev.action=kind;keys.push(k)
 };
 add(key(a,time),'hold');
 const body={...mark,yaw:facing},last={...finish,yaw:facing};
 add(key(body,from),Math.abs(a.yaw-facing)>.1?'turn':'hold');
 add(key(last,to),'pull');
 const other=Object.values(s.items).find(p=>p!==a&&!p.hide&&['a','b'].includes(p.kind));
 const exit={...last,yaw:other?heading(last,other):facing};
 add(key(exit,round(time+duration-.08)),Math.abs(exit.yaw-facing)>.1?'turn':'hold');
 const begin=round(from+.2*(to-from)),stop=round(to-.2*(to-from));
 const propKeys=[key(o,0,'hold'),key(o,begin,'glide'),key(end,stop)];
 if(!draft){
  const cam=interactionView(s,a,o,keys,propKeys,byId,ratio,time);
  if(!cam)return fail('找不到能看清推拉动作的机位，请调整空间');
  s.shots.splice(index,0,{...cam,name:(cue.word+' · 推拉动作').slice(0,28),framing:'中景',target:o.name,sec:duration,beat:line.text,beatId});
  if(option.inspection)option.inspection.shots=s.shots.map((c,i)=>({name:c.name,from:shotStart(s,i),to:shotStart(s,i+1)}))
 }
 o.keys=propKeys;a.keys=keys;
 // Close-ups follow the performer's new position. No hand-edited shots are altered.
 if(!draft)for(const c of s.shots.slice(index+1))if(c.target===a.name){
  c.x=round(c.x+exit.x-a.x);c.z=round(c.z+exit.z-a.z)
 }
 option.actions.push({name:a.name,label:cue.verb+o.name,time:begin,text:line.text},{name:o.name,label:'移动后',time:stop,text:line.text});
 option.interaction={...interaction,performed:true}
}

export function rememberInteraction(take,history){
 const interaction=take.interaction;
 if(!interaction?.performed||take.scene.omit)return;
 const {s,n}=take,o=s.items[interaction.id],time=shotStart(s,s.shots.length);
 const end=step(sample(o,time),0,0);
 history.push({n,origin:o.origin,stage:s.uid,name:s.name,time,end,window:interaction.cue.window})
}
