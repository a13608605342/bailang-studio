import {box,tube,beam,ball,plant,art} from './geometry.js';
import {roof} from './architecture.js';
export function buildUnit(p,n){
 const is=r=>r.test(n),oak=0x956644,dark=0x463739,gray=0x78909a,ivory=0xece4d2,gold=0xd6a24d,red=0xa23830,jade=0x487a72,blue=0x38617a,ice=0x80d9de,stone=0x989692,black=0x293340;
 const c=is(/石|残墙|假山|界碑|岩|铁砧/)?stone:is(/铁|机柜|货架|医疗|实验|手术|监控|水池|管道|控制|电台/)?gray:is(/冰|药柜|妆台|镜柜|厨|病床|玩具/)?ivory:is(/王|龙|宝座|祭坛|喜烛|宫/)?red:oak;
 const B=(...a)=>box(p,...a),T=(...a)=>tube(p,...a),L=(...a)=>beam(p,...a),O=(...a)=>ball(p,...a),sides=[-1,1],pair=f=>sides.forEach(f);
 const legs=(w,h,d)=>pair(x=>pair(z=>B(c,x*w*.43,h/2,z*d*.4,.08,h,.08)));
 const stand=(h=1.5)=>{T(black,0,.05,0,.27,.1);T(c,0,h/2,0,.045,h)};
 const panel=(x,y,z,w,h,color=blue)=>{B(black,x,y,z,w,h,.08);B(color,x,y,z+.046,w*.91,h*.86,.02)};
 const ring=(x,y,z,r,col)=>T(col,x,y,z,r,.1).rotation.x=Math.PI/2;
 if(n==='木匣'){
  B(dark,0,.083,0,.36,.166,.225,.012);B(oak,0,.178,0,.369,.052,.233,.01);
  pair(s=>B(gold,s*.143,.104,0,.013,.208,.236));B(gold,0,.142,.12,.044,.055,.014);ring(0,.137,.124,.014,red).scale.y=.012;return
 }
 if(n==='账册'){
  B(blue,0,.018,0,.225,.036,.31);B(ivory,0,.036,0,.215,.018,.30);B(blue,0,.048,0,.225,.006,.31);
  B(ivory,.065,.053,0,.046,.004,.2);for(let i=-2;i<3;i++)B(ivory,-.1,.055,i*.055,.027,.006,.009);return
 }
 if(is(/树|花坛|竹丛|盆景|莲花|花柱|草垛/)){
  if(is(/竹/)){for(let i=-3;i<4;i++){const h=2.6+Math.cos(i*4);T(jade,i*.18,h/2,.2*Math.cos(i),.055,h);for(let j=0;j<4;j++)O(0x74935a,i*.18+.13*(j%2?1:-1),h-j*.32,0,.26,.08,.13).rotation.z=j*.6}return}
  if(is(/盆景/))return plant(p,0,0,0,.78);
  if(is(/花坛|莲花|草垛/)){T(stone,0,.14,0,.86,.28);for(let j=0;j<10;j++)O(is(/草/)?gold:j%2?jade:0xe5a394,.54*Math.cos(j*1.9),.37,.54*Math.sin(j*1.9),.34,is(/草/)?.66:.2,.29);return}
  const h=is(/花/)?1.48:2.42;T(c,0,h/2,0,.145,h);
  for(let i=0;i<6;i++){const x=.65*Math.cos(i*2.4),z=.65*Math.sin(i*2.4);if(is(/松/))L(jade,[0,1+i*.4,0],[0,2.3+i*.4,0],1.13-i*.13,.04);else {O(is(/花/)?0xdb8d85:i%2?0x659153:jade,x,h+.28*Math.cos(i),z,.71,.8,.7);if(is(/柳/))O(0x80a854,x*2,1.77,z*2,.19,1.23,.22)}}return
 }
 if(is(/床|手术台|躺椅|石棺/)&&!is(/床头/)){
  const w=is(/大床|架子/)?1.9:.98;
  pair(x=>pair(z=>B(c,x*w*.49,is(/架子|双层/)?1.04:.39,z*.99,.067,is(/架子|双层/)?2.08:.78,.067)));
  for(const h of is(/双层/)?[.43,1.56]:[.48]){
   B(c,0,h-.1,0,w,.18,2);B(ivory,0,h,0,w,.13,2,.05);B(is(/病|术/)?jade:is(/石/)?stone:blue,0,h+.1,.32,w+.02,.14,1.34,.053);B(ivory,0,h+.15,-.69,w*.76,.16,.4,.07)}
  if(is(/架子/)){B(red,0,2.1,0,2.14,.14,2.21);pair(s=>B(red,s*.83,1.3,-.22,.18,1.5,1.5))}
  return
 }
 if(is(/座|龙椅|王座|太师椅|木椅|凳|排椅|蒲团/)){
  if(is(/蒲团|石凳/))return T(c,0,.18,0,.37,.36);
  const w=is(/排椅/)?2.1:.81,h=is(/座|龙/)?1.59:1.02;legs(w,.48,.62);B(c,0,.49,0,w,.14,.62,.04);
  if(!is(/凳/)){B(c,0,h/2,-.31,w,h,.1);B(h>1.2?gold:jade,0,h*.73,-.25,w*.84,h*.35,.05);pair(s=>B(c,s*w*.47,.67,0,.08,.34,.6))}return
 }
 if(is(/柜|架$|冰箱|衣架|集装箱|空调/)&&!is(/画架|球架|谱架|柜台|架子床/)){
  const h=is(/空调|床头/)?.62:is(/餐边|展柜|冰柜/)?1.1:2,w=is(/集装箱/)?3.5:is(/冰箱|床头|机柜/)?.82:1.56;
  B(c,0,h/2,0,w,h,.54);if(is(/冰箱|衣柜|文件柜|金属|木柜|空调|集装/)){pair(s=>{B(c,s*w*.25,h/2,.29,w*.47,h*.94,.04);B(black,s*.083,h*.49,.34,.04,h*.25,.05)});if(is(/空调|集装/))for(let i=0;i<7;i++)B(gray,0,(i+1)*h/8,.37,w,.032,.05)}
  else {B(dark,0,h*.5,.29,w*.93,h*.94,.05);for(let j=0;j<4;j++){B(c,0,.07+j*h*.225,.39,w,.046,.25);for(let i=-2;i<=2;i++){let a=[ivory,red,jade,gold,blue][(j+i+2)%5];if(is(/药|酒|饰品/))T(a,i*w*.17,.13+(j+.38)*h*.225,.391,w*.055,h*.15);else B(a,i*w*.172,.11+(j+.4)*h*.225,.39,w*.135,h*.16,.16)}}}return
 }
 if(is(/门|气闸|铁栏|隔帘|屏风|旗帜|栏杆|残墙|球网|球门/)){
  const h=is(/栏杆/)?1.1:2.48,w=is(/城|球|楼|双门|帘|屏风/)?2.8:1.85;
  pair(s=>B(c,s*w/2,h/2,0,.15,h,.19));B(c,0,h,0,w+.25,.16,.23);
  if(is(/月门|花门/)){for(let i=0;i<24;i++)B(is(/花/)?0xd68579:stone,1.13*Math.sin(i*Math.PI/12),1.23+1.13*Math.cos(i*Math.PI/12),0,.18,.32,.3).rotation.z=-i*Math.PI/12;return}
  if(is(/城|楼|廊/))roof(p,w+.43,h,.98,dark,gold);
  if(is(/栏|球|帘|铁门/)){for(let i=1;i<14;i++)B(is(/帘|球/)?ivory:gray,w*(i/14-.5),h/2,0,is(/帘/)?w/13:.028,h,.056);return}
  pair(s=>{B(is(/梯|气闸/)?gray:is(/旗/)?red:c,s*w/4,h/2,0,w*.485,h,.11);B(gold,s*w*.07,1,.12,.04,.34,.055)});
  if(is(/屏风/))art(p,0,1.35,.1,2.23,1.5);return
 }
 if(is(/板|墙|电视|屏幕|单向镜|监控|画|地图|星窗|天窗|牌$|谱架|餐窗/)&&!is(/案板/)){
  const w=is(/站牌|画架|谱架/)?1:2,h=is(/镜墙|星窗/)?2.15:1.17;
  stand();if(is(/古画|地图|艺术|画架/))return art(p,0,1.43,0,w,h);
  panel(0,1.41,0,w,h,is(/板/)?ivory:is(/镜|窗/)?ice:blue);
  if(is(/线索|公告|广告|白板/))for(let j=0;j<7;j++)B([red,gold,gray][j%3],-.68+(j%4)*.44,1.62-Math.floor(j/4)*.51,.08,.31,.36,.03).rotation.z=Math.sin(j)*.18;
  if(is(/监控|显示|星窗/))for(let j=0;j<6;j++)panel((j%3-1)*.58,1.65-Math.floor(j/3)*.48,.08,.55,.41,j%2?ice:jade);return
 }
 if(is(/亭|茶棚|商摊|帐篷|水井|候车亭|遮阳伞/)){
  if(is(/伞/)){stand(2.3);return L(red,[0,2.1,0],[0,2.6,0],1.45,.07)}
  if(is(/帐/)){pair(s=>B(jade,s*.62,.87,0,.11,2.2,2.6).rotation.z=s*.61);return}
  legs(2.32,2.35,1.67);roof(p,2.78,2.29,2.08,is(/商|茶/)?red:blue,dark);
  if(is(/井/)){T(stone,0,.42,0,.82,.84);T(black,0,.843,0,.62,.02)}else B(c,0,.43,-.48,2.12,.79,.46);return
 }
 if(is(/列车|车|木舟|飞行器/)){
  if(is(/木舟|飞/)){O(c,0,.55,0,1.52,.4,.62);O(blue,0,.86,0,.61,.33,.47);if(is(/飞/))B(gray,0,.55,0,1.33,.1,3.67);return}
  const train=is(/列车/);pair(s=>{ring(s*(train?1.74:.62),.34,0,.34,black);ring(s*(train?1.74:.62),.34,.06,.28,gray)});
  if(train){B(jade,0,1.46,0,5.63,2.14,1.83,.11);B(ivory,0,2.54,0,5.72,.18,1.87,.06);for(let j=-3;j<=3;j++)panel(j*.73,1.81,.92,.62,.77);return}
  L(black,[-.62,.34,0],[0,.88,0],.05);L(black,[0,.88,0],[.62,.34,0],.05);B(c,0,.95,0,.45,.1,.19);B(c,.57,.82,0,.06,.78,.06);if(is(/黄包/))B(red,-.42,1,0,1.03,.64,.83);return
 }
 if(is(/阶|看台|桥|舞台|祭坛/)){for(let j=0;j<5;j++)B(c,0,.09+j*.18,-.18*j+.36,2.91,.18,1.96-.35*j);if(is(/桥/))pair(s=>B(c,s*1.36,.93,0,.13,.82,1.96));return}
 if(is(/灯|烛|伞|球筐|球架|地球|水晶球|留声机|站钟|旗杆/)){
  const h=is(/路|球架|球筐|旗杆/)?2.78:is(/烛|台灯/)?1:1.63;stand(h);
  if(is(/旗杆/))B(red,.61,2.41,0,1.2,.7,.02);
  else if(is(/球架|球筐/)){panel(0,h,0,1.56,.94,ivory);T(red,0,h-.31,.37,.31,.046)}
  else if(is(/站钟/)){ring(0,h,0,.45,dark);ring(0,h,.06,.4,ivory);B(black,.11,h,.14,.23,.036,.04);B(black,0,h+.15,.14,.04,.3,.04)}
  else if(is(/留声/))L(gold,[0,1.2,0],[.42,1.68,.23],.07,.48);
  else {O(is(/球/)?ice:is(/宫|笼/)?red:0xffdfa2,0,h,0,.31,.37,.31);T(gold,0,h+.33,0,.29,.06)}return
 }
 if(is(/石狮|仙鹤|佛像|石膏|假山|岩石|水晶|界碑|瀑布|木桩|立柱|石柱/)){
  if(is(/柱|桩/)){const h=is(/柱/)?3:1;T(c,0,h/2,0,.24,h);pair(s=>T(stone,0,h*(.5+s*.46),0,.37,.19));return}
  if(is(/像|狮|鹤/)){T(stone,0,.23,0,.56,.46);O(c,0,.95,0,.39,.55,.33);O(c,0,1.61,0,.27,.32,.27);return}
  for(let i=-2;i<3;i++){let h=2.31-.54*Math.abs(i);L(is(/水/)?ice:c,[i*.31,0,0],[i*.37,h,0],.38,is(/水晶/)?.012:.22)}return
 }
 if(is(/桶|罐|香炉|酒坛|丹炉|花瓶|喷泉|水箱|火盆|管道|战鼓|轮胎|法阵|浴缸|熔炉|培养舱|反应堆/)){
  if(is(/法阵|喷泉/)){for(let j=0;j<5;j++)T(j%2?ice:stone,0,.04+j*.05,0,1.61-j*.31,.054);if(is(/喷泉/)){T(stone,0,.66,0,.28,1);T(ice,0,1.18,0,.72,.16);O(ice,0,1.43,0,.14,.53,.14)}return}
  if(is(/浴/)){O(ivory,0,.41,0,1.03,.47,.58);O(ice,0,.75,0,.74,.14,.42);return}
  const h=is(/舱|堆|管道/)?2.34:is(/轮胎/)?.31:1.07;
  T(h>2?ice:is(/轮/)?black:c,0,h/2,0,.47,h);pair(s=>T(black,0,h*(.5+s*.44),0,.51,.12));
  if(is(/罐|炉|坛|花瓶/)){O(c,0,.52,0,.61,.55,.61);T(gold,0,1.15,0,.27,.19)}
  if(is(/火|熔/))O(0xff8734,0,1.31,0,.31,.48,.31);return
 }
 if(is(/箱|包|音箱|路障|积木|牌位|铁砧/)){B(c,0,.46,0,.88,.92,.5,.04);pair(s=>B(gold,s*.28,.46,0,.051,.95,.55));if(is(/音/))ring(0,.44,.27,.29,black);return}
 const h=is(/矮|茶席|石桌|小桌/)?.48:is(/台|审判|席|钢琴/)?1:.78,w=is(/会议|长桌|宴|吧台|沙盘/)?2.78:is(/小|推车/)?1:1.66;
 legs(w,h,.86);if(is(/台|席|钢琴/))B(c,0,h*.49,0,w*.96,h*.98,.75);
 if(is(/宴|圆|石桌/))T(c,0,h,0,w*.42,.12);else B(c,0,h,0,w,.11,.91,.025);
 if(is(/钢琴|编钟/)){B(black,0,1.22,-.19,w,.71,.49);for(let i=-9;i<=9;i++)B(ivory,i*.082,1.12,.26,.075,.08,.29)}
 else if(is(/灶|池|厨/))pair(s=>T(is(/池/)?ice:black,s*.39,h+.08,0,.26,.044));
 else if(is(/台|仪|书桌|审判/)){panel(.27,h+.35,0,.69,.52,is(/妆/)?ice:blue);B(ivory,-.36,h+.1,.16,.38,.1,.27)}
 else {pair(s=>{T(ivory,s*.51,h+.086,0,.23,.048);T(blue,s*.34,h+.18,-.21,.07,.19)});if(is(/沙盘/))for(let i=-3;i<=3;i++)B(jade,i*.24,h+.22,.13*Math.cos(i),.22,.42,.22)}
}
