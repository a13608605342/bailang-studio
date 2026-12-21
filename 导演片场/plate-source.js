import {cameraAt} from './camera-motion.js';
import {itemsAt,shotStart} from './motion.js';

const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj[k]!==undefined).map(k=>[k,obj[k]]));
// Snapshot the actual start pose. Never include scripts, actors, credentials or future motion.
export function plateSource(project,s,i,mode,canvas){
 const t=shotStart(s,i),cam=cameraAt(s,t,i);
 const part=s.uid?project.story?.parts.find(p=>p.link===s.uid):null;
 const visible=Object.entries(itemsAt(s,t)).filter(([,o])=>!o.hide&&!['a','b'].includes(o.kind));
 return {
  format:'bailang-scene-reference',version:2,
  stage:structuredClone(pick(s,['uid','site','template','kit','name','shell','takeFrom','setVersion'])),
  script:part?pick(part,['uid','place','space','when']):undefined,
  camera:{index:i+1,time:t,...pick(cam,['uid','name','x','y','z','yaw','tilt','mm'])},
  reference:{mode,width:canvas.width,height:canvas.height,cast:false},
  lighting:pick(s,['sun','ambient','lightDir','elevation','sunSoft','sunTemp']),
  items:Object.fromEntries(visible.map(([id,o])=>[id,structuredClone(pick(o,['uid','origin','asset','flipped','clearTop','look','kind','name','x','y','z','yaw','size','power','temperature','box','beam','soft','grid','tilt']))]))
 }
}
