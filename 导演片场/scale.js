import rules from './scale-rules.json' with {type:'json'};
export {rules};
export function scaleDefaults(kind){
 const p=rules.actors[kind];
 return p?{size:p.height/rules.base.height,bodyWidth:p.width}:{size:1}
}
export const stature=o=>o.size*rules.base.height;
export const breadth=o=>o.bodyWidth??o.size*rules.base.width;
export function applyScale(g,o){
 const width=o.bodyWidth?breadth(o)/rules.base.width:o.size;
 g.scale.set(width,o.size,o.size)
}
export function surface(row,size=1){
 const rule=rules.surfaces[row.id];if(!rule)return;
 const [anchor,min,max,label]=rule;
 const y=row.anchors.find(a=>a.id===anchor)?.position[1]*size;
 return {label,y,min,max,ok:y>=min&&y<=max}
}
export function roomSize(groups,use,gap,aisle,lookup){
 const key=use==='auto'?rules.use[groups[0].id]||'home':use;
 let [w,d,h]=rules.rooms[key],area=0;
 for(const g of groups){
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const o of g.items){
   const [width,height,depth]=lookup(o).size.map(v=>v*o.size);
   const a=o.yaw*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
   const x=(width*c+depth*s)/2,z=(width*s+depth*c)/2;
   l=Math.min(l,o.x-x);r=Math.max(r,o.x+x);t=Math.min(t,o.z-z);b=Math.max(b,o.z+z);
   h=Math.max(h,o.y+height+.15)
  }
  const [x,z]=g.yaw%180?[b-t,r-l]:[r-l,b-t];
  w=Math.max(w,x+1.1);d=Math.max(d,z+1.25);
  area+=(x+gap)*(z+gap)
 }
 const k=Math.max(1,Math.sqrt((area*1.17+3)/(w*d)));
 const ceil=v=>Math.ceil(v*10-1e-7)/10;
 return {w:ceil(w*k+(aisle ? .95 : 0)),d:ceil(d*k),h:ceil(h),key}
}
