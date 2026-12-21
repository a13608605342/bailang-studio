import {cameraAt} from './camera-motion.js';
import {round,shotStart} from './motion.js';
import {stateAt} from './prop-state.js';
import {loaded} from './atoms.js';

function times(s,current){
 const shot=s.shots[s.at],base=shotStart(s),start=round(base+(shot.inSec||0));
 const end=round(base+(shot.outSec??shot.sec)),stop=round(end-.01);
 const list=new Set([start,round((start+stop)/2),stop]);
 if(current>=start&&current<end)list.add(current);
 const add=t=>{if(t>=start&&t<end)list.add(t)};
 for(const o of Object.values(s.items)){
  if(o.hide)continue;
  for(const k of o.states||[]){add(k.time);add(round(k.time-.01))}
  for(const k of o.keys||[])add(k.time)
 }
 for(const k of shot.frames||[])add(round(base+k.time));
 const ordered=[...list].sort((a,b)=>a-b);
 if(ordered.length<=12)return ordered;
 const selected=new Set(Array.from({length:11},(_,i)=>ordered[Math.round(i*(ordered.length-1)/10)]));
 if(current>=start&&current<end)selected.add(current);
 return [...selected].sort((a,b)=>a-b)
}
const labels={outside:'主体出画',blocked:'主体被挡',clear:'主体可见',hidden:'主体已隐藏',tiny:'主体过小或画面边缘',cropped:'主体贴边或裁切',missing:'模型缺失'};
export function cameraReport({scene,view,timeline,ratio,displayName,film,toast}){
 timeline.stop();
 const ids=Object.keys(scene.items).filter(id=>scene.items[id].kind!=='lamp');
 if(!ids.length)return toast('请先放入人物或道具');
 const current=timeline.time,shot=scene.shots[scene.at],samples=times(scene,current);
 const modal=document.createElement('dialog');modal.id='cameraReport';
 modal.innerHTML='<header><h2>机位检查</h2><select aria-label="检查主体"></select><button id="reportClose">关闭</button></header>'+
  '<p></p><div class="reportGrid"></div><small>按剪辑区间抽查，时间为本场表演时间。可见比例只计算画内轮廓，忽略半透明装饰和阴影。点击画面定位，检查不会改动机位。</small>';
 const sel=modal.querySelector('select'),grid=modal.querySelector('.reportGrid');
 if(samples.length===4)grid.classList.add('fourSamples');
 const targets=ids.filter(id=>displayName(id)===shot.target&&!scene.items[id].hide);
 const initial=ids.includes(scene.sel)?scene.sel:targets.length===1?targets[0]:ids.find(id=>!scene.items[id].hide);
 for(const id of ids)sel.add(new Option(displayName(id)+(scene.items[id].hide?' · 隐藏':''),id,false,initial===id));
 modal.querySelector('p').textContent='CAM '+String(scene.at+1).padStart(2,'0')+'　'+shot.name+'　·　'+samples.length+' 个采样时刻';
 document.body.append(modal);modal.showModal();
 modal.querySelector('#reportClose').onclick=()=>modal.close();
 const probe=view.inspector(ratio);
 let generation=0;
 modal.onclose=()=>{generation++;probe.dispose();modal.remove()};
 async function scan(){
  const id=sel.value,tag=++generation;
  grid.replaceChildren();grid.setAttribute('aria-busy','true');
  for(const time of samples){
   await new Promise(ok=>requestAnimationFrame(ok));
   if(!modal.open||generation!==tag)return;
   const b=document.createElement('button'),canvas=document.createElement('canvas');
   try{
    const state=stateAt(scene.items[id],time);
    view.frameAt(scene,time);
    view.film(cameraAt(scene,time,scene.at,true),canvas,384,'original',ratio);
    const r=state.asset&&!loaded(state.asset)?{verdict:'missing'}:probe.sample(id);
    const title=document.createElement('b'),caption=document.createElement('span');
    b.dataset.sample=time;b.dataset.verdict=r.verdict;
    title.textContent=time.toFixed(2)+' s　'+labels[r.verdict];
    caption.textContent=r.visible===undefined?'请核对主体和构图':'可见 '+r.visible+'% · '+
     (r.verdict==='blocked'?'主要遮挡 · '+(r.blocker?displayName(r.blocker):'场景结构'):'占画面 '+r.coverage.toFixed(1)+'%');
    b.append(canvas,title,caption);grid.append(b);
    b.onclick=()=>{modal.close();timeline.seek(time)}
   }catch(e){modal.close();toast('取景检查失败 · '+e.message);return}
   finally{view.frameAt(scene,current);film()}
  }
  grid.setAttribute('aria-busy','false')
 }
 sel.onchange=scan;scan()
}
