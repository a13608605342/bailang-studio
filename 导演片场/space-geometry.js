import SAT from 'sat';
import {rules,breadth} from './scale.js';
const sizes={sofa:[3,1],car:[2,4.5],table:[1.6,.9],officeDesk:[1.8,.8],bench:[2,.65],pupil:[.9,1.15],plant:[.6,.6],a:[.62,.62],b:[.62,.62]};
const rad=Math.PI/180;
export function box(x,z,w,d,yaw=0,type='old'){
 const poly=new SAT.Box(new SAT.Vector(x,z),w,d).toPolygon();
 poly.translate(-w/2,-d/2).setAngle(-yaw*rad);
 return {poly,x,z,w,d,yaw,type}
}
export function footprintBox(o,type,gap=0,row){
 const [w,,d]=row?.size||[];
 const [a,b]=w?[w,d]:sizes[o.kind]||[.9,.9];
 const clearance=type==='reserve'?rules.useSpace[o.asset?.id]||0:0;
 const shift=(o.asset?.id.includes('chair')?-1:1)*clearance/2;
 const width=['a','b'].includes(o.kind)?breadth(o)+.08:a*o.size;
 return box(o.x+shift*Math.sin(o.yaw*rad),o.z+shift*Math.cos(o.yaw*rad),width+.06+gap*2,b*o.size+.06+gap*2+clearance,o.yaw,type)
}
