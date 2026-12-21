import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const dir=path.dirname(fileURLToPath(import.meta.url));
const rules=JSON.parse(fs.readFileSync(path.join(dir,'scale-rules.json'),'utf8'));
export function verifyScale(m){
 const errors=[],found=new Set(),coord=m.coordinateSystem||{};
 if(coord.unit!==rules.unit||coord.up!==rules.up)errors.push('要求米制，Y 轴朝上');
 for(const a of m.assets){
  if(!a.size||a.size.length!==3||a.size.some(v=>!Number.isFinite(v)||v<=0)){errors.push(a.id+' 尺寸无效');continue}
  if(a.bounds&&a.size.some((n,i)=>Math.abs(a.bounds.max[i]-a.bounds.min[i]-n)>.01))errors.push(a.id+' 尺寸与包围盒不符');
  const r=rules.surfaces[a.id];if(!r)continue;
  const h=a.anchors?.find(p=>p.id===r[0])?.position?.[1];
  if(!(h>=r[1]&&h<=r[2]&&h<=a.size[1]+.01))errors.push(a.id+' '+r[3]+' 应为 '+r[1]+'–'+r[2]+' m');
  found.add(a.id)
 }
 if(errors.length)throw Error(errors.join('\n'));
 return {release:m.releaseId,dimensions:m.assets.length,surfaces:found.size}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 console.log(verifyScale(JSON.parse(fs.readFileSync(process.argv[2]||path.resolve(dir,'../dist/manifest.json'),'utf8'))))
}
