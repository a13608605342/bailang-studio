import {templateBounds,hall} from './landmarks.js';
import {shotAt,shotStart} from './motion.js';
import {assets,loadAtom} from './atoms.js';
import {library,planScript,rowFor} from './space-intent.js';
import {generateSite,acceptSpaces} from './script-space.js';
import {adviseSpace} from './space-advice.js';
import {aspect} from './format.js';
import {zones} from './layout-search.js';

const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const opt=(value,title,active)=>'<option value="'+esc(value)+'" '+(active===value?'selected':'')+'>'+esc(title)+'</option>';
const configs={simple:'简约',basic:'基础',full:'完整',single:'单人床',double:'双人床','2seat':'双人沙发'};
const colors=['#ffad77','#72d6ff','#94ebaf','#ce9fff','#ffe37c'];
const color=i=>colors[i%colors.length];
function rehearsal(take){
 if(!take?.timing?.length)return '';
 const {options,timing,nearest,at,inspection}=take;
 const multi=timing.length>1;
 const bar=Math.max(...timing.map(t=>t.end));
 const buttons=options.length>1?'<div class="spacePasses">'+options.map((o,i)=>'<button data-pass="'+i+'" aria-pressed="'+(o.s===take.s)+'">'+esc(o.first)+'先行</button>').join('')+'</div>':'';
 const tracks=timing.map(t=>{
  const name=esc(t.name),tint=color(t.color);
  return '<button class="spaceTiming" data-start-walk="'+t.start+'" title="定位起步 · '+name+'" style="--actor:'+tint+'"><span title="'+name+'">'+name+'</span><i><b style="left:'+(100*t.start/bar)+'%;width:'+(100*(t.end-t.start)/bar)+'%"></b></i><small>'+t.start.toFixed(1)+' – '+t.end.toFixed(1)+' s</small></button>'
 }).join('');
 const focus=multi?'<button id="spaceMeet" title="定位到中心距离最小的时刻">'+at.toFixed(2)+' s　最近中心距 '+nearest.toFixed(2)+' m　›</button>':'';
 const adjust=inspection?.wide.initial>0&&!inspection.wide.remaining?'<small class="spaceResolved">全景已调整机位，避开遮挡或出画</small>':'';
 return '<section class="spaceRehearse"><div class="spacePair"><b>本场走位</b><button class="small" id="spaceTrails" aria-pressed="true">动线</button></div>'+buttons+tracks+focus+adjust+'</section>'
}
const number=i=>String(i).padStart(2,'0');
function motionControls(take){
 const interaction=take?.interaction;
 if(!interaction)return '';
 const {cue,choices,id,source,sources,performed}=interaction,scene=take.scene;
 const title=cue.carry?'物件接戏':'推拉调度';
 const actors=Object.values(take.s.items).filter(a=>!a.hide&&['a','b'].includes(a.kind));
 const active=scene.operatorName||cue.actor||'';
 const length=scene.moveLength??cue.length??.45;
 const lengths=[...new Set([.3,.45,.6,length])].sort((a,b)=>a-b);
 const axis=scene.moveAxis||cue.axis;
 const controls=cue.carry?
  '<label>开场位置<select data-option="carryFrom">'+opt(0,'基础布景',source?.n||0)+
   sources.map(h=>opt(h.n,'沿用第 '+number(h.n)+' 场收场',source?.n)).join('')+'</select></label>'+
   (source?'<small>只沿用「'+esc(take.s.items[id].name)+'」的位置，演员按本场安排。</small>':''):
  '<label>操作对象<select data-option="objectId">'+opt('','按剧本选择',scene.objectId||'')+
   choices.map(c=>opt(c.id,c.label,scene.objectId)).join('')+opt('off','留到片场手调',scene.objectId)+'</select></label>'+
   (scene.objectId==='off'?'':'<div class="spacePair"><label>演员<select data-option="operatorName">'+opt('','按剧本选择',active)+actors.map(a=>opt(a.name,a.name,active)).join('')+
   '</select></label><label>移动距离<select data-option="moveLength">'+lengths.map(l=>opt(l,Math.round(l*100)+' cm',length)).join('')+'</select></label></div>'+
   '<label>相对物件的方向<select data-option="moveAxis">'+[['back','向后'],['front','向前'],['left','向左'],['right','向右']].map(([k,v])=>opt(k,v,axis)).join('')+'</select></label>');
 const label=choices.find(c=>c.id===id)?.label;
 return '<section class="spaceRehearse motionControls"><b>'+title+'</b><p>'+esc(cue.part.replace(/^[△▲]/,'').trim())+'</p>'+controls+
  (performed?'<small>'+esc(label)+'</small>':'')+'</section>'
}
export async function preload(scenes){
 const refs=new Map();
 for(const s of scenes)for(const o of Object.values(s.items)){
  for(const {asset} of [o,...o.states||[]])if(asset)refs.set([asset.release,asset.id,asset.rev,asset.sha].join('/'),asset)
 }
 const list=[...refs.values()];
 for(let i=0;i<list.length;i+=6)await Promise.all(list.slice(i,i+6).map(loadAtom))
}
export async function openSpaces({get,apply,preview}){
 const stamp=JSON.stringify(get()),plan=planScript(get(),await assets(library.release));
 const dialog=document.createElement('dialog');
 dialog.id='spaces';dialog.setAttribute('aria-label','从剧本生成三维片场');
 const $=id=>dialog.querySelector('#'+id);
 dialog.innerHTML=`<header><strong>剧本搭景</strong><span id="spaceCount"></span><div class="spacer"></div><button id="spaceCancel" aria-label="关闭预览">✕</button></header>
  <div class="spaceWork"><aside><h4>拍摄地点</h4><div id="spaceList"></div></aside>
  <main><div id="spaceSceneBar"><div id="spaceScenes"></div><label class="chooseTake"><input type="checkbox" id="useTake">采用本场</label></div><div id="spaceScreen"><canvas hidden></canvas><span></span></div>
  <div id="spaceScrub"><button class="small" id="spacePlay">▶ 试走位</button><input type="range" aria-label="预览表演时间" min="0" step="0.01" id="spaceTime"><output id="spaceClock"></output></div>
  <div id="spaceShots"></div><div id="spaceSourceLine"></div></main>
  <aside id="spaceSettings"></aside></div>
  <footer><span id="spaceStatus" role="status"></span><button class="small" id="spaceCarry" hidden></button><div class="spacer"></div><button id="spaceBack">取消</button><button class="primary" id="spaceApply"></button></footer>`;
 document.body.append(dialog);
 let animate=0,trails=true;
 let current=plan.sites[0],camera=-1,draw=0,busy=false;
 const canvas=dialog.querySelector('canvas'),message=$('spaceScreen').querySelector('span');
 const status=t=>$('spaceStatus').textContent=t;
 function solveSite(site){
  try{site.result=generateSite(plan,site);site.error=''}
  catch(e){site.result=null;site.error=e.message}
 }
 function count(){
  const all=plan.sites.filter(t=>t.selected);
  const size=all.reduce((n,s)=>n+s.scenes.filter(a=>!a.omit).length,0);
  $('spaceApply').disabled=busy||!size||all.some(t=>t.error);
  const carries=all.flatMap(t=>(t.result||[]).filter(q=>!q.scene.omit&&q.interaction?.source).map(q=>({t,q})));
  const link=$('spaceCarry');
  link.hidden=!carries.length;link.disabled=busy;
  if(carries.length){
   const {t,q}=carries[0];
   link.textContent='核对接戏 · '+number(q.interaction.source.n)+' → '+number(q.n)+(carries.length>1?' 等 '+carries.length+' 处':'');
   link.onclick=()=>{current=t;t.active=t.result.indexOf(q);camera=-1;list();panel()}
  }
  $('spaceApply').textContent='采用 '+size+' 场'+(carries.length?'及 '+carries.length+' 处接戏':'并进入片场');
  $('spaceCount').textContent=plan.project.name+'　·　'+plan.sites.length+' 个地点　/　'+plan.sites.reduce((n,s)=>n+s.scenes.length,0)+' 场待搭建'+(plan.skipped?'　·　跳过 '+plan.skipped+' 场已建片场':'');
  status(all.some(t=>t.error)?'勾选的地点中有未完成的布景，请调整或取消勾选。':'确认后新增独立片场，保留已有场次和镜头。')
 }
 function list(){
  $('spaceList').innerHTML=plan.sites.map((site,i)=>'<div class="spacePlace '+(site===current?'chosen':'')+'"><input aria-label="采用 '+esc(site.title)+'" type="checkbox" data-check="'+i+'" '+(site.selected?'checked':'')+'><button data-site="'+i+'"><b>'+esc(site.title)+'</b><small>'+site.scenes.length+' 场 · '+(site.error?'布景冲突':site.fixed?'定版':site.template?'预置实景':site.reason?'AI 布景':site.groups.length+' 组陈设')+'</small></button></div>').join('');
  for(const el of $('spaceList').querySelectorAll('input')){
   const t=plan.sites[el.dataset.check];el.indeterminate=t.selected&&t.scenes.some(a=>a.omit)
  }
  count()
 }
 const ratio=aspect(plan.project.story.brief?.ratio);
 function frame(s,t){
  if(camera>=0)camera=shotAt(s,t);
  for(const b of $('spaceShots').children)b.classList.toggle('on',+b.dataset.shot===camera);
  $('spaceTime').style.setProperty('--p',(100*t/Number($('spaceTime').max))+'%');
  $('spaceClock').textContent=t.toFixed(2)+' / '+Number($('spaceTime').max).toFixed(2)+' s';
  const paths=camera<0&&trails?Object.values(s.items).filter(a=>!a.hide&&['a','b'].includes(a.kind)).map((a,i)=>({keys:a.keys,color:color(i)})).filter(p=>p.keys):null;
  preview(s,camera,canvas,ratio,t,paths,!!animate,current.scenes[current.active].bay??1)
 }
 let raf;
 function pause(){
  cancelAnimationFrame(raf);cancelAnimationFrame(animate);animate=0;
  $('spacePlay').textContent='▶ 试走位'
 }
 function seek(t){
  const take=current.result?.[current.active];
  if(!take||canvas.hidden)return;
  $('spaceTime').value=t;frame(take.s,t)
 }
 $('spacePlay').onclick=()=>{
  if(canvas.hidden||busy)return;
  if(animate){pause();seek(+$('spaceTime').value);return}
  const max=+$('spaceTime').max,base=performance.now(),start=+$('spaceTime').value>=max-.01?0:+$('spaceTime').value;
  const run=now=>{
   if(!dialog.open)return;
   const t=Math.min(max,Math.round((start+(now-base)/1000)*100)/100);
   if(t>=max)pause();
   else animate=requestAnimationFrame(run);
   seek(t)
  };
  $('spacePlay').textContent='Ⅱ 暂停';
  animate=requestAnimationFrame(run)
 };
 $('spaceTime').oninput=()=>{
  pause();
  const seq=draw;
  cancelAnimationFrame(raf);
  raf=requestAnimationFrame(()=>{
   if(seq===draw&&dialog.open&&!canvas.hidden)frame(current.result[current.active].s,+$('spaceTime').value)
  })
 };
 async function picture(keepTime){
  pause();
  const seq=++draw,take=current.result?.[current.active];
  canvas.hidden=true;message.hidden=false;$('spaceTime').disabled=true;
  if(!take){$('spaceClock').textContent='';message.textContent=current.error;$('spaceShots').innerHTML='';return}
  const {s}=take;
  if(!templateBounds(s)&&camera===-1)camera=0;
  $('spaceShots').innerHTML=(templateBounds(s)?'<button data-shot="-1">轴测全景</button>':'')+s.shots.map((o,i)=>'<button data-shot="'+i+'">'+number(i+1)+'　'+esc(o.name)+'</button>').join('');
  $('spaceShots').querySelector('[data-shot="'+camera+'"]')?.classList.add('on');
  message.textContent='载入模型…';
  try{
   await preload([s]);
   if(seq!==draw||!dialog.open)return;
   $('spaceTime').max=shotStart(s,s.shots.length);
   const t=keepTime===undefined?(camera<0?0:shotStart(s,camera)):Math.min(keepTime,+$('spaceTime').max);
   $('spaceTime').value=t;$('spaceTime').disabled=false;frame(s,t);
   canvas.hidden=false;message.hidden=true
  }catch(e){if(seq===draw)message.textContent=e.message}
 }
 function panel(keepTime){
  const site=current,take=site.result?.[site.active],shell=take?.s.shell;
  const source=site.scenes[site.active];
  $('spaceScenes').innerHTML=site.scenes.map(({n,p},i)=>'<button data-take="'+i+'" class="'+(i===site.active?'on':'')+'">'+number(n)+'　'+esc(p.place)+' · '+esc(p.when||'未定')+'</button>').join('');
  $('useTake').checked=site.selected&&!source.omit;
  $('useTake').parentElement.hidden=site.scenes.length<2;
  const tab=$('spaceScenes').querySelector('.on');
  if(tab)tab.scrollIntoView({block:'nearest',inline:'nearest'});
  $('spaceSourceLine').textContent=source.lines.map(l=>l.text).join('　')||source.p.head;
  const fixed=site.sets.length?'<label>布景来源<select data-option="set">'+opt('','重新布景',site.fixed?.uid||'')+site.sets.map(s=>opt(s.uid,s.title,site.fixed?.uid)).join('')+'</select></label>':'';
  const stops=!shell&&take?.s.template==='hall'&&!site.fixed?'<div class="spacePair"><label>公告栏位置<select data-option="bay">'+hall.bays.map((b,i)=>opt(i,b.label,source.bay??1)).join('')+'</select></label><label>栏前站位<select data-option="stop">'+[['board','公告栏前'],['door','教室门边'],['window','对面窗边']].map(([k,v])=>opt(k,v,source.stop||'board')).join('')+'</select></label></div>':'';
  const controls=site.fixed?'':`<div class="spacePair"><h4>空间方案</h4>${!site.template?'<button class="small" id="spaceAI">AI 深读此地点</button>':''}</div>
    ${site.preset>=0&&!site.outside?'<label>搭建方式<select data-option="mode">'+opt('1','预置实景',site.template?'1':'0')+opt('0','按剧本装配',site.template?'1':'0')+'</select></label>':''}
    ${site.template?'':`<div class="spacePair"><label>入口<select data-option="door">${opt('left','左后',site.door)+opt('right','右后',site.door)}</select></label>
    <label>空间余量<select data-option="extra">${[0,1,2,3].map(v=>opt(v,v?'＋'+v+' 米':'自动',site.extra)).join('')}</select></label></div>
    <label class="spaceWindow"><input type="checkbox" data-option="window" ${site.window?'checked':''}>左墙开窗</label>
    ${site.groups.map((g,j)=>{const ref=library.groups.find(t=>t.id===g.id);return '<section data-group="'+j+'"><div class="spacePair"><b>'+esc(ref.name)+'</b><button data-remove="'+j+'" title="移除此组合">×</button></div>'+
     '<select aria-label="配置" data-option="variant">'+ref.variants.map(v=>opt(v.v,configs[v.v]||('方案 '+v.v+' · '+v.items.length+' 件'),g.variant)).join('')+'</select><div class="spacePair"><select aria-label="摆放区域" data-option="zone">'+Object.entries(zones).filter(([z])=>j||!['near','far'].includes(z)).map(([z,name])=>opt(z,name,g.zone)).join('')+'</select><select aria-label="旋转" data-option="yaw">'+[0,90,180,270].map(v=>opt(v,v+'°',g.yaw)).join('')+'</select></div></section>'}).join('')}
    ${site.groups.length<6?'<select data-option="add" aria-label="添加组合"><option value="">＋ 添加组合</option>'+library.groups.filter(g=>!g.id.includes('street')).map(g=>opt(g.id,g.name,'')).join('')+'</select>':''}`}`;
  const objects=take?Object.values(take.s.items).filter(o=>!o.hide&&o.kind!=='lamp'):[];
  const warning=take?.notes.length?'<p class="warning">'+take.notes.map(esc).join('<br>')+'</p>':'';
  $('spaceSettings').innerHTML=warning+motionControls(take)+rehearsal(take)+(take?.actions?.length?'<section class="spaceRehearse"><b>道具接戏</b>'+take.actions.map(a=>'<button class="small" data-action-time="'+a.time+'" title="'+esc(a.text)+'">'+esc(a.name)+' · '+esc(a.label)+'<small>'+(a.time?a.time.toFixed(2)+' s':'开场')+'</small></button>').join('')+'</section>' :'')+stops+fixed+controls+(site.reason?'<p>'+esc(site.reason)+'</p>':'')+
   (shell?'<p>'+shell.w+' × '+shell.d+' × '+shell.h+' 米　·　'+Math.round(shell.w*shell.d)+' m²</p>':'')+
   (take?'<h4>本场清单 · '+objects.length+'</h4><div class="spaceItems">'+objects.map(o=>{
    const w=source.wants.get(rowFor(plan.byId,o)?.id);
    return '<span title="'+esc(w?.text||o.name)+'" class="'+(w?'asked':'')+'">'+esc(o.name)+(o.keys?' · 动线':'')+'</span>'
   }).join('')+'</div>':'');
  if(keepTime===undefined)$('spaceSettings').scrollTop=0;
  if($('spaceTrails'))$('spaceTrails').setAttribute('aria-pressed',String(trails));
  picture(keepTime)
 }
 function rebuild(){
  solveSite(current);camera=-1;list();panel()
 }
 for(const site of plan.sites)solveSite(site);
 dialog.onchange=e=>{
  const el=e.target,d=el.dataset,v=el.value,group=current.groups[el.closest('[data-group]')?.dataset.group];
  if(d.check!==undefined){
   const site=plan.sites[d.check];site.selected=el.checked;for(const scene of site.scenes)scene.omit=!el.checked;
   if(site.scenes.some(t=>t.interaction)){solveSite(site);if(current===site)panel()}
   if(site===current&&$('useTake'))$('useTake').checked=el.checked;
   count();return
  }
  if(el.id==='useTake'){
   if(!current.selected)for(const scene of current.scenes)scene.omit=true;
   current.scenes[current.active].omit=!el.checked;
   current.selected=current.scenes.some(a=>!a.omit);
   if(current.scenes.some(t=>t.interaction))rebuild();else list();
   return
  }
  if(!d.option)return;
  const local=current.scenes[current.active];
  if(['carryFrom','moveLength','moveAxis','objectId','operatorName'].includes(d.option)){
   local[d.option]=['carryFrom','moveLength'].includes(d.option)?+v:v;
   rebuild();return
  }
  if(['variant','add','mode','set'].includes(d.option))for(const t of current.scenes)delete t.objectId;
  if(['bay','stop'].includes(d.option))current.scenes[current.active][d.option]=d.option==='bay'?Number(v):v;
  else if(d.option==='set')current.fixed=current.sets.find(s=>s.uid===v);
  else if(d.option==='mode')current.template=v==='1';
  else if(d.option==='add'){
   const g=library.groups.find(g=>g.id===v);if(!g)return;
   current.groups.push({id:v,variant:g.variants[0].v,yaw:0,zone:'auto'})
  }else if(group){group[d.option]=d.option==='yaw'?+v:v;group.locked=true}
  else current[d.option]=d.option==='extra'?+v:d.option==='window'?el.checked:v;
  rebuild()
 };
 dialog.onclick=e=>{
  const el=e.target.closest('button');if(!el||busy)return;
  const d=el.dataset;
  if(d.pass!==undefined){
   const take=current.result[current.active],next=take.options[+d.pass];
   take.scene.priority=next.first;
   Object.assign(take,next);panel(+$('spaceTime').value)
  }
  if(d.actionTime!==undefined){
   const s=current.result[current.active].s;
   const time=+d.actionTime;
   camera=shotAt(s,time);pause();seek(time)
  }
  if(d.startWalk!==undefined){pause();seek(+d.startWalk)}
  if(el.id==='spaceMeet'){pause();seek(+current.result[current.active].at.toFixed(2))}
  if(el.id==='spaceTrails'){
   trails=!trails;el.setAttribute('aria-pressed',String(trails));camera=-1;pause();seek(+$('spaceTime').value)
  }
  if(d.site!==undefined){current=plan.sites[d.site];camera=-1;list();panel()}
  if(d.take!==undefined){current.active=+d.take;camera=-1;panel()}
  if(d.shot!==undefined){camera=+d.shot;picture()}
  if(d.remove!==undefined){for(const t of current.scenes)delete t.objectId;current.groups.splice(+d.remove,1);rebuild()}
  if(el.id==='spaceAI')pause();
  if(el.id==='spaceAI')adviseSpace(current,plan,advice=>{for(const t of current.scenes)delete t.objectId;Object.assign(current,advice);rebuild()});
  if(['spaceBack','spaceCancel'].includes(el.id))dialog.close()
 };
 $('spaceApply').onclick=async()=>{
  if(busy)return;
  pause();busy=true;count();dialog.querySelector('.spaceWork').inert=true;status('校验场次与模型…');
  try{
   const result=acceptSpaces(plan);
   await preload(result.project.scenes.slice(result.project.active));
   if(!dialog.open)return;
   if(JSON.stringify(get())!==stamp)throw Error('剧目已变化，请关闭并重新预览。');
   apply(result);dialog.close()
  }catch(e){busy=false;dialog.querySelector('.spaceWork').inert=false;count();status(e.message)}
 };
 dialog.onclose=()=>{pause();dialog.remove()};
 dialog.showModal();list();panel()
}
