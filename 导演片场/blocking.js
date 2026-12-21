import {cameraTrack} from './camera-track.js';
import {localTime} from './camera-motion.js';
import {createKeyTools} from './key-tools.js';
import {isProp,itemPose,movesAtTime,names,route,moving,end,sample,putKey,removeKeys,animated,clamp,round,shotAt,shotStart,distance} from './motion.js';
import {icon} from './icons.js';
import {stateLabel} from './prop-controls.js';
import {stateAt} from './prop-state.js';
const $=id=>document.getElementById(id);
const actor=o=>['a','b'].includes(o?.kind);
const trackable=o=>actor(o)||isProp(o);
const tint=o=>isProp(o)?'#72d7ba':o.kind==='a'?'#f4ac88':'#f59aab';
const pct=(t,n)=>100*t/n+'%';
export function createTimeline({get,displayName,choose,change,commit,snapshot,draw,finish,toast,view,dragTarget}){
 const rail=$('railScroll'),tracks=$('lanes'),ruler=$('ruler');
 const selected=()=>get().items[get().sel],keys=()=>selected()?.keys||[];
 const duration=()=>shotStart(get(),get().shots.length);
 let time=shotStart(get()),span=duration(),cue=null,playing=false,raf,until,drag,scene=get();
 let scrollZoom=1;
 const selection=createKeyTools({get,displayName,choose,change,seek,play,time:()=>time,span:()=>span,toast,releaseCue:()=>{cue=null}});
 const cam=cameraTrack({get,displayName,time:()=>time,span:()=>span,choose,selection,change,snapshot,commit,jump,seek,play,finish,toast,view});
 function validCue(){return cue&&selected()?.moves?.includes(cue)?cue:null}
 function atKey(){return keys().find(k=>k.time===time)}
 function propTimes(){return [...keys(),...selected()?.states||[]].map(k=>k.time).sort((a,b)=>a-b)}
 function updateButtons(){
  const o=selected(),isCam=get().sel==='cam',on=isCam?get().shots[get().at].frames?.some(f=>f.time===localTime(get(),time)):!!atKey();

  $('toggleKey').disabled=!isCam&&!trackable(o);$('toggleKey').classList.toggle('on',on);
  $('toggleKey').innerHTML=icon(on?'diamond':'key')+(on?'删关键帧':'加关键帧');
  $('toggleKey').title=(on?'移除':'记录')+'当前时间的位置与朝向 · K';
  const times=isCam?get().shots.flatMap((s,i)=>(s.frames||[]).map(f=>round(shotStart(get(),i)+f.time))):propTimes();
  $('prevKey').disabled=!times.some(t=>t<time);
  $('nextKey').disabled=!times.some(t=>t>time)
 }
 function cursor(follow=false){
  const d=get(),needle=$('timeNeedle');
  const x=ruler.offsetLeft+clamp(time/span,0,1)*Math.max(1,ruler.clientWidth-2);
  needle.style.left=x+'px';
  if(follow&&!document.body.classList.contains('folded')){
   if(x<rail.scrollLeft+ruler.offsetLeft)rail.scrollLeft=Math.max(0,x-ruler.offsetLeft-50);
   else if(x>rail.scrollLeft+rail.clientWidth-4)rail.scrollLeft=x-rail.clientWidth+60
  }
  if(document.activeElement!==$('positionTime'))$('positionTime').value=time.toFixed(2);
  ruler.setAttribute('aria-valuenow',time);
  [...$('clips').children].forEach((b,i)=>b.classList.toggle('current',i===d.at));
  for(const row of tracks.children){
   const on=row.dataset.id===d.sel;
   if(row.classList.contains('propLane'))row.hidden=!on&&!animated(d.items[row.dataset.id]);
   row.classList.toggle('active',on);row.firstChild.classList.toggle('selected',on);
   for(const b of row.querySelectorAll('.keyDot'))b.classList.toggle('currentKey',on&&+b.dataset.time===time);
   for(const b of row.querySelectorAll('.actionBlock'))b.classList.toggle('chosen',on&&b.cue===cue)
  }
  if(!playing){
   $('timeline').classList.toggle('hasProp',!!tracks.querySelector('.propLane:not([hidden])'));
   for(const b of $('propStrip').children)b.classList.toggle('activeProp',b.dataset.prop===d.sel);
   updateButtons();selection.paint();cam.paint()
  }
 }
 function setTime(t){
  time=round(clamp(t,0,span));get().at=shotAt(get(),time)
 }
 function jump(t,fast=false){
  const old=get().at;
  setTime(t);cursor(!drag);draw(fast,old!==get().at)
 }
 function stop(redraw=true){
  if(!playing)return;
  playing=false;cancelAnimationFrame(raf);$('runScene').innerHTML=icon('play');
  document.body.classList.remove('running');
  if(redraw){jump(time);finish(false)}
 }
 function play(limit=duration()){
  if(playing){stop();return}
  until=limit;
  if(time>=until)jump(0);
  playing=true;$('runScene').innerHTML=icon('pause');document.body.classList.add('running');
  const start=performance.now()-time*1000;
  function tick(now){
   if(!playing)return;
   const t=Math.min((now-start)/1000,until);
   if(t>=until){setTime(until);stop();return}
   if(t-time>=.049)jump(t,true);
   raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
 }
 function seek(t){
  stop(false);cue=null;jump(t);finish(false)
 }
 function normalize(){
  const d=get();
  if(scene!==d){selection.exit();scene=d;cue=null;time=shotStart(d);rail.scrollLeft=0;scrollZoom=1}
  if(shotAt(d,time)!==d.at)time=shotStart(d);
  span=Math.max(duration(),...Object.values(d.items).map(o=>Math.max(o.states?.at(-1)?.time||0,o.keys?.at(-1)?.time||0,o.moves?.length?end(o.moves.at(-1)):0)));
  time=Math.min(span,time);cue=validCue()
 }
 function restoreTime(t){
  scene=get();cue=null;selection.reset();
  time=shotAt(scene,t)===scene.at?t:shotStart(scene)
 }
 function layout(){
  const d=get(),total=duration();
  $('positionTime').max=span;
  $('totals').textContent='/ '+total.toFixed(2)+' s';
  $('shotCount').textContent=d.shots.length+' 镜'+(span>total?' · 有超时':'');
  $('shotCount').title=span>total?'超出本场时长的动作和关键帧仍保留。延长镜头即可播放。':'时间标尺 · 秒';
  ruler.setAttribute('aria-valuemax',span);
  const minWidth=Math.min(12000,Math.max(rail.clientWidth,Math.min(110*span/Math.min(...d.shots.map(c=>c.sec)),span*145)+ruler.offsetLeft));
  $('timeline').style.width=Math.round(minWidth*scrollZoom)+'px';
  const step=[.1,.2,.5,1,2,5,10,15,30,60,120].find(v=>v*ruler.clientWidth/span>51)||120;
  ruler.replaceChildren();
  for(let j=0;j*step/4<span;j++){
   const n=j*step/4,el=document.createElement('span');
   el.style.left=pct(n,span);if(j%4)el.className='minor';else el.textContent=round(n)+'s';
   ruler.append(el)
  }
  $('clips').style.paddingRight=pct(span-total,span);
  selection.close();cam.layout();tracks.replaceChildren();
  const strip=$('propStrip');strip.replaceChildren();
  for(const [id,o] of Object.entries(d.items)){
   if(!isProp(o))continue;
   const chip=document.createElement('button');chip.dataset.prop=id;
   chip.textContent=displayName(id);chip.title='选择'+displayName(id)+' · K 记帧，点轨道名锁定调度';
   chip.classList.toggle('hasKeys',animated(o)||!!o.states);
   chip.classList.toggle('dimProp',!!o.hide);
   chip.onclick=()=>choose(id);strip.append(chip)
  }
  const entries=Object.entries(d.items).filter(([,o])=>trackable(o));
  entries.sort((a,b)=>Number(isProp(a[1]))-Number(isProp(b[1])));
  for(const [id,o] of entries){
   const row=document.createElement('div');row.className='trackRow perform'+(isProp(o)?' propLane':'');row.dataset.id=id;
   row.style.setProperty('--ink',tint(o));
   row.innerHTML='<button class="trackName"><i class="dot" style="background:var(--ink)"></i>'+displayName(id)+(o.hide?icon('off'):'')+'</button><div class="lane"></div>';
   const lane=row.lastChild;
   row.firstChild.title='仅调度 '+displayName(id)+' · Esc 退出';
   row.firstChild.onclick=()=>selection.selectTrack(id);
   if(total<span)lane.style.background='linear-gradient(to right,#282a31 '+pct(total,span)+',#454046 '+pct(total,span)+')';
   for(let i=1;i<d.shots.length;i++)lane.insertAdjacentHTML('beforeend','<em style="left:'+pct(shotStart(d,i),span)+'"></em>');
   if(!animated(o)&&!o.states)lane.insertAdjacentHTML('beforeend','<span class="empty">'+(isProp(o)?'K 记帧 · 点轨道名锁定道具':'点击定位，再拖动人物')+'</span>');
   for(const k of o.states||[]){
    const b=document.createElement('button');b.className='stateFlag';
    b.style.left='clamp(0px,'+pct(k.time,span)+',calc(100% - 38px))';
    b.textContent=stateLabel(stateAt(o,k.time))||'状态';
    b.title=displayName(id)+' · '+k.time+' 秒 · '+b.textContent;
    b.onclick=()=>{selection.exit();choose(id);seek(k.time)};lane.append(b)
   }
   for(const c of o.moves||[]){
    const b=document.createElement('button');b.className='actionBlock';b.cue=c;
    b.innerHTML=names[c.kind]+'<i title="拖动调整时长"></i>';
    b.title=names[c.kind]+' · '+c.start+' – '+end(c)+' 秒';
    b.style.left=pct(c.start,span);b.style.width=pct(c.duration,span);
    b.onpointerdown=e=>begin(e,id,c,b,e.target===b?'shift':'stretch');
    b.onclick=e=>{if(!e.detail){choose(id);cue=c;jump(c.start);finish(false)}};
    lane.append(b)
   }
   for(const k of o.keys||[]){
    const b=document.createElement('button');b.className='keyDot';b.style.left='clamp(8px,'+pct(k.time,span)+',calc(100% - 8px))';
    b.frameKey=k;b.dataset.time=k.time;b.title=displayName(id)+' · '+k.time+' 秒 · 拖动改时间';
    b.onpointerdown=e=>{if(e.button===0&&!selection.selectKey(e,id,k))begin(e,id,k,b,'key')};
    b.onclick=e=>{if(!e.detail){selection.selectTrack(id);seek(k.time)}};lane.append(b)
   }
   selection.decorate(lane,id,o);
   tracks.append(row)
  }
  cursor(true)
 }
 function revealTrack(id){
  const row=[...tracks.children].find(r=>r.dataset.id===id);
  if(!row||row.hidden)return;
  const a=row.getBoundingClientRect(),r=rail.getBoundingClientRect();
  if(a.bottom>r.bottom)rail.scrollTop+=a.bottom-r.bottom+3;
  else if(a.top<r.top+ruler.clientHeight)rail.scrollTop-=r.top+ruler.clientHeight-a.top
 }
 function limits(c){
  const list=selected().moves,i=list.indexOf(c);
  let min=i?end(list[i-1]):0,max=list[i+1]?.start??Math.max(duration(),end(c));
  keys().forEach((k,j)=>{
   if(!k.action)return;
   if(keys()[j+1].time<=c.start)min=Math.max(min,keys()[j+1].time);
   if(k.time>=end(c))max=Math.min(max,k.time)
  });
  return [min,max]
 }
 function begin(e,id,obj,el,mode){
  if(e.button||drag)return;
  e.preventDefault();stop(false);
  if(id&&mode!=='key'&&selection.locked)selection.selectTrack(id);
  const old=get().sel;
  if(id&&old!==id)choose(id);
  cue=mode==='shift'||mode==='stretch'?obj:null;
  const before=snapshot();
  const r=ruler.getBoundingClientRect(),t=clamp((e.clientX-r.left)/r.width*span,0,span);
  let min=0,max=span;
  if(cue)[min,max]=limits(cue);
  if(mode==='key'){
   const a=keys(),i=a.indexOf(obj);
   if(i)min=round(a[i-1].time+.01);
   if(i+1<a.length)max=round(a[i+1].time-.01);
   for(const c of selected().moves||[]){
    if(obj.action&&end(c)<=obj.time)min=Math.max(min,end(c));
    if(a[i-1]?.action&&c.start>=obj.time)max=Math.min(max,c.start)
   }
  }
  drag={mode,obj,el,before,min,max,x:e.clientX,orig:{...obj},scale:span/r.width};
  rail.setPointerCapture(e.pointerId);
  jump(mode==='scrub'?t:mode==='key'?obj.time:mode==='shift'?obj.start:end(obj),true)
 }
 rail.onpointermove=e=>{
  if(!drag)return;
  const {mode,obj,el,min,max,x,orig,scale}=drag,delta=(e.clientX-x)*scale;
  if(mode==='scrub'){
   const r=ruler.getBoundingClientRect();jump((e.clientX-r.left)*scale,true);return
  }
  if(Math.abs(e.clientX-x)<2&&!drag.dirty)return;
  drag.dirty=true;
  if(mode==='key'){
   obj.time=round(clamp(orig.time+delta,min,max));el.style.left=`clamp(8px,${pct(obj.time,span)},calc(100% - 8px))`;el.dataset.time=obj.time;selection.syncBands(el.parentElement);jump(obj.time,true)
  }else if(mode==='stretch'){
   obj.duration=round(clamp(orig.duration+delta,.1,max-obj.start));el.style.width=pct(obj.duration,span);jump(end(obj),true)
  }else{
   obj.start=round(clamp(orig.start+delta,min,max-obj.duration));el.style.left=pct(obj.start,span);jump(obj.start,true)
  }
 };
 rail.onlostpointercapture=()=>{
  if(!drag)return;
  const {before,dirty}=drag;drag=null;
  if(dirty)commit(before);
  jump(time);finish(!!dirty)
 };
 ruler.onpointerdown=e=>{cam.clear();begin(e,null,null,ruler,'scrub')};
 ruler.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(time+(e.key==='ArrowLeft'?-.1:.1))}};
 rail.onwheel=e=>{
  if(!e.ctrlKey)return;e.preventDefault();scrollZoom=clamp(scrollZoom*(e.deltaY>0?.8:1.25),1,6);layout()
 };
 $('positionTime').onchange=e=>{const n=e.target.valueAsNumber;e.target.blur();seek(Number.isFinite(n)?n:time)};
 $('positionTime').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 $('runScene').onclick=()=>play();$('rewind').onclick=()=>seek(0);$('toEnd').onclick=()=>seek(duration());
 $('foldTime').onclick=()=>{document.body.classList.toggle('folded');if(!document.body.classList.contains('folded'))layout()};
 $('prevKey').onclick=()=>get().sel==='cam'?cam.step(false):seek(propTimes().filter(t=>t<time).at(-1)??0);
 $('nextKey').onclick=()=>get().sel==='cam'?cam.step(true):seek(propTimes().find(t=>t>time)??duration());
 function toggle(){
  if(get().sel==='cam')return cam.toggle();
  if(!trackable(selected()))return;
  stop(false);cue=null;
  const o=selected(),key=atKey();
  if(!key&&keys().length>=512)return toast('每条轨道最多 512 个关键帧');
  change(()=>{
   if(key)removeKeys(o,[key])
   else putKey(o,time,itemPose(get().items,get().sel,time))
  });if(isProp(o))revealTrack(get().sel)
 }
 $('toggleKey').onclick=toggle;
 function inspector(root){
  const c=validCue(),o=selected();
  if(!c)return;
  const [min,max]=limits(c),a=sample(o,c.start),goal=keys().find(k=>k.time===end(c))||c;
  const field=(title,k,n,low,high)=>'<label class="field"><i>'+title+'</i><input aria-label="'+title+'" data-motion="'+k+'" type="number" step=".1" min="'+low+'" max="'+high+'" value="'+round(n)+'"></label>';
  root.innerHTML='<div class="cueHead">'+names[c.kind]+'<div class="spacer"></div><button id="testMove">'+icon('play')+'试播</button><button id="dropMove" title="删除动作">'+icon('remove')+'</button><button id="endEdit" title="返回人物属性">'+icon('close')+'</button></div>'+
    '<div class="line">'+field('开始 / 秒','start',c.start,min,round(max-c.duration))+field('时长 / 秒','duration',c.duration,.1,round(max-c.start))+'</div>'+
    (moving(c.kind)?'<div class="line">'+field('终点 X','x',goal.x,-100,100)+field('终点 Z','z',goal.z,-100,100)+'</div><div class="line">'+field('米/秒','speed',distance(a,c)/c.duration,.01,3000)+'<button id="bend">'+(c.via?'移除途经点':'＋ 途经点')+'</button></div>':
     c.kind==='turn'?'<div class="line">'+field('转角 °','angle',c.angle,-360,360)+'</div>':'');
  for(const el of root.querySelectorAll('input'))el.onchange=()=>{
   const k=el.dataset.motion;
   if(!Number.isFinite(el.valueAsNumber))return inspector(root);
   const v=round(clamp(el.valueAsNumber,+el.min,+el.max));
   change(()=>{
    if(k==='speed')c.duration=round(clamp(distance(a,c)/v,.1,max-c.start));
    else if(k==='x'||k==='z')goal[k]=v;
    else c[k]=v;
    setTime(k==='start'?c.start:end(c))
   })
  };
  $('testMove').onclick=()=>{stop(false);jump(c.start);play(end(c))};
  $('endEdit').onclick=()=>{cue=null;cursor();finish(false)};
  $('dropMove').onclick=()=>change(()=>{
   o.moves.splice(o.moves.indexOf(c),1);if(!o.moves.length)delete o.moves;cue=null
  });
  if($('bend'))$('bend').onclick=()=>change(()=>{
   if(c.via)delete c.via;
   else c.via={x:round((a.x+c.x)/2),z:round((a.z+c.z)/2)};
   setTime(c.start)
  })
 }
 // Project ground-space paths with the active camera, so orbit and top view
 // share the very same targets. The overlay never goes into the monitor.
 const svg=$('paths');
 let handle=null;
 function path(show){
  svg.replaceChildren();
  const o=selected();
  if(show&&!playing&&get().sel==='cam')return cam.path(svg);
  if(!show||!trackable(o)||o.hide||!animated(o)||playing)return;
  const c=validCue();
  const project=p=>view.project(p.x,p.y+.055,p.z);
  const feet=project(sample(o,time));
  const points=isProp(o)
   ?[...(o.keys[0].time?[o]:[]),...o.keys].map(project)
   :route(o).map(p=>project({...p,y:o.y}));
  const line=points.filter(p=>Math.abs(p[2])<=1).map(p=>p.slice(0,2).join(',')).join(' ');
  svg.innerHTML='<polyline points="'+line+'" fill="none" stroke="#202127" stroke-width="4" opacity=".65"/><polyline points="'+line+'" fill="none" stroke="'+(isProp(o)?tint(o):'#ffda77')+'" stroke-width="2" stroke-dasharray="6 4"/>';
  function pin(target,y,fill,r,title,poseKey=false){
   const [x,z,depth]=project({...target,y});if(Math.abs(depth)>1)return;
   const el=document.createElementNS('http://www.w3.org/2000/svg','circle');
   for(const [key,value] of Object.entries({cx:x,cy:z,fill,r}))el.setAttribute(key,value);
   // A held pose can sit on an earlier key. Give the performer the same
   // hit priority here as on the canvas, including the gap between shoes.
   const atFeet=poseKey&&Math.hypot(x-feet[0],z-feet[1])<=12;
   el.innerHTML='<title>'+(atFeet?'拖动'+displayName(get().sel)+' · 当前 '+time.toFixed(2)+' 秒':title)+'</title>';svg.append(el);
   el.onpointerdown=e=>{
    if(e.button||handle)return;
    e.preventDefault();e.stopPropagation();
    if(poseKey&&(atFeet||view.pick(e,get().sel)===get().sel))return dragTarget(e,get().sel);
    svg.setPointerCapture(e.pointerId);
    handle={target,y,before:snapshot(),point:view.point(e,y+.055),base:{...target}};
    if(target.time!==undefined){cue=null;jump(target.time)}
   }
  }
  for(const k of o.keys||[])pin(k,k.y,k.time===time?'#ffdc79':tint(o),5,'关键帧 · '+k.time+' 秒',true);
  if(c&&moving(c.kind)){
   const a=sample(o,c.start);
   if(c.via)pin(c.via,a.y,'#ffb46b',7,'拖动途经点');
   pin(keys().find(k=>k.time===end(c))||c,a.y,'#ffda77',8,'拖动终点')
  }
 }
 svg.onpointermove=e=>{
  if(!handle)return;
  const {y,target,base,point}=handle,p=view.point(e,y+.055);
  if(!p||!point)return;
  target.x=round(clamp(base.x+p.x-point.x,-100,100));target.z=round(clamp(base.z+p.z-point.z,-100,100));
  draw(true,false)
 };
 svg.onlostpointercapture=()=>{
  if(!handle)return;
  const {before}=handle;handle=null;commit(before);finish(true)
 };
 function editingProp(o){
  return isProp(o)&&(animated(o)||selection.locked===get().sel||get().sel==='letter'&&movesAtTime(get().items,'letter'))
 }
 function editPose(o){
  if(isProp(o)&&!editingProp(o))return o;
  if(time===0&&!atKey()&&!isProp(o))return o;
  if(!atKey()&&keys().length>=512){toast('每条轨道最多 512 个关键帧');return {...o}}
  const pose=itemPose(get().items,get().sel,time);
  if((selection.locked||isProp(o))&&time>0&&!animated(o))putKey(o,0,itemPose(get().items,get().sel,0));
  return putKey(o,time,pose)
 }
 function focus(){cue=null;cursor()}
 return {cam,selection,editingProp,revealTrack,normalize,restoreTime,layout,cursor,stop,play,seek,focus,inspector,path,editPose,toggle,setTime,
  get time(){return time},get playing(){return playing},get cue(){return validCue()},get dragging(){return !!(drag||handle||cam.dragging||selection.dragging)}}
}
