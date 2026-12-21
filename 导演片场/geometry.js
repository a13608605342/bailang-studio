import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const v=(...a)=>new T.Vector3(...a);
const materials=new Map(),cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,24,15),cyl=new T.CylinderGeometry(1,1,1,32);
for(const geo of [cube,orb,cyl])geo.userData.shared=true;
function add(p,obj,x,y,z){p.add(obj);obj.position.set(x,y,z);return obj}
function group(p,x=0,y=0,z=0){return add(p,new T.Group(),x,y,z)}
function shape(p,g,c,x,y,z,w=1,h=1,d=1){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.87}));
 const o=add(p,new T.Mesh(g,materials.get(c)),x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;return o
}
function box(p,c,x,y,z,w,h,d,r=0){return r?shape(p,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z):shape(p,cube,c,x,y,z,w,h,d)}
const ball=(p,c,...args)=>shape(p,orb,c,...args);
const tube=(p,c,x,y,z,r,h)=>shape(p,cyl,c,x,y,z,r,h,r);
function beam(p,c,a,b,r,r2=r){
 const u=v(...a),t=v(...b),len=u.distanceTo(t);
 const o=shape(p,new T.CylinderGeometry(r2,r,len,16),c,...u.clone().lerp(t,.5).toArray());
 o.quaternion.setFromUnitVectors(v(0,1,0),t.sub(u).normalize());return o
}
const soft=document.createElement('canvas');soft.width=soft.height=128;
const ctx=soft.getContext('2d'),grad=ctx.createRadialGradient(64,64,1,64,64,64);
grad.addColorStop(0,'#211813ac');grad.addColorStop(.55,'#31251b4a');grad.addColorStop(1,'#21110a00');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(soft),transparent:true,depthWrite:false});
function shade(p,w,d,y=.009){const o=add(p,new T.Mesh(new T.PlaneGeometry(w,d),shadowMat),0,y,0);o.rotation.x=-Math.PI/2}
const ivory=0xe6dfd3,wood=0xba9471,dark=0x685343,ink=0x47474a,sage=0x749183;
function plant(p,x,y,z,k){
 const a=group(p,x,y,z);a.scale.setScalar(k);
 shape(a,new T.CylinderGeometry(.26,.18,.43,32),ivory,0,.215,0);
 tube(a,dark,0,.432,0,.236,.02);
 for(let i=0;i<17;i++){
  const h=.89+i*.055,dir=i*2.4,r=.5-.015*i,u=r*Math.cos(dir),w=r*Math.sin(dir);
  beam(a,0x536852,[0,.4,0],[u,h,w],.009);
  const leaf=ball(a,[0x769271,0x557763,0x87996a][i%3],u,h,w,.115,.28,.035);
  leaf.quaternion.setFromUnitVectors(v(0,1,0),v(u,.16+.01*i,w).normalize())
 }shade(a,1,1)
}
function art(p,x,y,z,w,h){
 const a=group(p,x,y,z);
 box(a,dark,0,0,0,w,h,.06);box(a,0xf9f3e7,0,0,.035,w-.05,h-.05,.02);
 ball(a,0xca865b,w*.13,h*.15,.049,h*.17,h*.17,.003);
 box(a,0x91a79c,-w*.13,-h*.14,.055,w*.55,h*.35,.012);
 box(a,0x49616a,w*.14,-h*.24,.066,w*.52,h*.19,.01)
}
function sign(p,text,x,y,z,w,h,rot,bg='#254d55',fg='#fff4d6'){
 const c=document.createElement('canvas');c.width=512;c.height=128;
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);g.fillStyle=fg;
 g.textAlign='center';g.textBaseline='middle';g.font='bold 67px Microsoft YaHei';g.fillText(text,256,66,480);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
 add(p,m,x,y,z).rotation.y=rot
}

export {add,group,shape,box,ball,tube,beam,shade,ivory,wood,dark,ink,sage,plant,art,sign};
