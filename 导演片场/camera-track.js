import {shotStart,round,clamp,sample} from './motion.js';
import {cameraAt,changeFollow,editCamera,insertFrame,lastTime,localTime,moveEnd,motionLabel,movements,removeFrames,speeds} from './camera-motion.js';
import {pointAt} from './project.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),pct=(t,n)=>100*t/n+'%';
const keyX=(t,n)=>'clamp(8px,'+pct(t,n)+',calc(100% - 8px))';
const label=i=>'CAM '+String(i+1).padStart(2,'0');
export function cameraTrack({get,displayName,time,span,choose,selection,change,snapshot,commit,jump,seek,play,finish,toast,view}){
 const lane=$('camLane'),tools=$('camTools'),menu=$('camMenu');
 const current=()=>get().shots[get().at],local=()=>localTime(get(),time());
 let picked=[],drag=null,amount=.6,angle=15;
 const close=()=>{menu.hidden=true;menu.replaceChildren()};
 function focus(i,u){
  if(selection.locked)return;
  if(get().sel!=='cam')choose('cam');
  seek(round(shotStart(get(),i)+u))
 }
 function paint(){
  const d=get(),on=d.sel==='cam',s=current(),u=local();
  if(!on)picked=[];
  else picked=(s.frames||[]).filter(f=>picked.includes(f));
  tools.classList.toggle('selected',on);
  for(const cell of lane.children){
   const active=on&&+cell.dataset.shot===d.at;
   cell.classList.toggle('activeCam',active);
   for(const el of cell.querySelectorAll('.camKey')){
    el.classList.toggle('now',active&&el.frame.time===u);
    el.classList.toggle('chosenCam',active&&picked.includes(el.frame))
   }
   const band=cell.querySelector('.camPick');
   band.hidden=!active||picked.length<2;
   if(!band.hidden){band.style.left=pct(picked[0].time,s.sec);band.style.width=pct(picked.at(-1).time-picked[0].time,s.sec)}
  }
  if(on)$('keyTip').textContent=picked.length>1?'已选 '+picked.length+' 帧 · 右键选运镜':s.frames?'调整机位自动记帧 · 右键选运镜':'K 记录机位 · 右键选运镜'
 }
 function toggle(){
  const s=current(),u=local(),k=s.frames?.find(f=>f.time===u);
  picked=[];
  change(()=>{if(k)removeFrames(s,[k],u);else picked=[insertFrame(s,u)]})
 }
 function step(next){
  const d=get(),times=d.shots.flatMap((s,i)=>(s.frames||[]).map(f=>round(shotStart(d,i)+f.time)));
  picked=[];seek(next?times.find(t=>t>time())??shotStart(d,d.shots.length):times.findLast(t=>t<time())??0)
 }
 function sync(cell,s){
  for(const el of cell.querySelectorAll('.camKey')){
   el.style.left=keyX(el.frame.time,s.sec);el.title=el.frame.time.toFixed(2)+' 秒 · 拖动改时间'
  }
  for(const bar of cell.querySelectorAll('.camBand')){
   bar.style.left=pct(bar.a.time,s.sec);bar.style.width=pct(bar.b.time-bar.a.time,s.sec)
  }
 }
 function layout(){
  close();lane.replaceChildren();
  const d=get();
  d.shots.forEach((s,i)=>{
   const cell=document.createElement('div');cell.className='camCell';cell.dataset.shot=i;
   cell.style.left=pct(shotStart(d,i),span());cell.style.width=pct(s.sec,span());
   cell.title=label(i)+' · 单击定位，双击加帧，右键设置运镜';
   const follow=s.follow?'跟拍 '+displayName(s.follow):'';
   cell.innerHTML='<span class="camPick" hidden></span>';
   if(!s.frames||s.frames.length<2){
    const t=document.createElement('span');t.className='camHint'+(follow?' following':'');t.textContent=follow||(s.frames?'已记帧':'右键添加运镜');cell.append(t)
   }
   for(const [j,f] of (s.frames||[]).entries()){
    const next=s.frames[j+1];
    if(next){
     const bar=document.createElement('span');bar.className='camBand';bar.a=f;bar.b=next;
     const move=motionLabel(f,next);bar.textContent=follow?follow+' · '+move:move+' · '+speeds[f.ease];cell.append(bar)
    }
    const b=document.createElement('button');b.className='camKey';b.frame=f;
    b.setAttribute('aria-label',label(i)+' 关键帧 '+f.time+' 秒');
    b.onclick=e=>{if(!e.detail&&!selection.locked){picked=[f];focus(i,f.time)}};cell.append(b)
   }
   sync(cell,s);lane.append(cell);
   const at=e=>{const r=cell.getBoundingClientRect();return clamp(round((e.clientX-r.left)/r.width*s.sec),0,lastTime(s))};
   cell.onpointerdown=e=>{
    if(e.button||drag)return;
    if(selection.locked)return toast('按 Esc 退出人物调度后编辑运镜');
    e.preventDefault();close();
    const f=e.target.frame,r=cell.getBoundingClientRect(),u=f?.time??at(e);
    if(f&&e.shiftKey&&picked.length&&s.frames.includes(picked[0])){
     const t=picked[0].time;
     picked=s.frames.filter(k=>k.time>=Math.min(t,u)&&k.time<=Math.max(t,u));focus(i,u);return
    }
    picked=f?[f]:[];focus(i,u);
    const j=f?s.frames.indexOf(f):-1;
    drag={cell,s,i,f,r,x:e.clientX,u,before:snapshot(),min:round((s.frames?.[j-1]?.time??-.01)+.01),max:round((s.frames?.[j+1]?.time??s.sec)-.01)};
    cell.setPointerCapture(e.pointerId)
   };
   cell.ondblclick=e=>{if(!selection.locked&&e.target===cell&&!s.frames?.some(f=>f.time===local()))toggle()};
   cell.oncontextmenu=e=>{
    e.preventDefault();
    if(selection.locked)return toast('按 Esc 退出人物调度后编辑运镜');
    const f=e.target.frame,u=f?.time??at(e);
    if(i!==get().at||picked.length<2||u<picked[0].time-.1||u>picked.at(-1).time+.1)picked=f?[f]:[];
    focus(i,u);open(e.clientX,cell.getBoundingClientRect().top)
   }
  });
  paint()
 }
 lane.onpointermove=e=>{
  if(!drag)return;
  const {s,cell,i,f,r,x,u,min,max}=drag;
  if(!drag.moved&&Math.abs(e.clientX-x)<3)return;
  drag.moved=true;
  if(f){
   f.time=round(clamp(u+(e.clientX-x)/r.width*s.sec,min,max));
   sync(cell,s);jump(round(shotStart(get(),i)+f.time),true)
  }else{
   const a=clamp(Math.min(x,e.clientX)-r.left,0,r.width),b=clamp(Math.max(x,e.clientX)-r.left,0,r.width);
   const box=drag.box??=document.createElement('div');box.className='marquee';if(!box.isConnected)cell.append(box);
   box.style.left=a+'px';box.style.width=(b-a)+'px';
   picked=[...cell.querySelectorAll('.camKey')].filter(k=>k.offsetLeft>=a-7&&k.offsetLeft<=b+7).map(k=>k.frame);paint()
  }
 };
 lane.onlostpointercapture=()=>{
  if(!drag)return;
  const {box,f,moved,before}=drag;drag=null;box?.remove();
  if(f&&moved){commit(before);finish(true)}
 };
 function open(x,y){
  const d=get(),s=current(),i=d.at,u=local(),list=s.frames||[],end=lastTime(s);
  const after=list.length>1&&u>list.at(-1).time;
  const j=after?list.length-1:Math.max(0,Math.min(list.length-2,list.findLastIndex(f=>f.time<=u)));
  const many=picked.length>2;
  const a=picked.length===2?picked[0]:list[j],b=picked.length===2?picked[1]:list[j+1];
  const from=a&&a.time<end?a.time:0,to=b?.time??end;
  const spanLabel=many?'请框选相邻两帧':from.toFixed(2)+' – '+to.toFixed(2)+' 秒';
  menu.innerHTML='<div class="camTitle">'+icon('cam')+label(i)+' · 运镜<span>'+spanLabel+'</span></div>'+
   '<div class="camMoves"></div><div class="camParams"><label>距离 <input id="travelM" type="number" step=".1" min=".01" max="30" value="'+amount+'"> 米</label><label>摇角 <input id="panDeg" type="number" min="1" max="179" value="'+angle+'"> °</label></div>'+
   '<div class="camSpeed"></div><p>模板从起点生成终点，保留起点焦距。</p>'+
   '<div class="camFollow"><span>整镜跟拍</span><select aria-label="跟拍人物" id="followWho"></select></div>'+
   '<div class="camActions"></div>';
  const add=(selector,text,action,disabled=false)=>{
   const btn=document.createElement('button');btn.textContent=text;btn.disabled=disabled;
   btn.onclick=()=>{close();action()};menu.querySelector(selector).append(btn);return btn
  };
  const distance=$('travelM'),degrees=$('panDeg');
  const run=(type,ease)=>{
   amount=clamp(+distance.value||.6,.01,30);angle=clamp(+degrees.value||15,1,179);
   const goal=type?moveEnd(a||s,type,type.startsWith('pan')?angle:amount):null;
   if(goal&&(Math.abs(goal.x)>100||Math.abs(goal.z)>100||goal.y<0||goal.y>25))return toast('机位超出范围，请减小距离或调整高度');
   change(()=>{
    const start=insertFrame(s,from),dest=insertFrame(s,to);
    if(goal)Object.assign(dest,goal);
    start.ease=ease|| (start.ease==='hold'?'smooth':start.ease);
    picked=[start,dest]
   });
   seek(round(shotStart(d,i)+to))
  };
  for(const [id,name] of Object.entries(movements))add('.camMoves',name,()=>run(id),many).dataset.move=id;
  for(const [id,name] of Object.entries(speeds)){
   const button=add('.camSpeed',name,()=>run(null,id),many||!b);button.classList.toggle('on',!!b&&a.ease===id)
  }
  const who=$('followWho');who.add(new Option('关闭跟拍',''));
  for(const [key,o] of Object.entries(d.items))if(['a','b'].includes(o.kind)&&(!o.hide||key===s.follow))who.add(new Option(displayName(key),key));
  who.value=s.follow||'';
  who.onchange=()=>{
   const id=who.value;close();
   change(()=>{
    changeFollow(d,i,time(),id);
    if(id&&!s.frames){
     const p=sample(d.items[id],time());
     editCamera(d,time(),c=>{pointAt(c,p.x,p.y+(1.36-.4*(p.seated||0))*d.items[id].size,p.z);c.tilt=clamp(c.tilt,-89,89)})
    }
   });
   toast(id?'跟拍 '+displayName(id)+' · '+(s.frames?'保留原运镜构图':'已对准人物'):'已关闭跟拍')
  };
  const targets=picked.length?picked:list.filter(f=>f.time===u);
  add('.camActions',targets.length?'删除选帧':'加关键帧',()=>{
   if(!targets.length)return toggle();
   change(()=>{removeFrames(s,targets,u);picked=[]})
  });
  add('.camActions','试播',()=>{seek(round(shotStart(d,i)+from));play(round(shotStart(d,i)+to))},many);
  add('.camActions','固定机位',()=>change(()=>{
   const pose=cameraAt(d,time());delete pose.frames;delete pose.follow;delete s.frames;delete s.follow;Object.assign(s,pose);picked=[]
  }),!s.frames&&!s.follow).title='清除本镜运镜与跟拍，保留当前画面';
  menu.hidden=false;
  menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,x))+'px';
  menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,y-menu.offsetHeight-6))+'px'
 }
 tools.onclick=()=>{
  if(selection.locked)return toast('按 Esc 退出人物调度后编辑运镜');
  const r=tools.getBoundingClientRect();focus(get().at,local());open(r.right,r.top)
 };
 function path(svg){
  const d=get(),s=current();if(!s.frames&&!s.follow)return;
  const start=shotStart(d),points=[];
  for(let n=0;n<=40;n++){
   const p=cameraAt(d,start+lastTime(s)*n/40),[x,y,z]=view.project(p.x,p.y,p.z);
   if(Math.abs(z)<=1)points.push(x+','+y)
  }
  svg.innerHTML='<polyline points="'+points.join(' ')+'" fill="none" stroke="#8fc4ff" stroke-width="2" stroke-dasharray="5 4"/>';
  for(const f of s.frames||[]){
   const p=cameraAt(d,start+f.time),[x,y,z]=view.project(p.x,p.y,p.z);
   if(Math.abs(z)>1||f.time===local())continue;
   const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
   for(const [k,v] of Object.entries({cx:x,cy:y,r:4,fill:'#8fc4ff'}))dot.setAttribute(k,v);
   dot.onpointerdown=e=>{e.preventDefault();picked=[f];focus(d.at,f.time)};svg.append(dot)
  }
 }
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{
  if(!menu.hidden){
   if(e.code==='Escape'){close();e.preventDefault()}
   if(!e.ctrlKey&&!e.metaKey)e.stopPropagation();else close()
  }else if(get().sel==='cam'&&picked.length&&!drag&&!document.querySelector('dialog[open]')&&!e.target.matches('input,select')){
   if(e.code==='Escape'){picked=[];paint()}
   if(e.code==='Delete'&&!document.body.classList.contains('running')&&picked.every(f=>current().frames?.includes(f))){
    e.preventDefault();change(()=>{removeFrames(current(),picked,local());picked=[]})
   }
  }
 },true);
 window.addEventListener('resize',close);window.addEventListener('blur',close);
 return {layout,paint,toggle,step,path,close,clear(){picked=[]},get dragging(){return !!drag}}
}
