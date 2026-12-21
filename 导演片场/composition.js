const $=id=>document.getElementById(id);
const rad=Math.PI/180,round=n=>Math.round(n*100)/100;
const wrap=n=>Math.round((n+540)%360)-180;
const isActor=o=>o.kind==='a'||o.kind==='b';
const scales=['远景','全景','中景','近景','特写'],pitches={平视:0,俯拍:38,顶拍:89,仰拍:-15};
const lenses=[24,35,50,65,85,105];
const dimensions={'unit:木匣':[.37,.2,.23],'unit:账册':[.23,.055,.31],phone:[.1,.025,.2],blueEnvelope:[.4,.015,.26],chiefDesk:[2.28,.79,1.18],monitor:[.65,.56,.2],report:[.31,.025,.41],cup:[.21,.14,.21],divider:[1.8,1.54,.06],pupil:[1,.98,1.4],officeDesk:[1.7,1.45,.86],chair:[.5,.96,.5],cafeTable:[1.05,1,1.05],lectern:[1.5,1.1,.76],table:[1.45,.69,.85],sofa:[3.1,1.13,1.1],plant:[.95,1.83,.95],lamp:[.1,.1,.1],letter:[.4,.015,.26],box:[.59,.49,.47],car:[1.85,1.4,4],bench:[2,1,.55],bag:[.4,.54,.24]};
function extent(o,size){
 const k=o.size;
 if(isActor(o)){
  // Model-space head centre is 1.646 m when standing and 1.276 m when seated.
  const head=o.sit?1.276:1.646;
  const [centre,height,width]=[[head*.55,3.5,.7],[head*.55,head+.54,.62],[head-.39,1.31,.6],[head-.18,.81,.56],[head-.025,.445,.34]][size];
  return {x:o.x,y:o.y+k*centre,z:o.z,h:height*k,w:width*k,depth:.16*k}
 }
 const [w,h,z]=o.modelSize||dimensions[o.kind]||[1,1,1];
 const span=Math.max(h,w*.63,z*.68,.15)*[3.6,2,1.55,1.26,1.03][size];
 return {x:o.x,y:o.y+h*k/2,z:o.z,h:span*k,w:span*k,depth:Math.min(.3,z*.29)*k}
}
function box(subjects,size){
 const a=subjects.map(o=>extent(o,size));
 const mid=k=>(Math.min(...a.map(t=>t[k]))+Math.max(...a.map(t=>t[k])))/2;
 return {x:mid('x'),y:mid('y'),z:mid('z'),parts:a}
}
// Project the subject bounds on the local camera axes. Both dimensions must fit
// the 36 x 20.25 mm gate, including the nearer subject in a two-shot.
function compose(c,subjects,size,pitch,yaw,mm,ratio){
 const f=box(subjects,size),theta=yaw*rad,phi=pitch*rad;
 const ux=Math.sin(theta),uz=Math.cos(theta),sn=Math.sin(phi),cs=Math.cos(phi);
 let distance=.24;
 for(const p of f.parts){
  const x=p.x-f.x,y=p.y-f.y,z=p.z-f.z,forward=x*ux+z*uz;
  const side=Math.abs(x*uz-z*ux)+p.w*.5;
  const up=Math.abs(y*cs-forward*sn)+p.h*.5*Math.abs(cs)+p.w*.5*Math.abs(sn);
  const depth=forward*cs+y*sn+p.depth;
  distance=Math.max(distance,depth+Math.max(side/(10.125*ratio),up/10.125)*mm)
 }
 const vertical=Math.min(24-f.y,Math.max(.09-f.y,distance*sn));
 const run=distance*cs;
 Object.assign(c,{x:round(f.x+ux*run),y:round(f.y+vertical),z:round(f.z+uz*run),yaw,tilt:round(-Math.atan2(vertical,run)/rad),mm});
 c.tilt=Math.min(89,Math.max(-89,c.tilt));
 return f
}
// In-place changes use the same composition math as camera creation.
export const quickSizes=[...scales,'过肩'];
export function quickCompose(source,targets,size,shoulder,location,lens,ratio=16/9){
 const c={...source},o=targets[0],group=targets.length>1;
 if(size===5){
  if(!isActor(o)||!shoulder)throw Error('过肩需要两名可见人物');
  const dx=shoulder.x-o.x,dz=shoulder.z-o.z,apart=Math.hypot(dx,dz);
  if(apart<.45)throw Error('人物靠得太近，请先拉开站位');
  const nx=dx/apart,nz=dz/apart;
  // Set the foreground shoulder near the edge, with the subject on the opposite third.
  const side=((source.x-o.x)*nz-(source.z-o.z)*nx>=0?1:-1);
  const back=Math.max(.83,Math.min(1.55,apart*.42));
  const mm=lens||Math.round(Math.min(70,Math.max(35,(apart+back)*15)));
  const shift=side*(.11*shoulder.size+back*(11/mm))*(apart+back)/apart;
  const x=shoulder.x+nx*back+nz*shift,z=shoulder.z+nz*back-nx*shift;
  const y=shoulder.y+(shoulder.sit?1.21:1.57)*shoulder.size;
  const tx=o.x-nz*side*(apart+back)*4/mm,tz=o.z+nx*side*(apart+back)*4/mm;
  Object.assign(c,{x:round(x),y:round(y),z:round(z),yaw:round(Math.atan2(x-tx,z-tz)/rad),
   tilt:round(Math.atan2(o.y+(o.sit?1.12:1.49)*o.size-y,Math.hypot(x-tx,z-tz))/rad),mm,
   name:o.name.slice(0,22)+'过肩'})
 }else{
  const actor=isActor(o);
  let yaw=group?groupHeading(targets,source.yaw):source.yaw;
  if(actor&&!group&&size>=2)yaw=wrap(o.yaw+Math.max(-26,Math.min(26,wrap(source.yaw-o.yaw))));
  if(location===1&&size<=1)yaw=Math.max(-18,Math.min(18,yaw));
  const pitch=actor?size<2?10:0:Math.max(12,Math.min(48,-source.tilt));
  compose(c,targets,size,pitch,yaw,lens||[24,35,50,65,85][size],ratio);
  c.name=(group?(targets.length===2?'双人':'群像'):o.name.slice(0,22))+scales[size]
 }
 if(![c.x,c.y,c.z,c.yaw,c.tilt].every(Number.isFinite)||Math.max(Math.abs(c.x),Math.abs(c.z))>100||c.y>25||c.y<0||Math.abs(c.tilt)>89)throw Error('超出机位范围，请换主体或景别');
 return c
}
function groupHeading(people,from){
 if(people.length<2)return from;
 const [a,b]=people;
 const az=wrap(Math.atan2(a.z-b.z,b.x-a.x)/rad);
 return Math.abs(wrap(az-from))>90?wrap(az+180):az
}
function buttons(id,values,choose){
 const root=$(id);root.replaceChildren();
 for(const v of values){
  const el=document.createElement('button');el.textContent=v;el.onclick=()=>choose(v);root.append(el)
 }
}
function highlight(id,value){
 for(const el of $(id).children){
  const on=(el.dataset.preset??el.textContent)===String(value);
  el.classList.toggle('on',on);el.setAttribute('aria-pressed',on)
 }
}
function range(id,val){
 const el=$(id);el.value=val;el.style.setProperty('--p',100*(val-el.min)/(el.max-el.min)+'%')
}
export function setupShot({ratio=16/9,scene,view,original,selection,captured,preview,finish}){
 const modal=$('setupCamera'),select=$('subject'),c=scene.shots[scene.at];
 const entries=Object.entries(scene.items).filter(([,o])=>o.kind!=='lamp'&&!o.hide);
 const actors=entries.filter(([,o])=>isActor(o));
 const lead=entries.find(([id])=>id===selection)?.[0]??actors[0]?.[0]??entries[0]?.[0];
 select.replaceChildren();
 if(actors.length>1)select.add(new Option(actors.length===2?'双人同框':'所有人物','group'));
 for(const [id,o] of entries)select.add(new Option(o.name,id));
 if(!entries.length)select.add(new Option('场景中心','origin'));
 select.value=lead||'origin';
 const source={...original};
 let overrideLens=false;
 let size=2,angle='平视',bearing=0,preset='',anchor=null;
 const subjects=()=>select.value==='group'?actors.map(([,o])=>o):[scene.items[select.value]||{kind:'scene',x:0,y:0,z:0,size:1}];
 const shotNo=String(scene.at+1).padStart(2,'0');
 $('testID').textContent='CAM '+shotNo;
 $('insertInfo').textContent='已插入第 '+shotNo+' 镜';
 $('sourcePreset').textContent=captured?'视口原位':'沿用本镜';

 function render(){
  view.film(c,$('testShot'),800,'original',ratio);
  preview($('testShot'));
  const outside=Math.max(Math.abs(c.x),Math.abs(c.z))>100||c.y>25||c.y<0;
  $('keepShot').disabled=outside;
  $('creationNote').textContent=outside?'机位超出场地范围，请缩短焦距后重新选景别。':'一个分镜对应一个机位，取消将移除这条新分镜。';
  $('testName').textContent=c.name;
  $('testPose').textContent='机高 '+c.y.toFixed(2)+' m　俯仰 '+Math.round(c.tilt)+'°';
  $('testMM').textContent=$('newMM').textContent=c.mm+' mm';
  $('degree').textContent=Math.round(c.yaw)+'°';
  range('newFocal',c.mm);range('bearing',c.yaw);
  highlight('templates',preset);highlight('sizes',anchor?scales[size]:'');
  highlight('angles',anchor?angle:'');highlight('lenses',c.mm);
 }
 function arrange(resetYaw=false){
  const targets=subjects(),group=targets.length>1,o=targets[0],actor=isActor(o);
  if(resetYaw){
   bearing=group?groupHeading(targets,scene.shots[0].yaw):actor?wrap(o.yaw+Math.sign(wrap(scene.shots[0].yaw-o.yaw))*18):wrap(scene.shots[0].yaw);
   if(scene.location===1&&size<=2&&angle!=='顶拍'&&(!actor||group||size<2))bearing=Math.max(-18,Math.min(18,bearing));
  }
  anchor=compose(c,targets,size,pitches[angle],bearing,c.mm,ratio);
  const prefix=angle==='平视'?'':angle==='俯拍'?'俯拍':angle==='顶拍'?'顶拍':'仰拍';
  c.name=group&&size===1&&angle==='俯拍'?'俯全景':(group?(actors.length===2?'双人':'群像'):o.name?.slice(0,5)||'场景')+prefix+scales[size];
  render()
 }
 function template(id){
  preset=id;overrideLens=false;
  if(id==='source'){
   Object.assign(c,source);anchor=null;bearing=source.yaw;render();return
  }
  if(id==='wide'){
   if(actors.length>1)select.value='group';
   size=1;angle='俯拍';c.mm=28
  }else{
   if(select.value==='group')select.value=lead||'origin';
   size=id==='close'?4:2;angle=id==='close'?'平视':'俯拍';
   if(!isActor(subjects()[0])&&id==='close')angle='俯拍';
   c.mm=id==='close'?85:35
  }
  arrange(true)
 }
 function focal(n){overrideLens=true;c.mm=n;render()}
 buttons('sizes',scales,v=>{preset='';size=scales.indexOf(v);if(!overrideLens)c.mm=[24,35,50,65,85][size];arrange(true)});
 buttons('angles',Object.keys(pitches),v=>{preset='';angle=v;arrange(!anchor)});
 buttons('lenses',lenses,focal);
 $('newFocal').oninput=e=>focal(+e.target.value);
 $('bearing').oninput=e=>{
  const yaw=+e.target.value;
  if(anchor){
   const radius=Math.hypot(c.x-anchor.x,c.z-anchor.z);
   c.x=round(anchor.x+Math.sin(yaw*rad)*radius);c.z=round(anchor.z+Math.cos(yaw*rad)*radius)
  }
  c.yaw=bearing=yaw;render()
 };
 select.onchange=()=>{preset='';if(select.value==='group'&&size>1){size=1;if(!overrideLens)c.mm=35}arrange(true)};
 for(const el of $('templates').children)el.onclick=()=>template(el.dataset.preset);
 function end(ok){
  if(!modal.open)return;
  modal.close();finish(ok)
 }
 $('cancelSetup').onclick=$('closeSetup').onclick=()=>end(false);
 modal.oncancel=e=>{e.preventDefault();end(false)};
 $('keepShot').onclick=()=>end(true);
 if(captured)template('source');
 else{
  if(!isActor(subjects()[0]))angle='俯拍';
  c.mm=50;arrange(true)
 }
 modal.showModal()
}
