import {aspect,visual} from './format.js';
import {families,unitNames,known} from './atlas.js';
import {catalog,locationOf,sceneMatch,kitChoices,searchSet} from './catalog.js';
import {furnished} from './kits.js';
import covers from './covers.json';
import {validName} from './project.js';
import {esc} from './desk.js';
import {lights,blocks,createPlan,partText} from './direction.js';
import {advise} from './models.js';
import {stageDrafts,timeLight} from './staging.js';
import {identify} from './cuts.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),n=i=>String(i+1).padStart(2,'0');
const opt=(v,t,on=false)=>`<option value="${esc(v)}" ${on?'selected':''}>${esc(t)}</option>`;
function overlaps(s){
 const [w,d]=catalog[s.location].size.match(/[\d.]+/g).map(Number),alerts=[];
 const visible=Object.values(s.items).filter(o=>!o.hide&&o.kind!=='lamp');
 const people=visible.filter(o=>['a','b'].includes(o.kind));
 for(const o of visible)if(Math.abs(o.x)>w/2||Math.abs(o.z)>d/2)alerts.push(o.name+' 在场地外');
 for(const a of people){
  const samples=[a,...(a.keys||[])];
  for(const b of visible){
   const dims=({chiefDesk:[2.28,1.18],table:[1.45,.85],officeDesk:[1.67,.85],sofa:[3,1],cafeTable:[1,1],divider:[1.8,.1]})[b.kind];
   if(!dims)continue;
   const t=b.yaw*Math.PI/180;
   const hit=p=>{const x=p.x-b.x,z=p.z-b.z;return Math.abs(x*Math.cos(t)-z*Math.sin(t))<dims[0]*b.size/2+.14&&Math.abs(z*Math.cos(t)+x*Math.sin(t))<dims[1]*b.size/2+.14};
   for(const [i,p] of samples.entries()){
    const q=samples[i+1]||p;
    if(Array.from({length:15},(_,j)=>({x:p.x+(q.x-p.x)*j/15,z:p.z+(q.z-p.z)*j/15})).some(hit)){
     alerts.push(a.name+' 可能与'+b.name+'重叠');break
    }
   }
  }
 }
 return alerts
}
export function replaceLayout(old,layout,part){
 const next=structuredClone(layout),bound=new Set(part?.bindings.map(b=>b.item));
 next.custom=true;next.seq=Math.max(next.seq,old.seq);
 // The camera and action tracks always reference the original item keys.
 for(const [id,o] of Object.entries(old.items)){
  const keep=['a','b','lamp'].includes(o.kind)||o.keys?.length||o.moves?.length||o.states||o.flipped||bound.has(id);
  if(!keep)continue;
  const displaced=next.items[id];
  if(displaced&&displaced.kind!==o.kind)next.items['extra'+(++next.seq)]=displaced;
  next.items[id]=structuredClone(o)
 }
 if(Object.keys(next.items).length>50)throw Error('换景后超过 50 个对象，请先精简陈设');
 for(const k of ['uid','site','name','folder','at','shots','cut','sun','ambient','lightDir','elevation','sunTemp','sunSoft'])if(old[k]!==undefined)next[k]=structuredClone(old[k]);
 next.sel=next.items[old.sel]?old.sel:'cam';
 return next
}
export function setsPage({root,project,initial,partIndex,draw,open,replace,create,toast,script,mode='script'}){
 const parts=project.story?.parts||[];
 let target=mode==='studio'?'s'+project.active:mode==='browse'||!parts.length?'new':'p'+partIndex;
 let page=0;const limit=20;
 let selection=initial,category='',term='',scene,cam=0,custom=false,compare=false;
 const part=()=>target.startsWith('p')?parts[+target.slice(1)]:null;
 const old=()=>target.startsWith('s')?project.scenes[+target.slice(1)]:part()?.link?project.scenes.find(s=>s.uid===part().link):null;
 const match=()=>part()?sceneMatch(part().place):null;
 const chooseDefault=()=>old()?.location??(locationOf(part()?.suggested)>=0?locationOf(part().suggested):match()?.index>=0?match().index:locationOf('neutral'));
 if(!(selection>=0))selection=target==='new'?8:chooseDefault();
 root.innerHTML=`<div class="preSide setNav"><div class="sideTitle">场景库 <b>${catalog.length}</b></div>
 <div class="sceneNav"><button data-target="new">${icon("plus")} 新建独立片场</button><div class="sideSub">剧本场次</div>${parts.map((p,i)=>`<button data-target="p${i}"><span>${n(i)}</span><div><b>${esc(p.place)}</b><small>${esc(p.when)}　${p.link?'已布景':sceneMatch(p.place).kind==='exact'?'有模板':'待选景'}</small></div></button>`).join('')||'<p class="tip">拆解后可逐场选景。</p>'}
 <div class="sideSub">剧目布景</div>${project.scenes.map((s,i)=>`<button data-target="s${i}">${icon('cam')}<div><b>${esc(s.name)}</b><small>${catalog[s.location].name} · ${s.shots.length} 镜</small></div></button>`).join('')}</div>
 <button id="setsScript">${icon('edit')}回到剧本</button></div>
 <div class="preMain hub"><div class="preTop"><div><div class="over">空间与陈设</div><h1>选择场景</h1></div><div class="spacer"></div><input type="search" id="setSearch" placeholder="地点、家具、用途" aria-label="搜索场景"></div>
 <div class="hubFilters">${['','基础布景',...families.map(f=>f[1])].map(k=>`<button data-cat="${k}">${k||'全部'}</button>`).join('')}</div>
 <div id="hubGrid" class="scroll"></div><div id="hubPages" class="preLine"><small id="hitCount"></small><div class="spacer"></div><button id="setPrev">上一页</button><button id="setNext">下一页</button></div></div>
 <div class="preRight hubInspect scroll">
 <div class="inlineHead"><h2 id="hubTitle"></h2><div class="spacer"></div><span id="hubArea"></span></div>
 <div id="previewMode" class="preLine"><button id="previewNew">新布景</button><button id="previewOld">套用原调度</button></div><canvas id="hubPreview" aria-label="实时布景预览"></canvas><div id="hubShots"></div>
 <p id="hubHint" class="muted"></p><div class="preLine"><button id="autoStage">智能选景与站位</button><button id="autoBuild">AI 搭景</button></div>
 <div class="opticFields"><label>陈设组合<select id="hubKit"></select></label><label>光照<select id="hubLight">${['原始',...Object.keys(lights) ].map(t=>opt(t,t)).join('')}</select></label></div>
 <details id="placed"><summary>场内物件</summary><div id="hubItems"></div></details>
 <div class="preLine"><select id="partKind" aria-label="家具模块"><optgroup label="常用">${Object.entries(blocks).map(([k,v])=>opt(k,v)).join('')}</optgroup><optgroup label="全库陈设">${[...unitNames].sort((a,b)=>a.localeCompare(b,"zh")).map(n=>opt(known[n]||"unit:"+n,n)).join("")}</optgroup></select><button id="insertBlock">＋ 添加</button></div>
 <p id="hubWarn"></p><label class="setName">布景名称<input id="hubName" maxlength="28"></label>
 <button id="applySet" class="primary"></button><div class="preLine"><button id="saveSet">新建独立片场</button><button id="visitSet">打开原片场</button></div>
 <p class="muted" id="replaceHint"></p></div>`;
 $('setsScript').onclick=()=>script(part());
 const linkedPart=()=>part()||parts.find(p=>p.link&&p.link===old()?.uid);
 function preview(){
  const o=old();
  $('previewMode').hidden=!o;
  $('previewNew').classList.toggle('on',!compare);$('previewOld').classList.toggle('on',compare);
  $('hubLight').disabled=compare&&!!o;
  const next=o&&compare?replaceLayout(o,scene,linkedPart()):structuredClone(scene);
  if(!o&&part()?.drafts?.length)stageDrafts(next,structuredClone(part()),aspect(project.story?.brief?.ratio));
  cam=Math.min(cam,next.shots.length-1);
  draw(next,cam,$('hubPreview'),640,'original',aspect(project.story?.brief?.ratio),false);
  $('hubShots').innerHTML=next.shots.map((c,i)=>`<button class="${i===cam?'on':''}" title="${esc(c.name)}" data-view="${i}">${n(i)}</button>`).join('');
  for(const b of $('hubShots').children)b.onclick=()=>{cam=+b.dataset.view;preview()};
  $('hubWarn').textContent=overlaps(next).join(' · ');
  $('hubItems').replaceChildren();
  for(const [id,o] of Object.entries(scene.items)){
   if(['a','b','lamp'].includes(o.kind))continue;
   const b=document.createElement('button');b.textContent=(o.hide?'＋ ':'✓ ')+o.name;
   b.className=o.hide?'':'on';b.onclick=()=>{o.hide=!o.hide;preview()};$('hubItems').append(b)
  }
 }
 function safePreview(){try{preview();$('applySet').disabled=false}catch(e){$('hubWarn').textContent=e.message;$('applySet').disabled=true}}
 function rebuild(){
  scene=furnished(selection,$('hubKit').value);custom=false;
  if($('hubLight').value!=='原始')Object.assign(scene,lights[$('hubLight').value]);else timeLight(scene,part());
  cam=0;safePreview()
 }
 function grid(){
  const ids=catalog.map((_,i)=>i).filter(i=>(!category||(category==='基础布景'?!catalog[i].family:catalog[i].category===category))&&searchSet(catalog[i],term));
  const recommended=target==='new'?-1:chooseDefault();
  ids.sort((a,b)=>Number(b===recommended)-Number(a===recommended));
  page=Math.min(page,Math.max(0,Math.ceil(ids.length/limit)-1));
  $('hitCount').textContent=ids.length+' 套　'+(ids.length?page+1:0)+' / '+Math.ceil(ids.length/limit)+' 页';
  $('setPrev').disabled=page===0;$('setNext').disabled=(page+1)*limit>=ids.length;
  $('hubGrid').innerHTML=ids.slice(page*limit,(page+1)*limit).map(i=>{const t=catalog[i];return `<button data-hub="${i}" class="${selection===i?'picked':''}"><div><img loading="lazy" alt="" src="${covers[i].set}">${i===recommended?'<i>'+(old()?'当前空间':i===6?'临时占位':'建议')+'</i>':''}</div>
   <section><b>${t.name}</b><small>${t.size}</small></section><p>${t.tags.join('　')}</p></button>`}).join('')||'<p class="muted">没有匹配的场景，换个关键词试试。</p>';
  for(const b of $('hubGrid').querySelectorAll('[data-hub]'))b.onclick=()=>{if(selection===+b.dataset.hub)return;selection=+b.dataset.hub;pick()};
  for(const b of root.querySelectorAll('[data-cat]'))b.classList.toggle('on',b.dataset.cat===category)
 }
 function pick(){
  grid();
  for(const b of root.querySelectorAll('[data-target]'))b.classList.toggle('chosen',b.dataset.target===target);
  const t=catalog[selection],o=old(),p=part();
  $('hubTitle').textContent=t.name;$('hubArea').textContent=t.size;
  $('hubKit').innerHTML=opt('','原始陈设')+kitChoices(t.key).map(([id,title])=>opt(id,title)).join('');
  $('hubKit').disabled=!kitChoices(t.key).length;
  $('hubLight').options[0].textContent=p?.info?'随剧本时段':'原始';
  $('hubLight').value='原始';compare=false;
  $('hubHint').textContent=(p?'第 '+n(parts.indexOf(p))+' 场 · '+p.place+'　':'')+t.summary;
  $('hubName').value=p&&validName(p.place)?p.place:t.name;
  $('applySet').textContent=o?'替换当前布景':p?'关联本场并进入片场':'新建片场';
  $('visitSet').hidden=!o;$('saveSet').hidden=target==='new';$('hubName').disabled=!!o&&compare;
  $('autoBuild').parentElement.hidden=!linkedPart();
  $('replaceHint').textContent=o?'换景保留原场名称、机位、剪辑、演员、灯光、已绑定或有关键帧的物件。点「套用原调度」核对换景后的画面。可撤销。':p?'有分镜草稿时，预览和建场均使用草稿机位。':'新场次会加入当前剧目，已有片场和调度保持不变。';
  $('autoStage').disabled=!linkedPart();$('autoBuild').disabled=!linkedPart();
  rebuild()
 }
 for(const b of root.querySelectorAll('[data-target]'))b.onclick=()=>{target=b.dataset.target;page=0;selection=target==='new'?selection:chooseDefault();category=term=$('setSearch').value='';pick()};
 for(const b of root.querySelectorAll('[data-cat]'))b.onclick=()=>{category=b.dataset.cat;filter()};
 $('setSearch').oninput=e=>{term=e.target.value;filter()};
 function filter(){page=0;grid();$('hubGrid').scrollTop=0}
 for(const [id,delta] of [['setPrev',-1],['setNext',1]])$(id).onclick=()=>{page+=delta;grid();$('hubGrid').scrollTop=0};
 $('previewNew').onclick=()=>{compare=false;cam=0;safePreview()};
 $('previewOld').onclick=()=>{compare=true;cam=0;safePreview()};
 $('hubKit').onchange=rebuild;
 $('hubLight').onchange=()=>{const t=$('hubLight').value;if(t==='原始'){const def=furnished(selection,'');for(const k of Object.keys(lights['日光']))scene[k]=def[k];timeLight(scene,part())}else Object.assign(scene,lights[t]);safePreview()};
 $('insertBlock').onclick=()=>{
  if(Object.keys(scene.items).length>=50)return toast('每场最多 50 个物件');
  const kind=$('partKind').value;
  scene.items['extra'+(++scene.seq)]={kind,name:$('partKind').selectedOptions[0].textContent+' '+scene.seq,x:-1.35+((scene.seq-1)%4)*.9,y:0,z:1.76,yaw:0,size:1};
  $('placed').open=true;safePreview()
 };
 $('visitSet').onclick=()=>open(old(),old().at);
 function submit(asCopy){
  const p=part(),o=old(),name=$('hubName').value.trim();
  if(!validName(name))return toast('请填写有效名称');
  try{
   if(o&&!asCopy){
    if(!compare){compare=true;cam=0;safePreview();return toast('已套用原调度，请核对构图后再次点击替换')}
    if(!confirm('替换「'+o.name+'」的空间和静态陈设？原机位和调度保留。'))return;
    identify(project);replace(o,replaceLayout(o,scene,linkedPart()));return
   }
   const next=structuredClone(scene);next.name=name;
   if(custom&&p&&!asCopy&&p.drafts?.length)delete next.cut;
   create(next,asCopy?null:p)
  }catch(e){toast(e.message)}
 }
 $('applySet').onclick=()=>submit(false);$('saveSet').onclick=()=>submit(true);
 for(const [id,kind] of [['autoStage','blocking'],['autoBuild','build']])$(id).onclick=()=>{
  const p=linkedPart();if(!p)return;
  const cast={...p,people:p.people.filter(n=>!p.info?.assets.some(a=>a.voiceOnly&&a.name===n))};
  advise(kind,visual(project.story?.brief)+'\n'+partText(cast)+(p.info?'\n仅声音不入画 '+p.info.assets.filter(a=>a.voiceOnly).map(a=>a.name).join('、')+'\n调度 '+p.info.blocking:''),cast,plan=>{
   const result=createPlan(plan);
   selection=result.location;page=0;category=term=$('setSearch').value='';pick();custom=true;scene=result;
   $('hubLight').value=plan.light;
   $('hubHint').textContent='模型建议 · '+plan.actors.map(a=>a.name+' ('+a.x+', '+a.z+')').join('　')+' · '+plan.items.length+' 件模块。'+(old()?'要采用新站位请新建独立片场，替换仅更改布景。':'请复核遮挡和走位。');
   safePreview()
  })
 };
 pick()
}
