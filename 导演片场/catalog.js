import {atlas} from './atlas.js';
// Persist the stable key, never the gallery's sort order.
export const catalog=[
 {key:'living',aliases:['客厅','起居室'],similar:['住宅','家中','公寓'],tags:['内景','沙发','对谈'],name:'现代客厅',category:'住宅',size:'8 × 6.4 m',summary:'双人沙发、茶几和落地窗，留出两侧的过肩机位。',orbit:[.46,.57,12.95,14.5],wall:[3.88,3.2],light:[-1.43,1.76,3.42]},
 {key:'hall',aliases:['学校过道','教学楼走廊','校园走廊'],similar:['过道','走廊','长廊'],tags:['内景','跟拍','长轴'],name:'学校走廊',category:'校园',size:'4.6 × 15 m',summary:'三间教室门、公告栏和窗边长廊，适合纵深走位。',orbit:[.96,.61,21.4,24],wall:[2.1,3.16],light:[-1.36,2.23,3.05]},
 {key:'street',aliases:['街道','城市街道','马路'],similar:['路口','街头','街边'],tags:['外景','车辆','人行道'],name:'现代街道',category:'街景',size:'12 × 18 m',summary:'沿街店铺、人行横道与路灯，可调整轿车位置。',orbit:[.82,.67,29.9,28],wall:[5.72,6.1],light:[1.06,1.6,4.85]},
 {key:'class',aliases:['教室','课堂','班级教室'],similar:['课室','自习室'],tags:['内景','课桌','黑板'],name:'普通教室',category:'校园',size:'9.6 × 9.6 m',summary:'讲台、黑板与四列课桌椅。课桌椅可以逐组移动，调整中间过道。',orbit:[.55,.64,17.8,17],wall:[4.66,3.4],light:[-2.9,.35,4.5]},
 {key:'office',aliases:['教师办公室','教员室'],similar:['办公室','办公区','工位','办公隔间','写字楼'],tags:['内景','办公桌','双人对谈'],name:'教师办公室',category:'校园',size:'8.4 × 7 m',summary:'双工位、档案柜与窗边会谈区，可调整桌椅和两人的距离。',orbit:[.46,.58,14.65,15],wall:[4.05,3.4],light:[-2.03,1.38,3.78]},
 {key:'cafe',aliases:['咖啡店','咖啡馆','咖啡厅'],similar:['餐厅','甜品店'],tags:['内景','临窗','反打'],name:'街角咖啡馆',category:'商业',size:'9.6 × 8 m',summary:'咖啡吧台、临窗座位与双人圆桌，适合面对面对话和反打。',orbit:[.51,.61,16.85,16],wall:[4.66,3.4],light:[-2.3,1.74,4.18]},
 {key:'neutral',aliases:['通用占位空间','空房间','占位空间'],similar:[],tags:['内景','白模','临时搭景','空房'],name:'通用摄影棚',category:'基础空间',size:'10 × 8 m',summary:'一米网格、标尺、双人站位。先用空棚排戏，之后换景保留机位与动作。',orbit:[.49,.61,16,16],wall:[4.85,3.6],light:[-2.6,1.95,3.2]},
 {key:'executive-office',aliases:['主管办公室','人事主管办公室','总经理办公室','总裁办公室','经理室','高管办公室'],similar:['主管室','总裁室','经理办公室','总监办公室'],tags:['内景','商务','反打','报告','落地窗','办公桌','双人对谈'],name:'主管办公室',category:'商务办公',size:'9 × 7.6 m',summary:'落地窗、胡桃木书墙与会客区。独立屏幕、文件和咖啡杯，可调整双椅与过肩机位。',orbit:[.45,.57,15.9,16],wall:[4.36,3.4],light:[-2.25,1.54,3.68]}
];
// Older keys remain resolvable for saved stage files.
catalog[7].aliases=catalog[7].aliases.filter(a=>!['总裁办公室','总裁办'].includes(a));
catalog.push(...atlas);
export const locationOf=key=>catalog.findIndex(entry=>entry.key===key);

const normalize=value=>value.toLowerCase().replace(/[\s·（）()【】]/g,'');
// Suggestions and catalog availability are deliberately separate from a director's manual links.
export function sceneMatch(place){
 const title=normalize(place);
 if(!title||['未分场','未命名场景'].includes(title))return {kind:'unknown',index:-1};
 const exact=catalog.findIndex(t=>[t.name,...t.aliases].some(a=>normalize(a)===title));
 if(exact>=0)return {kind:'exact',index:exact};
 let index=-1,length=0;
 catalog.forEach((t,i)=>{
  for(const token of [t.name,...t.aliases,...t.similar]){
   const key=normalize(token);
   if(key.length>length&&title.includes(key)){length=key.length;index=i}
  }
 });
 return {kind:index<0?'missing':'similar',index}
}
export function searchSet(t,term){
 const text=normalize([t.name,t.category,t.summary,...t.tags,...t.aliases,...t.similar].join(' / '));
 return term.trim().split(/\s+/).every(word=>text.includes(normalize(word)))
}

// Compatible central zones share the same floor origin. Walls and fixed details stay in the host.
export const layouts={
 neutral:{name:'清空中心 · 站立对话',objects:[]},
 'executive-office':{name:'主管桌 · 屏幕与文件',objects:['desk','seat','seatB','monitor','report','cup']},
 living:{name:'茶几 · 信件对谈',objects:['table','letter']},
 office:{name:'办公桌 · 双椅',objects:['desk','seat','seatB']},
 cafe:{name:'圆桌 · 双人落座',objects:['round','seat','seatB']}
};
export const groupKits={
  reception:['木桌 · 双椅会面','方桌','木椅'],
  palace:['书案 · 太师椅','书案','太师椅'],
  garden:['石桌 · 对坐','石桌','石凳'],
  evidence:['文件桌 · 问询','方桌','椅'],
  command:['控制台 · 双工位','控制台','椅']
};
export function kitChoices(key){
 const t=catalog[locationOf(key)];
 if(t?.family){
  const ids=t.open?['garden','reception']:t.genre===4||t.genre===5?['palace','reception']:t.genre===7?
    (/霓虹|舱道|星舰|地堡|医疗|厂房/.test(t.shell)?['command','office']:['reception','palace']):['cafe',t.genre===2?'evidence':'office'];
  const options=[['empty','仅空间 · 隐藏所有陈设']];
  if(t.w>=7&&t.d>=7)for(const id of ids)options.push([id,groupKits[id]?.[0]||layouts[id].name]);
  return options
 }
 return Object.hasOwn(layouts,key)?Object.entries(layouts).filter(([id])=>key!==id).map(([id,k])=>[id,k.name]):[]
}
