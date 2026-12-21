import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import SAT from 'sat';
import {logEvent} from './diagnostics.js';
import {catalog} from './catalog.js';
import {itemsAt} from './motion.js';

const bundle=window.atomBundle,cache=new Map(),pending=new Map(),lists=new Map();
const key=r=>[r.release,r.id,r.rev,r.sha].join('/');
const base=id=>'/oss/models/releases/'+id+'/';
async function fetchFile(url,json=false){
 const response=await fetch(url,{signal:AbortSignal.timeout(20000),cache:json?'no-store':'default'});
 if(!response.ok)throw Error('模型资源不可用 · HTTP '+response.status);
 return json?response.json():response.arrayBuffer()
}
export async function assets(id){
 if(id&&lists.has(id))return lists.get(id);
 const m=bundle?{releaseId:id||bundle.latest,assets:bundle.releases[id||bundle.latest]}:
  await fetchFile(id?base(id)+'manifest.json':'/oss/models/manifest.json',true);
 if(!m.assets||!m.releaseId||id&&id!==m.releaseId)throw Error('未找到该模型版本');
 const list=m.assets.filter(a=>!a.testOnly).map(a=>({...a,thumb:bundle?a.thumb:base(m.releaseId)+a.thumb,
  ref:{release:m.releaseId,id:a.id,rev:a.rev,sha:a.sha256}}));
 lists.set(m.releaseId,list);return list
}
export function loaded(ref){return cache.get(key(ref))}
export function variants(ref){
 const row=loaded(ref)?.row;
 if(!row?.role||!row.state||row.category!=='prop')return [];
 const rows=lists.get(ref.release).filter(a=>a.category===row.category&&a.role===row.role&&a.state);
 // Never offer two different models with the same role as interchangeable states.
 if(rows.length<2||new Set(rows.map(a=>a.state)).size!==rows.length)return [];
 return rows
}
export async function loadAtom(ref){
 const k=key(ref);
 if(cache.has(k))return cache.get(k);
 if(pending.has(k))return pending.get(k);
 async function read(){
  const row=(await assets(ref.release)).find(a=>key(a.ref)===k);
  if(!row)throw Error('缺少指定版本的模型');
  const buf=bundle?Uint8Array.from(atob(bundle.blobs[ref.sha]),c=>c.charCodeAt(0)).buffer:await fetchFile(base(ref.release)+row.model);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),n=>n.toString(16).padStart(2,'0')).join('');
  if(digest!==ref.sha)throw Error('模型完整性校验失败');
  const {scene}=await new GLTFLoader().parseAsync(buf,'');
  scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.geometry.userData.shared=true}});
  const value={scene,row};
  cache.set(k,value);logEvent('系统','GLB 加载完成 · '+row.id);
  return value
 }
 const job=read().finally(()=>pending.delete(k));pending.set(k,job);return job
}
export async function prepareAtoms(project){
 const refs=new Map();
 for(const s of [...project.scenes,...(project.sets||[])])for(const o of Object.values(s.items))if(o.kind==='atom'){
  refs.set(key(o.asset),o.asset);
  for(const event of o.states||[])if(event.asset)refs.set(key(event.asset),event.asset)
 }
 let missing=0;
 const queue=[...refs.values()];
 async function worker(){while(queue.length){
  const ref=queue.pop();
  try{await loadAtom(ref)}catch{missing++;logEvent('系统','GLB 缺失 · '+ref.release,true)}
 }}
 await Promise.all(Array.from({length:Math.min(4,queue.length)},worker));return missing
}
// Geometry and source materials belong to the library. Customize only instance clones.
export function modelParts(ref){
 const names=new Set(),materials=new Map();
 loaded(ref)?.scene.traverse(m=>{
  if(!m.isMesh)return;
  if(m.name)names.add(m.name);
  if(m.material?.name&&m.material.color)materials.set(m.material.name,'#'+m.material.color.getHexString())
 });
 return {names:[...names],materials}
}
export function atomMesh(ref,look){
 const hit=loaded(ref);
 if(hit){
  const root=hit.scene.clone(true);
  if(!look)return root;
  const hide=[],meshes=[];
  root.traverse(m=>{
   if(!m.isMesh)return;
   meshes.push(m);
   if(look.hidden.includes(m.name))hide.push(m);
   const tint=look.colors.find(c=>c.name===m.material?.name);
   if(tint&&m.material?.color){
    m.material=m.material.clone();m.material.color.set(tint.color);m.material.userData.instanceTint=true
   }
  });
  if(hide.length<meshes.length)for(const m of hide)m.visible=false;
  return root
 }
 const g=new T.Group(),m=new T.Mesh(new T.BoxGeometry(.45,.45,.45),new T.MeshBasicMaterial({color:0xff8962,wireframe:true}));
 m.position.y=.225;g.add(m);return g
}
export function footprint(o){
 const [w,,d]=o.asset&&loaded(o.asset)?.row.size||[.65,1,.65];
 const a=w*o.size/2+.04,b=d*o.size/2+.04;
 return new SAT.Polygon(new SAT.Vector(o.x,o.z),[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,y])=>new SAT.Vector(x,y))).setAngle(-o.yaw*Math.PI/180)
}
export function placement(scene,time,item){
 const [w,d]=catalog[scene.location].size.match(/[\d.]+/g).map(Number);
 const x=(scene.shell?.w||w)/2-.1,z=(scene.shell?.d||d)/2-.1;
 const busy=Object.values(itemsAt(scene,time)).filter(o=>!o.hide&&o.kind!=='lamp').map(footprint);
 if(scene.aisle)busy.push(new SAT.Box(new SAT.Vector(scene.aisle==='left'?-x:x-1,-z),1,2*z).toPolygon());
 if(scene.shell?.door)busy.push(new SAT.Box(new SAT.Vector((scene.shell.door==='left'?-1:1)*(w/2-1)-.675,-z),1.35,1.4).toPolygon());
 for(let ring=0;ring<=Math.ceil(Math.max(x,z)*4);ring++){
  for(let i=-ring;i<=ring;i++)for(let j=-ring;j<=ring;j++){
   if(Math.max(Math.abs(i),Math.abs(j))!==ring)continue;
   const p=footprint({...item,x:i/4,z:j/4});
   if(p.calcPoints.some(v=>Math.abs(v.x+p.pos.x)>x||Math.abs(v.y+p.pos.y)>z))continue;
   if(!busy.some(b=>SAT.testPolygonPolygon(p,b)))return {x:p.pos.x,z:p.pos.y}
  }
 }
 return null
}
const categories={all:'全部',furniture:'家具',prop:'道具',architecture:'建筑构件'};
export async function pickAtom(current,apply,plan){
 const d=document.createElement('dialog');d.id='atomLibrary';
 d.innerHTML='<header><strong></strong><input type="search" placeholder="搜索名称、用途、别名…" aria-label="搜索模型"><button aria-label="关闭模型库">✕</button></header><nav></nav><section></section><output>正在读取模型清单…</output>';
 const find=s=>d.querySelector(s),out=find('output'),grid=find('section'),q=find('input');
 find('strong').textContent=current?'替换模型 · '+current.name:'原子模型库';
 find('button').onclick=()=>d.close();d.onclose=()=>d.remove();
 document.body.append(d);d.showModal();q.focus();
 let category='all',loading=false;
 try{
  const list=await assets();
  function show(){
   const words=q.value.toLowerCase().trim().split(/\s+/);
   const rows=list.filter(a=>(category==='all'||a.category===category)&&words.every(w=>[a.name,a.id,a.aliases,a.tags,a.functions].join(' ').toLowerCase().includes(w)));
   grid.replaceChildren();
   for(const a of rows){
    const b=document.createElement('button');b.dataset.atom=a.id;
    b.innerHTML='<img loading="lazy" alt=""><b></b><small></small>';
    b.firstChild.src=a.thumb;b.children[1].textContent=a.name;
    b.lastChild.textContent=a.size.map(n=>+n.toFixed(2)).join(' × ')+' m';
    b.onclick=async()=>{
     if(loading)return;
     loading=true;out.textContent='正在加载 '+a.name+'…';
     try{await loadAtom(a.ref);if(d.open){apply(a);d.close()}}
     catch(e){out.textContent='无法放入 · '+e.message;logEvent('系统','模型放入失败',true)}
     finally{loading=false}
    };
    grid.append(b)
   }
   grid.scrollTop=0;
   out.textContent=rows.length?rows.length+' 个模型　·　'+(current?'点击替换，保留位置、旋转、缩放与关键帧':'点击放入片场，拖动调整位置'):'没有匹配的模型，请更换关键词';
   for(const b of d.querySelectorAll('nav button'))b.classList.toggle('on',b.dataset.group===category)
  }
  for(const [k,name] of Object.entries(categories)){
   const b=document.createElement('button');b.dataset.group=k;b.textContent=name;b.onclick=()=>{category=k;show()};find('nav').append(b)
  }
  if(plan){
   const b=document.createElement('button');b.id='planFromLibrary';b.textContent='空间装配 ↗';b.onclick=()=>{d.close();plan()};find('nav').append(b)
  }
  q.oninput=show;show()
 }catch{out.textContent='模型库不可用，请检查本地服务或重新登录。';logEvent('系统','模型清单加载失败',true)}
}
