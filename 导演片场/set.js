import {hall} from './landmarks.js';
import * as T from 'three';
import {add,group,shape,box,ball,tube,beam,shade,ivory,wood,dark,ink,sage,plant,art,sign,v} from './geometry.js';
import {catalog} from './catalog.js';
import {buildSpace} from './architecture.js';
import {buildUnit} from './units.js';
import {buildInterior,furniture,shellRoom} from './interior.js';
export {v};
export function room(scene,id=0,shell){
 if(shell)shellRoom(scene,shell);else if(catalog[id].family)buildSpace(scene,catalog[id]);else if(id>=3)buildInterior(scene,id);else if(id===1)corridor(scene);else if(id===2)street(scene);else {
 const a=group(scene);
 box(a,0x696863,0,-.14,0,8.1,.23,6.4,.045);
 for(let i=0;i<22;i++)box(a, i%3===1?0xcdbba6:0xd3c2af,0,-.02,-3.15+(i+.5)*6.3/22,8,.04,.283);
 box(a,0xe1ded6,0,1.56,-3.15,8,.12+3,.14);
 box(a,0xbcb4a8,0,.075,-3.05,8,.15,.07);
 art(a,-.62,1.93,-3.04,1.28,1.35);art(a,.63,1.93,-3.04,1.07,1.35);
 // A large glazed window and two gathered curtains.
 box(a,ivory,-3.96,.28,0,.13,.56,6.3);box(a,ivory,-3.96,2.99,0,.13,.26,6.3);
 for(let s of [-1,1]){
  box(a,ivory,-3.96,1.56,s*2.72,.13,3.12,.85);
  for(let i=0;i<8;i++)tube(a,i%2?0xd8cfc0:0xf2ebdf,-3.75+.04*(i%2),1.49,s*(1.94+i*.095),.08,2.93)
 }
 const sky=add(a,new T.Mesh(new T.PlaneGeometry(4.65,2.34),new T.MeshBasicMaterial({color:0xfffcf4})),-4,1.71,0);sky.rotation.y=Math.PI/2;
 for(let i=-2;i<=2;i++)box(a,0xf6f1e5,-3.94,1.7,i*1.15,.11,2.42,.065);
 box(a,ivory,-3.94,2.23,0,.14,.06,4.7);box(a,ivory,-3.9,.55,0,.27,.075,4.75);
 plant(a,-3.17,0,-2.27,1.2);
 // The fourth wall is only visible in the viewfinder.
 const reverse=group(scene);
 box(reverse,0xd8d2c7,4,1.62,0,.1,3.24,7.5);
 box(reverse,wood,3.9,1.18,-.4,.12,2.36,1.26);
 box(reverse,dark,3.815,1.01,0,.12,.045,.24);
 for(let i=0;i<11;i++)box(reverse,wood,3.9,1.59,1.1+i*.14,.08,3.18,.085);
 reverse.traverse(o=>o.layers.set(2));
 const book=group(a,2.65,0,-2.77);
 box(book,dark,0,1.23,-.21,1.83,2.46,.06);
 for(let x of [-.9,0,.9])box(book,wood,x,1.22,0,.055,2.45,.47);
 for(let i=0;i<5;i++)box(book,wood,0,.56+i*.47,0,1.85,.046,.48);
 for(let s of [-1,1])box(book,wood,s*.46,.28,.01,.9,.54,.49,.018);
 for(let i=0;i<7;i++)for(let j=0;j<5;j++){
  const y=.58+Math.floor(i/2)*.47,x=(i%2? .11:-.81)+j*.086,h=.24+(j+i)%4*.034;
  if(i===4||i===3)continue;
  box(book,[ivory,sage,dark,0xc8986d][(i+j)%4],x,y+h/2,0,.079,h,.28)
 }
 ball(book,ivory,-.42,1.68,0,.15,.15,.15);tube(book,ivory,-.42,1.83,0,.07,.13);
 plant(book,.45,1.05,0,.21);
 box(a,0xafa99d,0,.009,-.32,5.45,.018,3.8,.008);
 box(a,0xe4dece,0,.02,-.32,5.34,.011,3.68);
 for(let s of [-1,1])for(let i=0;i<3;i++)box(a,0xc3bcac,s*(2.42+i*.06),.026,-.32,.022,.002,3.68);
 const lamp=group(a,-2.08,0,-2.34);tube(lamp,ink,0,.035,0,.32,.065);tube(lamp,ink,0,.9,0,.021,1.8);
 shape(lamp,new T.CylinderGeometry(.24,.39,.45,40),0xf5e3c0,0,1.78,0);
 }
 const sun=add(scene,new T.DirectionalLight(0xffe4bf,2.05),-5,6,3);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.014;sun.shadow.bias=-.0003;
 Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-5,top:5,near:.1,far:22});sun.shadow.camera.updateProjectionMatrix();
 const skyLight=new T.HemisphereLight(0xfffaff,0xf3e0d1,1.56);scene.add(skyLight);
 const fill=add(scene,new T.DirectionalLight(0xc6dcff,.65),4,3,4);
 if(catalog[id].family)sun.shadow.mapSize.set(1024,1024);
 if(id===1||id===2||catalog[id].family){Object.assign(sun.shadow.camera,{left:-11,right:11,top:10,bottom:-10,far:40});sun.shadow.camera.updateProjectionMatrix()}
 return {sun,skyLight,fill}
}
function actor(p,female,sit){
 const c=female?0xd87e53:0x517795,b=female?0x665453:0x394759,skin=0xe9bc9e,hair=female?0x533933:0x343239;
 const sides=[];
 const upper=group(p);
 ball(upper,b,0,.01,0,.164,.12,.125);
 shape(upper,new T.CylinderGeometry(.194,.17,.47,24),c,0,.265,0,1,1,.67);
 ball(upper,c,0,.47,0,.219,.10,.134);
 tube(upper,skin,0,.563,0,.065,.14);
 ball(upper,skin,0,.716,.012,.116,.15,.129);
 ball(upper,hair,0,.784,-.02,.129,.108,.142);
 ball(upper,hair,0,.708,-.074,.115,.125,.076);
 if(female)ball(upper,hair,0,.761,-.153,.085,.087,.084);
 else ball(upper,hair,.052,.811,.065,.091,.058,.077);
 ball(upper,skin,0,.698,.133,.016,.019,.02);
 ball(upper,0x9c6659,0,.657,.13,.023,.003,.003);
 for(let s of [-1,1]){
  ball(upper,hair,.046*s,.715,.132,.008,.011,.006);
  ball(upper,hair,.046*s,.744,.128,.022,.004,.004).rotation.y=.47*s;
  ball(upper,skin,.111*s,.703,0,.019,.032,.025);
  ball(upper,c,s*.185,.442,0,.077,.09,.083);
  // Reposition the existing rigid pieces. No skin, skeleton or per-frame geometry.
  const rod=(color,r,t)=>beam(p,color,[0,0,0],[0,1,0],r,t);
  sides.push({s,thigh:rod(b,.1,.072),knee:ball(p,b,0,0,0,.075,.078,.074),
   shin:rod(b,.075,.052),shoe:ball(p,0x393839,0,0,0,.069,.05,.139),
   sleeve:rod(c,.078,.062),elbow:ball(p,c,0,0,0,.062,.063,.063),
   wrist:rod(c,.064,.045),hand:ball(p,skin,0,0,0,.044,.077,.046)})
 }
 const up=v(0,1,0),axis=v();
 function join(piece,a,b){
  axis.subVectors(b,a);piece.scale.y=axis.length();
  piece.position.lerpVectors(a,b,.5);piece.quaternion.setFromUnitVectors(up,axis.normalize())
 }
 const hipPoint=v(),ankle=v(),shoulder=v();
 p.pose=({seated:q,phase,stride,running,arm,reach=0,sideStep=0})=>{
  const sway=Math.sin(phase)*stride,hop=stride*Math.sin(phase)**2;
  const hip=.93-.37*q+q*.45*(1/p.scale.y-1)+(running?.06:.025)*hop-.035*stride;
  upper.position.y=hip;upper.rotation.x=(running?.15:.04)*stride+.11*Math.sin(q*Math.PI)+.17*reach;
  for(const {s,thigh,knee,shin,shoe,sleeve,elbow,wrist,hand} of sides){
   const step=s*sway,lift=Math.max(0,s*Math.cos(phase))*stride;
   const footZ=(1-q)*(.066*s*(1-stride)+step*(running?.36:.265))+q*.43;
   const footY=.1+lift*(running?.23:.105);
   hipPoint.set(s*.085,hip,0);ankle.set(.125*s+.065*sideStep,footY+.06*Math.max(0,s*sideStep),footZ);
   const bend=Math.sqrt(Math.max(.0016,.426**2-((hip-footY)**2+footZ**2)/4));
   const scale=bend/Math.hypot(hip-footY,footZ);
   knee.position.set(.115*s,(hip+footY)/2+footZ*scale,footZ/2+(hip-footY)*scale);
   join(thigh,hipPoint,knee.position);join(shin,knee.position,ankle);
   shoe.position.set(.125*s,footY-.05,footZ+.049);
   const raised=s<0?arm:0;
   const swing=-step*(running?.92:.52);
   const grip=s<0?reach:0;
   const angle=-.16+q*.38+swing+raised*1.52+grip*.37;
   const fore=.49+q*.58+swing+raised*1.69+(running?.64:.16)*stride+grip*.44;
   shoulder.set(.186*s,hip+.45,.45*Math.sin(upper.rotation.x));
   elbow.position.set(s*(.236+.12*raised),shoulder.y-.25*Math.cos(angle),shoulder.z+.25*Math.sin(angle));
   hand.position.set(s*(.186+.2*raised),elbow.position.y-.303*Math.cos(fore),elbow.position.z+.303*Math.sin(fore));
   hand.rotation.x=-fore;join(sleeve,shoulder,elbow.position);join(wrist,elbow.position,hand.position)
  }
 };
 p.pose({seated:+!!sit,phase:0,stride:0,running:false,arm:0});
 shade(p,.86,.56,.029)
}
export function model(type,sit=false,clearTop=false){
 const p=new T.Group();
 if(type==='a'||type==='b')actor(p,type==='a',sit);
 if(type.startsWith('unit:'))buildUnit(p,type.slice(5));else furniture(p,type);
 if(type==='hallStair')landing(p);
 if(type==='bench'){
  for(let i=0;i<5;i++)box(p,wood,0,.448,-.2+i*.11,1.98,.065,.096,.014);
  for(let i=0;i<3;i++)box(p,wood,0,.62+i*.135,-.245,1.98,.11,.065,.012);
  for(let x of [-.78,.78]){box(p,ink,x,.25,0,.058,.43,.38);box(p,ink,x,.65,-.27,.055,.58,.055)}
  shade(p,2.9,.93)
 }
 if(type==='bag'){
  box(p,0x4c617f,0,.252,0,.398,.485,.196,.084);
  box(p,0x35465c,0,.17,.098,.328,.233,.117,.044);
  box(p,0xe4aa5f,0,.361,.102,.129,.066,.019,.014);
  box(p,dark,0,.5,0,.15,.054,.03,.015);shade(p,.8,.58)
 }
 if(type==='car')car(p);

 if(type==='box'){box(p,wood,0,.245,0,.59,.49,.47,.01);box(p,ivory,0,.493,0,.10,.008,.47);box(p,ivory,0,.245,.236,.10,.49,.004);shade(p,1,.8,.028)}
 if(type==='sofa'){
  const fabric=0xbbc4ba;
  box(p,0x8b978c,0,.237,0,3.04,.29,1,.09);box(p,fabric,0,.64,-.405,3.02,.87,.27,.11);
  for(let s of [-1,1]){
   box(p,fabric,s*1.41,.43,0,.27,.64,1.06,.09);
   box(p,0xd5dacc,s*.637,.402,.094,1.26,.18,.9,.085);
   box(p,0xcbd3c6,s*.636,.788,-.224,1.26,.611,.26,.1).rotation.x=-.13;
   const pad=box(p,s>0?0x869b91:0xd2a578,s*1.027,.718,.038,.49,.48,.18,.078);pad.rotation.set(-.28,s*-.45,s*-.12)
  }shade(p,4.8,1.96,.028)
 }
 if(type==='table'){
  box(p,wood,0,.445,0,1.45,.094,.82,.045);
  for(let s of [-1,1])for(let t of [-1,1])beam(p,dark,[s*.568,.025,t*.299],[s*.50,.42,t*.24],.031,.047);
  if(!clearTop){
   for(let i=0;i<2;i++)box(p,i?sage:ivory,-.445,.521+i*.051,-.082,.29,.052,.38,.01).rotation.y=.18*i;
   tube(p,ivory,.48,.59,-.126,.084,.194);tube(p,dark,.48,.687,-.126,.073,.005)
  }
  shade(p,2.4,1.41,.029)
 }
 if(type==='phone'){
  box(p,0x262a30,0,.011,0,.099,.021,.199,.008);box(p,0x6292ac,0,.022,0,.086,.003,.17);tube(p,0x1d2530,0,.024,-.071,.004,.003)
 }
 if(type==='letter'||type==='blueEnvelope'){
  box(p,type==='letter'?0xfff8e5:0x4e8abb,0,.005,0,.39,.01,.253);
  for(let s of [-1,1])beam(p,0xb1a58f,[0,.011,.023],[s*.192,.011,-.125],.0018);
  tube(p,0xa04c36,0,.012,.023,.026,.004)
 }
 if(type==='plant')plant(p,0,0,0,.95);
 return p
}
// The upper flight rises away from the hall. The lower flight meets its
// threshold on the window side, at the same level as the walkable floor.
function landing(p){
 const z0=-hall.landing/2,z1=-z0;
 const stone=0xc8c1b5,rail=0x375459,cutaway=group(p);
 for(const side of [-1,1]){
  const flight=group(p);
  const x=side*1.07,sign=-side;
  for(let n=0;n<10;n++){
   const y=sign*(n+1)*.16,z=z0+n*.29+.145;
   box(flight,stone,x,y-.101,z,2.06,.2,.29);
   box(flight,0x818f8b,x,y,z-.124,2.03,.009,.03);
   if(!(n%2))box(flight,rail,side*.095,y+.42,z,.045,.86,.045)
  }
  beam(flight,rail,[side*.095,.82,z0+.08],[side*.095,.82+sign*1.6,z0+2.98],.044);
  box(flight,stone,0,sign*1.6-.095,z1-.65,4.28,.19,1.3);
  box(side>0?cutaway:flight,ivory,side*2.23,1.05,0,.16,5.9,hall.landing);
  box(side>0?cutaway:flight,0x82a29c,side*2.135,.56+sign*1.6,z1-.65,.06,1.12,1.3)
 }
 box(cutaway,ivory,0,1.05,z1,4.6,5.9,.15);
 box(cutaway,ivory,0,4,0,4.6,.1,hall.landing);
 box(cutaway,ivory,0,3.6,z0,4.6,.8,.1);
 box(cutaway,sage,0,.65,z1-.095,4.4,2.45,.055);
 for(const x of [-1.5,-.5,.5,1.5])box(cutaway,0xbfdbdd,x,.65,z1-.133,.934,2.31,.024);
 box(cutaway,ivory,0,2.63,z1-.15,4.28,.55,.1);
 sign(cutaway,'楼 梯 间',0,2.63,z1-.208,1.42,.36,Math.PI);
 cutaway.traverse(o=>{o.layers.set(2);o.castShadow=false})
}
function corridor(p){
 box(p,0x8d9899,0,-.13,0,4.64,.24,15);
 for(let j=0;j<20;j++)for(let i=0;i<6;i++)box(p,(i+j)%2?0xe3ded1:0xd7d6c9,-1.875+i*.75,-.014,j*.75-7.125,.744,.028,.744);
 for(const s of [-1,1])box(p,0x758881,s*1.98,.004,0,.093,.008,15);
 box(p,ivory,-2.23,1.61,0,.18,3.22,15);
 box(p,0x8faeaa,-2.126,.57,0,.034,1.14,15);
 box(p,sage,-2.108,1.15,0,.05,.052,15);
 for(const [i,bay] of hall.bays.entries()){
  const z=bay.door;
  box(p,0x526d71,-2.075,1.25,z,.11,2.5,1.46);
  box(p,0xbc9464,-2.013,1.202,z,.055,2.398,1.305);
  box(p,0x5b7677,-1.974,1.78,z,.03,.74,.86);
  box(p,0xc6dfe1,-1.948,1.78,z,.03,.65,.77);
  box(p,ink,-1.945,1.05,z+.45,.11,.06,.22);
  sign(p,'高二 · '+(3-i)+'班',-2.016,2.746,z,1.14,.285,Math.PI/2);
  box(p,0x526c6a,hall.boardX,1.81,bay.board,.09,1.04,hall.boardWidth);
  for(let a=0;a<3;a++)box(p,[ivory,0xf6d595,ivory][a],hall.boardX+.052,1.84,bay.board-.47+a*.46,.01,.58,.37);
 }
 const glass=group(p);
 box(glass,0xacc3c0,2.21,.43,0,.16,.86,15);
 box(glass,0xf6f3df,2.21,2.93,0,.16,.56,15);
 for(let j=0;j<=12;j++)box(glass,ivory,2.21,1.75,-7.5+j*1.25,.15,1.86,.075);
 box(glass,ivory,2.21,2.24,0,.15,.063,15);
 box(glass,0xeff2e6,0,3.25,0,4.6,.1,15);
 glass.traverse(o=>{o.layers.set(2);o.castShadow=false});
 for(let j=0;j<6;j++)box(p,ivory,2.22,.39,-6.25+j*2.5,.135,.78,2.46);
 box(p,0xd1e2db,0,1.64,-7.4,4.58,3.28,.16);
 for(let i=-1;i<2;i++)box(p,0xa0babd,i*1.18,1.86,-7.29,1.08,1.64,.1)
}
function car(p){
 box(p,0x416176,0,.539,0,1.77,.64,3.92,.19);
 box(p,0x2e4557,0,.948,-.26,1.552,.74,2.28,.28);
 box(p,0x577687,0,1.31,-.26,1.34,.093,1.82,.052);
 for(const s of [-1,1]){
  box(p,ivory,.594*s,.586,1.956,.386,.116,.034,.012);
  box(p,0xa94536,.594*s,.586,-1.956,.386,.116,.034,.012);
  box(p,0x446274,.781*s,1,-.26,.04,.55,.1);
  for(const t of [-1,1]){
   tube(p,0x28292e,.819*s,.33,t*1.21,.33,.195).rotation.z=Math.PI/2;
   tube(p,0xacb3b4,.923*s,.33,t*1.21,.178,.025).rotation.z=Math.PI/2
  }
 }
 shade(p,3.26,6.45)
}
function street(p){
 box(p,0x71757a,0,-.13,0,12,.248,18);
 for(let i=0;i<9;i++)box(p,ivory,0,.001,-8.85+i*2,.075,.007,1.1);
 for(let s of [-1,1]){
  box(p,0xd5bc76,s*2.53,.002,0,.055,.006,18);
  for(let j=0;j<18;j++)box(p,0xd7cbbb,s*4.35,-.076,j-8.5,3.28,.153,.983);
  for(let j=0;j<6;j++)box(p,ivory,s*(.28+j*.44),.003,.77,.284,.009,1.71)
 }
 const opposite=group(p);
 const names=['巷 口 书 店','WAVE COFFEE','花 与 枝'];
 for(let i=0;i<3;i++){
  const z=-6+i*6,c=[0xc7afa0,0xede2c9,0xba8a6e][i];
  for(const side of [-1,1]){
   const a=group(side<0?p:opposite,side*5.85,0,z);a.rotation.y=-side*Math.PI/2;
   box(a,c,0,3.04,-.49,5.98,6.08,1);
   for(let j=-1;j<=1;j++){
    box(a,ink,j*1.69,1.4,.047,1.52,2.8,.115);
    box(a,0x668387,j*1.69,1.37,.121,1.4,2.59,.05);
    box(a,0xd5c9b5,j*1.69,4.85,.03,1.36,1.86,.12);
    box(a,0x71929e,j*1.69,4.85,.103,1.22,1.71,.049);
    box(a,ivory,j*1.69,4.85,.14,.054,1.78,.058)
   }
   box(a,0xdcd5c9,0,3.85,.02,5.98,.2,.48);
   sign(a,names[i],0,3.4,.032,3.11,.62,0,['#603f32','#27625c','#773e32'][i]);
   for(let j=0;j<12;j++){
    const tone=j%2?ivory:[0x758da0,0x61988a,0xd78c63][i];
    box(a,tone,j*.439-2.415,2.935,.49,.441,.065,1.03).rotation.x=.226;
    box(a,tone,j*.439-2.415,2.736,.988,.44,.18,.06)
   }
  }
 }
 opposite.traverse(o=>{o.layers.set(2);o.castShadow=false});
 for(let z of [-7,-3.5,4.7]){
  tube(p,dark,-3.24,1.12,z,.117,2.24);
  for(let j=0;j<5;j++)ball(p,[0x719372,0x84a377,0x527c69][j%3],-3.24+Math.sin(j*2)*.41,2.56+j*.164,z+Math.cos(j*2)*.45,.72,.83,.805)
 }
 for(let z of [-6,4.35]){
  tube(p,ink,3.03,1.88,z,.06,3.76);box(p,ink,2.61,3.73,z,.93,.088,.24);box(p,ivory,2.62,3.672,z,.754,.034,.205)
 }
 const city=group(p);
 for(let i=-3;i<=3;i++)box(city,i%2?0xb9cccf:0x88a2ab,i*4,0,-15-Math.abs(i),3.87,9+(i+4)%3*4,4);
 box(city,0x777e81,0,-.14,-12,22,.2,6);
 city.traverse(o=>{o.layers.set(2);o.castShadow=false})
}
