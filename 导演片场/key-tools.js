import {actionNames,isProp,round,clamp,end,removeKeys} from './motion.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
export function createKeyTools({get,displayName,choose,change,seek,play,time,span,toast,releaseCue}){
 const menu=$('frameMenu'),leave=$('leaveSolo'),rail=$('railScroll'),tip=$('keyTip');
 const target=()=>get().items[get().sel],keys=()=>target()?.keys||[];
 const kind=()=>isProp(target())?'道具':'人物';
 let locked=null,chosen=[],copy=[],copyKind='',box=null;
 const close=()=>{menu.hidden=true;menu.replaceChildren()};
 function syncInspector(){
  const stateOnly=!!(locked&&locked===get().sel&&isProp(target())&&$('propStates'));
  document.body.classList.toggle('soloState',stateOnly);
  $('right').inert=!!locked&&!stateOnly;
  $('monitor').inert=stateOnly;
  for(const node of $('props').children)node.inert=stateOnly&&node.id!=='propStates'
 }
 function lock(id){
  locked=id;
  document.body.classList.toggle('solo',!!id);
  for(const el of document.querySelectorAll('header,#left,#capture,#newCamera,#walk,#propStrip'))el.inert=!!id;
  syncInspector();
  leave.hidden=!id;
  leave.title=id?'退出'+(isProp(get().items[id])?'道具':'人物')+'调度 · Esc':'';
  leave.innerHTML=id?icon('lock')+'仅调度 '+displayName(id)+'　·　退出 Esc':'';
  if(id&&$('walk').classList.contains('on'))$('home').click()
 }
 function enter(id){
  if(id!==locked){chosen=[];lock(id)}
  if(id!==get().sel)choose(id)
 }
 function exit(){
  close();chosen=[];lock(null);paint()
 }
 function paint(){
  chosen=keys().filter(k=>chosen.includes(k));
  for(const r of $('lanes').children){
   const active=r.dataset.id===locked;
   r.classList.toggle('soloTrack',active);
   for(const el of r.querySelectorAll('.keyDot'))el.classList.toggle('picked',active&&chosen.includes(el.frameKey));
   const band=r.querySelector('.pickedRange');
   if(!band)continue;
   band.hidden=!active||chosen.length<2;
   if(!band.hidden){
    band.style.left=chosen[0].time/span()*100+'%';
    band.style.width=(chosen.at(-1).time-chosen[0].time)/span()*100+'%'
   }
  }
  tip.textContent=isProp(target())?(chosen.length>1?'已选 '+chosen.length+' 帧 · 右键设置移动':locked?'拖动记帧 · Shift 拖动升降':keys().length?'移动道具自动记帧':'K 记录道具起点'):chosen.length>1?'已选 '+chosen.length+' 帧 · 右键选动作':locked&&keys().length<2?'K 记帧 · 再移动播放头':'框选两帧，右键选动作'
 }
 function reset(){
  close();chosen=[];
  if(locked&&locked!==get().sel)lock(null);
  paint()
 }
 function selectTrack(id){
  const same=id===get().sel;enter(id);chosen=[];if(same)choose(id);paint()
 }
 function selectKey(e,id,k){
  enter(id);releaseCue();
  if(e.shiftKey&&chosen.length){
   const anchor=chosen[0].time;
   chosen=keys().filter(item=>item.time>=Math.min(anchor,k.time)&&item.time<=Math.max(anchor,k.time))
  }else if(e.ctrlKey||e.metaKey)chosen=chosen.includes(k)?chosen.filter(item=>item!==k):[...chosen,k];
  else chosen=[k];
  paint();
  if(e.shiftKey||e.ctrlKey||e.metaKey){seek(k.time);return true}
  return false
 }
 function startBox(e,id,lane){
  if(e.button||box)return;
  e.preventDefault();enter(id);releaseCue();close();
  const area=document.createElement('div');area.className='marquee';lane.append(area);
  const rect=lane.getBoundingClientRect(),x=e.clientX-rect.left;
  const prior=e.ctrlKey||e.metaKey?chosen:[];
  box={area,lane,x,prior,rect,moved:false,ptr:e.pointerId};
  lane.setPointerCapture(e.pointerId);
  lane.onpointermove=ev=>{
   if(!box||ev.pointerId!==box.ptr)return;
   const u=clamp(ev.clientX-rect.left,0,rect.width),from=Math.min(x,u),to=Math.max(x,u);
   if(!box.moved&&to-from<3)return;
   box.moved=true;area.style.left=from+'px';area.style.width=to-from+'px';
   chosen=[...prior];
   for(const b of lane.querySelectorAll('.keyDot')){
    if(b.offsetLeft>=from-7&&b.offsetLeft<=to+7)chosen.push(b.frameKey)
   }
   paint()
  };
  lane.onlostpointercapture=ev=>{
   if(!box||ev.pointerId!==box.ptr)return;
   const moved=box.moved;box=null;area.remove();
   if(!moved){chosen=[];seek(x/rect.width*span())}
   paint()
  }
 }
 function canApply(){
  const list=keys();
  if(chosen.length!==2||list.indexOf(chosen[1])!==list.indexOf(chosen[0])+1)return '请框选同一'+kind()+'的两个相邻关键帧';
  if(target().moves?.some(c=>c.start<chosen[1].time&&end(c)>chosen[0].time))return '与旧动作重叠，请先移除旧动作';
  return ''
 }
 function apply(kind){
  const issue=canApply();if(issue)return toast(issue);
  change(()=>{if(kind)chosen[0].action=kind;else delete chosen[0].action});
  if(kind)toast(actionNames(target())[kind]+' · '+round(chosen[1].time-chosen[0].time)+' 秒')
 }
 function drop(){
  if(!chosen.length)return;
  change(()=>{removeKeys(target(),chosen);chosen=[]})
 }
 function paste(){
  if(!copy.length)return;
  if(copyKind!==kind())return toast('只能粘贴到同类轨道');
  const o=target(),list=keys(),add=copy.map(k=>({...k,time:round(time()+k.time)}));
  if(list.length+add.length>512||add.at(-1).time>span())return toast('时间不足，请将播放头前移');
  if(list.some((k,i)=>k.time>=add[0].time&&k.time<=add.at(-1).time||k.action&&k.time<add[0].time&&list[i+1].time>add[0].time))return toast('请移到没有关键帧和动作的空白处');
  if(o.moves?.some(c=>c.start<add.at(-1).time&&end(c)>add[0].time))return toast('粘贴范围与已有动作重叠');
  change(()=>{o.keys=[...list,...add].sort((a,b)=>a.time-b.time);chosen=add})
 }
 function duplicate(){
  if(!chosen.length)return;
  copyKind=kind();copy=chosen.map((k,i)=>{
   const item={...k,time:round(k.time-chosen[0].time)};
   if(!chosen.includes(keys()[keys().indexOf(k)+1]))delete item.action;
   return item
  });toast('已复制 '+copy.length+' 个关键帧')
 }
 function popup(e,id,lane){
  e.preventDefault();if(box)return;
  enter(id);releaseCue();
  const list=keys(),r=lane.getBoundingClientRect(),t=clamp((e.clientX-r.left)/r.width*span(),0,span());
  const hit=e.target.closest('.keyDot')?.frameKey;
  if(hit&&!chosen.includes(hit))chosen=[hit];
  else if(!hit&&(chosen.length<2||t<chosen[0].time-.08||t>chosen.at(-1).time+.08)){
   const i=list.findIndex(k=>k.time>t);
   chosen=i>0?[list[i-1],list[i]]:[]
  }
  paint();close();
  const problem=canApply(),title=problem||chosen[0].time+' – '+chosen[1].time+' 秒';
  menu.innerHTML='<div class="menuTop"><b>'+(isProp(target())?'道具运动':'动作模板')+'</b><small>'+title+'</small></div><div class="menuGrid"></div><div class="menuBase"></div>';
  const grid=menu.querySelector('.menuGrid'),base=menu.querySelector('.menuBase');
  function button(parent,text,fn,disabled=false){
   const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.setAttribute('role','menuitem');
   b.onclick=()=>{close();fn()};parent.append(b);return b
  }
  const descriptions={glide:'起步和结束时减速',spin:'按起止朝向旋转，朝向相同时旋转一周',slide:'按两帧的位置和朝向平移',walk:'沿路径行走',run:'沿路径跑步',turn:'转向末帧朝向，朝向相同时旋转一周',sit:'坐下，结束后保持坐姿',rise:'起身，结束后保持站姿',hand:'抬手后放下',pull:'伸手、侧移再收手，物件沿独立的道具关键帧移动',hold:'保持首帧，抵达末帧时切换'};
  for(const [kind,label] of Object.entries(actionNames(target()))){
   const b=button(grid,label,()=>apply(kind),!!problem);b.dataset.template=kind;
   b.classList.toggle('on',!problem&&chosen[0].action===kind);b.title=descriptions[kind]
  }
  button(base,'试播选段',()=>{seek(chosen[0].time);play(chosen.at(-1).time)},chosen.length<2);
  button(base,'清除动作',()=>apply(null),!!problem||!chosen[0]?.action);
  button(base,'复制关键帧',duplicate,!chosen.length);
  button(base,'粘贴到播放头',paste,!copy.length||copyKind!==kind());
  button(base,'删除所选帧',drop,!chosen.length).className='danger';
  button(base,'退出'+kind()+'调度',exit);
  menu.hidden=false;
  menu.style.left=clamp(e.clientX,8,innerWidth-menu.offsetWidth-8)+'px';
  menu.style.top=clamp(r.top-menu.offsetHeight-7,8,innerHeight-menu.offsetHeight-8)+'px';
  menu.querySelector('button:enabled')?.focus({preventScroll:true})
 }
 function decorate(lane,id,o){
  const band=document.createElement('div');band.className='pickedRange';band.hidden=true;lane.append(band);
  for(let i=0;i<(o.keys?.length||0)-1;i++){
   const k=o.keys[i],b=o.keys[i+1];if(!k.action)continue;
   const range=document.createElement('div');range.className='linkedMove';range.textContent=actionNames(o)[k.action];
   range.title=actionNames(o)[k.action]+' · '+k.time+' – '+b.time+' 秒';range.startKey=k;range.endKey=b;
   lane.append(range)
  }
  syncBands(lane);
  lane.oncontextmenu=e=>popup(e,id,lane);
  lane.onpointerdown=e=>{if(!e.target.closest('button'))startBox(e,id,lane)}
 }
 function syncBands(lane){
  for(const bar of lane.querySelectorAll('.linkedMove')){
   bar.style.left=bar.startKey.time/span()*100+'%';bar.style.width=(bar.endKey.time-bar.startKey.time)/span()*100+'%'
  }
 }
 function keyboard(e){
  if(!menu.hidden){
   if(e.code==='Escape')close();
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    const buttons=[...menu.querySelectorAll('button:enabled')];
    buttons[(buttons.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()
   }else if(e.key==='Enter'||e.code==='Space')document.activeElement?.click();
   else if(e.key==='Tab')close();
   else close();
   e.preventDefault();return true
  }
  if(!locked||box)return false;
  if(e.code==='Escape'){exit();return true}
  if(e.target.matches('input'))return false;
  if((e.key==='Delete'||e.key==='Backspace')&&chosen.length){drop();return true}
  if(e.ctrlKey||e.metaKey){
   if(e.code==='KeyA'){chosen=[...keys()];paint();return true}
   if(e.code==='KeyC'){duplicate();return true}
   if(e.code==='KeyV'){paste();return true}
  }
  return false
 }
 leave.onclick=exit;
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target))close()},true);
 window.addEventListener('blur',close);window.addEventListener('resize',close);rail.addEventListener('scroll',close);
 return {selectTrack,selectKey,paint,reset,exit,decorate,syncBands,keyboard,close,syncInspector,
  get locked(){return locked},get dragging(){return !!box}}
}
