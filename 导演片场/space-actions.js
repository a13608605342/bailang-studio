import {setState} from './prop-state.js';
import {round,shotStart} from './motion.js';

// Part and material names belong to a library role. Never mutate cached GLBs.
const finishes={红:'#ae3636',橙:'#d37832',黄:'#ddb248',绿:'#328361',蓝:'#296799',紫:'#775399',黑:'#282b30',白:'#eee9df',灰:'#8b9094',粉:'#db89a8'};
const containers={
 ringbox:{material:'red',contents:['ring','gem'],tint:/(红|橙|黄|绿|蓝|紫|黑|白|灰|粉)(?:色)?(?:的)?(?:戒指|首饰|戒)?盒/,
  filled:/(?:盒中|盒内|盒里|里面|内衬上|凹槽里|盒子里)(?:仍|还|静静地)?(?:放|装|嵌|躺|摆|藏|有|是|露出|可见).{0,7}戒指(?!盒)|从.{0,6}盒.{0,3}(?:取出|拿出).{0,5}戒指(?!盒)|戒指(?:放|躺|嵌|摆)?在.{0,5}盒(?:内|里|中)/}
};
export function dressProps(s,scene,byId,finishesByRole){
 const objects=Object.values(s.items).filter(o=>!o.hide&&o.asset);
 const text=scene.lines.map(l=>l.text).join('\n');
 for(const o of objects){
  const role=byId.get(o.asset.id)?.role,parts=containers[role];
  if(!parts||objects.filter(p=>byId.get(p.asset.id)?.role===role).length!==1)continue;
  const explicit=finishes[text.match(parts.tint)?.[1]];
  if(explicit&&!finishesByRole.has(role))finishesByRole.set(role,explicit);
  const color=explicit||finishesByRole.get(role);
  const hidden=parts.filled.test(text)?[]:parts.contents;
  if(hidden.length||color)o.look={hidden:[...hidden],colors:color?[{name:parts.material,color}]:[]}
 }
}

