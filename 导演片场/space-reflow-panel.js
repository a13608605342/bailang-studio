import {assets} from './atoms.js';
import {library} from './space-intent.js';
import {preload} from './space-panel.js';
import {aspect} from './format.js';
import {sample,shotAt,shotStart,names,propNames} from './motion.js';
import {actor,stamp} from './space-record.js';
import {planReflow,changesOf,selectedStage,conflicts,acceptReflow,chooseChange,available} from './space-reflow.js';

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const digits=n=>String(n).padStart(2,'0');
const point=(o,t)=>{
 const p=sample(o,t);
 return p.x.toFixed(2)+' / '+p.z.toFixed(2)+' m'
};
function summary(r,total){
 const {old:a,next:b}=r;
 if(!b)return r.reason||'保持原样';
 if(!r.id){
  const text=[a.mm===b.mm?a.mm+' mm':a.mm+' → '+b.mm+' mm',a.sec+' 秒'];
  if(a.x!==b.x||a.z!==b.z||a.y!==b.y)text.push('位置变化');
  if(a.tilt!==b.tilt||a.yaw!==b.yaw)text.push('角度变化');
  if(b.frames||a.frames)text.push('运镜变化');
  if(stamp([a.beat,a.beatId])!==stamp([b.beat,b.beatId]))text.push('动作行更新');
  return text.join(' · ')
 }
 const kind=o=>[...new Set((o.keys||[]).filter(k=>k.action&&k.action!=='hold').map(k=>names[k.action]||propNames[k.action]))].join('、')||'站位';
 if(a.states||b.states||a.flipped!==b.flipped||a.asset?.id!==b.asset?.id)return '外观状态 · 切换 '+(a.states?.length||0)+' → '+(b.states?.length||0)+' 次';
 const diff=(v,w)=>v===w?v:v+' → '+w;
 return diff(kind(a),kind(b))+' · '+diff(a.keys?.length||0,b.keys?.length||0)+' 个关键帧<br>收场 '+diff(point(a,total),point(b,total))
}
export async function openReflow({get,p,preview,apply}){
 const project=get(),original=project.scenes.find(s=>s.uid===p.link);
 const before=JSON.stringify(project),ratio=aspect(project.story.brief?.ratio);
 const dialog=document.createElement('dialog');
 dialog.id='reflow';dialog.setAttribute('aria-label','局部重排');
 dialog.innerHTML=`<header><strong>局部重排</strong><span>${esc(p.head)}</span><div class="spacer"></div>
  ${p.info?.body?'<select id="flowSource" aria-label="调度依据"><option value="raw">按剧本原文</option><option value="body">按拍摄正文</option></select>':''}
  <button data-close aria-label="关闭局部重排">✕</button></header>
 <div class="flowGrid"><section class="flowView">
  <div class="flowTools"><button id="flowIso" aria-pressed="true">轴测全景</button><button id="flowCam" aria-pressed="false">实际取景</button><div class="spacer"></div><span id="flowShot"></span></div>
  <div class="flowFrames"><figure><figcaption>当前片场</figcaption><canvas id="flowOld" aria-label="当前片场"></canvas></figure><figure><figcaption>选中方案</figcaption><canvas id="flowNext" aria-label="选中方案"></canvas></figure></div>
  <div class="flowScrub"><button id="flowPlay">▶ 同步预演</button><input id="flowTime" type="range" min="0" step=".01" value="0" aria-label="预演时刻"><output id="flowClock"></output></div>
  <div id="flowShots"></div><div id="flowEvidence"></div>
 </section>
 <aside><div class="flowTitle"><strong>本场改动</strong><small id="flowCount"></small></div><div id="flowList"></div><div id="flowNotes"></div></aside></div>
 <footer><span role="status" id="flowStatus">正在核对原片场和模型…</span><div class="spacer"></div><button data-close>取消</button><button id="flowApply" class="primary" disabled>采用选中改动</button></footer>`;
 const $=id=>dialog.querySelector('#'+id);
 const time=$('flowTime'),status=$('flowStatus'),submit=$('flowApply'),source=$('flowSource');
 let plan,rows,selected,after,camera=false,frame=0,serial=0,ready=false;
 const hasChanged=()=>get()!==project||JSON.stringify(project)!==before;
 function pause(){
  cancelAnimationFrame(frame);frame=0;$('flowPlay').textContent='▶ 同步预演'
 }
 function draw(t){
  if(!ready||!dialog.open)return;
  const i=shotAt(original,t);
  const render=(s,canvas)=>{
   const paths=camera?null:Object.values(s.items).filter(o=>!o.hide&&actor(o)&&o.keys).map(o=>({keys:o.keys,color:o.kind==='a'?'#ffad77':'#72d6ff'}));
   preview(s,camera?i:-1,canvas,ratio,t,paths,!!frame,1)
  };
  render(original,$('flowOld'));render(after,$('flowNext'));
  time.value=t;time.style.setProperty('--p',100*t/plan.total+'%');
  $('flowClock').textContent=t.toFixed(2)+' / '+plan.total.toFixed(2)+' s';
  $('flowShot').textContent='CAM '+digits(i+1)+' · '+original.shots[i].name;
  $('flowIso').setAttribute('aria-pressed',!camera);$('flowCam').setAttribute('aria-pressed',camera);
  for(const b of $('flowShots').children)b.setAttribute('aria-pressed',camera&&+b.dataset.cam===i)
 }
 function refresh(){
  pause();after=selectedStage(plan,selected);
  const error=conflicts(plan,selected,after);
  status.textContent=error||'仅修改本场 · 保留布景、剪辑与其他场次 · 采用后可撤销';
  status.classList.toggle('warn',!!error);
  $('flowCount').textContent='选中 '+selected.size+' / '+changesOf(plan).length;
  const changes=changesOf(plan);
  for(const b of dialog.querySelectorAll('[data-change]')){
   const r=changes.find(r=>r.uid===b.dataset.change);
   b.checked=selected.has(r.uid);b.disabled=!available(r,selected);
   b.parentElement.title=b.disabled?'先勾选对应的人物或道具动作':''
  }
  submit.disabled=!ready||!!error||!selected.size;
  draw(+time.value)
 }
 function row(r){
  const tick=r.next?'<input type="checkbox" data-change="'+esc(r.uid)+'" aria-label="'+esc(r.label)+'">':'';
  const label='<span><b>'+esc(r.label)+'</b><small>'+summary(r,plan.total)+'</small></span>';
  return '<label class="flowRow">'+tick+label+(r.group?'<em>联动</em>':'')+'</label>'
 }
 function list(){
  const pending=changesOf(plan),all=[...plan.items,...plan.shots];
  const fixed=all.filter(r=>!r.next&&r.protected);
  const group=(name,rows)=>rows.length?'<h4>'+name+' · '+rows.length+'</h4>'+rows.map(row).join(''):'';
  $('flowList').innerHTML=group('人物与道具',pending.filter(r=>r.id))+group('机位与取景',pending.filter(r=>!r.id))+
   (fixed.length?'<details open><summary>已保护 · '+fixed.length+'</summary>'+fixed.map(row).join('')+'</details>':'')+
   '<p>另有 '+(all.length-pending.length-fixed.length)+' 项保持原样</p>';
  $('flowNotes').innerHTML=[...new Set(plan.notes)].map(n=>'<p>'+esc(n)+'</p>').join('');
  $('flowEvidence').innerHTML='<b>调度依据</b>　'+(plan.input.body?'拍摄正文':'剧本原文')+'<p>'+plan.input.lines.filter(l=>plan.input.actions.includes(l.replace(/^[△▲\s]+/,'').replace(/\s/g,''))).map(esc).join('<br>')+'</p>';
  $('flowShots').innerHTML=original.shots.map((c,i)=>'<button data-cam="'+i+'">'+digits(i+1)+'　'+esc(c.name)+'</button>').join('');
  time.max=plan.total;
  const key=pending.find(r=>r.old.keys?.some(k=>k.action==='glide')||r.next.keys?.some(k=>k.action==='glide'))||pending.find(r=>r.id);
  const last=key?.next.keys?.at(-1)?.time??key?.old.keys?.at(-1)?.time;
  time.value=Math.min(plan.total,last??(pending[0]?.i!=null?shotStart(original,pending[0].i):0))
 }
 function fail(e){
  ready=false;submit.disabled=true;status.classList.add('warn');status.textContent=e.message||'预览失败，片场已保留'
 }
 async function prepare(useBody){
  const seq=++serial;pause();ready=false;submit.disabled=true;
  $('flowList').replaceChildren();$('flowNotes').replaceChildren();status.textContent='正在计算本场变化…';
  try{
   if(!rows){
    const releases=new Set(Object.values(original.items).flatMap(o=>[o,...o.states||[]].filter(q=>q.asset).map(q=>q.asset.release)));
    if(releases.size>1)throw Error('本场引用多个库版本，请先核对模型，已保留原片场');
    rows=await assets([...releases][0]||library.release)
   }
   if(!dialog.open||seq!==serial)return;
   if(hasChanged())throw Error('剧目已变化，请关闭后重新预览');
   plan=planReflow(project,p,rows,useBody);
   if(source)source.value=plan.input.body?'body':'raw';
   selected=new Set(plan.base?changesOf(plan).map(r=>r.uid):[]);
   await preload([original,selectedStage(plan,new Set(changesOf(plan).map(r=>r.uid)))]);
   if(!dialog.open||seq!==serial)return;
   ready=true;list();refresh()
  }catch(e){if(seq===serial)fail(e)}
 }
 dialog.onchange=e=>{
  const b=e.target;
  if(b===source){prepare(source.value==='body');return}
  if(!ready||!b.dataset.change)return;
  chooseChange(plan,selected,b.dataset.change,b.checked);
  refresh()
 };
 dialog.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-close')){dialog.close();return}
  if(!ready)return;
  if(b.dataset.cam!==undefined){pause();camera=true;draw(shotStart(original,+b.dataset.cam))}
  if(b.id==='flowIso'||b.id==='flowCam'){pause();camera=b.id==='flowCam';draw(+time.value)}
 };
 time.oninput=()=>{pause();draw(+time.value)};
 $('flowPlay').onclick=()=>{
  if(!ready)return;
  if(frame){pause();draw(+time.value);return}
  const start=+time.value>=plan.total-.01?0:+time.value,begin=performance.now();
  const tick=now=>{
   if(!dialog.open)return;
   const t=Math.min(plan.total,start+(now-begin)/1000);
   if(t>=plan.total)pause();else frame=requestAnimationFrame(tick);
   draw(t)
  };
  $('flowPlay').textContent='Ⅱ 暂停';frame=requestAnimationFrame(tick)
 };
 submit.onclick=()=>{
  pause();
  try{
   if(hasChanged())throw Error('剧目已变化，请关闭后重新预览');
   const next=acceptReflow(project,plan,selected);
   apply(next);dialog.close()
  }catch(e){fail(e)}
 };
 dialog.onkeydown=e=>{e.stopPropagation();if((e.ctrlKey||e.metaKey)&&e.code==='KeyS')e.preventDefault()};
 dialog.onclose=()=>{pause();serial++;dialog.remove()};
 document.body.append(dialog);dialog.showModal();await prepare()
}
