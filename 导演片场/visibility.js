import * as T from 'three';
import {dimensions} from './format.js';

// Two depth passes in the same camera. First measure the in-frame silhouette,
// then keep the nearest opaque surface at every pixel, including the room.
export function visibilityProbe(renderer,world,objects,ratio){
 const [w,h]=dimensions(384,ratio),target=new T.WebGLRenderTarget(w,h);
 const pixels=new Uint8Array(w*h*4),front=new Uint8Array(w*h*4),materials=new Map();
 function ink(code,side){
  const key=code*4+side;
  if(!materials.has(key)){
   const color=new T.Color().setRGB(code/255,code===1?1:0,0);
   materials.set(key,new T.MeshBasicMaterial({color,side,toneMapped:false,fog:false}))
  }
  return materials.get(key)
 }
 function sample(camera,id){
  const subject=objects.get(id);
  if(!subject?.visible)return {verdict:'hidden'};
  const previous=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color());
  const alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.needsUpdate;
  const owners=new Map(),ids=[null,id,null],changes=[];
  try{
   for(const [key,g] of objects){
    if(!g.visible)continue;
    const code=key===id?1:ids.push(key)-1;
    g.traverseVisible(m=>{if(m.isMesh)owners.set(m,code)})
   }
   world.traverseVisible(m=>{
    if(!m.layers.test(camera.layers)||!m.material)return;
    const code=owners.get(m)??2,mat=m.material,mask=m.layers.mask;
    changes.push({m,mat,mask,code});
    if(!m.isMesh||mat.visible===false||mat.transparent&&(!mat.depthWrite||mat.opacity<.55)){m.layers.mask=0;return}
    m.material=ink(code,mat.side??T.FrontSide)
   });
   renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(target);renderer.setClearColor(0,1);
   renderer.render(world,camera);renderer.readRenderTargetPixels(target,0,0,w,h,front);
   for(const {m,code} of changes)if(code!==1)m.layers.mask=0;
   renderer.render(world,camera);renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
   const blockers=new Map();let total=0,seen=0,border=false;
   for(let n=0;n<w*h;n++){
    const k=n*4;
    if(!pixels[k+1])continue;
    total++;
    if(n<w||n>=w*(h-1)||n%w===0||n%w===w-1)border=true;
    if(front[k+1])seen++;
    else blockers.set(front[k],1+(blockers.get(front[k])||0))
   }
   if(!total){
    const box=new T.Box3().setFromObject(subject);
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    return {verdict:frustum.intersectsBox(box)?'tiny':'outside'}
   }
   const blocker=[...blockers].sort((a,b)=>b[1]-a[1])[0];
   const verdict=total<16?'tiny':seen<total*.9?'blocked':border?'cropped':'clear';
   return {verdict,visible:Math.round(100*seen/total),coverage:100*seen/(w*h),blocker:ids[blocker?.[0]]}
  }finally{
   for(const {m,mask,mat} of changes){m.layers.mask=mask;m.material=mat}
   renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha);renderer.shadowMap.needsUpdate=shadow
  }
 }
 return {sample,dispose(){target.dispose();for(const m of materials.values())m.dispose()}}
}