// Only affirmative stage directions can set a state. Descriptions are local
// to this scene, never inferred from the preceding scene in script order.
function readCue(clause,phone,terms){
 if(/不打开|不合上|不翻扣|没有|并未|未曾|不要|不曾|不想|不肯|没|别|不能|不敢|准备|即将|想要|打算|正要|差点|假如|如果|似乎|想起|回忆起/.test(clause))return;
 const term=terms.find(t=>clause.includes(t))||(terms.includes('盒盖')&&clause.match(/(?:红|橙|黄|绿|蓝|紫|青|黑|白|金|银|灰|棕|粉|咖啡|透明|深蓝|浅蓝)(?:色)?(?:的)?盒子?/)?.[0]);
 if(!term)return;
 const at=clause.indexOf(term),before=clause.slice(0,at),after=clause.slice(at+term.length);
 if(/不$/.test(before)||/^(?:仍|还)?不/.test(after))return;
 if(phone){
  if(/^(?:的)?(?:屏幕|正面|屏|背面)?(?:依然|依旧|仍然|仍|还)?(?:朝上|向上|朝下|向下|扣着|扣在|翻扣着|倒扣着)/.test(after)){
   return {state:/^(?:的)?背面/.test(after)?/朝上|向上/.test(after):!/朝上|向上/.test(after)}
  }
  if(/^(?:轻轻|慢慢|迅速|随手)?(?:翻扣|倒扣|反扣|扣下)/.test(after)||/(?:翻扣|倒扣|反扣)(?:了)?$/.test(before))return {state:true,action:true};
  if(/^(?:翻正|翻回正面)/.test(after)||/翻正$/.test(before))return {state:false,action:true};
  return
 }
 const descr=after.replace(/^(?:的)?(?:盒盖|盖子|盖)?(?:依然|依旧|仍然|保持|始终|仍|还|是|呈)?/,'');
 if(/^保持打开/.test(after)||/^(?:敞着|敞开|开着|打开着|打开的)/.test(descr)||/(?:敞开|打开)的(?:[\u4e00-\u9fff]{0,4})$/.test(before))return {state:'open'};
 if(/^(?:合着|关着|合拢|闭合|盖着|紧闭)/.test(descr)||/(?:关闭|闭合|合拢|合上)的(?:[\u4e00-\u9fff]{0,4})$/.test(before))return {state:'closed'};
 if(/(?:打开|掀开|揭开)(?:了)?$/.test(before)||/^(?:轻轻|慢慢|缓缓|被)?(?:打开|掀开|揭开)/.test(after))return {state:'open',action:true};
 if(/(?:关上|合上|盖上|扣上)(?:了)?$/.test(before)||/^(?:轻轻|慢慢|缓缓|被)?(?:关上|合上|盖上|扣上)/.test(after))return {state:'closed',action:true}
}
export function prepareStates(s,scene,byId,notes){
 const cues=[];
 const objects=Object.values(s.items).filter(o=>!o.hide&&o.asset);
 for(const o of objects){
  if(scene.retake?.held.has(o.uid))continue;
  const row=byId.get(o.asset.id);
  if(row?.category!=='prop')continue;
  const phone=row.role==='phone';
  if(!phone&&!['open','closed'].includes(row.state))continue;
  const variants=[...byId.values()].filter(r=>r.role===row.role&&r.category==='prop');
  if(!phone&&['open','closed'].some(state=>variants.filter(r=>r.state===state).length!==1))continue;
  const name=phone?row.name:row.name.replace(/^(打开|闭合|展开|折叠)的/,'');
  const terms=[name,...(row.aliases||[]).filter(t=>t.length>=2&&!t.includes('（')&&(phone||t.endsWith(name.slice(-1))))];
  if(/盒$/.test(name))terms.push('盒盖','盒子');
  const events=[];
  for(const line of scene.lines){
   for(const clause of line.text.split(/[，,。；;！!？?]/)){
    const cue=readCue(clause,phone,terms);
    if(cue)events.push({...cue,line})
   }
  }
  if(!events.length)continue;
  if(objects.filter(p=>byId.get(p.asset.id)?.role===row.role).length!==1){
   if(!notes.includes(name+' · 同类道具不唯一，请指定状态'))notes.push(name+' · 同类道具不唯一，请指定状态');
   continue
  }
  const value=state=>phone?{flipped:state}:{asset:variants.find(r=>r.state===state).ref};
  const first=events[0];
  const initial=first.action?(phone?!first.state:first.state==='open'?'closed':'open'):first.state;
  setState(o,0,value(initial));o.name=name;
  let state=initial;
  const changes=[];
  for(const e of events){
   if(e.state===state)continue;
   if(!e.action){notes.push(name+' · 状态描述前后不同，请核对切换时刻');continue}
   changes.push({...e,value:value(e.state)});state=e.state
  }
  cues.push({name,initial,changes,line:changes[0]?.line||first.line})
 }
 return cues
}
export function placeStates(option,cues,part){
 const {s,notes}=option;
 const labels=v=>typeof v==='boolean'?(v?'翻扣':'正面向上'):v==='open'?'打开':'闭合';
 option.actions??=[];
 for(const cue of cues){
  const {name,initial,changes}=cue;
  const o=Object.values(s.items).find(o=>o.asset&&!o.hide&&o.name===name);
  if(!o)continue;
  option.actions.push({name,label:labels(initial),time:0,text:cue.line.text});
  if(!changes.length)continue;
  const index=s.shots.findIndex(c=>c.target===name||part.props.some(n=>name.endsWith(n)&&c.target===n));
  if(index<0){
   notes.push(name+' · 缺少对应镜头，请手动安排状态切换');continue
  }
  const shot=s.shots[index],start=shotStart(s,index);
  if(!part.drafts?.length){shot.beat=cue.line.text;shot.beatId=part.lineIds[cue.line.line-1]}
  if(shot.sec/(changes.length+1)<.2||changes.length>256){
   notes.push(name+' · 镜头太短，请核对状态节奏');continue
  }
  changes.forEach((event,i)=>{
   const time=round(start+shot.sec*(i+1)/(changes.length+1));
   setState(o,time,event.value);
   option.actions.push({name,label:labels(event.state),time,text:event.line.text})
  })
 }
}
