import {scaleDefaults} from './scale.js';
import {itemsAt} from './motion.js';
import {quickCompose,quickSizes} from './composition.js';
import {known,unitNames} from './atlas.js';
const actor=o=>o.kind==='a'||o.kind==='b';
export function timeLight(s,part){
 if(!part?.info||s.custom)return;
 if(/夜|晚间|凌晨|night/i.test(part.when)){
  Object.assign(s,{sun:19,ambient:38,sunTemp:7200,elevation:19,sunSoft:true});
  Object.assign(s.items.key,{hide:false,power:62,temperature:3400})
 }else if(/黄昏|傍晚|薄暮|日落|黎明/.test(part.when))Object.assign(s,{sun:63,ambient:64,sunTemp:3400,elevation:15})
}
export function castActors(s,part){
 const units=Object.values(s.items),cast=units.filter(actor);
 const visible=part.people.filter(n=>!part.info?.assets?.some(a=>a.name===n&&a.voiceOnly));
 const add=o=>{if(Object.keys(s.items).length<50)s.items['extra'+(++s.seq)]=o};
 const voiceFree=visible.map(n=>cast.find(o=>o.name===n));
 for(const o of cast)o.hide=true;
 for(const [i,n] of visible.entries()){
  const match=voiceFree[i]||cast.find(o=>o.hide&&!voiceFree.includes(o));
  if(match){match.name=n;delete match.hide}
  else add({kind:i%2?'b':'a',name:n,x:(i%4-1.5)*.84,y:0,z:1.29+(Math.floor((i-2)/4)*.83),yaw:170,...scaleDefaults(i%2?'b':'a')})
 }
 if(visible.some(n=>!Object.values(s.items).some(o=>actor(o)&&!o.hide&&o.name===n)))
  throw Error('本场没有足够的演员位置，请先精简陈设')
}
function castScene(s,part){
 castActors(s,part);
 const units=Object.values(s.items);
 const add=o=>{if(Object.keys(s.items).length<50)s.items['extra'+(++s.seq)]=o};
 const tables={'unit:书案':.84,'unit:餐桌':.84,'unit:方桌':.84,bench:.489,table:.49,cafeTable:.75,chiefDesk:.79,officeDesk:.77,lectern:1.068};
 const desk=units.filter(o=>!o.hide&&tables[o.kind]).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0];
 let small=0,big=0;
 for(const name of part.props){
  const existing=Object.values(s.items).find(o=>!actor(o)&&o.name===name);
  if(existing){delete existing.hide;continue}
  const kind=/蓝.*信封/.test(name)?'blueEnvelope':/信封|信件/.test(name)?'letter':/手机|移动终端/.test(name)?'phone':/书包|背包/.test(name)?'bag':/报告|文件|合同/.test(name)?'report':/咖啡杯|茶杯|水杯/.test(name)?'cup':Object.hasOwn(known,name)?known[name]:unitNames.includes(name)?'unit:'+name:null;
  if(!kind)continue;
  const tiny=['unit:木匣','unit:账册','letter','blueEnvelope','phone','report','cup'].includes(kind);
  const obj={kind,name,x:0,y:0,z:0,yaw:0,...scaleDefaults(kind)};
  if(tiny&&desk&&small<3){
   const rad=desk.yaw*Math.PI/180,dx=small===0?0:small===1?.28:-.28,dz=desk.kind==='cafeTable'?-.19:0;
   obj.x=desk.x+dx*Math.cos(rad)+dz*Math.sin(rad);obj.yaw=desk.yaw;
   obj.y=desk.y+tables[desk.kind]*desk.size+.002;obj.z=desk.z+dz*Math.cos(rad)-dx*Math.sin(rad);small++
  }else{obj.x=(big%4-1.5)*.76;obj.z=1.07+.84*Math.floor(big/4);big++}
  add(obj)
 }
}
export function stageDrafts(s,part,ratio=16/9,cast=false,resolve){
 if(part.info||cast)castScene(s,part);
 const source=s.shots[0];let t=0;
 const seed=Object.fromEntries(['x','y','z','yaw','tilt','mm'].map(k=>[k,source[k]]));
 s.shots=part.drafts.map(c=>{
  let pose=seed;
  const objects=Object.values(itemsAt(s,t)).filter(o=>!o.hide&&o.kind!=='lamp');
  t=Number((t+c.sec).toFixed(2));
  const actors=objects.filter(o=>['a','b'].includes(o.kind));
  const matched=resolve?resolve(objects,c.target):objects.filter(o=>o.name===c.target);
  const subject=matched.length===1?matched[0]:null,size=quickSizes.indexOf(c.framing);
  // An unknown actor must never be silently mapped to a different performer.
  if(size>=0&&subject){
   try{pose=quickCompose(seed,[subject],size,actors.find(o=>o!==subject),s.location,c.mm,ratio)}catch{pose=seed}
  }
  return {...pose,...c}
 });
 s.at=0;s.sel='cam';delete s.cut;delete part.drafts
}
