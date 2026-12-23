import {applyScale,stature,surface} from './scale.js';
import {atomMesh,loaded} from './atoms.js';
import {stateAt} from './prop-state.js';
import {visibilityProbe} from './visibility.js';
import {localBounds} from './walk-report.js';
import {dimensions} from './format.js';
import {sample,itemPose,movesAtTime} from './motion.js';
import {catalog} from './catalog.js';
import * as T from 'three';
import {createLamp,applyLamp,applySun} from './lighting.js';
import {v,room,model} from './set.js';
const rad=Math.PI/180,layer=1;
export function setup(canvas){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 const world=new T.Scene(),sets=new Map();let night=false,active=-1,setKey,shellData,lights,walking=false;
 const foot=v(),look=new T.Euler(0,0,0,'YXZ');
 function release(root){
  root.traverse(o=>{
   if(o.isLight)o.dispose();
   if(o.geometry&&!o.geometry.userData.shared)o.geometry.dispose();
   if(o.material?.userData?.instanceTint)o.material.dispose()
  });
  world.remove(root)
 }
 function switchSet(id,preview,shell){
  active=id;shellData=shell;setKey=shell?JSON.stringify(shell):id;
  if(!sets.has(setKey)){
   if(sets.size>=4){const [key,old]=sets.entries().next().value;release(old.root);sets.delete(key)}
   const root=new T.Group();world.add(root);sets.set(setKey,{root,lights:room(root,id,shell)})
  }
  for(const [i,set] of sets)set.root.visible=i===setKey;
  lights=sets.get(setKey).lights;if(!preview)home()
 }
 const perspective=new T.PerspectiveCamera(38,1,.02,100),plan=new T.OrthographicCamera(-6,6,5,-5,.02,100),cam=new T.PerspectiveCamera(35,16/9,.02,100);
 let displaced=false,actors=[];
 function pose(g,p){
  g.position.set(p.x,p.y,p.z);g.rotation.y=p.yaw*rad;g.pose?.(p)
 }
 // During playback, bake only the set shadows once. The soft ground patches
 // still move with the performers. Restore full shadows for inspection.
 const cachedShadows=[];
 function previewShadows(on){
  if(on===Boolean(cachedShadows.length))return;
  if(on){
   for(const [g] of actors)g.traverse(mesh=>{if(mesh.castShadow){cachedShadows.push(mesh);mesh.castShadow=false}})
  }else{
   for(const mesh of cachedShadows)mesh.castShadow=true;
   cachedShadows.length=0
  }
  renderer.shadowMap.needsUpdate=true
 }
 // Keep the picked object, scale and movement track. Only its visible model changes.
 function appearance(g,o){
  const ref=o.asset,flipped=!!o.flipped;
  const hit=ref&&loaded(ref);
  if(g.userData.asset!==ref?.sha||g.userData.available!==!!hit||g.userData.look!==o.look||!g.children.length){
   for(const child of [...g.children]){g.remove(child);release(child)}
   const mesh=ref?atomMesh(ref,o.look):model(o.kind);
   if(o.kind==='phone'||hit?.row.role==='phone'||flipped){
    const bounds=new T.Box3().setFromObject(mesh);
    g.userData.flipOffset=bounds.max.y+bounds.min.y
   }
   g.add(mesh);
   Object.assign(g.userData,{asset:ref?.sha,available:!!hit,flipped:false,look:o.look});
   renderer.shadowMap.needsUpdate=true
  }
  if(g.userData.flipped!==flipped){
   const mesh=g.children[0];
   mesh.rotation.z=flipped?Math.PI:0;
   mesh.position.y=flipped?(g.userData.flipOffset??hit?.row.size[1]??.45):0;
   g.userData.flipped=flipped;renderer.shadowMap.needsUpdate=true
  }
 }
 function frameAt(scene,t,preview=false){
  previewShadows(preview);
  for(const [id,o] of Object.entries(scene.items)){
   if(o.hide)continue;
   const g=objects.get(id);
   if(g&&o.states)appearance(g,stateAt(o,t));
   if(!movesAtTime(scene.items,id))continue;
   if(g){
    const pos=itemPose(scene.items,id,t);pose(g,pos);displaced=true;
    if(id===scene.sel){mark.position.copy(g.position);mark.rotation.y=g.rotation.y}
   }
  }
  if(displaced&&!preview)renderer.shadowMap.needsUpdate=true
 }
 function resetActors(){
  previewShadows(false);
  if(!displaced)return;
  for(const [g,o] of actors)pose(g,sample(o,0));
  displaced=false;renderer.shadowMap.needsUpdate=true
 }
 let eye=perspective;plan.layers.enable(layer);
 eye.layers.enable(layer);cam.layers.enable(2);
 const grid=new T.GridHelper(80,80,0x555861,0x40434c);grid.position.y=-.26;grid.layers.set(layer);world.add(grid);
 const rig=new T.Group(),mark=new T.Group(),objects=new Map();
 const yellow=0xffcf55;
 function line(p,pts,color,opacity=1){
  const obj=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(t=>v(...t))),new T.LineBasicMaterial({color,transparent:true,opacity,depthTest:false}));
  p.add(obj);obj.renderOrder=3;return obj
 }
 function marker(p,geo,c,x,y,z){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true}));m.position.set(x,y,z);m.renderOrder=4;p.add(m);return m
 }
 const ring=marker(mark,new T.RingGeometry(.95,1,80),yellow,0,.04,0);ring.rotation.x=-Math.PI/2;
 const arrow=marker(mark,new T.ConeGeometry(.075,.19,3),yellow,0,.04,.53);arrow.rotation.x=Math.PI/2;
 const beams=[-1,1].map(()=>line(rig,[[0,0,0],[1,0,-2]],0xffdfa4,.62));
 const body=marker(rig,new T.BoxGeometry(.39,.26,.285),0x222733,0,0,0);
 marker(rig,new T.CylinderGeometry(.158,.085,.22,16),yellow,0,0,-.235).rotation.x=-Math.PI/2;
 marker(rig,new T.BoxGeometry(.19,.067,.11),0x333740,0,.16,0);
 marker(rig,new T.BoxGeometry(.24,.11,.012),0x768497,0,0,.144);
 for(const g of [rig,mark]){g.traverse(o=>o.layers.set(layer));world.add(g)}
 const pivot=v();let dist,az,el,top=false;
 function home(over=false){
  walking=false;top=over;eye=top?plan:perspective;eye.layers.disable(2);
  const [yaw,pitch,range,above]=catalog[active<0?0:active].orbit;
  az=over?0:yaw;el=over?1.57079:pitch;
  dist=shellData?Math.max(shellData.w,shellData.d)*(over?1.7:1.65):over?above:range;
  pivot.set(0,over?0:active===2?1.56:.92,active===0?(over?.66:.24):0)
 }
 function walk(s){
  home();walking=true;foot.set(s.x,s.y,s.z);look.set(s.tilt*rad,s.yaw*rad,0,'YXZ');eye.layers.enable(2)
 }
 function travel(x,y,z){
  foot.add(v(x,0,z).applyAxisAngle(v(0,1,0),look.y));foot.y=T.MathUtils.clamp(foot.y+y,.18,10);
  for(const k of ['x','z'])foot[k]=T.MathUtils.clamp(foot[k],-22,22)
 }
 function capture(){
  const dir=eye.getWorldDirection(v()),round=n=>+n.toFixed(2);
  return {x:round(eye.position.x),y:round(eye.position.y),z:round(eye.position.z),yaw:round(Math.atan2(-dir.x,-dir.z)/rad),tilt:T.MathUtils.clamp(round(Math.asin(dir.y)/rad),-89,89),mm:Math.round(10.125/Math.tan(eye.fov*rad/2))}
 }
 home();
 function update(data,preview=false){
  resetActors();actors=[];
  if(setKey!==(data.shell?JSON.stringify(data.shell):data.location))switchSet(data.location,preview,data.shell);
  const list=data.items,shot=data.shots[data.at];
  for(const [id,g] of objects){
   if(!list[id]||g.userData.clearTop!==list[id].clearTop||g.userData.kind!==list[id].kind||g.userData.box!==list[id].box||g.userData.sit!==list[id].sit){
    release(g);objects.delete(id)
   }
  }
  for(const [id,o] of Object.entries(list)){
   let g=objects.get(id);
   const prop=o.kind==='atom'||o.kind==='phone';
   if(!g){g=prop?new T.Group():o.kind==='lamp'?createLamp(o.box):model(o.kind,o.sit,o.clearTop);objects.set(id,g);world.add(g);g.userData={id,clearTop:o.clearTop,sit:o.sit,kind:o.kind,box:o.box}}
   if(prop)appearance(g,o);
   g.position.set(o.x,o.y,o.z);g.rotation.y=o.yaw*rad;g.visible=!o.hide;applyScale(g,o);
   if(g.pose&&!movesAtTime(list,id))g.pose(sample(o,0));
   if(g.pose||movesAtTime(list,id))actors.push([g,o]);
   if(o.kind==='lamp')applyLamp(g,o)
  }
  applySun(lights,data);night=data.ambient<50&&data.sun<42;
  renderer.shadowMap.needsUpdate=true;
  placeCamera(shot);
  const item=list[data.sel];mark.userData.show=mark.visible=!!item&&!item.hide&&item.kind!=='lamp';
  if(mark.visible){
   mark.position.set(item.x,item.y,item.z);mark.rotation.y=item.yaw*rad;
   const dims=item.asset&&loaded(item.asset)?.row.size;
   const s=dims?Math.max(.18,Math.hypot(dims[0],dims[2])/2):({pupil:.98,officeDesk:.96,lectern:.91,cafeTable:.57,table:.95,letter:.285,sofa:1.59,plant:.51})[item.kind]||.41;
   ring.scale.setScalar(s*(item.size||1));arrow.position.z=ring.scale.x+.115
  }
 }
 // Updating an optical pose does not change scene objects or shadows.
 function placeCamera(shot){
  rig.position.set(shot.x,shot.y,shot.z);rig.rotation.set(shot.tilt*rad,shot.yaw*rad,0,'YXZ');
  beams.forEach((b,i)=>{const p=b.geometry.attributes.position;p.setXYZ(1,(i?1:-1)*2.55*18/shot.mm,0,-2.55);p.needsUpdate=true;b.frustumCulled=false});
 }
 function draw(dest,camera,w,h,source=world){
  if(dest.width!==w||dest.height!==h){dest.width=w;dest.height=h}
  const c=renderer.domElement;
  if(c.width<w||c.height<h)renderer.setSize(Math.max(c.width,w),Math.max(c.height,h),false);
  renderer.setViewport(0,0,w,h);renderer.setScissor(0,0,w,h);renderer.setScissorTest(true);
  renderer.render(source,camera);dest.getContext('2d').drawImage(c,0,c.height-h,w,h,0,0,w,h)
 }
 // Keep the cutaway open for high/wide angles outside the physical set.
 function cameraWalls(c){
  const {x,y}=c.position;
  const [side,height]=catalog[active].wall;
  if(shellData||x<side&&y<height)c.layers.enable(2);
  else c.layers.disable(2)
 }
 const clay=[0xeeeeee,0xef915c,0x5b9fde,0x64bfaa,0xb98adb,0xe6bd59].map(color=>new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide}));
 function modelPass(mode,render){
  if(mode==='original')return render();
  const restore=[];
  function shade(root,mat){
   root.traverseVisible(o=>{
    if(o.isLight){
     const color=o.color;o.color=new T.Color(0xffffff);restore.push(()=>o.color=color);
     if(o.groundColor){const ground=o.groundColor;o.groundColor=new T.Color(0xdedede);restore.push(()=>o.groundColor=ground)}
    }
    if(!o.isMesh||o.layers.mask===2)return;
    const original=o.material;
    if(original.transparent)return;
    o.material=mat;restore.push(()=>o.material=original)
   })
  }
  try{
   shade(sets.get(setKey).root,clay[0]);
   let n=0;
   for(const g of objects.values()){
    const cast=mode==='cast'&&['a','b'].includes(g.userData.kind);
    shade(g,cast?clay[1+n++%(clay.length-1)]:clay[0])
   }
   render()
  }finally{for(const restoreOne of restore)restoreOne()}
 }
 function film(shot,dest,w=640,mode='original',ratio=16/9){
  cam.position.set(shot.x,shot.y,shot.z);cameraWalls(cam);cam.rotation.set(shot.tilt*rad,shot.yaw*rad,0,'YXZ');
  cam.aspect=ratio;cam.fov=2*Math.atan(10.125/shot.mm)/rad;cam.updateProjectionMatrix();
  renderer.setClearColor(mode!=='original'?0xc5c9cd:night?0x192841:active?0xd0e4ef:0xe6e2da);
  const [width,height]=dimensions(w,ratio);
  modelPass(mode,()=>draw(dest,cam,width,height))
 }
 // A set plate borrows the renderer but never the editor's selection or orbit.
 function plate(scene,t,shot,dest,width,mode,ratio,restore,time,hideCast=true){
  try{
   update(scene,true);frameAt(scene,t);
   if(hideCast)for(const g of objects.values())if(['a','b'].includes(g.userData.kind))g.visible=false;
   renderer.shadowMap.needsUpdate=true;
   if(shot.preview==='iso')isoView(shot,dest,width,ratio);
   else if(shot.preview==='scale')scaleView(scene,shot,dest,width,ratio);
   else film(shot,dest,width,mode,ratio)
  }finally{update(restore,true);frameAt(restore,time)}
 }
 function isoView({w,d,h,paths,bays,bay,boardX,entry,exit,landing=0},dest,width,ratio){
  const c=new T.OrthographicCamera(-1,1,1,-1,.01,200);
  const centre=v(0,(h-(landing?1.3:0))/2,landing/2);
  c.position.copy(centre).add(v(30,19,30));c.lookAt(centre);c.updateMatrixWorld();
  const extents=new T.Box3(v(-w/2,landing?-1.6:0,-d/2),v(w/2,h,d/2+landing)).applyMatrix4(c.matrixWorldInverse);
  const span=Math.max(extents.max.y,extents.max.x/ratio)*1.045;
  c.top=span;c.bottom=-span;c.left=-span*ratio;c.right=span*ratio;c.updateProjectionMatrix();
  renderer.setClearColor(0x20242b);draw(dest,c,...dimensions(width,ratio));
  if(paths){
   const ctx=dest.getContext('2d'),unit=dest.width/900;
   ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
   const project=(x,y,z)=>{
    const p=v(x,y,z).project(c);
    return [(p.x+1)*dest.width/2,(1-p.y)*dest.height/2]
   };
   if(bays){
    ctx.strokeStyle='#c6ffed9c';ctx.lineWidth=unit*1.6;ctx.setLineDash([6*unit,5*unit]);
    for(const edge of [-.74,.74]){
     ctx.beginPath();ctx.moveTo(...project(edge,.035,entry.z));ctx.lineTo(...project(edge,.035,exit.z));ctx.stroke()
    }
    ctx.setLineDash([])
   }
   for(const {keys,color} of paths){
    const line=keys.filter((k,i)=>!i||k.x!==keys[i-1].x||k.z!==keys[i-1].z).map(k=>project(k.x,.04,k.z));
    if(line.length<2)continue;
    const [x,y]=line.at(-1),[a,b]=line.at(-2),angle=Math.atan2(y-b,x-a);
    ctx.beginPath();ctx.moveTo(...line[0]);
    for(const point of line.slice(1))ctx.lineTo(...point);
    for(const offset of [-.53,.53]){
     ctx.moveTo(x,y);ctx.lineTo(x-11*unit*Math.cos(angle+offset),y-11*unit*Math.sin(angle+offset))
    }
    ctx.strokeStyle='#121924bf';ctx.lineWidth=5.5*unit;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=2.8*unit;ctx.stroke();
    ctx.beginPath();ctx.arc(...line[0],4*unit,0,2*Math.PI);ctx.fillStyle=color;ctx.fill()
   }
   if(bays){
    const label=([x,y],title,dy)=>{
     ctx.font='600 '+14*unit+'px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
     const width=ctx.measureText(title).width+20*unit;
     const cx=Math.max(width/2+4,Math.min(dest.width-width/2-4,x)),cy=Math.max(18*unit,Math.min(dest.height-18*unit,y+dy*unit));
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(cx,cy);ctx.lineWidth=1.6*unit;ctx.strokeStyle='#ffd36c';ctx.stroke();
     ctx.fillStyle='#ffd36c';ctx.beginPath();ctx.arc(x,y,3.4*unit,0,Math.PI*2);ctx.fill();
     ctx.fillStyle='#15171ee6';ctx.beginPath();ctx.roundRect(cx-width/2,cy-14*unit,width,28*unit,5*unit);ctx.fill();
     ctx.fillStyle='#ffdb85';ctx.fillText(title,cx,cy)
    };
    label(project(boardX,1.81,bays[bay].board),'公告栏 · '+bays[bay].label,-68);
    label(project(entry.x,.04,entry.z),'楼梯口',44);
    label(project(exit.x,.04,exit.z),'走廊尽头',48)
   }
   ctx.restore()
  }
 }
 function scaleView(scene,shot,dest,width,ratio){
  const line=new T.Scene(),list=[],seen=new Set();
  line.add(new T.HemisphereLight(0xffffff,0xbac1cc,1.85));
  const light=new T.DirectionalLight(0xfff8e6,2.1);light.position.set(4,6,4);line.add(light);
  const entries=Object.entries(scene.items);
  const actors=entries.filter(([,o])=>!o.hide&&['a','b'].includes(o.kind)).slice(0,2);
  const entrance=scene.shell?.door&&sets.get(setKey).root.getObjectByName('shellEntrance');
  if(entrance){
   const g=entrance.clone(true);g.position.set(0,0,0);
   list.push({g,w:1.24,height:g.userData.opening,name:'入口门洞'});line.add(g)
  }
  for(const [id,o] of [...actors,...entries.filter(([,o])=>shot.compare.includes(o))]){
   if(o.asset&&seen.has(o.asset.id))continue;
   if(o.asset)seen.add(o.asset.id);
   const original=objects.get(id);if(!original)continue;
   original.pose?.({seated:0,phase:0,stride:0,running:false,arm:0});
   const g=original.clone(true);
   original.pose?.({seated:+!!o.sit,phase:0,stride:0,running:false,arm:0});
   g.visible=true;g.position.set(0,0,0);g.rotation.set(0,0,0);
   const row=o.asset&&loaded(o.asset)?.row;
   const info=row&&surface(row,o.size),height=row?row.size[1]*o.size:stature(o);
   const w=Math.max(1.08,row?row.size[0]*o.size:.72);
   list.push({g,w,height,name:o.name,info});line.add(g)
  }
  const total=list.reduce((n,o)=>n+o.w+.15,0),height=Math.max(2.05,...list.map(o=>o.height+.25));
  const span=Math.max(height/.69,(total+.85)/ratio),left=-total/2-.64;
  const baseline=(1+height/span)/2;
  const c=new T.OrthographicCamera(left,left+span*ratio,span*baseline,span*(baseline-1),.01,60);
  c.position.set((total+.85-span*ratio)/2,0,10);c.updateMatrixWorld();
  let x=-total/2;
  for(const o of list){o.g.position.x=x+o.w/2;x+=o.w+.15}
  renderer.setClearColor(0x1d232c);
  const [w,h]=dimensions(width,ratio);
  draw(dest,c,w,h,line);
  const ctx=dest.getContext('2d'),k=h/span,y=m=>h*baseline-m*k;
  ctx.save();ctx.font='16px sans-serif';ctx.textBaseline='middle';
  for(let i=0;i<=height*2;i++){
   const Y=y(i/2);
   ctx.strokeStyle=i?'#ffffff35':'#c4cdd9';ctx.beginPath();ctx.moveTo(66,Y);ctx.lineTo(w-12,Y);ctx.stroke();
   ctx.fillStyle='#adb8ca';ctx.fillText((i/2).toFixed(1)+' m',8,Y)
  }
  ctx.textAlign='center';
  for(const o of list){
   const X=(o.g.position.x-c.position.x-left)*k;
   ctx.fillStyle='#e8edf5';ctx.fillText(o.name,X,y(0)+22,o.w*k);
   ctx.fillStyle='#ffda80';ctx.fillText(Math.round(o.height*100)+' cm',X,y(o.height)-15,o.w*k);
   if(o.info)ctx.fillText(o.info.label+' '+Math.round(o.info.y*100)+' cm',X,y(0)+45,o.w*k)
  }
  ctx.restore()
 }
 function project(x,y,z){
  const p=v(x,y,z).project(eye);
  return [(p.x+1)*canvas.clientWidth/2,(1-p.y)*canvas.clientHeight/2,p.z]
 }
 function stage(showGrid,showTags,fast=false){
  grid.visible=showGrid&&!walking;rig.visible=showTags&&!walking;mark.visible=!walking&&mark.userData.show;
  const w=canvas.clientWidth,h=canvas.clientHeight;eye.aspect=w/h;
  const radius=dist*Math.max(1,(top?1:(active===0?1.33:1.29))/eye.aspect);
  if(top){plan.top=radius*.345;plan.bottom=-plan.top;plan.right=plan.top*eye.aspect;plan.left=-plan.right}
  eye.position.setFromSphericalCoords(top?20:radius,Math.PI/2-el,az).add(pivot);eye.lookAt(pivot);eye.updateProjectionMatrix();
  if(walking){eye.position.copy(foot);eye.rotation.copy(look);cameraWalls(eye)}
  renderer.setClearColor(walking?night?0x192841:0xd0e4ef:0x2d3038);const ratio=fast?Math.min(1,800/w):Math.min(devicePixelRatio,1.6);draw(canvas,eye,Math.round(w*ratio),Math.round(h*ratio));
  const axes=[[1,0,0,'#e48a85','X'],[0,1,0,'#8bc995','Y'],[0,0,1,'#83aff5','Z']];
  const [cx,cy]=project(...pivot.toArray());
  document.getElementById('axis').innerHTML='<svg width="72" height="66">'+axes.map(([x,y,z,c,t])=>{
   const [ex,ey]=project(pivot.x+x,pivot.y+y,pivot.z+z),f=22*radius*.69/h,u=36+(ex-cx)*f,l=33+(ey-cy)*f;
   return '<path stroke="'+c+'" stroke-width="1.6" d="M36 33L'+u+' '+l+'"/><circle fill="'+c+'" cx="'+u+'" cy="'+l+'" r="7"/><text fill="#202128" x="'+u+'" y="'+(l+3.3)+'" font-weight="bold" font-size="9" text-anchor="middle">'+t+'</text>'
  }).join('')+'</svg>'
 }
 const ray=new T.Raycaster();ray.layers.enable(1);
 function cursor(e){
  const b=canvas.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},eye);return ray.ray
 }
 function pick(e,only=null){
  cursor(e);
  const target=only&&objects.get(only);
  if(target?.visible&&ray.intersectObject(target,true).some(h=>h.object.visible))return only;
  if(rig.visible&&ray.intersectObject(body).length)return 'cam';
  let m=ray.intersectObjects([...objects.values()].filter(g=>g.visible),true).find(h=>h.object.visible)?.object;
  while(m&&!m.userData.id)m=m.parent;
  return m?.userData.id
 }
 function point(e,y){return cursor(e).intersectPlane(new T.Plane(v(0,1,0),-y),v())}
 function pan(dx,dy){
  const k=(top?plan.top*2:eye.position.distanceTo(pivot)*.69)/canvas.clientHeight;
  pivot.addScaledVector(v(1,0,0).applyQuaternion(eye.quaternion),-dx*k);pivot.addScaledVector(v(0,1,0).applyQuaternion(eye.quaternion),dy*k)
 }
 function orbit(dx,dy){if(walking){look.y-=dx*.006;look.x=T.MathUtils.clamp(look.x-dy*.006,-1.49,1.49);return}if(top){pan(dx,dy);return}az-=dx*.008;el=T.MathUtils.clamp(el+dy*.007,.1,1.56)}
 function zoom(delta){dist=T.MathUtils.clamp(dist*Math.exp(delta*.001),2.1,55)}
 function inspector(ratio){
  const probe=visibilityProbe(renderer,world,objects,ratio);
  return {sample:id=>probe.sample(cam,id),dispose:probe.dispose}
 }
 return {inspector,bounds:id=>localBounds(objects.get(id)),frameAt,resetActors,walk,travel,capture,update,placeCamera,film,plate,stage,home,pan,orbit,zoom,pick,project,point}
}
