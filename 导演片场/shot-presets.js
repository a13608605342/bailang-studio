import {cameraAt} from './camera-motion.js';
import {quickSizes,quickCompose} from './composition.js';
import {shotStart} from './motion.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
const isActor=o=>o.kind==='a'||o.kind==='b';
const rad=Math.PI/180;
function guess(shot,entries,people){
 const named=entries.find(([,o])=>shot.name.startsWith(o.name));
 if(named)return named[0];
 if(people.length>1&&/^(双人|群像|俯全景)/.test(shot.name))return 'group';
 const score=([,o])=>{
  const x=shot.x-o.x,z=shot.z-o.z;
  const delta=Math.atan2(x,z)-shot.yaw*rad;
  return 1-Math.cos(delta)
 };
 return [...(people.length?people:entries)].sort((a,b)=>score(a)-score(b))[0]?.[0]
}
export function shotPresets({ratio=()=>16/9,scene,namedItems,timeline,apply,toast}){
 const popup=$('shotMenu'),memory=new WeakMap();
 function close(){popup.hidden=true;popup.replaceChildren()}
 function panel(host,index){
  const d=scene(),s=d.shots[index];
  const poses=namedItems(index===d.at?timeline.time:shotStart(d,index));
  const entries=Object.entries(poses).filter(([,o])=>!o.hide&&o.kind!=='lamp');
  const people=entries.filter(([,o])=>isActor(o));
  const label=document.createElement('label');label.className='presetHeading';label.textContent='机位预设';
  const lead=document.createElement('select');lead.setAttribute('aria-label','拍摄主体');
  if(people.length>1)lead.add(new Option(people.length===2?'双人同框':'所有人物','group'));
  for(const [id,o] of entries)lead.add(new Option(o.name,id));
  if(!entries.length)lead.add(new Option('无可见主体',''));
  const saved=memory.get(s);
  if(entries.length)lead.value=[...lead.options].some(a=>a.value===saved)?saved:guess(s,entries,people);
  lead.disabled=!entries.length;
  label.append(lead);host.append(label);
  const buttons=document.createElement('div');buttons.className='presetButtons';host.append(buttons);
  const option=document.createElement('label');option.className='shoulderChoice';option.textContent='前景人物';
  const other=document.createElement('select');other.setAttribute('aria-label','过肩前景人物');
  option.append(other);host.append(option);
  function update(){
   const id=lead.value;
   const partner=people.filter(([key])=>key!==id);
   other.replaceChildren();
   for(const [key,o] of partner)other.add(new Option(o.name,key));
   const ots=people.length>1;
   option.hidden=!ots||!poses[id]||!isActor(poses[id])||partner.length<2;
   buttons.replaceChildren();
   quickSizes.forEach((text,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.size=i;b.textContent=text;
    b.disabled=!entries.length||i===5&&!ots;
    const autoPair=i===5&&ots&&(!poses[id]||!isActor(poses[id]));
    b.dataset.active=String(s.name.endsWith(text)&&s.name.startsWith(id==='group'?(people.length===2?'双人':'群像'):poses[id]?.name.slice(0,22)));
    b.title=i===5?(autoPair?'越过'+people[1][1].name+'拍摄'+people[0][1].name:ots?'越过前景人物的肩膀拍摄所选主体':'至少需要两名可见人物'):'重新构图 · '+[24,35,50,65,85][i]+' mm';
    b.onclick=()=>{
     if(scene()!==d||d.shots[index]!==s||timeline.selection.locked){close();return}
     const groupOTS=autoPair;
     const subjects=groupOTS?[people[0][1]]:id==='group'?people.map(([,o])=>o):[poses[id]];
     let next;
     try{next=quickCompose(cameraAt(d,index===d.at?timeline.time:shotStart(d,index),index),subjects,i,groupOTS?people[1][1]:poses[other.value],d.location,undefined,ratio())}
     catch(e){toast(e.message);return}
     close();memory.set(s,groupOTS?people[0][0]:id);apply(index,next)
    };
    buttons.append(b)
   })
  }
  lead.onchange=()=>{memory.set(s,lead.value);update()};
  update()
 }
 function open(e,index){
  e.preventDefault();close();
  if(timeline.selection.locked)return toast('请按 Esc 退出人物调度后修改机位');
  const s=scene().shots[index];
  popup.innerHTML='<div class="shotMenuTitle">'+icon('cam')+'CAM '+String(index+1).padStart(2,'0')+' · '+s.name+'<div class="spacer"></div><small>'+s.sec+' 秒</small></div>';
  panel(popup,index);popup.hidden=false;
  const pos=e.currentTarget.getBoundingClientRect(),x=e.clientX||pos.left,y=e.clientY||pos.top;
  popup.style.left=Math.max(8,Math.min(x,innerWidth-popup.offsetWidth-8))+'px';
  popup.style.top=Math.max(8,Math.min(Math.min(y,pos.top)-popup.offsetHeight-8,innerHeight-popup.offsetHeight-8))+'px';
 }
 document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{
  if(popup.hidden)return;
  if(e.code==='Escape'){e.preventDefault();e.stopPropagation();close()}
  else if(popup.contains(e.target))e.stopPropagation();
  else close()
 },true);
 for(const event of ['resize','blur'])window.addEventListener(event,close);
 $('railScroll').addEventListener('scroll',close);
 return {panel,open,close,aim:(shot,id)=>memory.set(shot,id)}
}
