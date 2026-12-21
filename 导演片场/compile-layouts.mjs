// Freeze validated local transforms alongside their immutable model release.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const core=path.resolve(process.argv[2]||'../whitebox-asset-db','src/core');
const load=name=>import(pathToFileURL(path.join(core,name+'.js')));
const {createIndex}=await load('search'),{assemble}=await load('assemble'),{resolve}=await load('resolve');
const catalog=JSON.parse(fs.readFileSync(new URL('../本地双端/data/objects/models/manifest.json',import.meta.url)));
const index=createIndex(catalog),groups=[];
for(const c of catalog.clusters){
 const variants=[];
 for(const v of Object.keys(c.variants)){
  const intent=resolve(index,'',{room:{width:20,depth:20,height:5}});
  const plan=assemble(index,intent,{clusterId:c.clusterId,variant:v,tryOtherYaws:false});
  const items=plan.instances.map(({assetId:id,position:[x,y,z],yaw,size})=>{
   const row=catalog.assets.find(a=>a.id===id);
   if(!row)throw Error(id);
   return {id,x,y,z,yaw,size}
  });
  if(c.clusterId==='cluster_monitor_kit'){
   const desk=catalog.assets.find(a=>a.id==='furniture_executive_desk_01');
   const top=desk.anchors.find(a=>a.type==='support');
   for(const o of items)o.y+=top.position[1];
   items.unshift({id:desk.id,x:0,y:0,z:0,yaw:0,size:1})
  }
  variants.push({v,items})
 }
 groups.push({id:c.clusterId,name:c.name,variants})
}
fs.writeFileSync(new URL('./layouts.json',import.meta.url),JSON.stringify({release:catalog.releaseId,groups},null,2));
console.log(catalog.releaseId,groups.length,groups.flatMap(c=>c.variants).length)
