import * as T from 'three';
import {add,group,shape,box,ball,tube,beam,shade,ivory,wood,dark,ink,sage,plant,art,sign} from './geometry.js';
const mint=0x71a49d,cream=0xf7edd8,steel=0x40555d,oak=0xc49565;
function shell(p,w,d,cafe){
 const wall=cafe?0xc88662:0xe7e2d4;
 box(p,0x6b7378,0,-.14,0,w,.2,d);
 const n=Math.round(d/.46);
 for(let j=0;j<n;j++)box(p,cafe?[0xc19a79,0xb9916a,0xd2ad8b][j%3]:j%2?0xd3d4c8:0xdcded1,0,-.026,(j+.5)*d/n-d/2,w,.052,d/n-.005);
 box(p,wall,0,1.7,-d/2,w,3.4,.14);
 box(p,cafe?dark:mint,0,.54,-d/2+.08,w,1.08,.05);
 box(p,cafe?wood:steel,0,1.09,-d/2+.1,w,.045,.085);
 box(p,cream,-w/2,.38,0,.15,.76,d);box(p,wall,-w/2,3.21,0,.15,.38,d);
 const sky=add(p,new T.Mesh(new T.PlaneGeometry(d,2.3),new T.MeshBasicMaterial({color:0xfffbec})),-w/2,1.89,0);
 sky.rotation.y=Math.PI/2;
 for(let j=0;j<=8;j++)box(p,cafe?dark:cream,-w/2+.05,1.88,(j/8-.5)*d,.1,2.3,j%2?.045:.11);
 for(let y of [.76,2.55])box(p,cafe?dark:cream,-w/2+.05,y,0,.23,.072,d);
 const rev=group(p,w/2,0,0);rev.rotation.y=-Math.PI/2;
 box(rev,wall,0,1.7,0,d,3.4,.115);
 box(rev,cafe?dark:mint,0,.54,.066,d,1.08,.05);
 for(let side of [-1,1]){
  const z=side*d*.33;
  box(rev,steel,z,1.21,.1,1.29,2.42,.12);box(rev,oak,z,1.17,.19,1.16,2.34,.069);
  box(rev,0xc0d3d1,z,1.81,.24,.89,.67,.04);box(rev,ink,z+.41,1,.26,.17,.06,.14)
 }
 art(rev,0,1.85,.12,1.25,1.22);rev.traverse(o=>o.layers.set(2))
}
function chair(p,col){
 for(let x of [-.214,.214])for(let z of [-.2,.2])beam(p,steel,[x,0,z],[x*.84,.45,z*.84],.023);
 box(p,col,0,.437,0,.49,.066,.458,.028);
 for(let x of [-.186,.186])box(p,steel,x,.681,-.194,.038,.478,.04);
 box(p,col,0,.844,-.183,.48,.226,.064,.03);shade(p,.94,.78)
}
function desk(p,w,d){
 box(p,oak,0,.757,0,w,.078,d,.023);
 for(let s of [-1,1]){
  for(let j of [-1,1])box(p,steel,(w/2-.08)*s,.365,(d/2-.068)*j,.048,.73,.048);
  box(p,steel,(w/2-.08)*s,.19,0,.05,.04,d-.081)
 }
 box(p,0xb2865e,0,.542,-d/2+.05,w-.19,.28,.04);
 shade(p,w*1.5,d*1.55)
}
function books(p,x,y,z,n){
 for(let j=0;j<n;j++){
  const h=.22+(j*5%7)*.017;
  box(p,[ink,0xe2a45e,cream,mint,0x985c4d][j%5],x+j*.067,y+h/2,z,.062,h,.195)
 }
}
function officeDesk(p){
 desk(p,1.67,.85);
 box(p,ink,0,.825,-.16,.36,.05,.22);
 box(p,steel,0,1,-.17,.092,.38,.05);
 box(p,ink,0,1.21,-.14,.68,.414,.044,.019);
 box(p,0x78999d,0,1.21,-.113,.63,.36,.01);
 box(p,0x515961,-.02,.816,.207,.46,.033,.15,.01);
 books(p,-.724,.796,-.19,5);
 box(p,cream,.55,.818,.113,.31,.036,.39).rotation.y=.2;
 plant(p,.62,.798,-.24,.212)
}
function dinette(p){
 tube(p,oak,0,.717,0,.524,.066);tube(p,ink,0,.36,0,.05,.7);tube(p,ink,0,.025,0,.312,.05);shade(p,1.24,1.24);
 for(const x of [-.267,.267]){
  tube(p,cream,x,.762,.08,.137,.019);tube(p,ivory,x,.836,.08,.083,.138);
  tube(p,0x603623,x,.909,.08,.073,.007);
  shape(p,new T.TorusGeometry(.041,.011,8,18),ivory,x+Math.sign(x)*.083,.836,.08)
 }
 plant(p,0,.75,-.258,.186)
}
export function furniture(p,type){
 if(type==='chiefDesk'){
  box(p,0x613c30,0,.739,0,2.28,.102,1.18,.03);
  box(p,0xbca281,0,.674,0,2.21,.018,1.12);
  for(const s of [-1,1]){
   box(p,0x463530,s*.827,.343,0,.46,.676,.98);
   for(let j=0;j<3;j++){
    box(p,0x735141,s*.827,.145+j*.206,.499,.438,.195,.025);
    box(p,0xbd9762,s*.827,.174+j*.206,.521,.151,.013,.01)
   }
  }shade(p,3.04,1.94)
 }
 if(type==='cup'){
  tube(p,ivory,0,.007,0,.107,.014);tube(p,cream,0,.074,0,.062,.119);
  tube(p,0x492d20,0,.134,0,.053,.004);shape(p,new T.TorusGeometry(.04,.009,8,18),cream,.067,.078,0)
 }
 if(type==='report'){
  box(p,0x385158,0,.006,0,.305,.012,.404);
  box(p,ivory,.005,.016,0,.274,.011,.38);
  box(p,steel,-.045,.022,-.123,.119,.002,.022);
  for(let i=0;i<8;i++)box(p,0x9ba7ac,-.002,.022,-.065+.016*i,.19,.002,.004);
  for(let i=0;i<5;i++)box(p,i===3?0xb07b3a:mint,-.08+.04*i,.022,.139-i*.006,.023,.002,.032+i*.012)
 }
 if(type==='monitor'){
  box(p,ink,0,.02,0,.3,.04,.2);box(p,steel,0,.18,.01,.067,.32,.054);
  box(p,ink,0,.362,0,.65,.397,.042,.014);box(p,0x537481,0,.362,.023,.61,.351,.005)
 }
 if(type==='divider'){
  for(const x of [-.87,.87])box(p,ink,x,.76,0,.047,1.52,.05);
  box(p,0x789797,0,.86,0,1.7,1.26,.045);box(p,steel,0,1.52,0,1.79,.04,.06)
 }
 if(type==='chair')chair(p,0xb26d47);
 if(type==='pupil'){desk(p,.98,.59);const c=group(p,0,0,.576);c.rotation.y=Math.PI;chair(c,mint);
  box(p,0x477482,0,.809,.04,.397,.026,.26);box(p,cream,0,.825,.04,.372,.008,.24)}
 if(type==='officeDesk')officeDesk(p);
 if(type==='cafeTable')dinette(p);
 if(type==='lectern'){
  box(p,wood,0,.508,0,1.43,1.014,.61);box(p,dark,0,1.034,0,1.55,.067,.74);
  box(p,cream,0,1.08,0,.446,.028,.33)
 }
}
function classroom(p){
 shell(p,9.6,9.6,false);
 const board=group(p,0,1.78,-4.65);
 box(board,steel,0,0,0,5.85,1.59,.089);box(board,0x23534f,0,0,.06,5.74,1.48,.05);
 for(const x of [-1.47,1.47])box(board,0x557571,x,0,.102,.022,1.5,.015);
 box(board,0xb2bcb4,0,-.785,.143,5.86,.058,.235);
 sign(board,'高二 · 一班',0,1.141,.03,1.974,.407,0,'#f4ead2','#593e2f');
 const clock=group(board,3.53,.677,.076);
 tube(clock,steel,0,0,0,.319,.098).rotation.x=Math.PI/2;
 tube(clock,cream,0,0,.058,.276,.023).rotation.x=Math.PI/2;
 for(let j=0;j<12;j++){const a=j*Math.PI/6;box(clock,ink,Math.sin(a)*.23,Math.cos(a)*.23,.074,.014,.04,.009).rotation.z=-a}
 beam(clock,ink,[0,0,.086],[.126,.123,.086],.013);beam(clock,ink,[0,0,.086],[-.097,.03,.086],.017);
 box(p,wood,3.45,.48,-4.295,1.86,.96,.74);
 books(p,2.78,.96,-4.16,11);plant(p,4.037,.96,-4.18,.395)
}
function office(p){
 shell(p,8.4,7,false);
 for(let i=0;i<3;i++){
  const a=group(p,-2.22+i*1.12,0,-3.117);
  box(a,steel,0,1.216,0,1.092,2.436,.556);
  for(let j=0;j<3;j++){
   box(a,0xb3c5bd,0,1.206+j*.43,.27,.999,.04,.067);books(a,-.42,1.23+j*.43,.236,13)
  }
  for(let s of [-1,1]){box(a,s===-1?0x96b3a7:0x9fb9b2,s*.263,.575,.293,.509,1.124,.046);box(a,steel,s*.08,.72,.33,.036,.19,.034)}
 }
 box(p,dark,2.08,1.97,-3.37,2.33,1.31,.081);box(p,0xbc946b,2.08,1.97,-3.31,2.238,1.207,.057);
 for(let j=0;j<5;j++)box(p,j%2?0xf1d393:cream,1.22+j*.414,2.033+(j%3)*.06,-3.26,.324,.5,.016).rotation.z=(2-j)*.047;
 officeDesk(group(p,2.46,0,-2.061));chair(group(p,2.43,0,-2.762),steel);
 plant(p,3.488,0,1.86,.91);
}
function cafe(p){
 shell(p,9.6,8,true);
 box(p,0x39544a,0,.517,-2.559,6.25,1.034,1.022);
 for(let j=0;j<45;j++)box(p,0x537569,-3.037+j*.138,.53,-2.033,.05,.99,.044);
 box(p,0xe8ceab,0,1.072,-2.55,6.45,.086,1.184);
 sign(p,'W A V E   C O F F E E',0,2.633,-3.879,3.27,.582,0,'#304e47','#f5dfb2');
 for(let s of [-1,1]){
  for(let y of [1.537,2.09]){
   box(p,dark,s*2.759,y,-3.72,1.96,.067,.42);
   for(let j=0;j<7;j++)tube(p,[cream,0x5b4133,0xb98c61][j%3],s*2.759-.75+j*.25,y+.156,-3.644,.102,.235)
  }
  plant(p,s*2.72,1.115,-2.45,.336);
  const a=group(p,s*3.244,0,1.56);dinette(a);
  for(let j of [-1,1]){const c=group(a,.02,0,j*.91);c.rotation.y=j>0?Math.PI:0;chair(c,0x476960)}
 }
 box(p,0xc4bfb2,-.978,1.384,-2.53,.912,.524,.566,.05);box(p,ink,-.978,1.338,-2.213,.859,.32,.104);
 for(let j=0;j<3;j++)tube(p,ivory,-1.244+j*.265,1.711,-2.42,.074,.139);
 for(let j=-1;j<=1;j++){
  tube(p,ink,j*1.884,2.898,-1.99,.011,.956);
  shape(p,new T.CylinderGeometry(.081,.307,.232,24),0x373834,j*1.884,2.4,-1.99);
  ball(p,0xffdaa0,j*1.884,2.274,-1.99,.138,.078,.138)
 }
}
export function shellRoom(p,{w,d,h,door,window:glass}){
 const wall=0xdde1e2,frame=0x79716b;
 box(p,0xbeb5a8,0,-.085,0,w,.16,d);
 for(let x=-w/2+.5;x<w/2;x+=.5)box(p,0xaca597,x,-.005,0,.008,.005,d);
 const back=(x,y,width,height)=>box(p,wall,x,y,-d/2,width,height,.12);
 if(door){
  const a=door==='left'?-.5*w+1:.5*w-1;
  back((a-.5-w/2)/2,h/2,w/2+a-.5,h);
  back((a+.5+w/2)/2,h/2,w/2-a-.5,h);
  const opening=2.2,entrance=group(p,a,0,-d/2);
  entrance.name='shellEntrance';entrance.userData.opening=opening;
  back(a,(h+opening)/2,1,h-opening);
  for(const s of [-1,1])box(entrance,frame,.52*s,opening/2,0,.06,opening,.19);
  box(entrance,frame,0,opening+.035,0,1.1,.07,.19)
 }else back(0,h/2,w,h);
 const side=(y,z,height,depth)=>box(p,0xc9ced2,-w/2,y,z,.12,height,depth);
 if(glass){
  const gap=Math.min(d*.58,3.6);
  side(.38,0,.76,gap);side((h+2.35)/2,0,h-2.35,gap);
  for(const s of [-1,1])side(h/2,s*(d+gap)/4,h,(d-gap)/2);
  for(const s of [-1,0,1])box(p,frame,-w/2,1.55,s*gap/2,.16,1.6,.05);
  for(const y of [.76,2.35])box(p,frame,-w/2,y,0,.19,.055,gap+.1)
 }else side(h/2,0,h,d)
 // Inward-facing surfaces complete reverse shots without sealing the editor's cutaway.
 function reverse(width,height,color,x,y,z,rx,ry){
  const plane=shape(p,new T.PlaneGeometry(width,height),color,x,y,z);
  plane.rotation.set(rx,ry,0);plane.layers.set(2);plane.castShadow=false
 }
 reverse(d,h,0xc9ced2,w/2,h/2,0,0,-Math.PI/2);
 reverse(w,h,wall,0,h/2,d/2,0,Math.PI);
 reverse(w,d,0xe8e7e4,0,h,0,Math.PI/2,0)
}
function neutral(p){
 box(p,0xb8bdc2,0,-.084,0,10,.16,8);
 for(let i=-5;i<=5;i++)box(p,0x9199a3,i,0,0,.012,.005,8);
 for(let i=-4;i<=4;i++)box(p,0x9199a3,0,0,i,10,.005,.012);
 box(p,0xdde1e2,0,1.8,-4,10,3.6,.12);
 box(p,0xced3d7,-5,1.8,0,.11,3.6,8);
 for(let j=1;j<=3;j++){
  box(p,0xa7b0ba,0,j,-3.93,10,.012,.009);
  sign(p,j+' M',-4.37,j,-3.919,.44,.155,0,'#c3cbd1','#425569')
 }
 for(let j=-4;j<=4;j++)box(p,0xcad1d7,j,1.8,-3.932,.011,3.6,.008);
 sign(p,'STAGE    /    01',0,2.53,-3.911,1.92,.35,0,'#dae0e2','#96a6b4')
}
function executive(p){
 const walnut=0x684639,brass=0xc69e67;
 box(p,0x897668,0,-.104,0,9,.2,7.6);
 for(let j=0;j<21;j++)box(p,j%3===1?0xb39a81:0xbca58e,0,-.023,(j-10)*.36,9,.044,.356);
 box(p,0x413330,0,1.7,-3.8,9,3.4,.14);
 for(let i=-3;i<=3;i++)box(p,i%2?0x815441:0x7c503e,i*.675,1.72,-3.695,.662,3.36,.069);
 for(let side of [-1,1]){
  const b=group(p,side*3.32,0,-3.55);
  for(let x of [-.92,0,.92])box(b,walnut,x,1.69,0,.047,3.38,.48);
  for(let y of [.79,1.45,2.11,2.77,3.32]){
   box(b,walnut,0,y,0,1.886,.055,.506);
   box(b,brass,0,y-.039,.206,1.85,.022,.024)
  }
  for(let x of [-.46,.46])box(b,0x805948,x,.39,.21,.902,.776,.062);
  books(b,-.8,.824,0,10);books(b,.12,1.49,0,8);books(b,-.79,2.15,0,7);
  plant(b,.42,.839,.06,.27);tube(b,cream,-.43,1.67,0,.132,.37)
 }
 box(p,walnut,0,.398,-3.42,4.72,.79,.55);box(p,brass,0,.8,-3.43,4.78,.025,.58);
 art(p,0,2.01,-3.584,2.19,1.48);
 plant(p,-1.78,.824,-3.36,.44);books(p,1.26,.824,-3.4,11);
 const sky=add(p,new T.Mesh(new T.PlaneGeometry(7.6,3.45),new T.MeshBasicMaterial({color:0xe5f3ff})),-4.52,1.7,0);
 sky.rotation.y=Math.PI/2;
 for(let j=0;j<15;j++){
  const h=.43+((j*7)%11)*.119;
  box(p,j%2?0xbac9d2:0xa1b9c7,-4.49,h/2,-3.54+j*.505,.054,h,.48)
 }
 for(let j=-3;j<=3;j++)box(p,ink,-4.41,1.7,j*1.25,.12,3.4,.062);
 for(const y of [.13,2.82])box(p,ink,-4.41,y,0,.11,.067,7.6);
 const side=group(p,4.48,0,0);side.rotation.y=-Math.PI/2;
 box(side,0xd4cab6,0,1.7,0,7.6,3.4,.12);box(side,walnut,1.88,1.26,.1,1.46,2.53,.093);
 box(side,brass,1.36,1.14,.172,.038,.43,.065);art(side,-1.37,1.81,.09,1.28,1.48);
 side.traverse(o=>o.layers.set(2));
 box(p,0x857966,0,.006,0,4.41,.009,3.44);box(p,0xc6b89e,0,.012,0,4.27,.006,3.31);
 for(let j=0;j<3;j++)box(p,0x9e917e,0,.016,1.39+j*.055,4.27,.002,.018)
}
export function buildInterior(p,id){({3:classroom,4:office,5:cafe,6:neutral,7:executive})[id](p)}
