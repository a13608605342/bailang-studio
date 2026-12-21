import {group,box,ball,tube,beam,art,plant,ink} from './geometry.js';
const styles=[
 [0xcdba9f,0xe9e3d6,0x817263,0x346968,0xc19257],[0xd4cabb,0xf1ece0,0x483831,0x334441,0xb69454],
 [0x858f95,0xc6d0d1,0x384956,0x426676,0xcbac67],[0xd6c8aa,0xf5f0dc,0x807561,0x4c8883,0xc58447],
 [0xc5aa86,0xf0debe,0x65271e,0x245349,0xd6a248],[0xb0b6ab,0xebe8d9,0x463936,0x43675d,0xac8c54],
 [0xa68469,0xe6d6bc,0x573c30,0x315554,0xbb884c],[0x797883,0xaba8a4,0x47383b,0x563342,0xb49461]
];
const steel=[0x677886,0x8d9eaa,0x283445,0x195664,0x62ded2];
function roof(p,w,h,d,c,t){
 for(const side of [-1,1]){
  const plank=box(p,c,0,h+.19,side*d*.23,w,.16,d*.55);
  plank.rotation.x=side*.4;
  box(p,t,0,h,side*d*.49,w+.22,.12,.13)
 }
 box(p,t,0,h+.45,0,w+.16,.13,.13)
}
function city(p,w,night){
 for(let i=0;i<13;i++){
  const a=group(p,(i-6)*w/13,0,0),h=.67+((i*5)%8)*.27;
  box(a,night?0x334058:i%2?0xa8bdc8:0x94a7b4,0,h/2,0,w/13-.045,h,.09);
  for(let j=0;j<h-.25;j+=.33)box(a,night?0xe8c790:0xc0d2d6,0,j+.19,.052,w/13*.62,.081,.02)
 }
}
function arcade(p,w,h,c,t){
 const count=Math.max(2,Math.floor(w/3)),span=w/count;
 for(let i=0;i<=count;i++){
  const x=i*span-w/2;
  box(p,c,x,h*.49,0,.38,h,.42);
  for(const y of [.14,h*.64,h-.12])box(p,t,x,y,0,.51,.2,.49);
  if(!i)continue;
  for(let j=0;j<10;j++){
   const a=(j+.5)*Math.PI/10;
   const b=box(p,c,x-span*.5+Math.cos(a)*span*.45,h*.65+Math.sin(a)*h*.26,0,.35,span*.15,.34);
   b.rotation.z=a
  }
 }
}
export function buildSpace(root,t){
 const {w,d,shell:k,genre:g}=t,match=re=>re.test(k),east=g===4||g===5;
 const tech=match(/星舰|舱道|霓虹|地堡/),stone=match(/教堂|城堡|地牢|酒馆|祭殿|拱厅/),green=match(/林|园|苑|塘|山涧|林道/);
 const [floor,wall,trim,accent,gold]=tech?steel:styles[g];
 const h=match(/殿|堡|堂|复式|剧院|厂房|场馆|宴厅/)?5.4:match(/金属|车厢/)?2.9:3.55;
 const b=group(root),z=-d/2;
 box(b,trim,0,-.16,0,w+.05,.27,d+.05);
 box(b,green?0x8b9d6c:k==='荒地'?0xb9a07b:floor,0,-.03,0,w,.06,d);
 if(!green){
  const step=match(/砖|医疗|大堂|石厅|车库|舱|金属/)?1:.58;
  for(let j=1;j<d/step;j++)box(b,trim,0,.001,z+j*step,w,.002,.011);
  if(step===1||stone||east)for(let x=-w/2+1;x<w/2;x++)box(b,trim,x,.0015,0,.011,.003,d)
 }
 if(t.open){
  if(green){
   box(b,0xd8c9aa,0,.004,0,w*.39,.009,d);
   for(const s of [-1,1])for(let j=0;j<6;j++)box(b,trim,s*w*.199,.046,(j-2.5)*d/6,.092,.09,d/6-.06);
   for(let j=0;j<7;j++)ball(b,0x527154,(j-3)*w/7,.44,z+.3,w/11,.56+(j%3)*.25,.52)
  }
  if(match(/泳池|河岸|山涧|荷塘/)){
   const size=k==='泳池'?.32:.18;
   box(b,0xe2e1d4,0,.018,z+d*size/2,w,.045,d*size+.17);
   box(b,0x629da7,0,.049,z+d*size/2,w-.22,.025,d*size-.12);
   for(let j=0;j<15;j++)box(b,0xb9e1dd,((j*7)%15-7)*w/16,.065,z+(.12+(j%4)*.21)*size*d,.37+.08*(j%4),.009,.025)
  }
  if(match(/运动场|球场/)){
   box(b,k==='球场'?0xc57252:0x5d9576,0,.01,0,w,.03,d);
   for(const s of [-1,1]){box(b,wall,s*(w/2-1),.03,0,.08,.01,d-2);box(b,wall,0,.03,s*(d/2-1),w-2,.01,.08)}
   box(b,wall,0,.03,0,w-2,.01,.08);
   for(let j=0;j<32;j++){const a=j*Math.PI/16;box(b,wall,Math.sin(a)*2,.03,Math.cos(a)*2,.41,.01,.079).rotation.y=a}
  }
  if(match(/路边|站台|屋顶|校门|河岸|泳池/)){
   city(group(b,0,0,z-.3),w,false);
   if(k==='屋顶')for(const s of [-1,1])box(b,0xbfbab0,s*w*.493,.49,0,.18,.98,d);
   if(k==='路边'||k==='站台'){
    box(b,ink,0,.016,d*.32,w,.035,d*.32);
    for(let j=-3;j<=3;j++)box(b,gold,w*j/7,.04,d*.33,w*.08,.012,.08)
   }
  }
  if(match(/古街|洋街|里弄|窄巷|霓虹街|庭院|宫墙|校门|游廊/)){
   for(const s of [-1,1]){
    const side=group(b,s*w/2,0,0);side.rotation.y=-s*Math.PI*.5;
    if(s>0)side.userData.reverse=true;
    const count=Math.ceil(d/3.7);
    for(let j=0;j<count;j++){
     const a=group(side,(j+.5)*d/count-d/2,0,0),fw=d/count,fh=k==='游廊'?3:3.5+(j%2)*.8;
     box(a,j%2?wall:floor,0,fh/2,0,fw-.04,fh,.16);
     box(a,accent,0,1.19,.1,fw*.55,2.38,.07);
     for(let i=-2;i<=2;i++)box(a,trim,i*fw*.1,1.45,.16,.055,1.75,.06);
     box(a,tech?0xe05494:trim,0,2.63,.27,fw,.19,.77);
     if(east||k==='古街')roof(a,fw,fh,1.45,accent,trim);
     else box(a,trim,0,fh,0,fw,.22,.49)
    }
    if(s>0)side.traverse(o=>o.layers.set(2))
   }
   if(match(/庭院|宫墙|校门/)){
    box(b,match(/宫墙/)?trim:wall,0,1.41,z,w,2.82,.22);roof(group(b,0,0,z),w,2.83,.95,accent,trim)
   }
  }
  if(match(/山巅|云台|山涧|荒地/))for(let j=-4;j<=4;j++){
   const h1=.67+(j*j%5)*.64;
   ball(b,k==='荒地'?0x897163:0x77908e,j*w/8,h1*.3,z-.84,w/10,h1,1.1)
  }
  return
 }
 if(k==='岩洞'){
  for(let j=0;j<=16;j++){
   const a=(j-8)*.185,h1=1.75+Math.cos(j*2.47)*.87;
   ball(b,j%2?0x545862:0x756f68,Math.sin(a)*w*.53,h1*.55,-Math.cos(a)*d*.52,w*.088,h1,d*.098)
  }
  return
 }
 if(match(/复式|洋楼|宴厅|剧院|府厅|喜堂|绣楼|帝殿|客栈|教堂|城堡|仙殿|木厅/)){
  box(b,accent,0,.01,0,w*.43,.021,d*.86);
  for(let s of [-1,1])box(b,gold,s*w*.203,.024,0,.057,.016,d*.86)
 }
 const rear=group(b,0,0,z),left=group(b,-w/2,0,0),right=group(b,w/2,0,0);
 left.rotation.y=Math.PI/2;right.rotation.y=-Math.PI/2;
 for(const [side,span] of [[rear,w],[left,d],[right,d]]){
  const window=side===left&&!match(/铁栏|库房|密室|地堡|隧道|车库|剧院|地牢|金属|厂房/);
  box(side,wall,0,h/2,0,span,h,.12);
  box(side,match(/医疗|砖/)?0x84aeac:trim,0,.39,.09,span,.78,.07);
  for(const y of [.12,.84,h-.16])box(side,trim,0,y,.125,span,.092,.092);
  if(tech||match(/隧道|车库|医疗|厂房|走廊/)){
   for(let j=-1;j<=1;j++){
    const a=group(side,j*span*.32,0,.08);
    box(a,trim,0,h/2,0,.21,h,.19);
    box(a,tech?gold:0xfcf5dc,0,h-.4,.095,span*.25,.098,.11);
    if(tech){box(a,accent,0,.45,.07,span*.29,.66,.08);box(a,gold,0,1.83,.12,.04,1.32,.04)}
   }
  }
  if(window||k==='落地窗'&&side===rear){
   const base=match(/落地窗|复式|石厅|大堂|商铺|开间|宴厅/)?.17:.94;
   box(side,tech?0x1f2947:0xe9f4fa,0,(h+base-.45)/2,.135,span*.92,h-base-.45,.046);
   if(k==='落地窗'||k==='复式')city(group(side,0,0,.2),span*.9,false);
   for(let j=-5;j<=5;j++)box(side,trim,j*span*.092,(h+base-.4)/2,.28,.062,h-base-.4,.08);
   if(east||k==='百叶窗')for(let y=base;y<h-.37;y+=east?.35:.13)box(side,trim,0,y,.31,span*.92,.042,.07);
   box(side,trim,0,base,.27,span*.94,.11,.33)
  }else if(east||stone){
   if(stone)arcade(side,span,h,0x958575,trim);
   else{
    for(let j=-2;j<=2;j++){
     const x=j*span*.228;
     tube(side,trim,x,h*.48,.23,.17,h*.96);tube(side,gold,x,.18,.23,.26,.36);
     box(side,accent,x,h-.43,.28,.7,.28,.41)
    }
    box(side,trim,0,h-.2,.25,span,.32,.45);box(side,gold,0,h-.38,.37,span,.055,.22)
   }
  }else if(side===rear&&!tech){
   if(k==='镜厅')box(side,0xa6bdc3,0,1.6,.16,w*.93,2.54,.06);
   else if(k!=='金属')for(let j=-2;j<=2;j++)box(side,trim,j*span*.217,h*.55,.115,.052,h*.85,.048);
   if(!match(/金属|车库|医疗|密室|隧道|镜厅|走廊|铁栏|库房|场馆|剧院/))art(side,0,h*.67,.195,Math.min(w*.24,2.2),h*.32)
  }
 }
 if(k==='车库')for(let j=-2;j<=2;j++)box(b,0xeed682,j*w*.18,.004,-d*.185,.08,.008,d*.59);
 if(k==='阶梯厅'||k==='剧院')for(let j=0;j<3;j++)box(b,trim,0,j*.11,z+.52-j*.1,w*.78,.22,.95-j*.2);
 if(k==='金属'||k==='车厢')for(const s of [-1,1])box(b,gold,s*(w/2-.19),1.08,0,.1,.08,d*.87);
 if(!tech&&k!=='金属'){
  box(right,trim,0,1.21,.18,1.47,2.42,.1);box(right,accent,0,1.17,.26,1.28,2.34,.069);box(right,gold,.46,1,.33,.19,.04,.08)
 }
 right.traverse(o=>o.layers.set(2));
}
export {roof}
