import {rules,roomSize,breadth} from './scale.js';
import {solve,zones} from './layout-search.js';
import {layoutBrief} from './layout-brief.js';
import SAT from 'sat';
import library from './layouts.json' with {type:'json'};
import {assets,loadAtom,loaded} from './atoms.js';
import {catalog,locationOf} from './catalog.js';
import {createScene,pointAt} from './project.js';
import {castActors,stageDrafts,timeLight} from './staging.js';
import {cameraAt} from './camera-motion.js';
import {itemsAt,route} from './motion.js';
import {logEvent} from './diagnostics.js';

import {box,footprintBox} from './space-geometry.js';
const rad=Math.PI/180;
function objectBox(o,type,gap){return footprintBox(o,type,gap,o.asset&&loaded(o.asset)?.row)}
function obstacles(scene,t,shell,aisle){
 const list=[];
 for(const o of Object.values(itemsAt(scene,t)))if(!o.hide&&o.kind!=='lamp')list.push(objectBox(o,['a','b'].includes(o.kind)?'cast':'old'));
 for(const o of Object.values(scene.items)){
  if(o.hide||!['a','b'].includes(o.kind))continue;
  const path=route(o);
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j],dx=b.x-a.x,dz=b.z-a.z;
   list.push(box((a.x+b.x)/2,(a.z+b.z)/2,(breadth(o)+.15),Math.hypot(dx,dz)+(breadth(o)+.15),Math.atan2(dx,dz)/rad,'cast'))
  }
 }
 let t0=0;
 for(const [i,s] of scene.shots.entries()){
  let previous=null;
  const times=new Set([0,...(s.frames||[]).map(f=>f.time)]);
  if(s.follow)for(let u=.5;u<s.sec;u+=.5)times.add(u);
  for(const u of [...times].sort((a,b)=>a-b)){
   const p=cameraAt(scene,t0+u,i,true);
   if(p.y<shell.h){
    const a=previous||p,dx=p.x-a.x,dz=p.z-a.z;
    list.push(box((a.x+p.x)/2,(a.z+p.z)/2,.8,Math.hypot(dx,dz)+.8,Math.atan2(dx,dz)/rad,'camera'))
   }
   previous=p.y<shell.h?p:null
  }
  t0+=s.sec
 }
 if(shell.door)list.push(box((shell.door==='left'?-1:1)*(shell.w/2-1),-shell.d/2+.7,1.35,1.4,0,'door'));
 if(aisle)list.push(box((aisle==='left'?-1:1)*(shell.w/2-.57),0,.94,shell.d,0,'aisle'));
 return list
}
const round=n=>Math.round(n*1000)/1000;
function draw(canvas,shell,rects){
 const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas;
 const scale=Math.min((w-60)/shell.w,(h-60)/shell.d);
 ctx.resetTransform();ctx.clearRect(0,0,w,h);ctx.translate(w/2,h/2);ctx.scale(scale,scale);
 const x=shell.w/2,z=shell.d/2;
 ctx.fillStyle='#272c33';ctx.fillRect(-x,-z,x*2,z*2);
 ctx.lineWidth=1/scale;ctx.strokeStyle='#383e48';ctx.beginPath();
 for(let i=-Math.floor(x);i<=x;i++){ctx.moveTo(i,-z);ctx.lineTo(i,z)}
 for(let i=-Math.floor(z);i<=z;i++){ctx.moveTo(-x,i);ctx.lineTo(x,i)}
 ctx.stroke();ctx.strokeStyle='#9ca7b8';ctx.lineWidth=3/scale;ctx.strokeRect(-x,-z,2*x,2*z);
 ctx.save();ctx.beginPath();ctx.rect(-x,-z,2*x,2*z);ctx.clip();
 for(const b of rects){
  ctx.save();ctx.translate(b.x,b.z);ctx.rotate(-b.yaw*rad);
  const color={peer:'#6fbfff',new:'#ffd26b',old:'#9aa6b9',camera:'#ac9bf5',cast:'#ff9564',door:'#67d6b3',aisle:'#67d6b3'}[b.type];
  ctx.fillStyle=color+'65';ctx.strokeStyle=color;ctx.lineWidth=2/scale;
  ctx.fillRect(-b.w/2,-b.d/2,b.w,b.d);ctx.strokeRect(-b.w/2,-b.d/2,b.w,b.d);
  ctx.restore()
 }
 for(const a of rects.filter(r=>r.label)){
  ctx.beginPath();ctx.arc(a.x,a.z,18/scale,0,Math.PI*2);ctx.fillStyle=a.type==='new'?'#ffd26b':'#85caff';ctx.fill();
  ctx.font='bold '+(21/scale)+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#17191e';ctx.fillText(a.label,a.x,a.z)
 }
 ctx.restore();
 return e=>{const r=canvas.getBoundingClientRect();return {x:round(((e.clientX-r.left)*w/r.width-w/2)/scale),z:round(((e.clientY-r.top)*h/r.height-h/2)/scale)}}
}
function studio(shell,name){
 const s=createScene(locationOf('neutral'));s.shell=shell;s.name=name;
 s.items.xia.z=s.items.yu.z=round(shell.d/2-.55);
 s.items.xia.x=-.85;s.items.yu.x=.85;
 s.shots.length=1;
 const c=s.shots[0];c.name='布景全景';c.z=shell.d/2+.9;c.y=1.72;c.mm=26;pointAt(c,0,1,0);
 return s
}
const labels={simple:'简约',basic:'基础',full:'完整',single:'单人床',double:'双人床','2seat':'双人沙发'};
export function layoutDialog({scene,time,parts=[],apply,render,ratio=16/9}){
 const d=document.createElement('dialog');d.id='layoutStudio';
 d.innerHTML='<div class="planHead"><strong>空间装配</strong><span>最多 6 组 · 先预览再放入片场</span><button id="planAI">AI 布景</button><button id="planClose">关闭</button></div>'+
 '<div id="planTray"><div id="planChips"></div><button id="planPlus">＋ 添加组合</button><button id="planRemove">移除本组</button></div>'+
 '<div class="planBody"><div class="planFields"><label>放置位置<select id="planTarget"><option value="new">新建独立片场</option><option value="here">追加到当前片场</option></select></label>'+
 '<label>家具组合<select id="planSet"></select></label><label>配置<select id="planVariant"></select></label>'+
 '<label>位置偏好<select id="planZone"></select></label>'+
 '<fieldset><legend>空间尺寸 · 米</legend><label>用途与尺寸<select id="planUse"><option value="auto">根据组合推荐</option><option value="home">住宅</option><option value="office">办公</option><option value="public">公共空间</option><option value="outdoor">室外</option><option value="manual">手动设置</option></select></label><div class="planDims">'+['宽','深','高'].map((s,i)=>'<label>'+s+'<input type="number" id="dim'+i+'" min="'+(i===2?2.5:3)+'" max="'+(i===2?6:18)+'" step=".1" value="'+[4.2,3.8,2.8][i]+'"></label>').join('')+'</div>'+
 '<label>后墙入口<select id="planDoor"><option value="left">左侧</option><option value="right">右侧</option><option value="">无门</option></select></label><label><input type="checkbox" checked id="planGlass"> 左墙开窗</label></fieldset>'+
 '<label id="gapField">组间净距<select id="planGap"><option value="0.4">紧凑 · 0.4 m</option><option selected value="0.8">通行 · 0.8 m</option><option value="1.2">宽松 · 1.2 m</option><option value="0">仅避碰</option></select></label><label>预留通道<select id="planAisle"><option value="">不预留</option><option value="left">左侧 0.94 m</option><option value="right">右侧 0.94 m</option></select></label></div>'+
 '<div class="planPreview"><div><button id="planAuto">自动选位</button><button id="planTurn">旋转 90°</button><button id="planFlat">平面图</button><button id="planView">正交轴测</button><button id="planPerspective">透视</button><button id="planCheck">比例校验</button></div>'+
 '<canvas id="planMap" width="960" height="620"></canvas><canvas id="planFilm" hidden></canvas>'+
 '<small>点击指定本组位置　<span>■ 当前组</span>　蓝色其他组　橙色动线　紫色机位　绿色通道</small><p id="planNames"></p></div></div>'+
 '<div class="planFoot"><output></output><button class="primary" id="planApply" disabled>确认装配</button></div>';
 document.body.append(d);d.showModal();d.onclose=()=>d.remove();
 const $=id=>d.querySelector('#'+id),out=d.querySelector('output'),commit=$('planApply'),map=$('planMap'),film=$('planFilm');
 let token=0,result=null,convert,preview='map';
 const target=$('planTarget'),available=parts.filter(p=>p.uid&&!p.link);
 const selectedPart=()=>available.find(p=>target.value==='part-'+p.uid);
 if(available.length){
  const opt=document.createElement('optgroup');opt.label='新建并关联剧本场次';
  for(const p of available)opt.append(new Option((parts.indexOf(p)+1)+' · '+p.head,'part-'+p.uid));
  target.append(opt)
 }
 const caption=d.querySelector('.planPreview small'),legend=caption.innerHTML;
 const group=()=>library.groups[+$('planSet').value];
 for(const [i,g] of library.groups.entries())$('planSet').add(new Option(g.name,i));
 $('planSet').value=String(Math.max(0,library.groups.findIndex(g=>g.id==='cluster_dining_set')));
 function variants(){
  const sel=$('planVariant');sel.replaceChildren();
  group().variants.forEach(({v,items},i)=>sel.add(new Option((labels[v]||(group().id==='cluster_reception'?'三人沙发':group().id==='cluster_kitchen_run'?v+' 柜':v==='1'?'标准':v+' 席'))+' · '+items.length+' 件',i)))
 }
 const make=group=>({group,v:0,origin:null,yaw:0,zone:'auto'});
 let batch=[make(+$('planSet').value)],active=0;
 const selected=()=>batch[active];
 function controls(){
  const o=selected();
  $('gapField').hidden=batch.length<2;
  $('planSet').value=o.group;variants();$('planVariant').value=o.v;
  $('planZone').replaceChildren();
  for(const [value,label] of Object.entries(zones)){
   if(!active&&['near','far'].includes(value))continue;
   $('planZone').add(new Option(label,value))
  }
  $('planZone').value=o.zone;
  $('planPlus').disabled=batch.length>=6;$('planRemove').disabled=batch.length===1;
  const chips=$('planChips');chips.replaceChildren();
  batch.forEach((row,i)=>{
   const b=document.createElement('button');b.textContent=(i+1)+' '+library.groups[row.group].name+(row.origin?' · 固定':'');
   b.setAttribute('aria-pressed',i===active);b.onclick=()=>{active=i;controls();update()};chips.append(b)
  })
 }
 function display(){
  const plan=!result||preview==='map';
  map.hidden=!plan;film.hidden=plan;
  for(const [id,key] of views)$(id).setAttribute('aria-pressed',(plan?'map':preview)===key);
  caption.innerHTML=plan?legend:preview==='scale'?'同一地面 · 正面正交投影 · 当前组每款展示一件 · 标注为实际模型高度':preview==='iso'?'正交轴测 · 远近等比例 · 仅用于布景检查':'透视预览 · 31 mm · 近大远小';
  if(!plan)render(result.scene,film,result.fresh,preview,result.compare)
 }
 async function update(){
  const n=++token;result=null;commit.disabled=true;display();convert=null;
  const fresh=target.value!=='here',g=library.groups[batch[0].group],part=selectedPart();
  const stamp=part&&JSON.stringify(part);
  commit.textContent=part?'装配并关联第 '+(parts.indexOf(part)+1)+' 场':'确认装配';
  d.querySelector('fieldset').disabled=!fresh;
  const dims=[0,1,2].map(i=>+ $('dim'+i).value);
  const [w,depth]=catalog[scene.location].size.match(/[\d.]+/g).map(Number);
  const shell=fresh?{furnishingScale:rules.furnishingScale,w:dims[0],d:dims[1],h:dims[2],door:$('planDoor').value,window:$('planGlass').checked}:scene.shell||{w,d:depth,h:catalog[scene.location].wall[1]};
  if(fresh&&$('planUse').value==='manual'&&![0,1,2].every(i=>dims[i]&&$('dim'+i).checkValidity())){out.textContent='宽深范围 3–18 米，高度 2.5–6 米';return}
  const auto=fresh&&$('planUse').value!=='manual';
  const aisle=$('planAisle').value;
  let s,blocked,solution;
  out.textContent='正在校验模型…';$('planNames').textContent='';
  try{
   const list=await assets(library.release);
   if(n!==token||!d.open)return;
   const groups=batch.map(row=>{
    const g=library.groups[row.group],variant=g.variants[row.v];
    const items=variant.items.map(o=>{
     const a=list.find(r=>r.id===o.id);if(!a)throw Error('组合引用的模型缺失');
     const k=shell.furnishingScale??1;
     const x=round(o.x*k),y=round(o.y*k),z=round(o.z*k),yaw=o.yaw,size=round(o.size*k);
     if(!auto&&y+a.size[1]*size>shell.h)throw Error(a.name+' 超过层高');
     return {x,y,z,yaw,size,kind:'atom',asset:a.ref,name:a.name}
    });
    return {...row,id:g.id,items}
   });
   const members=groups.flatMap(g=>g.items);
   if(members.length+(fresh?4:Object.keys(scene.items).length)>50)throw Error('超过每场 50 个对象的限制，请减少组合或新建片场');
   await Promise.all(members.map(o=>loadAtom(o.asset)));
   if(!d.open||token!==n)return;
   $('planNames').textContent=groups[active].items.map(o=>o.name).join('　·　');
   const gap=+$('planGap').value;
   const fit=auto?roomSize(groups,$('planUse').value,gap,aisle,o=>loaded(o.asset).row):null;
   for(let step=0;step<=18;step++){
    if(auto){
     shell.w=Math.min(18,round(fit.w+.5*step));shell.d=Math.min(18,round(fit.d+.4*step));shell.h=fit.h;
     [shell.w,shell.d,shell.h].forEach((n,i)=>$('dim'+i).value=n)
    }
    s=fresh?studio(shell,g.name+(batch.length>1?'等 '+batch.length+' 组':'')):structuredClone(scene);
    if(part){
     s.name='第 '+(parts.indexOf(part)+1)+' 场 · '+part.place.slice(0,17);
     s.uid=crypto.randomUUID();
     castActors(s,part);
     if(members.length+Object.keys(s.items).length>50)throw Error('加入演员后超过 50 个对象，请减少组合');
     timeLight(s,{when:part.when,info:true});
     if(part.drafts?.length)stageDrafts(s,{drafts:structuredClone(part.drafts)},ratio)
    }
    s.aisle=aisle;
    blocked=obstacles(s,fresh?0:time,shell,aisle);
    convert=draw(map,shell,blocked);
    if(aisle&&blocked.some(b=>b.type==='old'&&SAT.testPolygonPolygon(b.poly,blocked.at(-1).poly)))throw Error('原有陈设占用通道，请改选另一侧或先移动陈设');
    try{solution=solve(groups,shell,blocked,objectBox,gap);break}
    catch(e){
     if(!auto||step===18||batch.some(r=>r.origin)||shell.w===18&&shell.d===18)throw e
    }
   }
   const placed=solution.flatMap(r=>r.placed);
   const shapes=solution.flatMap(({placed},i)=>placed.map((o,j)=>({...objectBox(o,i===active?'new':'peer'),label:j===0?String(i+1):''})));
   for(const o of placed){s.sel='extra'+(++s.seq);s.items[s.sel]=o}
   convert=draw(map,shell,[...blocked,...shapes]);
   result={scene:s,fresh,placed,compare:solution[active].placed,part,stamp};display();commit.disabled=false;
   out.textContent=(auto?'推荐 ':'')+shell.w+' × '+shell.d+' × '+shell.h+' m · '+round(shell.w*shell.d)+' m²　·　'+batch.length+' 组　·　'+selected().yaw+'°　·　'+placed.length+' 件　·　'+(fresh?'新建片场':'保留现有调度')
  }catch(e){if(n===token){result=null;commit.disabled=true;out.textContent=e.message}}
 }
 $('planClose').onclick=()=>d.close();
 const views=[['planFlat','map'],['planView','iso'],['planPerspective','perspective'],['planCheck','scale']];
 for(const [id,key] of views)$(id).onclick=()=>{if(result){preview=key;display()}};
 $('planPlus').onclick=()=>{
  const next=library.groups.findIndex((g,i)=>!batch.some(r=>r.group===i));
  batch.push(make(next<0?0:next));active=batch.length-1;controls();update()
 };
 $('planRemove').onclick=()=>{
  batch.splice(active,1);active=Math.min(active,batch.length-1);
  if(['near','far'].includes(batch[0].zone))batch[0].zone='auto';
  controls();update()
 };
 $('planAI').onclick=()=>{
  const dims=target.value!=='here'?[0,1,2].map(i=>$('dim'+i).value).join(' × ')+' m':scene.shell?[scene.shell.w,scene.shell.d,scene.shell.h].join(' × ')+' m':catalog[scene.location].size;
  layoutBrief(parts,dims,(rows,part)=>{
   if(target.value!=='here')target.value=available.includes(part)?'part-'+part.uid:'new';
   batch=rows;active=0;controls();update()
  },selectedPart())
 };
 $('planAuto').onclick=()=>{selected().origin=null;controls();update()};
 $('planTurn').onclick=()=>{selected().yaw=(selected().yaw+90)%360;update()};
 map.onclick=e=>{if(convert){if(target.value!=='here')$('planUse').value='manual';selected().origin=convert(e);controls();update()}};
 for(const f of d.querySelectorAll('select,input'))f.onchange=()=>{
  const o=selected();
  if(f.id.startsWith('dim'))$('planUse').value='manual';
  if(f.id==='planTarget'){$('planAisle').value=f.value==='here'?scene.aisle||'':'';batch.forEach(r=>r.origin=null)}
  if(f.id==='planSet'){o.group=+f.value;o.v=0}
  if(f.id==='planVariant')o.v=+f.value;
  if(f.id==='planZone'){o.zone=f.value;o.origin=null}
  controls();update()
 };
 commit.onclick=()=>{
  if(!result)return;
  try{
   if(result.part&&(result.part.link||JSON.stringify(result.part)!==result.stamp))throw Error('场次已变化，请重新选择并预览');
   apply(result);logEvent('系统','空间装配 · '+result.placed.length+' 件');d.close()
  }catch(e){commit.disabled=true;out.textContent=e.message}
 };
 for(const f of d.querySelectorAll('input[type=number]'))f.oninput=f.onchange;
 controls();update()
}
