import {createScene} from './project.js';
import {known} from './atlas.js';
import {locationOf,kitChoices,layouts,catalog,groupKits} from './catalog.js';
export {kitChoices};

export function furnished(index,kit){
 const scene=createScene(index);
 if(!kit)return scene;
 if(!kitChoices(scene.template).some(([id])=>id===kit))throw Error('此空间不支持所选家具组合');
 if(catalog[index].family){
  scene.kit=kit;
  if(kit==='empty'){
   for(const [id,o] of Object.entries(scene.items))if(id.startsWith('extra'))o.hide=true;
   return scene
  }
  if(Object.hasOwn(groupKits,kit)){
   const [,table,seat]=groupKits[kit];
   const put=(name,x,yaw=0)=>{scene.items['extra'+(++scene.seq)]={kind:known[name]||'unit:'+name,name,x,y:0,z:0,yaw,size:1}};
   put(table,0,90);
   for(const sign of [-1,1]){
    const x=sign*(kit==='garden'?1.21:1.06);
    put(seat,x,-90*sign);
    Object.assign(scene.items[sign<0?'xia':'yu'],{x,z:0,sit:true,yaw:-90*sign})
   }
   return scene
  }
 }
 const donor=createScene(locationOf(kit));
 scene.kit=kit;
 for(const id of [...(layouts[scene.template]?.objects||[]),'bag']){
  if(scene.items[id])scene.items[id].hide=true
 }
 // Keep built-ins recoverable. Only instantiate pieces in the selected set.
 for(const id of layouts[kit].objects){
  const o=donor.items[id];
  if(scene.items[id]?.kind===o.kind)scene.items[id]=o;
  else scene.items['extra'+(++scene.seq)]=o
 }
 scene.items.xia=donor.items.xia;scene.items.yu=donor.items.yu;
 scene.shots=donor.shots;
 return scene
}
