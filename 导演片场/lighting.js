import {catalog} from './catalog.js';
import * as T from 'three';
const rad=Math.PI/180;
// Interpolate a small set of white balance swatches in linear space.
const palette=[[2600,0xffb66e],[3800,0xffdfad],[4600,0xffe4bf],[5600,0xfff7ef],[6500,0xffffff],[8000,0xc6deff]];
function tint(k){
 const i=palette.findIndex(([temp],idx)=>idx&&temp>=k),[a,lo]=palette[i-1],[b,hi]=palette[i];
 return new T.Color(lo).lerp(new T.Color(hi),(k-a)/(b-a))
}
export function createLamp(box){
 const g=new T.Group();
 if(box){
  const spot=new T.SpotLight();
  spot.castShadow=true;spot.shadow.mapSize.set(768,768);spot.shadow.normalBias=.012;
  spot.shadow.bias=-.00025;spot.shadow.camera.near=.08;
  spot.target.position.set(0,0,-1);
  g.add(spot,spot.target)
 }else g.add(new T.PointLight());
 return g
}
export function applyLamp(g,l){
 const lamp=g.children[0];
 g.rotation.set(l.box?l.tilt*rad:0,l.yaw*rad,0,'YXZ');
 lamp.color.copy(tint(l.temperature));
 lamp.distance=l.box?16:9;
 lamp.intensity=l.power*(l.box?.44:.115);
 if(l.box){
  lamp.angle=rad*l.beam*.5*(l.grid?.55:1);
  lamp.penumbra=l.soft?.88:.12;
  lamp.shadow.radius=l.soft?5:.85;
  if(l.soft)lamp.intensity*=.85
 }
}
export function sunVector(d){
 const pitch=d.elevation*rad,yaw=d.lightDir*rad;
 return new T.Vector3(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw))
}
export function applySun({sun,skyLight,fill},d){
 sun.position.copy(sunVector(d)).multiplyScalar(d.location===2?16:8.5);
 sun.color.copy(tint(d.sunTemp));sun.intensity=d.sun*.0205;
 sun.shadow.radius=d.sunSoft?6:1;
 skyLight.intensity=d.ambient*.0156;fill.intensity=d.ambient*.0065
}
function lampSymbol(honeycomb){
 return '<svg viewBox="0 0 48 44" width="48" height="44" fill="none" stroke-linejoin="round">'+
 '<path d="M8 16 5 12 12 8 19 11 21 21 13 26 8 23Z" fill="#252a34" stroke="#8d9099"/>'+
 '<path d="M13 11 26 4 42 9 39 28 24 37 10 26Z" fill="#323844" stroke="#161920" stroke-width="2"/>'+
 '<path d="M12 13 25 18 40 10 M25 18 24 35" stroke="#838998"/>'+
 '<path class="panel" d="M20 17 41 10 40 29 20 37Z" fill="currentColor" stroke="#252831" stroke-width="2"/>'+
 (honeycomb?'<path d="M21 24 40 17M21 30 40 23M27 15V33M34 13V31" stroke="#412e20" stroke-opacity=".65" stroke-width="1.6"/>':'')+
 '<path d="m9 21 1 9 9 9 10-4" stroke="#191c24" stroke-width="2.5"/><circle cx="11" cy="22" r="2.3" fill="#c5c7cf"/></svg>'
}
// All indicators are editor overlays. Only illumination is rendered by the camera.
export function drawFixtures(root,d,project,start){
 function display(id,origin,axis,k,power,name,grid=false){
  const [x,y,z]=project(...origin.toArray());
  if(Math.abs(z)>1||x<0||y<0||x>root.clientWidth||y>root.clientHeight)return;
  const selected=d.sel===id;
  const handle=document.createElement('div');
  handle.className='fixture '+(axis?'lightbox':'pinlight')+(selected?' chosen':'')+(power?'':' dark');
  handle.dataset.id=id;handle.style.left=x+'px';handle.style.top=y+'px';
  handle.style.setProperty('--light','#'+tint(k).getHexString());
  handle.style.setProperty('--strength',String(power?Math.min(1,.56+power*.008):0));
  handle.title=id==='light'?'主光 · 左右拖动改方位，上下拖动改高度角':name+' · 拖动移位，Shift 拖动升降';
  if(axis){
   const [a,b]=project(...origin.clone().add(axis).toArray());
   const angle=Math.atan2(b-y,a-x);
   const mirror=Math.cos(angle)<0;
   const turn=mirror?Math.atan2(b-y,x-a):angle;
   handle.innerHTML='<div class="throw"></div><div class="fixtureBody">'+lampSymbol(grid)+'</div>';
   handle.firstChild.style.transform='rotate('+angle+'rad)';
   handle.lastChild.style.transform='scaleX('+(mirror?-1:1)+') rotate('+(turn-.55)+'rad)'
  }else handle.innerHTML='<i></i>';
  if(selected){
   const caption=document.createElement('span');caption.textContent=name+(power?'':' · 关');handle.append(caption)
  }
  handle.onpointerdown=e=>{if(e.button===0)start(e,id)};
  root.append(handle)
 }
 const u=sunVector(d);
 const origin=u.clone().multiplyScalar(catalog[d.location].light[2]);origin.y+=.56;
 display('light',origin,u.clone().negate(),d.sunTemp,d.sun,'主光');
 for(const [id,l] of Object.entries(d.items)){
  if(l.kind!=='lamp'||(l.hide&&d.sel!==id))continue;
  const axis=l.box?new T.Vector3(0,0,-1).applyEuler(new T.Euler(l.tilt*rad,l.yaw*rad,0,'YXZ')):null;
  display(id,new T.Vector3(l.x,l.y,l.z),axis,l.temperature,l.hide?0:l.power,l.name,l.grid)
 }
}
