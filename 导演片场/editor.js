import {templateBounds} from './landmarks.js';
import {scaleDefaults,stature,breadth,rules,surface} from './scale.js';
import {catalog as planCatalog} from './catalog.js';
import {layoutDialog} from './layout-planner.js';
import {validateNewTake} from './continuity.js';
import {pickAtom,placement,loaded} from './atoms.js';
import {statePanel,lookPanel,propName} from './prop-controls.js';
import {stateAt} from './prop-state.js';
import {aspect} from './format.js';
import {deliver} from './delivery.js';
import {furnished} from './kits.js';
import {identify,cutStart,cutAt,cutLength,takeLength,detachPart} from './cuts.js';
import {preproduction,aliasFor} from './pre.js';
import {cameraAt,editCamera,resizeShot,localTime,changeFollow} from './camera-motion.js';
import {shotPresets} from './shot-presets.js';
import {roamKeys,resizeTimeline} from './workspace.js';
import {createTimeline} from './blocking.js';
import {shotStart,shotAt,itemsAt,itemPose,isProp,onTable,animated as hasMotion} from './motion.js';
import {createManager} from './drama.js';
import {openLibrary,sceneList} from './library.js';
import {quickCompose,setupShot} from './composition.js';
import {bindAxis} from './axis.js';
import {drawFixtures} from './lighting.js';
import {lamp,createProject,createScene,decode,pointAt,validName} from './project.js';
import {setup} from './view.js';
import {cameraReport} from './camera-report.js';
import {walkReport} from './walk-report.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),num=n=>String(n).padStart(2,'0'),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),round=n=>Math.round(n*100)/100;
const canvas=document.createElement('canvas');$('stage').prepend(canvas);
document.querySelectorAll('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)));
let view;try{view=setup(canvas)}catch(e){$('fault').hidden=false;throw e}
const key='bailang.director.project.v1',colors={a:'#f3a47e',b:'#88b9dd'};
const item=(name,kind,x,z,yaw=0,y=0)=>({name,kind,x,y,z,yaw,...scaleDefaults(kind)});
let project=createProject();
let histories=project.scenes.map(()=>[[],[]]),d=project.scenes[project.active], [undo,redo]=histories[project.active];
let collapsed=new Set(['课桌椅','摄影机']),mode='move',top=false,grid=true,tags=true,drag,toastTimer,walking=false;
let pre,manager,timeline,quickOpen=false;
const current=()=>d.shots[d.at],chosen=()=>d.sel==='cam'?current():d.items[d.sel],person=o=>!!colors[o?.kind],snapshot=()=>JSON.stringify(d);
function displayName(id){
 const alias=aliasFor(project,d,id);
 return validName(alias)?alias:d.items[id]?.name||''
}
function namedItems(t){
 const items=itemsAt(d,t);
 if(d.uid)for(const [id,o] of Object.entries(items))items[id]={...o,name:displayName(id)};
 return items
}
const optical=()=>cameraAt(d,timeline.time);
const editOptical=fn=>editCamera(d,timeline.time,fn);
function toast(msg){clearTimeout(toastTimer);const el=$('pre').hidden?$('status'):$('notice');el.textContent=msg;el.hidden=false;toastTimer=setTimeout(()=>{el.textContent='';$('notice').hidden=true},2700)}
function save(){
 project.scenes[project.active]=d;
 if(Object.values(d.items).some(o=>o.kind==="atom"||o.states||o.flipped||o.clearTop)||d.kit||d.location>=6||d.custom||project.version>=10||project.story?.parts.some(p=>p.uid))identify(project);
 else if(project.story?.brief||project.version>=9)project.version=9;
 else if(project.story||project.version===8)project.version=8;
 else if(Object.values(d.items).some(o=>isProp(o)&&o.keys?.length))project.version=7;
 else if(project.version<6&&d.shots.some(s=>s.frames||s.follow))project.version=6;
 else if(project.version<5&&Object.values(d.items).some(o=>o.keys?.some(k=>k.action)))project.version=5;
 else if(project.version<4&&Object.values(d.items).some(o=>o.keys?.length))project.version=4;
 else if(project.version===2&&Object.values(d.items).some(o=>o.moves?.length))project.version=3;
 $('name').textContent=project.name;$('scenes').textContent=num(project.active+1)+'  '+d.name+'  ▾';
 document.title=project.name+' · '+d.name+' · 百浪';
 manager?.status();
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function commit(before){if(before!==snapshot()){undo.push({before,time:timeline.time});if(undo.length>60)undo.shift();redo.length=0}save()}
function change(fn){const before=snapshot();fn();commit(before);refresh()}
function history(from,to){
 if(!from.length)return;
 to.push({before:snapshot(),time:timeline.time});
 const entry=from.pop();
 d={...JSON.parse(entry.before),name:d.name,folder:d.folder,uid:d.uid};
 timeline.restoreTime(entry.time);refresh();save()
}
$('undo').onclick=()=>history(undo,redo);$('redo').onclick=()=>history(redo,undo);
function choose(id){if(timeline.selection.locked&&timeline.selection.locked!==id)return;if(id!==d.sel)$('right').scrollTop=0;d.sel=id;timeline.focus();if(isProp(chosen())&&!timeline.playing)timeline.revealTrack(id);tree();props();view.update(d);stage();save()}
function selectShot(i){timeline.cam.clear();if(timeline.selection.locked)return timeline.seek(shotStart(d,i));$('right').scrollTop=0;d.at=i;d.sel='cam';timeline.setTime(shotStart(d));timeline.focus();refresh();save()}
function dot(id,o){return person(o)?'<i class="dot" style="background:'+colors[o.kind]+'">'+(o.kind==='a'?'A':'B')+'</i>':icon(o.kind==="lamp"?"sun":o.kind)}
function tree(){
 const root=$('tree');root.replaceChildren();
 function category(title,list,fn){
  const b=document.createElement('button'),open=!collapsed.has(title);
  b.className='category'+(open?' open':'');b.innerHTML=icon('right')+title+' <b>'+list.length+'</b>';root.append(b);
  b.onclick=()=>{open?collapsed.add(title):collapsed.delete(title);tree()};if(open)list.forEach(fn)
 }
 function row(content,active,action){
  const r=document.createElement('div');r.className='row'+(active?' active':'');r.innerHTML=content+'<div class="spacer"></div>';r.onclick=action;root.appendChild(r);return r
 }
 function entry([id,o]){
  const alias=aliasFor(project,d,id);
  const r=row(dot(id,o)+(alias&&validName(alias)&&alias!==o.name?alias+' · '+o.name:o.name),id===d.sel,()=>choose(id)),b=document.createElement('button');
  if(o.kind==='lamp'){
   const on=!o.hide&&o.power>0;
   b.className='switch'+(on?' enabled':'');b.textContent=on?'开':'关';
   b.title=on?'关闭灯光':'开启灯光';b.onclick=e=>{e.stopPropagation();change(()=>toggleLamp(o))};r.append(b);return
  }
  r.classList.toggle('dim',!!o.hide);b.className='eye'+(o.hide?' hidden':'');b.innerHTML=icon(o.hide?'off':'eye');b.title=o.hide?'显示':'隐藏';
  b.onclick=e=>{e.stopPropagation();change(()=>o.hide=!o.hide)};r.append(b)
 }
 const entries=Object.entries(d.items);
 category('人物',entries.filter(([,o])=>person(o)),entry);
 category('道具与陈设',entries.filter(([,o])=>!person(o)&&o.kind!=='lamp'&&o.kind!=='pupil'),entry);
 const desks=entries.filter(([,o])=>o.kind==='pupil');if(desks.length)category('课桌椅',desks,entry);
 category('摄影机',d.shots,(s,i)=>{
  const r=row(icon('cam')+num(i+1)+'　'+s.name,d.sel==='cam'&&d.at===i,()=>selectShot(i));
  if(i===d.at)r.insertAdjacentHTML('beforeend','<span class="chip">取景中</span>')
 });
 category('灯光',[['light'],...entries.filter(([,o])=>o.kind==='lamp')],pair=>{
  if(pair[0]==='light')row(icon('sun')+'环境与主光',d.sel==='light',()=>choose('light'));else entry(pair)
 })
}
function stage(fast=false){
 const t=timeline.time;view.placeCamera(cameraAt(d,t,d.at,true));view.frameAt(d,t,fast);view.stage(grid,tags,fast||document.body.classList.contains('resizingRail'));
 timeline.path(tags&&!walking);
 const poses=itemsAt(d,t);
 $('gesture').textContent=timeline.playing?'':timeline.cue?($('bend')?'拖动金色圆点调整路线':'拖动色块调整动作时间'):person(chosen())?(t?'拖动人物记录关键帧 · '+t.toFixed(2)+' 秒':'拖动人物设置起始站位'):isProp(chosen())?(timeline.editingProp(chosen())?'拖动记录道具位置 · '+t.toFixed(2)+' 秒 · Shift 拖动升降':'拖动布景 · Shift 拖动升降 · K 记帧'):'拖空白'+(top?'平移':'环绕')+' · 滚轮缩放';
 const root=$('labels');root.replaceChildren();
 if(!tags||walking)return;
 function label(id,o,name,h,html){
  const [x,y,z]=view.project(o.x,o.y+h,o.z);
  if(z>1||z< -1)return;
  const n=document.createElement('span');n.className='badge'+(d.sel===id?' selected':'');
  n.style.left=x+'px';n.style.top=(y-13)+'px';n.innerHTML=html;n.append(document.createTextNode(displayName(id)||name));root.append(n);
  n.onpointerdown=e=>start(e,id)
 }
 for(const [id,o] of Object.entries(poses))if(!o.hide&&person(o))label(id,o,o.name,(o.sit?1.47:1.85)*o.size,'<i style="background:'+colors[o.kind]+'"></i>');
 drawFixtures(root,d,view.project,start);
 const actor=poses[d.sel];
 if(isProp(actor)&&!actor.hide){
  const h=(actor.asset&&loaded(actor.asset)?.row.size[1])||({bag:.55,letter:.06,table:.55,plant:1.32,car:1.55,lectern:1.1,bench:.88,box:.75})[actor.kind]||1;
  label(d.sel,actor,actor.name,h*actor.size,'<i style="background:#72d7ba"></i>')
 }
 if(person(actor)&&!actor.hide){
  const t=actor.yaw*Math.PI/180;
  const [x,y,z]=view.project(actor.x+.525*Math.sin(t),actor.y+.04,actor.z+.525*Math.cos(t));
  if(Math.abs(z)<1){
   const handle=document.createElement('div');handle.id='turnHandle';handle.title='拖动箭头改变朝向';
   handle.style.left=x+'px';handle.style.top=y+'px';handle.onpointerdown=e=>start(e,d.sel,true);root.append(handle)
  }
 }
 label('cam',optical(),'CAM '+num(d.at+1),.23,'')
}
function film(){
 const r=aspect(project.story?.brief?.ratio),fr=$('frame');fr.style.aspectRatio=String(r);fr.style.maxWidth=260*r+'px';fr.querySelector('span').textContent=project.story?.brief?.ratio||'16:9';
 const c=optical();
 const note=$('sceneCue');note.hidden=!c.beat&&!c.note;
 note.textContent=[c.beat,c.note].filter(Boolean).join('　／　');note.title=note.textContent;
 view.film(cameraAt(d,timeline.time,d.at,true),$('screen'),timeline.playing?400:640,'original',r);$('camTitle').textContent='CAM '+num(d.at+1);
 $('focal').value=c.mm;$('mm').textContent=c.mm+' mm';track($('focal'))
}
function total(){return round(d.shots.reduce((n,s)=>n+s.sec,0))}
function clips(){
 const root=$('clips');root.replaceChildren();
 d.shots.forEach((s,i)=>{
  const b=document.createElement('button');b.className='clip'+(d.at===i?' current':'');
  b.style.flex=s.sec+' 0 0';b.title=s.name+' · '+s.sec+' 秒 · '+s.mm+' mm';
  b.innerHTML='<canvas></canvas><div><strong>CAM '+num(i+1)+'</strong><small>'+s.sec+'s</small><b>'+s.name+'</b></div>';
  b.onclick=()=>selectShot(i);b.oncontextmenu=e=>presets.open(e,i);root.append(b);view.frameAt(d,shotStart(d,i));view.film(cameraAt(d,shotStart(d,i),i),b.firstChild,320,'original',aspect(project.story?.brief?.ratio))
 });
 view.frameAt(d,timeline.time);timeline.layout()
}
function refresh(){timeline.normalize();view.update(d);tree();props();stage();film();clips()}
function track(el){el.style.setProperty('--p',100*(el.value-el.min)/(el.max-el.min)+'%')}
function bindRange(el,setter,value){
 let before;
 el.oninput=()=>{before??=snapshot();setter(+el.value);if(value)value.textContent=el.value+el.dataset.unit;track(el);view.update(d);stage();film()};
 el.onchange=()=>{if(before)commit(before);before=null;props();clips()};track(el)
}
bindRange($('focal'),x=>editOptical(c=>c.mm=x));
function cameraAxis(k,n){
 const title=k.toUpperCase();
 return '<div class="field axisField"><i data-dir="0" title="上下拖动调整位置">'+title+'</i>'+
 '<input aria-label="'+title+'" data-key="'+k+'" type="number" min="'+(k==='y'?0:-100)+'" max="'+(k==='y'?25:100)+'" step=".01" value="'+n+'">'+
 '<div class="steppers">'+[1,-1].map(dir=>'<button data-dir="'+dir+'" aria-label="'+(dir>0?'增加':'减小')+title+'" title="按住连续调整，也可上下拖动 · Shift 微调">'+icon('right')+'</button>').join('')+'</div></div>'
}
function opticalPreview(){
 stage();film();
 const thumb=$('clips').children[d.at]?.querySelector('canvas');
 if(thumb&&!current().follow&&(!current().frames||!localTime(d,timeline.time)))thumb.getContext('2d').drawImage($('screen'),0,0,thumb.width,thumb.height)
}
function field(label,k,n,min=-30,max=30,step=.1){
 return '<label class="field"><i>'+label+'</i><input aria-label="'+label+'" data-key="'+k+'" type="number" step="'+step+'" min="'+min+'" max="'+max+'" value="'+n+'"></label>'
}
function range(label,k,n,min,max,unit){
 return '<div class="line"><span>'+label+'</span><input type="range" aria-label="'+label+'" data-key="'+k+'" data-unit="'+unit+'" min="'+min+'" max="'+max+'" value="'+Math.round(n)+'"><b>'+Math.round(n)+unit+'</b></div>'
}
function button(id,label,on=false){return '<button id="'+id+'" class="'+(on?'on':'')+'">'+label+'</button>'}
function toggleLamp(l){if(!l.power)l.power=l.box?55:35;else if(!l.hide){l.hide=true;return}l.hide=false}
function warmth(k,n){return range('色温',k,n,2600,8000,' K').replace('class="line"','class="line tint"').replace('type="range"','type="range" step="100"')}
function aimLamp(l,target){pointAt(l,target.x,target.y+(target.sit?1.1:1.45),target.z);l.tilt=clamp(l.tilt,-89,89)}
let sunFrame=0,thumbTimer=0;
function bindSunPresets(root){
 const day={sun:100,ambient:100,lightDir:createScene(d.location).lightDir,elevation:45,sunTemp:4600};
 const options={sharp:{sunSoft:false},softSun:{sunSoft:true},day,dim:{sun:10,ambient:34}};
 function sync(){
  for(const [id,values] of Object.entries(options)){
   const on=Object.entries(values).every(([k,v])=>d[k]===v);
   $(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',on)
  }
  for(const el of root.querySelectorAll('input[type=range]')){
   el.value=d[el.dataset.key];track(el);el.nextElementSibling.textContent=el.value+el.dataset.unit
  }
 }
 sync();
 for(const [id,values] of Object.entries(options))$(id).onclick=()=>{
  const before=snapshot();Object.assign(d,values);sync();
  if(before===snapshot())return;
  commit(before);
  const active=d;
  cancelAnimationFrame(sunFrame);clearTimeout(thumbTimer);
  sunFrame=requestAnimationFrame(()=>{
   if(active!==d||document.querySelector('dialog[open]'))return;
   view.update(d);stage();film()
  });
  // Keep the controls alive during bursts. Refresh the thumbnails once the user pauses.
  thumbTimer=setTimeout(()=>{
   if(active!==d||timeline.playing||document.querySelector('dialog[open]'))return;
   for(const [i,shot] of d.shots.entries()){
    const dest=$('clips').children[i]?.querySelector('canvas');if(!dest)continue;
    view.frameAt(d,shotStart(d,i));view.film(cameraAt(d,shotStart(d,i),i),dest,320,'original',aspect(project.story?.brief?.ratio))
   }
   view.frameAt(d,timeline.time)
  },180)
 }
}
function props(){
 const root=$('props'),camera=d.sel==='cam',s=camera?optical():chosen(),light=d.sel==='light';
 let html='<div class="heading">'+(light?icon('sun')+'场景灯光':camera?icon('cam')+'机位 '+num(d.at+1)+' · '+s.name:dot(d.sel,s)+displayName(d.sel))+'<div class="spacer"></div><span class="scope">'+(camera?(s.follow?'跟拍 '+displayName(s.follow):s.frames?'运镜 · '+localTime(d,timeline.time).toFixed(2)+' 秒':'当前镜头'):person(s)||timeline.editingProp(s)?timeline.time.toFixed(2)+' 秒':'整场生效')+'</span></div>';
 if(person(s)&&timeline.cue){
  root.innerHTML=html+'<div id="cueEdit"></div>';
  timeline.inspector($('cueEdit'));return
 }
 const position=person(s)||isProp(s)?itemPose(d.items,d.sel,timeline.time):s;
 if(light){
  html+='<div class="lighting">'+range('环境光','ambient',d.ambient,0,200,'%')+range('主光','sun',d.sun,0,200,'%')+warmth('sunTemp',d.sunTemp)+range('方位','lightDir',d.lightDir,-180,180,'°')+range('高度角','elevation',d.elevation,5,89,'°')+'<div class="line">'+button('sharp','硬光',!d.sunSoft)+button('softSun','柔光',d.sunSoft)+'</div><div class="line">'+button('day','日光')+button('dim','弱光')+'</div><p class="note">拖动主光灯箱，左右改变方位，上下改变高度角。添加局部灯箱可单独控制光束和蜂窝。</p></div>'
 }else{
  html+='<div class="sub" style="margin-top:0">'+(person(s)&&!timeline.time?'起始位置':'位置')+' <span>'+(camera?'↕ 拖动箭头调节 · 米':'米')+'</span></div><div class="line">'+(camera?['x','y','z'].map(k=>cameraAxis(k,s[k])).join(''):field('X','x',round(position.x),-100,100)+field('Y','y',round(position.y),0,18)+field('Z','z',round(position.z),-100,100))+'</div>'+(s.kind==='lamp'?'':range(camera?'水平摇摄':'朝向','yaw',position.yaw,-180,180,'°'));
  if(s.kind==='lamp'){
   const on=s.power>0&&!s.hide;
   html+='<div class="lighting"><div class="line">'+button('point','点光',!s.box)+button('boxLight','定向灯箱',s.box)+button('lit',on?'关灯':'开灯')+'</div>'+range('亮度','power',s.power,0,150,'')+warmth('temperature',s.temperature);
   if(s.box){
    html+='<div class="line">'+button('soft','柔光',s.soft)+button('honey','蜂窝',s.grid)+'</div>'+range('光束角','beam',s.beam,16,120,'°')+range('方位','yaw',s.yaw,-180,180,'°')+range('俯仰','tilt',s.tilt,-89,89,'°')+'<div class="line">'+button('lightA','照向'+displayName('xia'))+button('lightB','照向'+displayName('yu'))+'</div>'
   }
   html+='<p class="note">拖动灯具移位，按住 Shift 拖动升降。'+(s.box?'柔光让光斑边缘和阴影变软，蜂窝限制散光。':'点光向四周照明。')+'</p></div>'
  }else if(camera){
   html+=range('俯仰','tilt',s.tilt,-89,89,'°')+'<div id="quickPresets"></div><div class="sub">快速对准</div><div class="line">'+button('aimA',displayName('xia'))+button('aimB',displayName('yu'))+button('aimC',displayName(d.items.letter?'letter':d.items.car?'car':'bag'))+'</div><hr><div class="line"><span>镜头时长</span>'+field('秒','sec',s.sec,.5,30,.5)+button('del',icon('remove')+'删除镜头')+'</div>';
  }else if(person(s)){
   const other=d.items[s.kind==='a'?'yu':'xia'];
   const here=timeline.time;
   html+='<div class="line"><span>身高</span>'+field('厘米','heightCm',Math.round(stature(s)*100),100,230,1)+'<span>体宽</span>'+field('厘米','widthCm',Math.round(breadth(s)*100),30,85,1)+'</div>';
   if(!here)html+='<div class="line"><span>姿态</span>'+button('stand','站立',!s.sit)+button('sit','坐姿',s.sit)+'</div>';
   html+='<div class="line">'+button('checkWalk','检查整场走位')+'</div>';
   html+='<details id="quickProps"'+(quickOpen?' open':'')+'><summary>快速站位</summary>';
   html+='<div class="line">'+button('face','面向'+displayName(s.kind==='a'?'yu':'xia'))+(!here?button('seat',d.items.sofa?'移到沙发坐下':d.items.desk01?'前排坐下':d.items.seatB?'移到椅子坐下':'移到长椅坐下'):button('goOrigin','回到场首'))+'</div>';
   html+='<div class="line">'+button('near',d.items.table?'靠近茶几 10 cm':'靠近对方 10 cm')+button('far','退开 10 cm')+'</div></details>';
  }else{
   html+='<div class="line"><span>大小</span>'+field('倍','size',s.size,.3,3,.01)+button('floor','落到地面')+'</div>';
   if(s.kind==='phone'||s.kind==='atom')html+='<div id="propStates"></div>';
   if(s.kind==='atom'){
    const row=loaded(stateAt(s,timeline.time).asset)?.row,dims=row?.size;
    const types={opening:'开口',support:'支撑面',clearance:'预留区',grab:'抓取点',view:'视点'};
    const points=(row?.anchors||[]).map(a=>(types[a.type]||'锚点')+' ↑ '+round(position.y+s.size*a.position[1])+' m');
    html+='<div class="note">'+(dims?'原子模型 · '+dims.map(n=>+(n*s.size).toFixed(2)).join(' × ')+' m'+(points.length?'<br>'+points.join('　'):''):'模型缺失 · 可重新替换')+'</div><div class="line">'+button('atomReplace','替换模型')+button('atomCopy','复制模型')+'</div>'
   }
   if(s.asset){
    const row=loaded(stateAt(s,timeline.time).asset)?.row,info=row&&surface(row,s.size);
    if(info)html+='<p class="note">'+info.label+' '+Math.round(info.y*100)+' cm'+(info.ok?'':' · 超出建议范围 '+Math.round(info.min*100)+'–'+Math.round(info.max*100)+' cm')+'</p>'
   }
   if(s.kind==='letter'&&d.items.table)html+='<div class="line">'+button('onTable','放回茶几')+'</div>'
   if(s.kind==='table')html+='<div class="line">'+button('clearTop',s.clearTop?'恢复桌面书杯':'清空桌面 · 收起自带书杯',s.clearTop)+'</div><div class="note">仅切换自带装饰，手动摆放的道具保持原位。</div>';
   if(isProp(s)){
    html+='<div class="line">'+button('trackProp',icon('key')+'调度'+displayName(d.sel))+(hasMotion(s)?button('freezeProp','固定在此处'):'')+'</div>';
    html+='<p class="note">'+(hasMotion(s)?'Shift 拖动升降 · 大小整场生效':'K 记帧 · Shift 拖动升降')+'</p>'
   }
  }
  if(d.sel.startsWith('extra'))html+='<div class="line">'+button('delObj',icon('remove')+'移除'+s.name)+'</div>'
 }
 root.innerHTML=html;
 if($('propStates'))statePanel($('propStates'),s,timeline,change,toast);
 if(camera)presets.panel($('quickPresets'),d.at);
 if($('quickProps'))$('quickProps').ontoggle=e=>{if(e.target.isConnected)quickOpen=e.target.open};
 if($('goOrigin'))$('goOrigin').onclick=()=>timeline.seek(0);
 if($('checkWalk'))$('checkWalk').onclick=()=>walkReport(d,view,timeline,displayName);
 const target=light?d:s;
 root.querySelectorAll('input').forEach(el=>{
  const k=el.dataset.key;
  const set=n=>{
   if(k==='heightCm'){s.size=n/100/rules.base.height;return}
   if(k==='widthCm'){s.bodyWidth=n/100;return}
   if(camera){
    if(k==='sec'){
     const start=shotStart(d);
     if(!resizeShot(current(),n))return toast('镜头过短，请先减少摄影机关键帧');
     timeline.setTime(Math.min(timeline.time,round(start+n-.01)))
    }else editOptical(c=>c[k]=n);
    return
   }
   const pose=person(s)||isProp(s)&&k!=='size'?timeline.editPose(s):target;
   if(d.sel==='table'&&pose===s)follow(s,k,n);
   pose[k]=n;if(k==='power'&&n>0)s.hide=false};
  if(camera&&el.closest('.axisField'))bindAxis(el,{read:()=>optical()[k],set,snapshot,commit:before=>{commit(before);if(current().follow)clips();else if(current().frames){timeline.cam.layout();timeline.cursor()}},preview:opticalPreview,restore:before=>{d.shots[d.at]=JSON.parse(before).shots[d.at]}});
  else if(el.type==='range')bindRange(el,set,el.nextElementSibling);
  else el.onchange=()=>change(()=>{if(el.value!=='')set(round(clamp(+el.value,+el.min,+el.max)))})
 });
 const act=(id,fn)=>{if($(id))$(id).onclick=()=>change(fn)};
 act('lit',()=>toggleLamp(s));
 act('clearTop',()=>{if(s.clearTop)delete s.clearTop;else s.clearTop=true});
 act('point',()=>s.box=false);act('boxLight',()=>{if(!s.box){s.box=true;aimLamp(s,d.items.xia)}if(!s.power||s.hide)toggleLamp(s)});
 act('soft',()=>s.soft=!s.soft);act('honey',()=>s.grid=!s.grid);
 act('lightA',()=>aimLamp(s,d.items.xia));act('lightB',()=>aimLamp(s,d.items.yu));
 if(light)bindSunPresets(root);
 act('stand',()=>s.sit=false);act('sit',()=>s.sit=true);
 act('seat',()=>{
  const left=s.kind==='a',a=d.items.sofa||(left?d.items.desk01:d.items.desk02)||(!left&&d.items.seatB)||d.items.seat;
  if(!a||a.hide){s.sit=!s.sit;return}
  const dir=a.yaw*Math.PI/180,offset=(a.kind==='chair'||a.kind==='pupil'?0:left?-.56:.56)*a.size;
  const depth=(a.kind==='pupil'?.51:a.kind==='sofa'?.27:.07)*a.size;
  s.sit=true;Object.assign(timeline.editPose(s),{x:round(a.x+offset*Math.cos(dir)+depth*Math.sin(dir)),y:a.y,z:round(a.z-offset*Math.sin(dir)+depth*Math.cos(dir)),yaw:a.kind==='pupil'?(a.yaw+360)%360-180:a.yaw})
 });
 act('face',()=>{const t=itemsAt(d,timeline.time)[s.kind==='a'?'yu':'xia'],p=timeline.editPose(s);p.yaw=Math.round(Math.atan2(t.x-p.x,t.z-p.z)*180/Math.PI)});
 for(const [id,sign] of [['near',1],['far',-1]])act(id,()=>{const poses=itemsAt(d,timeline.time),t=poses.table||poses[s.kind==='a'?'yu':'xia'],p=timeline.editPose(s),x=t.x-p.x,z=t.z-p.z,len=Math.max(.1,Math.hypot(x,z));p.x=round(clamp(p.x+.1*x/len*sign,-100,100));p.z=round(clamp(p.z+.1*z/len*sign,-100,100))});
 for(const [id,k] of [['aimA','xia'],['aimB','yu'],['aimC',d.items.letter?'letter':d.items.car?'car':'bag']])act(id,()=>{const t=itemsAt(d,timeline.time)[k];presets.aim(current(),k);editOptical(c=>{pointAt(c,t.x,t.y+(person(t)?(t.sit?1.19:1.56)*t.size:t.kind==='car'?.63:t.kind==='bag'?.23:0),t.z);c.tilt=clamp(c.tilt,-89,89)})});
 act('floor',()=>{const p=isProp(s)?timeline.editPose(s):s;if(d.sel==='table'&&p===s)follow(s,'y',0);p.y=0});
 act('onTable',()=>{const t=itemsAt(d,timeline.time).table,p=timeline.editPose(s);p.x=round(t.x);p.y=round(t.y+.495*t.size);p.z=round(t.z)});
 if($('trackProp'))$('trackProp').onclick=()=>{timeline.selection.selectTrack(d.sel);timeline.revealTrack(d.sel)};
 act('freezeProp',()=>{
  const poses=itemsAt(d,timeline.time);
  function freeze(id){
   const p=poses[id];for(const k of ['x','y','z','yaw'])d.items[id][k]=round(clamp(p[k],k==='y'? -20:k==='yaw'?-180:-100,k==='y'?25:k==='yaw'?180:100));
   delete d.items[id].keys
  }
  if(s.kind==='table'&&!hasMotion(d.items.letter)&&onTable(d.items.letter,s))freeze('letter');
  freeze(d.sel)
 });
 if($('atomReplace'))lookPanel(root,s,timeline.time,change,toast);
 if($('atomReplace'))$('atomReplace').onclick=()=>pickAtom(s,a=>{
  if((s.states||s.flipped||s.look)&&!confirm('替换整场模型将清除这件道具的状态切换和外观调整，保留移动轨迹。继续替换？'))return;
  change(()=>{s.name=propName(a);s.asset=a.ref;delete s.states;delete s.flipped;delete s.look})
 });
 if($('atomCopy'))$('atomCopy').onclick=()=>{
  const o={...stateAt(s,timeline.time),...itemPose(d.items,d.sel,timeline.time)};
  const copy={...item(o.name,'atom',o.x,o.z,o.yaw,o.y),size:o.size,asset:o.asset};
  if(o.flipped)copy.flipped=true;
  if(o.look)copy.look=structuredClone(o.look);
  try{addAtom(copy)}catch(e){toast(e.message)}
 };
 act('delObj',()=>{d.shots.forEach((shot,i)=>{if(shot.follow===d.sel)changeFollow(d,i,timeline.time,'')});delete d.items[d.sel];d.sel='xia'});
 if($('del'))$('del').disabled=d.shots.length===1;
 act('del',()=>{d.shots.splice(d.at,1);d.at=Math.min(d.at,d.shots.length-1)});
 timeline.selection.syncInspector()
}
function follow(t,k,n){
 const l=d.items.letter;
 if(t!==d.items.table||hasMotion(l)||!onTable(l,t))return;
 if(k==='size'){
  l.y=round(t.y+.495*n);
  for(const axis of ['x','z'])l[axis]=round(t[axis]+(l[axis]-t[axis])*n/t.size);
 }
 if(['x','y','z'].includes(k))l[k]=Math.round(1000*(l[k]+n-t[k]))/1000;
 if(k==='yaw'){const a=(n-t.yaw)*Math.PI/180,x=l.x-t.x,z=l.z-t.z;l.x=round(t.x+x*Math.cos(a)+z*Math.sin(a));l.z=round(t.z+z*Math.cos(a)-x*Math.sin(a));l.yaw=((l.yaw+n-t.yaw+540)%360)-180}
}
function start(e,id,turn=false){
 if(drag||timeline.dragging)return;
 if(timeline.selection.locked&&id&&id!==timeline.selection.locked){e.preventDefault();return}
 e.preventDefault();canvas.setPointerCapture(e.pointerId);
 if(id&&(!timeline.selection.locked||timeline.cue))choose(id);
 const target=id&&chosen(),s=id==='cam'?optical():person(target)||isProp(target)?itemPose(d.items,id,timeline.time):target;
 drag={id,turn,raise:e.shiftKey&&(target?.kind==='lamp'||isProp(target)),sunDir:d.lightDir,el:d.elevation,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,pan:e.button!==0||e.shiftKey,base:s&&{...s},p:s&&view.point(e,s.y),before:snapshot()}
}
canvas.onpointerdown=e=>{
 const id=!walking&&e.button===0?view.pick(e,timeline.selection.locked):null;
 start(e,e.shiftKey&&d.items[id]?.kind!=='lamp'&&!isProp(d.items[id])?null:id)
};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointermove=e=>{
 const a=drag;if(!a)return;
 const dx=e.clientX-a.px,dy=e.clientY-a.py;a.px=e.clientX;a.py=e.clientY;
 if(a.id){
  const target=chosen();
  if((person(target)||isProp(target)||a.id==='cam')&&!a.edited&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<2)return;
  const s=a.id==='cam'?{...optical()}:person(target)||isProp(target)?(a.edited??=timeline.editPose(target)):target,p=s&&view.point(e,s.y);
  if(a.id==='light'){
   d.lightDir=Math.round((a.sunDir+(e.clientX-a.x)*.6+4140)%360-180);d.elevation=clamp(Math.round(a.el-(e.clientY-a.y)*.3),5,89)
  }else if(a.raise){
   const y=round(clamp(a.base.y+(a.y-e.clientY)*.012,0,18));if(a.id==='table')follow(s,'y',y);s.y=y
  }else if(a.turn&&p){
   s.yaw=Math.round(Math.atan2(p.x-s.x,p.z-s.z)*180/Math.PI)
  }else if(mode==='rotate'&&(s.kind!=='lamp'||s.box)){
   const n=Math.round(((a.base.yaw+(e.clientX-a.x)*.65+4140)%360)-180);
   if(a.id==='table')follow(s,'yaw',n);s.yaw=n;if(s.box||a.id==='cam')s.tilt=clamp(round(a.base.tilt-(e.clientY-a.y)*.3),-89,89)
  }else if(p&&a.p){
   for(const k of ['x','z']){const n=round(clamp(a.base[k]+p[k]-a.p[k],-30,30));if(a.id==='table')follow(s,k,n);s[k]=n}
  }
  if(a.id==='cam'){a.edited=true;editOptical(c=>Object.assign(c,s))}
  view.update(d);view.frameAt(d,timeline.time);film();props();timeline.cursor()
 }else if(a.pan&&!walking)view.pan(dx,dy);else view.orbit(dx,dy);
 stage()
};
canvas.onlostpointercapture=()=>{if(drag?.id){commit(drag.before);clips();props()}drag=null};
canvas.onwheel=e=>{e.preventDefault();walking?view.travel(0,0,e.deltaY*.003):view.zoom(e.deltaY);stage()};
function tools(){
 if(!walking)roam.stop();
 for(const [id,on] of Object.entries({persp:!top&&!walking,top,walk:walking,grid,tags,move:mode==='move',rotate:mode==='rotate'}))$(id).classList.toggle('on',on);
 $('walking').hidden=!walking;document.querySelector('.hint').style.display=walking?'none':'flex';
 for(const id of ['rotate','move','grid','tags'])$(id).disabled=walking;$('capture').disabled=top;
 stage()
}
for(const id of ['persp','top','home','move','rotate','grid','tags'])$(id).onclick=()=>{
 if(id==='grid')grid=!grid;else if(id==='tags')tags=!tags;
 else if(id==='move'||id==='rotate')mode=id;
 else{walking=false;top=id==='top';view.home(top)}tools()
};
function draftPreview(source){
 const clip=$('clips').children[d.at],s=current();
 for(const dest of [clip.querySelector('canvas'),$('screen')]){
  dest.getContext('2d').drawImage(source,0,0,dest.width,dest.height)
 }
 clip.querySelector('b').textContent=s.name;
 clip.querySelector('small').textContent=s.sec+'s';
 tree();props();$('mm').textContent=s.mm+' mm';$('focal').value=s.mm;track($('focal'))
}
function newCamera(captured=null){
 if(d.shots.length>=24)return toast('每场最多支持 24 镜');
 const before=snapshot(),selection=d.sel;
 const original=captured?{...captured,name:'视口取景',sec:3}:{...optical(),name:'本镜副本'};
 for(const k of ['uid','frames','follow','beat','beatId','note','description','framing','target'])delete original[k];
 const scroll=$('railScroll').scrollLeft,originalTime=timeline.time;
 // One record is both a shot and its sole camera. Keep the draft out of autosave.
 d.shots.splice(d.at+1,0,{...original});d.at++;d.sel='cam';
 refresh();
 view.frameAt(d,shotStart(d));
 setupShot({ratio:aspect(project.story?.brief?.ratio),scene:{...d,items:namedItems(shotStart(d))},view,original,selection,captured:!!captured,preview:draftPreview,finish:ok=>{
  if(ok){
   commit(before);$('right').scrollTop=0;
   collapsed.delete('摄影机');refresh();
   toast('已添加第 '+num(d.at+1)+' 镜 · '+current().name)
  }else{
   d=JSON.parse(before);project.scenes[project.active]=d;timeline.restoreTime(originalTime);refresh();$('railScroll').scrollLeft=scroll
  }
 }})
}
$('newCamera').onclick=()=>newCamera();
function dialog(title,html){
 const el=$('dialog');
 el.innerHTML='<div class="heading"><h3>'+title+'</h3><div class="spacer"></div><button id="dismiss">'+icon('close')+'</button></div>'+html;
 $('dismiss').onclick=()=>el.close();if(!el.open)el.showModal()
}
$('help').onclick=()=>dialog('片场操作','<p>拖动人物、道具或摄影机移动位置。选旋转工具后，左右拖动对象改变朝向。</p><p>拖动空白处环绕，右键平移，滚轮缩放。顶视图适合微调站位。</p><p>点顶部「片场库」选布景、新建场次。点场次名可切换、改名或复制场次。</p><p>点「新建机位」在当前镜后插入一镜，再选主体、景别、角度和焦距。相机坐标可按住箭头连续调整，或上下拖动轴名。场首拖动人物设置起始站位，其他时间拖动会自动加帧。点绿色道具栏选中道具，按 K 记录起点，或点绿色轨道名锁定道具。Shift 拖动升降。道具调度可跨镜，机位和焦距只影响当前镜头。</p><p>W 移动　 E 旋转　 H 全景　 空格 播放或暂停<br>Ctrl + Z 撤销　 Ctrl + Shift + Z 重做</p><p class="note">已关联目录每分钟自动保存修改。Ctrl + S 保存剧目。点剧目名可打开目录、导入素材、查看历史版本。右键分镜或在「快速对准」上方改机位预设。漫游时按住 WASD 移动，Q / E 升降，Shift 加速。拖动时间线上边缘调整高度。右键蓝色运镜轨可推拉摇移、试播或跟拍。选中摄影机按 K 记帧，再移动播放头调整机位会自动记帧。时间线按整场计时。点人物轨后仅可拖动此人，Esc 退出。拖标尺定位，K 添加或移除关键帧。框选同一轨道的两个相邻菱形，右键选择动作。拖动菱形可改时长。</p>');
$('reset').onclick=()=>{
 dialog('还原初始布景？','<p>恢复本套布景的初始人物、陈设、灯光和全部示例镜头。还原后可撤销。</p><div class="line">'+button('go','确认还原')+'</div>');
 $('go').onclick=()=>{$('dialog').close();change(()=>d={...furnished(d.location,d.kit),name:d.name,folder:d.folder,uid:d.uid});collapsed=new Set(['课桌椅','摄影机']);tree();grid=tags=true;mode='move';$('home').click()}
};
function addAtom(o){
 if(Object.keys(d.items).length>=50)throw Error('每场最多支持 50 个对象');
 const spot=placement(d,timeline.time,o);
 if(!spot)toast('没有找到空位，已放在中心，请手动调整');
 Object.assign(o,spot||{x:0,z:0});
 change(()=>{
  d.sel='extra'+(++d.seq);d.items[d.sel]=o;
  collapsed.delete('道具与陈设');$('right').scrollTop=0
 });
 $('left').querySelector('[data-prop="'+d.sel+'"]')?.scrollIntoView({block:'nearest'})
}
function openPlanner(){
 timeline.stop();
 layoutDialog({scene:d,time:timeline.time,parts:project.story?.parts||[],ratio:aspect(project.story?.brief?.ratio),
  apply({scene,fresh,part}){
   collapsed.delete('道具与陈设');
   if(part){
    const next=validateNewTake(project,part,scene);
    delete part.drafts;part.link=next.uid;part.bindings=[];
    appendScene(next);toast('已关联 '+part.head+' · 请核对站位及道具');return
   }
   if(fresh){appendScene(scene);return}
   change(()=>{d=scene});toast('已装配 · Ctrl + Z 可整组撤销')
  },
  render(scene,dest,fresh,preview,compare){
   const [w,depth]=planCatalog[scene.location].size.match(/[\d.]+/g).map(Number);
   const r=Math.max(scene.shell?.w||w,scene.shell?.d||depth);
   const shot={preview,compare,w:scene.shell?.w||w,d:scene.shell?.d||depth,h:scene.shell?.h||3.2,x:r*.56,y:r*.73,z:r*.91,mm:31};pointAt(shot,0,.52,0);
   view.plate(scene,fresh?0:timeline.time,shot,dest,1080,'original',1.55,d,timeline.time,false);
   stage();film()
  }
 })
}
$('atomOpen').onclick=()=>pickAtom(null,a=>addAtom({...item(propName(a),'atom',0,0),size:d.shell?.furnishingScale??1,asset:a.ref}),openPlanner);
$('add').onclick=()=>{
 dialog('添加到片场','<div class="line">'+button('atomAdd','原子模型库')+button('planAdd','空间装配')+'</div><div class="line">'+button('addA','人物 A')+button('addB','人物 B')+'</div><div class="line">'+button('addBox','纸箱')+button('addPlant','盆栽')+button('addCam','摄影机')+'</div><div class="line">'+button('addBench','长椅')+button('addBag','书包')+button('addCar','轿车')+'</div><div class="line">'+button('addDesk','办公桌')+button('addChair','单椅')+button('addRound','圆桌')+'</div><div class="line">'+button('addSofa','沙发')+button('addLow','茶几')+'</div><div class="line">'+button('addPin','点光源')+button('addSoftbox','定向灯箱')+'</div>');
 $('planAdd').onclick=()=>{$('dialog').close();openPlanner()};
 $('atomAdd').onclick=()=>{$('dialog').close();$('atomOpen').click()};
 for(const box of [false,true])$(box?'addSoftbox':'addPin').onclick=()=>{
  $('dialog').close();
  const list=Object.values(d.items);if(list.filter(o=>o.kind==='lamp').length>=4||list.length>=50)return toast('每场最多 4 盏局部灯、50 个对象');
  change(()=>{
   d.sel='extra'+(++d.seq);const l=d.items[d.sel]=lamp(box,d.seq);l.x+=.5*list.filter(o=>o.kind==='lamp'&&o.box===box).length;
   aimLamp(l,d.items.xia);collapsed.delete('灯光');$('right').scrollTop=0
  });$('left').scrollTop=$('left').scrollHeight
 };
 for(const [id,kind,name] of [['A','a','人物 A'],['B','b','人物 B'],['Box','box','纸箱'],['Plant','plant','盆栽'],['Cam','cam','摄影机'],['Bag','bag','书包'],['Bench','bench','长椅'],['Car','car','轿车'],['Desk','officeDesk','办公桌'],['Chair','chair','单椅'],['Round','cafeTable','圆桌'],['Sofa','sofa','沙发'],['Low','table','茶几']])$('add'+id).onclick=()=>{
  $('dialog').close();if(kind==='cam')return newCamera();
  if(Object.keys(d.items).length>=50)return toast('每场最多支持 50 个对象');
  if(['officeDesk','chair','cafeTable','sofa','table'].includes(kind))identify(project);
  change(()=>{d.seq++;d.sel='extra'+d.seq;d.items[d.sel]=item(name+' '+d.seq,kind,-1.8+((d.seq+1)%5)*.87,1.85,180);collapsed.clear()});toast('拖动新对象调整位置')
 }
};
$('thirds').onclick=()=>{$('thirds').classList.toggle('on');$('guides').classList.toggle('on')};
timeline=createTimeline({get:()=>d,displayName,choose,change,commit,snapshot,view,toast,dragTarget:start,
 draw(fast,cut){
  stage(fast);film();
  if(cut)tree();
  if(!fast)props()
 },
 finish(changed){
  if(changed)refresh();
  else{props();tree();save()}
 }
});
const presets=shotPresets({ratio:()=>aspect(project.story?.brief?.ratio),scene:()=>d,namedItems,timeline,toast,apply(index,next){
 const t=d.at===index?timeline.time:shotStart(d,index);
 const old=d.at,scroll=$('right').scrollTop;
 timeline.setTime(t);d.sel='cam';timeline.focus();
 const before=snapshot();
 editOptical(c=>Object.assign(c,next));
 commit(before);view.update(d);tree();props();stage();film();
 const card=$('clips').children[index];
 card.title=next.name+' · '+next.sec+' 秒 · '+next.mm+' mm';
 card.querySelector('b').textContent=next.name;
 view.frameAt(d,shotStart(d));view.film(cameraAt(d,shotStart(d)),card.firstChild,320,'original',aspect(project.story?.brief?.ratio));view.frameAt(d,t);timeline.cam.layout();timeline.cursor();
 $('right').scrollTop=old===index?scroll:0;
 toast('CAM '+num(index+1)+' · '+next.name+' · '+next.mm+' mm')
}});
const roam=roamKeys({enabled:()=>walking&&!timeline.playing&&!document.querySelector('dialog[open]'),move:(x,y,z)=>view.travel(x,y,z),render:fast=>view.stage(grid,tags,fast)});
resizeTimeline();
document.addEventListener('pointerdown',e=>{
 if(timeline.playing&&!e.target.closest('#runScene'))timeline.stop()
},true);
new ResizeObserver(()=>{if($('railScroll').clientWidth)timeline.layout()}).observe($('railScroll'));
let rangeStart=0,rangeEnd=0,onlyShot=null;
let playing=false,offset=0,startTime=0,lastIdx=-1,raf,lastRender=-1;
function showFrame(t){
 offset=clamp(t,rangeStart,rangeEnd);
 const mapped=onlyShot===null?cutAt(d,offset):null;
 const i=onlyShot??mapped?.i??shotAt(d,offset),source=mapped?.time??offset,s=cameraAt(d,source,i);
 const animated=s.frames||s.follow||Object.values(d.items).some(o=>!o.hide&&(o.states?.length||o.keys?.length||o.moves?.some(c=>c.start<=Math.max(source,lastRender)&&c.start+c.duration>=Math.min(source,lastRender))));
 if(i!==lastIdx||animated&&(!playing||source-lastRender>=1/20||offset>=rangeEnd)){
  view.frameAt(d,source,playing&&animated);const ratio=aspect($('ratioMode').value);
  view.film(cameraAt(d,source,i,true),$('big'),playing&&animated?864:1440,$('lookMode').value,ratio);lastRender=source
 }
 if(i!==lastIdx||s.frames){lastIdx=i;$('cinName').textContent='CAM '+num(i+1)+'　'+s.name+'　·　'+s.mm+' mm'}
 $('clock').textContent=(offset-rangeStart).toFixed(1)+' / '+(rangeEnd-rangeStart).toFixed(1)+' 秒';$('seek').value=offset;track($('seek'))
}
function tick(now){showFrame(Math.max(0,(now-startTime)/1000));if(offset>=rangeEnd)pause();else raf=requestAnimationFrame(tick)}
function pause(){cancelAnimationFrame(raf);playing=false;$('toggle').innerHTML=icon('play');if($('cinema').open&&Math.max($('big').width,$('big').height)===864){lastIdx=-1;showFrame(offset)}}
function play(){if(offset>=rangeEnd)offset=rangeStart;startTime=performance.now()-offset*1000;playing=true;$('toggle').innerHTML=icon('pause');raf=requestAnimationFrame(tick)}
function setRange(i){
 onlyShot=i;rangeStart=i===null?0:round(shotStart(d,i)+(d.shots[i].inSec||0));rangeEnd=i===null?cutLength(d):round(rangeStart+takeLength(d.shots[i]));
 $('seek').min=rangeStart;$('seek').max=rangeEnd;
 $('rangeMode').value=i===null?'all':'shot'
}
function redrawCinema(){lastIdx=-1;showFrame(offset)}
$('rangeMode').onchange=()=>{
 const resume=playing;pause();setRange($('rangeMode').value==='all'?null:cutAt(d,offset).i);
 offset=rangeStart;redrawCinema();if(resume)play()
};
$('lookMode').onchange=$('ratioMode').onchange=redrawCinema;
function cinema(auto,single=false){
 pause();lastIdx=-1;lastRender=-1;setRange(single?d.at:null);$('cinema').showModal();
 const start=!single?cutStart(d,d.at)+clamp(timeline.time-shotStart(d)-(current().inSec||0),0,takeLength(current())-.0001):timeline.time;
 showFrame(auto?rangeStart:start);if(auto)play()
}
$('deliver').onclick=()=>{pause();deliver(project,d,view,redrawCinema,onlyShot??cutAt(d,offset).i)};
$('play').onclick=()=>cinema(true);$('large').onclick=()=>cinema(false);
$('inspectView').onclick=()=>cameraReport({scene:d,view,timeline,ratio:aspect(project.story?.brief?.ratio),displayName,film,toast});
$('exit').onclick=()=>$('cinema').close();$('cinema').onclose=()=>{pause();view.resetActors();stage();film()};
$('toggle').onclick=()=>playing?pause():play();$('seek').oninput=e=>{pause();showFrame(+e.target.value)};
document.onkeydown=e=>{
 if($('walkReport')?.open)return;
 if($('spaces')?.open||$('cameraReport')?.open||$('delivery')?.open||$('aiDialog')?.open||$('wizard')?.open||$('dialog').open||$('setupCamera').open||$('library').open){if((e.ctrlKey||e.metaKey)&&e.code==='KeyS')e.preventDefault();return}
 if(!document.querySelector('dialog[open]')&&!timeline.dragging&&!drag&&timeline.selection.keyboard(e)){e.preventDefault();return}
 if(manager.shortcut(e))return;
 if(!$('pre').hidden&&!$('cinema').open)return;
 if(e.target.matches('input[type=number]'))return;
 if($('cinema').open){if(e.code==='Space'){e.preventDefault();$('toggle').click()}return}
 if(e.target.matches('select'))return;
 if(e.code==='Space'){e.preventDefault();roam.stop();if(!e.repeat)timeline.play();return}
 if(timeline.playing)timeline.stop();
 if(timeline.dragging||drag)return;
 if(e.code==='KeyK'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();if(!e.repeat)timeline.toggle();return}
 if(walking&&!e.ctrlKey&&!e.metaKey){
  if(e.code==='Escape')$('home').click();
  if(roam.press(e))return
 }
 const id=e.ctrlKey||e.metaKey?(e.code==='KeyZ'?e.shiftKey?'redo':'undo':e.code==='KeyY'?'redo':null):({KeyW:'move',KeyE:'rotate',KeyH:'home',Space:'runScene'})[e.code];
 if(id){e.preventDefault();$(id).click()}
};
manager=createManager({get:()=>project,cacheKey:key,store:save,toast,
 replace(next){
  window.studioSpace?.detach();project=next;histories=project.scenes.map(()=>[[],[]]);switchScene(project.active);pre?.reset()
 }
});
new ResizeObserver(stage).observe($('stage'));
refresh();tools();save();

$('walk').onclick=()=>{top=false;walking=true;view.walk(optical());tools();toast('拖动画面环视 · WASD 移动')};
$('capture').onclick=()=>{
 if(d.shots.length>=24)return toast('每场最多支持 24 镜');
 const frame=view.capture();
 if(frame.y>25||frame.y<0||Math.max(Math.abs(frame.x),Math.abs(frame.z))>90)return toast('请靠近片场再取景');
 newCamera(frame)
};
function switchScene(i){
 if($('dialog').open)$('dialog').close();
 project.active=i;d=project.scenes[i];[undo,redo]=histories[i];
 walking=top=false;mode='move';collapsed=new Set(['课桌椅','摄影机']);view.update(d);view.home();
 $('left').scrollTop=$('right').scrollTop=0;refresh();tools();save()
}
function appendScene(scene){
 project.scenes.push(scene);histories.push([[],[]]);
 switchScene(project.scenes.length-1);toast('已创建第 '+num(project.active+1)+' 场 · '+scene.name)
}
$('libraryBtn').onclick=()=>openLibrary(project,appendScene,s=>{
 const preview=document.createElement('canvas');
 view.plate(s,0,s.shots[0],preview,576,'original',16/9,d,timeline.time,false);
 stage();film();return preview.toDataURL()
});
$('scenes').onclick=()=>sceneList({project,dialog,switchScene,append:appendScene,
 rename(i,name){project.scenes[i].name=name;save()},
 remove(i){
  if(project.scenes.length===1)return;
  for(const part of project.story?.parts||[])if(part.link===project.scenes[i].uid){identify(project);detachPart(part,project.scenes[i])}
  project.scenes.splice(i,1);histories.splice(i,1);
  switchScene(Math.min(project.active-Number(i<project.active),project.scenes.length-1))
 }
});
// Camera framing is always shot-local, even when the inspector is on a performer.
const frame=$('frame');
let framing=null;
frame.title='拖动取景画面调整摇摄和俯仰，滚轮调整本镜焦距';
frame.onpointerdown=e=>{
 if(e.button!==0||framing||drag)return;
 e.preventDefault();frame.setPointerCapture(e.pointerId);
 const c=optical();
 framing={x:e.clientX,y:e.clientY,yaw:c.yaw,tilt:c.tilt,before:snapshot(),scale:20.25/c.mm/frame.clientHeight*180/Math.PI}
};
frame.onpointermove=e=>{
 const f=framing;if(!f)return;
 editOptical(c=>{c.yaw=round(((f.yaw+(e.clientX-f.x)*f.scale+4140)%360)-180);
 c.tilt=round(clamp(f.tilt+(e.clientY-f.y)*f.scale,-89,89))});
 view.update(d);stage();film();if(d.sel==='cam')props()
};
frame.onlostpointercapture=()=>{
 if(!framing)return;commit(framing.before);framing=null;clips()
};
frame.onwheel=e=>{
 if(e.ctrlKey||framing||drag)return;
 e.preventDefault();
 const c=optical(),mm=clamp(c.mm-Math.sign(e.deltaY)*(e.shiftKey?1:3),18,105);
 if(mm===c.mm)return;
 change(()=>editOptical(p=>p.mm=mm))
};
pre=preproduction({
 get:()=>project,save,toast,append:appendScene,manager,
 applySpaces(next){
  for(let i=project.scenes.length;i<next.scenes.length;i++)histories.push([[],[]]);
  histories.length=next.scenes.length;
  project=next;switchScene(project.active)
 },
 previewSpace(s,i,canvas,ratio,t,paths,playing,bay){
  const shot=i<0?{preview:'iso',...templateBounds(s),paths,bay}:cameraAt(s,t,i);
  view.plate(s,t,shot,canvas,playing?720:1100,'original',i<0?1.55:ratio,d,timeline.time,false)
 },
 replaceSet(original,next){
  const index=project.scenes.indexOf(original);
  if(index!==project.active)switchScene(index);
  change(()=>{d=next});view.home();stage();film()
 },
 plate(s,i,canvas,width,mode,ratio,hideCast,offset=0){
  const t=shotStart(s,i)+offset;
  view.plate(s,t,cameraAt(s,t,i),canvas,width,mode,ratio,d,timeline.time,hideCast)
 },
 adjust(i,key,value,subject){
  if(key==='cut')identify(project);
  const s=d.shots[i],t=shotStart(d,i),before=snapshot();
  try{
   if(key==='append'){
    identify(project);d.shots.push(...value)
   }else if(key==='trim'){
    identify(project);const [a,b]=value;
    if(a===0&&b===s.sec){delete s.inSec;delete s.outSec}
    else {s.inSec=a;s.outSec=b}
   }else if(key==='sec'){
    if(!resizeShot(s,value))throw Error('镜头过短，请先减少摄影机关键帧')
   }else if(key==='restore'){
    delete d.cut
   }else if(key==='cut'){
    const list=d.cut??d.shots.map(c=>c.uid);
    list.splice(value,0,...list.splice(list.indexOf(s.uid),1));d.cut=list
   }else if(key==='move'){
    d.shots.splice(value,0,...d.shots.splice(i,1));i=value
   }else if(key==='name')s.name=value;
   else{
    const poses=namedItems(t),actor=poses[subject];
    const lead=Object.values(poses).find(o=>!o.hide&&person(o)&&o!==actor);
    const pose=key==='size'?quickCompose(cameraAt(d,t,i),[actor],value,lead,d.location,undefined,aspect(project.story?.brief?.ratio)):{[key]:value};
    if(s.frames?.length>=3000&&s.frames[0].time!==0)throw Error('摄影机关键帧已满');
    d.at=i;editCamera(d,t,c=>Object.assign(c,pose))
   }
   d.at=i;d.sel='cam';timeline.setTime(shotStart(d,i));commit(before);refresh();return true
  }catch(e){toast(e.message);return false}
 },
 stop(){timeline.stop();roam.stop();timeline.selection.exit();presets.close();timeline.cam.close();timeline.cam.clear();tree();props();timeline.layout();if(walking)$('home').click();stage();film()},
 activate(i){if(i!==project.active)switchScene(i)},
 openShot:selectShot,
 openProp(id){timeline.selection.exit();choose(id)},
 editShot(i,k,v,lineId){
  if(['beat','description','dialogue','intention'].includes(k))identify(project);
  const before=snapshot();project.version=Math.max(project.version,8);
  if(k==='beat'){delete d.shots[i].refs;if(lineId)d.shots[i].beatId=lineId;else delete d.shots[i].beatId}
  if(v)d.shots[i][k]=v;else delete d.shots[i][k];commit(before)
 },
 addShot(i){
  if(d.shots.length>=24){toast('每场最多支持 24 镜');return false}
  change(()=>{
   const {x,y,z,yaw,tilt,mm}=cameraAt(d,shotStart(d,i),i);
   d.shots.splice(i+1,0,{name:'新镜头',sec:3,x,y,z,yaw,tilt,mm});d.at=i+1;d.sel='cam'
  });return true
 }
});
window.studioSpace?.connect({snapshot:()=>{save();return JSON.parse(JSON.stringify(project))},load:async raw=>{await manager.ready;await manager.openSnapshot(decode(JSON.stringify(raw)))}});
