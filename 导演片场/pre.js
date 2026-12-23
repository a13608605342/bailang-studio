import {openSpaces} from './space-panel.js';
import {openReflow} from './space-reflow-panel.js';
import {revisionPending} from './space-record.js';
import {bindLogo,openLogs} from './diagnostics.js';
import {continuation,validateNewTake,startFromSet} from './continuity.js';
import {siteControl} from './site-control.js';
import {relayPanel} from './relay-panel.js';
import {stateAt} from './prop-state.js';
import {stateLabel} from './prop-controls.js';
import {tag} from './registry.js';
import {assetVersions} from './versions.js';
import {exportBoards} from './delivery.js';
import {numbered,partText} from './direction.js';
import {identifyPart} from './cuts.js';
import {setsPage} from './sets.js';
import {plateSource} from './plate-source.js';
import {timeLight} from './staging.js';
import {mergeBreakdown,directorNotes,screenplayText} from './director-review.js';
import {referenceImage,settings,advise,breakdownDialog} from './models.js';
import {draftPanel,stageDrafts,dialogueFields} from './drafts.js';
import {identify,detachPart,orderOf,cutStart,cutLength,takeLength} from './cuts.js';
import {readScript} from './script-file.js';
import {desk,wizard} from './desk.js';
import {aspects,aspect,dimensions,visual} from './format.js';
import {episodeBar} from './episode-ui.js';
import {episodes,partGroups} from './episodes.js';
import {createScriptRoom,jump} from './script-room.js';
import {cameraAt,motionLabel} from './camera-motion.js';
import {quickSizes} from './composition.js';
import {shotStart} from './motion.js';
import {catalog,sceneMatch,locationOf,searchSet} from './catalog.js';
import covers from './covers.json';
import {createScene,validName,decode} from './project.js';
import {icon} from './icons.js';
import {isProp} from './motion.js';
import {breakdown,list,dialogue,example} from './script-data.js';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const n=i=>String(i+1).padStart(2,'0');
const btn=(id,text,ico='',style='')=>'<button class="'+style+'" id="'+id+'">'+(ico?icon(ico):'')+text+'</button>';
const opt=(value,label,selected=false)=>'<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
const tags={place:'场景',plan:'选景清单',people:'角色',props:'道具',media:'其他素材'};
const uid=()=>crypto.randomUUID();

function kinds(s,type){
 return Object.entries(s.items).filter(([,o])=>type==='people'?['a','b'].includes(o.kind):isProp(o))
}
function match(s,part,type,name){
 const options=kinds(s,type),manual=part.bindings.find(b=>b.type===type&&b.name===name);
 if(manual)return options.find(([id])=>id===manual.item)?.[0]||'';
 const auto=options.find(([,o])=>o.name===name)?.[0];
 return auto&&!part.bindings.some(b=>b.item===auto&&b.type===type)?auto:''
}
export function aliasFor(project,d,id){
 if(!d.uid)return '';
 const part=project.story?.parts.find(p=>p.link===d.uid);
 return part?.bindings.find(b=>b.item===id)?.name||''
}
export function preproduction({get,save,toast,applySpaces,previewSpace,append,activate,openShot,openProp,stop,editShot,replaceSet,addShot,manager,plate,adjust}){
 const root=$('pre'),tabs=$('pageTabs');
 let selected=-1;
 let page='studio',index=0,mode='write',assetType='place',asset='',shot=0,search='',timer,previous;
 const room=createScriptRoom();
 let lastBuild;
 const buildStamp=p=>JSON.stringify({...p,active:0,scenes:p.scenes.map(s=>({...s,sel:'cam',at:0}))});
 let setOrigin='script';
 let standalone=null,plateId='',plateShot=0,plateMode='original',ratio='',mediaType='图片',subject='',compact=false;
 const story=()=>get().story||{source:'',parsed:'',parts:[]};
 const parts=()=>story().parts,part=()=>parts()[index];
 const linked=p=>p?.link?get().scenes.find(s=>s.uid===p.link):null;
 function persist(){clearTimeout(timer);save()}
 const info=(name,title,controls='')=>'<div class="preTop"><div><div class="over">'+name+'</div><h1>'+title+'</h1></div><div class="spacer"></div>'+controls+'</div>';
 const empty=(head,hint,label='前往剧本')=>'<div class="preEmpty">'+icon('edit')+'<h2>'+head+'</h2><p>'+hint+'</p>'+btn('toScript',label,'right','primary')+'</div>';
 const sceneLabel=p=>[p.space?p.space+'景':'',p.when].filter(Boolean).join(' · ');
 const count=()=>parts().filter(s=>linked(s)).length;
 function followSet(s,i){
  const j=parts().findIndex(p=>linked(p)===s);
  standalone=j<0?s:null;
  if(j>=0)index=j;
  plateId='s'+get().scenes.indexOf(s);plateShot=shot=Math.max(0,Math.min(i,s.shots.length-1));subject=''
 }
 function goto(next){
  if(page===next&&next==='studio')return;
  document.activeElement?.blur();clearTimeout(timer);
  stop();
  if(page==='studio'&&next!=='studio'){
   const s=get().scenes[get().active];followSet(s,s.at)
  }
  if(page==='script'&&part()){
   standalone=null;
   if(next==='assets'&&linked(part()))followSet(linked(part()),shot)
  }
  if(next==='assets'&&['script','boards'].includes(page)&&part()&&!standalone&&!linked(part())){
   const id=locationOf(part().suggested)>=0?locationOf(part().suggested):sceneMatch(part().place).index;
   plateId='t'+(id>=0?id:locationOf('neutral'));plateShot=0
  }
  if(page==='boards'&&next==='assets'&&(standalone||linked(part())))followSet(standalone||linked(part()),shot);
  if(page==='assets'&&next!=='script'&&assetType==='place'&&plateId.startsWith('s'))followSet(get().scenes[+plateId.slice(1)],plateShot);
  if(next==='sets'&&page!=='sets')setOrigin=page==='home'||location.hash==='#sets'?'browse':page==='studio'?'studio':'script';
  page=next;
  $('setsBtn').classList.toggle('on',next==='sets');
  if(next!=='home')try{localStorage.setItem('bailang.resume',next)}catch{}
  history.replaceState(null,'','#'+next);
  root.hidden=next==='studio';document.body.classList.toggle('planning',!root.hidden);
  for(const b of tabs.children)b.classList.toggle('on',b.dataset.page===page);
  if(root.hidden){root.replaceChildren();save();return}
  render()
 }
 function initial(){
  return story().source&&!story().report&&!parts().some(p=>p.link||p.drafts?.length)?'write':parts().length&&story().source===story().parsed?'review':story().brief?.idea&&!story().source?'brief':'write'
 }
 function reset(){
  lastBuild=null;room.reset();selected=-1;
  previous=get();index=shot=0;standalone=null;mode=initial();asset=search=plateId=ratio=subject='';assetType='place';
  $('ratioMode').value=Object.hasOwn(aspects,story().brief?.ratio)?story().brief.ratio:'16:9';
  if(page==='home')return goto('script');
  render()
 }
 function render(){
  if(previous!==get())return reset();
  if(page==='studio')return;
  index=Math.min(index,Math.max(0,parts().length-1));
  root.onkeydown=null;root.className='pre-'+page;
  if(page==='sets'){
   setsPage({root,project:get(),partIndex:index,mode:setOrigin,draw:plate,open:enter,toast,
    script:p=>{if(p){index=parts().indexOf(p);mode='review'}goto('script')},
    replace:(o,s)=>{replaceSet(o,s);enter(s,s.at);toast('布景已替换，可撤销')},
    create:(s,p)=>{
     if(p){index=parts().indexOf(p);attach(p,s,true)}
     else append(s);
     enter(s,0)
    }
   });return
  }
  if(page==='home'){desk(root,get(),manager,goto);return}
  if(page==='script'){
   if(mode==='review'&&(!part()||story().source!==story().parsed))mode='write';
   script()
  }
  else if(page==='assets')assets();
  else {
   boards();
   history.replaceState(standalone?null:{part:part()?.uid,shot},'')
  }
  if(page!=='script'&&story().source!==story().parsed){
   const warn=document.createElement('button');warn.className='draftWarn';
   warn.textContent='原稿已修改 · 当前显示上次拆解结果，返回剧本更新';
   warn.onclick=()=>goto('script');root.querySelector('.preTop').after(warn)
  }
  if($('toScript'))$('toScript').onclick=()=>goto('script');
  root.querySelector('.sceneNav .chosen')?.scrollIntoView({block:'nearest'})
 }
 function sidebar(){
  const groups=partGroups(story()),eps=episodes(story().parsed);
  return '<div class="preSide"><div class="sideTitle">剧本场次 <b>'+parts().length+'</b></div><div class="sceneNav">'+
   (parts().map((p,i)=>(groups[i]!==groups[i-1]?'<div class="sideSub">'+esc(eps[groups[i]].label)+'</div>':'')+'<button data-part="'+i+'" class="'+(i===index?'chosen':'')+'"><span>'+n(i)+'</span><div><b>'+esc(p.place)+'</b><small>'+esc(sceneLabel(p)||'待补场景信息')+'</small></div><i class="'+(linked(p)?'bound':'')+'" title="'+(linked(p)?'已关联片场':'未关联片场')+'"></i></button>').join('')||
   '<p class="tip">拆解后在这里切换场次。</p>')+'</div><div class="sideEnd"><i class="bound"></i> 已关联片场　'+count()+' / '+parts().length+'</div></div>'
 }
 function wireSide(){
  for(const b of root.querySelectorAll('[data-part]'))b.onclick=()=>{standalone=null;index=+b.dataset.part;shot=0;subject='';if(page==='script'&&story().source===story().parsed)mode='review';render() }
 }
 function attach(p,s,fresh=false){
  const planned=p.drafts?.length;
  if(planned){
   if(!fresh){
    if(!confirm('将复制所选布景并按 '+planned+' 个草稿镜头建立新机位，原片场和原机位保留。继续？'))return;
    s=structuredClone(s);delete s.uid;delete s.folder;delete s.rehearsal;for(const obj of Object.values(s.items))delete obj.uid;
    s.name=s.name.slice(0,22)+' · '+n(get().scenes.length);fresh=true
   }
   stageDrafts(s,p,aspect(story().brief?.ratio))
  }
  delete p.drafts;s.uid??=uid();p.link=s.uid;p.bindings=[];
  if(fresh)append(s);
  followSet(s,0);persist();render();
  if(planned)toast('已生成 '+planned+' 个独立机位，请校对主体与构图')
 }
 function propSummary(p,s,preview=false){
  const pending=[],rows=[],end=shotStart(s,s.shots.length);
  for(const name of p.props){
   const id=match(s,p,'props',name),o=s.items[id];
   if(!o||o.hide){pending.push(name+(o?'（隐藏）':''));continue}
   const start=stateLabel(o),last=stateLabel(stateAt(o,end));
   if(!start&&!last&&!o.states)continue;
   const text=esc(name)+' · '+esc(start)+(last!==start?' → '+esc(last):'');
   if(preview)rows.push('<span>'+text+'</span>');
   else rows.push('<button data-take-item="'+esc(id)+'" title="在片场查看状态">'+text+' ↗</button>')
  }
  if(pending.length)rows.push('<strong>待补 · '+esc(pending.join('、'))+'</strong>');
  return rows.length?'<div class="takeProps"><small>'+(preview?'本场开场':'道具接戏 · 开场至收场')+'</small>'+rows.join('')+'</div>':''
 }
 function stageLink(p){
  const s=linked(p);
  const raw=s&&Number(s.shots.reduce((a,b)=>a+b.sec,0).toFixed(2));
  if(s)return '<div class="setThumb"><canvas id="linkedFrame" aria-label="当前片场首镜"></canvas><div><b>'+esc(s.name)+'</b><small>'+s.shots.length+' 镜 · '+(raw===cutLength(s)?raw+' 秒':'剪辑 '+cutLength(s)+' 秒<br>表演 '+raw+' 秒')+'</small></div></div>'+
   (s.takeFrom?'<small class="fitHint">'+(s.takeFrom.item?'仅「'+esc(s.takeFrom.item.name)+'」':'')+'续自 '+esc(s.takeFrom.name)+' · '+(s.takeFrom.edge==='start'?'开场':'收场')+' '+s.takeFrom.time+' 秒 · 独立副本</small>':'')+
   '<div id="takeProps">'+propSummary(p,s)+'</div><div class="preLine">'+btn('editBoard','编排分镜','film')+btn('editStage','进入片场','right','primary')+'</div>'+
   (s.shell||s.template==='hall'?btn('reflowStage',revisionPending(p,s)?'动作有修改 · 局部重排':'局部重排','edit'):'')+btn('detach','解除关联','','subtle');
  const match=sceneMatch(p.place),loc=locationOf(p.suggested)>=0?locationOf(p.suggested):match.index,free=get().scenes.map((s,i)=>({s,i})).filter(({s})=>!s.uid||!parts().some(a=>a.link===s.uid));
  const likely=free.find(({s})=>s.name===p.place)||(match.kind==='exact'&&free.find(({s})=>s.location===loc));
  const same=parts().filter(q=>q!==p&&q.site&&q.site===p.site&&linked(q));
  const fixed=(get().sets||[]).filter(set=>set.site===p.site);
  const recommended=same.find(a=>a.uid===p.relay?.from);
  const last=recommended||same.filter(a=>parts().indexOf(a)<index).at(-1);
  const reuse=same.length||fixed.length?`<details id="continueSet"><summary>沿用同地点布景 · ${same.length} 场${fixed.length?' / '+fixed.length+' 版':''}</summary>
   <select id="continueFrom" aria-label="续拍来源">${fixed.map(t=>opt('fixed:'+t.uid,'定版 · '+t.title)).join('')}${same.map(q=>opt(q.uid,n(parts().indexOf(q))+' · '+q.head,q===last)).join('')}</select>
   ${recommended?'<small class="fitHint">AI 建议 · '+esc(p.relay.reason)+'，请核对下方选择。</small>':''}
   <div class="preLine"><select id="continueTime" aria-label="取用时刻"><option value="end">表演收场</option><option value="start" ${recommended&&p.relay.edge==='start'?'selected':''}>表演开场</option></select>
   <select id="continueLight" aria-label="续拍灯光"><option value="keep">沿用灯光</option><option value="new">按本场重置</option></select></div>
   <canvas id="continueFrame" aria-label="续拍首镜预览"></canvas><small class="fitHint" id="continueNote"></small>
   <div id="continueProps"></div><button class="primary" id="continueApply">新建并关联本场</button></details>`:'';
  return btn('planBoard',p.drafts?.length?'编辑分镜草稿 · '+p.drafts.length+' 镜':'先写分镜','film')+reuse+(free.length?'<div class="preLine"><select id="existing">'+opt('','已有片场…')+free.map(({s,i})=>opt(i,n(i)+' '+s.name,i===likely?.i)).join('')+'</select>'+btn('attach','关联')+'</div><div class="or">或新建</div>':'')+
   `<small class="fitHint">${match.kind==='exact'?'匹配模板':match.kind==='similar'?'近似布景，可手动替换':match.kind==='unknown'?'请先确认场次地点':'暂无匹配，选择临时布景'}</small>
   <img class="preCover" id="newCover" ${loc<0?'hidden':'src="'+covers[loc].set+'"'} alt="布景预览"><div class="preLine"><select id="template">${loc<0?opt('','选择布景…'):''}${catalog.map((c,i)=>opt(i,c.name,i===loc)).join('')}</select>${btn('makeSet','新建片场','plus','primary')}</div>`
 }
 function wireLink(p){
  const s=linked(p);
  siteControl(p,s,{get,persist,render,toast});
  relayPanel(p,{get,persist,render,toast});
  if(s){
   plate(s,0,$('linkedFrame'),320,'original',aspect(story().brief?.ratio),false);
   for(const b of $('takeProps').querySelectorAll('[data-take-item]'))b.onclick=()=>{
    enter(s,0);openProp(b.dataset.takeItem)
   };
   $('editBoard').onclick=()=>goto('boards');$('editStage').onclick=()=>enter(s,s.at);
   if($('reflowStage'))$('reflowStage').onclick=()=>{
    persist();
    openReflow({get,p,preview:previewSpace,apply(next){
     replaceSet(s,next);enter(next,next.at);toast('已重排本场 · 可在片场撤销')
    }}).catch(e=>toast(e.message))
   };
   $('detach').onclick=()=>{identify(get());detachPart(p,s);persist();render();toast('已保留分镜草稿和原片场')};return
  }
  $('planBoard').onclick=()=>goto('boards');
  const reuse=$('continueSet');
  if(reuse){
   const from=$('continueFrom'),edge=$('continueTime'),light=$('continueLight');
   const apply=$('continueApply'),note=$('continueNote'),frame=$('continueFrame');
   const fixed=()=>get().sets?.find(t=>'fixed:'+t.uid===from.value);
   const source=()=>fixed()||linked(parts().find(q=>q.uid===from.value));
   const stamp=()=>JSON.stringify([source(),p,story().brief?.ratio,edge.value,light.value]);
   let proposal,base;
   function preview(){
    if(!reuse.isConnected||!reuse.open)return;
    apply.disabled=true;frame.hidden=true;$('continueProps').replaceChildren();
    try{
     const set=fixed();
     edge.disabled=light.disabled=!!set;
     edge.parentElement.style.display=set?'none':'';
     proposal=set?startFromSet(get(),p,set):continuation(get(),p,source(),edge.value,light.value==='new');
     $('continueProps').innerHTML=propSummary({...p,bindings:[]},proposal,true);
     base=stamp();
     plate(proposal,0,frame,540,'original',aspect(story().brief?.ratio),false);
     note.textContent=set?'定版布景 · '+Object.keys(set.items).length+' 件陈设。按本场重排人物、灯光和 '+proposal.shots.length+' 镜。':
      '沿用第 '+proposal.takeFrom.time+' 秒的陈设与站位。按本场人物和分镜新建 '+proposal.shots.length+' 镜，不复制原动作轨。';
     frame.hidden=false;apply.disabled=false
    }catch(e){note.textContent=e.message}
   }
   apply.disabled=true;
   reuse.ontoggle=from.onchange=edge.onchange=light.onchange=preview;
   apply.onclick=()=>{
    if(base!==stamp()){preview();toast('内容已变化，请再核对预览');return}
    try{
     const next=validateNewTake(get(),p,proposal);
     delete p.drafts;attach(p,next,true);
     toast('已续拍，原场次保持不变')
    }catch(e){note.textContent=e.message}
   }
  }
  if($('attach'))$('attach').onclick=()=>{
   const i=$('existing').value;if(i==='')return toast('请选择已有片场');
   attach(p,get().scenes[+i])
  };
  $('makeSet').disabled=$('template').value==='';
  $('template').onchange=e=>{
   const v=e.target.value;
   $('newCover').hidden=$('makeSet').disabled=v==='';
   if(v!=='')$('newCover').src=covers[+v].set
  };
  $('makeSet').onclick=()=>{
   const s=createScene(+$('template').value);timeLight(s,p);
   s.name=validName(p.place)?p.place:s.name;
   if(get().scenes.some(a=>a.name===s.name))s.name=s.name.slice(0,22)+' · '+n(get().scenes.length);
   s.shots.length=1;attach(p,s,true)
  }
 }
 function enter(s,i){
  activate(get().scenes.indexOf(s));goto('studio');openShot(i)
 }
 function lineHtml(l,i){
  const who=dialogue(l)
  return '<div class="beat '+(who?'speech':'')+'"><small>'+n(i)+'</small><span>'+(who?'<b>'+esc(who)+'</b>'+esc(l.slice(who.length)):esc(l))+'</span></div>'
 }
 function script(){
  const data=story(),p=part();
  data.brief??={};
  const groups=partGroups(data);
  const writing=mode==='write',dirty=data.source!==data.parsed;
  if(selected>=0&&((p&&groups[index]!==selected&&!dirty)||!episodes(data.source)[selected]))selected=-1;
  const view=room.render({root,mode,data,index,selected,groupsByPart:groups,name:get().name,linked,stageLink,directorNotes,
   select(i,next){
    if(index!==i){index=i;shot=0;subject='';standalone=null}
    mode=next;render()
   }
  });
  for(const key of ['write','review','brief','outline'])$(key).onclick=()=>{if(mode!==key){mode=key;render()}};
  $('review').disabled=!p||dirty;
  if($('buildSpaces')&&lastBuild&&lastBuild.after===get()&&buildStamp(get())===lastBuild.stamp){
   const undo=document.createElement('button');
   undo.id='undoSpaces';undo.textContent='撤回搭景';
   undo.title='撤回刚生成的 '+lastBuild.count+' 场，恢复原分镜草稿';
   if(data.parts.length&&data.parts.every(p=>p.link))$('buildSpaces').hidden=true;
   $('buildSpaces').before(undo);
   undo.onclick=()=>{
    if(!lastBuild||lastBuild.after!==get()||buildStamp(get())!==lastBuild.stamp)return toast('剧目已修改，保留当前片场');
    if(!confirm('撤回刚生成的 '+lastBuild.count+' 场，恢复搭景前的剧本与分镜草稿？'))return;
    applySpaces(lastBuild.before);reset();toast('已撤回本次搭景')
   }
  }
  if($('buildSpaces'))$('buildSpaces').onclick=()=>{
   persist();
   openSpaces({get,preview:previewSpace,apply({project,first,count}){
    const before=get();
    applySpaces(project);previous=get();index=first;selected=-1;mode='review';shot=0;standalone=null;subject='';
    goto('studio');openShot(0);
    lastBuild={before,after:get(),count,stamp:buildStamp(get())};
    toast('已按剧本搭建 '+count+' 场')
   }}).catch(e=>toast(e.message))
  };
  function focusEpisode(){
   const field=$('source'),ep=episodes(data.source)[selected];if(field&&ep)jump(field,ep.content)
  }
  const refreshEpisodes=episodeBar({root,data,mode,selected,
   choose(i){
    selected=i;const at=groups.indexOf(i);
    if(i>=0){
     if(at!==-1&&data.source===data.parsed){index=at;shot=0;standalone=null;subject=''}
     if(mode!=='review'||at===-1||data.source!==data.parsed)mode='write'
    }
    render();focusEpisode()
   },
   commit(next,i,notes){
    if(notes)data.writerNotes=notes;
    if(data.source!==next){data.previousSource=data.source;data.source=next}
    get().story=data;mode='write';selected=i;persist();render();focusEpisode()
   },
   onOutline(text){data.brief.outline=text;get().story=data;mode='outline';persist();render()},
   save(k){get().story=data;if(k==='ratio')ratio=$('ratioMode').value=data.brief.ratio;persist()}
  });
  if(mode==='brief'||mode==='outline'){
   const outline=mode==='outline';
   view.preview();
   for(const f of root.querySelectorAll('[data-brief]'))f.oninput=()=>{
    const k=f.dataset.brief;data.brief??={};data.brief[k]=f.value;get().story=data;
    if(k==='ratio')ratio=$('ratioMode').value=f.value;
    view.preview();clearTimeout(timer);timer=setTimeout(persist,220);
    f.onblur=persist
   };
    $('continueWriting').onclick=()=>{mode=outline?'write':'outline';render()};return
  }
  if(!writing){
   wireLink(p);
   if($('reflowStage')&&data.parts.every(row=>row.link)){
    const top=$('buildSpaces');
    top.hidden=false;top.textContent='局部重排';top.title='对比本场改动，保留手调的机位和动作';
    top.onclick=()=>$('reflowStage').click()
   }
   if(p.info){
    const box=root.querySelector('.screenplay');
    box.insertAdjacentHTML('beforebegin','<div class="preLine readActions">'+btn('reviseBody','修改正文','edit')+btn('saveRead','导出拆本稿','download')+'</div>');
    $('reviseBody').onclick=()=>{
     const edit=document.createElement('textarea');edit.className='revision';edit.value=p.info.body;edit.maxLength=60000;
     box.replaceChildren(edit);edit.focus();$('reviseBody').textContent='完成修改';
     const finish=()=>{if(edit.value.trim()){p.info.body=edit.value;persist()}box.textContent=p.info.body;render()};
     edit.oninput=()=>{if(edit.value.trim()){p.info.body=edit.value;clearTimeout(timer);timer=setTimeout(persist,220)}};
     edit.onblur=persist;$('reviseBody').onclick=finish;
     toast('仅修改拍摄正文，原稿与分镜保持原样')
    };
    $('saveRead').onclick=()=>{
     const link=document.createElement('a');link.download=get().name+'_拆本稿.txt';
     link.href=URL.createObjectURL(new Blob(['\ufeff',screenplayText(get(),orderOf)],{type:'text/plain;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }
   }
   for(const input of root.querySelectorAll('[data-field]'))input.onchange=()=>{
    const k=input.dataset.field,v=input.value.trim();
    if(k==='place'&&!v){input.value=p.place;return}
    p[k]=Array.isArray(p[k])?list(v):v;
    p.edited=[...new Set([...(p.edited||[]),k])];p.bindings=p.bindings.filter(b=>p[b.type].includes(b.name));
    if(k==='place'){delete p.suggested;persist()}
    if(k==='place'||k==='props'){$('linkBox').innerHTML=stageLink(p);wireLink(p)}
    view.updateFields();
    if(k!=='place')persist()
   };
   return
  }
  const source=$('source'),update=view.update;
  source.oninput=()=>{data.source=source.value;get().story=data;update();refreshEpisodes();clearTimeout(timer);timer=setTimeout(persist,220)};
  source.onblur=()=>{if(get().story)persist()};update();
  if($('demo'))$('demo').onclick=()=>{if(!source.value){source.value=example;source.oninput()}};
  $('readFile').onclick=()=>$('rawFile').click();
  $('rawFile').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{
    const text=await readScript(f);
    if(!source.isConnected)return;
    if(source.value.trim()&&!confirm('用所选文件替换当前原稿？已关联的片场会保留。'))return;
    source.value=text;source.oninput();persist()
   }catch(err){toast(err.message)}
   finally{e.target.value=''}
  };
  $('pipeline').onclick=()=>{
   const original=data.source;
   breakdownDialog(data,result=>{
    if(!source.isConnected||data.source!==original)throw Error('原稿已变化，请按当前原稿重新拆解');
    const next=mergeBreakdown(result,data);
    const lost=count()-next.parts.filter(s=>linked(s)).length;
    const drafts=parts().reduce((a,p)=>a+(p.drafts?.length||0),0);
    if((lost>0||drafts)&&!confirm('采用后将更新 '+drafts+' 个原分镜草稿，'+lost+' 个无法匹配的旧关联将解除。已有片场和机位均保留。继续？'))return false;
    const candidate=structuredClone({...get(),story:next});identify(candidate);decode(JSON.stringify(candidate));
    get().story=next;identify(get());index=Math.max(0,partGroups(next).indexOf(selected));shot=0;standalone=null;mode='review';asset='';search='';persist();render();
    toast('已完成 '+next.parts.length+' 场 · 分镜与资产已同步')
   })
  };
  $('aiParse').onclick=()=>{
   if(!source.value.trim())return toast('请先输入剧本');
   const all=source.value.split(/\r?\n/),positions=all.flatMap((l,i)=>l.trim()?[i]:[]),lines=positions.map(i=>all[i].trim());
   const groups=partGroups(data),list=episodes(source.value);
   advise('parse',numbered(lines),{lines},rows=>{
    const used=new Set();
    const next=rows.map((r,i)=>{
     const offset=positions[r.start],ep=list.findLastIndex(e=>e.line<=offset);
     const peers=parts().filter((p,j)=>groups[j]===Math.max(0,ep)&&p.place===r.place&&!used.has(p));
     const old=peers.length===1?peers[0]:peers.find(p=>p.start===offset);
     if(old)used.add(old);
     const p={head:r.lines[0],place:r.place,when:r.when,space:r.space,people:r.people,props:r.props,start:offset,
      lines:r.lines,link:old?.link||'',bindings:[],suggested:r.template};
     if(old?.edited){p.edited=old.edited;for(const k of ['place','people','props','space','when'])if(p.edited.includes(k))p[k]=old[k]}
     p.bindings=(old?.bindings||[]).filter(b=>p[b.type].includes(b.name));
     identifyPart(p,old);return p
    });
    return applyParts(next)
   })
  };
  $('parseScript').onclick=()=>applyParts(breakdown(source.value,parts(),data.parsed));
  function applyParts(next){
   if(!next.length)return toast('请先输入剧本');
   const lostDrafts=parts().filter(p=>p.drafts?.length&&!next.some(q=>q.uid===p.uid));
   if(lostDrafts.length&&!confirm('以下未关联分镜将失去来源并移除，请先保存副本。继续拆解？\n'+lostDrafts.map(p=>p.place+' · '+p.drafts.length+' 镜').join('\n')))return;
   const loss=count()-next.filter(s=>linked(s)).length;
   if(loss>0&&!confirm('有 '+loss+' 个旧关联无法匹配。继续将解除这些关联，片场和分镜会保留。'))return;
   if(data.report&&!confirm('仅分场会清除这次的拍摄正文与复核意见。仍要分场？'))return false;
   const keep=p?.uid?next.findIndex(q=>q.uid===p.uid):-1;
   delete data.report;data.parts=next;data.parsed=data.source;get().story=data;index=Math.max(0,selected>=0?partGroups(data).indexOf(selected):keep);shot=0;mode='review';persist();render();
   toast(next[0].head==='未分场'?'未找到场景标题，已将全文保留为一场':'拆解完成 · '+next.length+' 场')
  }
 }
 function assetRows(type){
  const rows=new Map();
  for(const [i,p] of parts().entries()){
   for(const name of type==='place'?[p.place]:p[type]){
    if(!rows.has(name))rows.set(name,[]);
    rows.get(name).push(i)
   }
  }
  return rows
 }

 function plates(nav){
  const options=get().scenes.map((s,i)=>({id:'s'+i,scene:s,part:parts().find(p=>linked(p)===s)}));
  const library=catalog.map((c,i)=>({id:'t'+i,scene:c.family?{location:i,name:c.name,shots:{length:4}}:createScene(i)}));
  const entries=options.concat(library);
  const item=entries.find(o=>o.id===plateId)||options[get().active];
  const s=item.id.startsWith('t')?createScene(item.scene.location):item.scene,idx=get().scenes.indexOf(s),fromSet=idx>=0;
  plateId=item.id;plateShot=Math.min(plateShot,s.shots.length-1);
  const ratios=aspects;
  if(!Object.hasOwn(ratios,ratio))ratio=Object.hasOwn(ratios,story().brief?.ratio)?story().brief.ratio:'16:9';
  const tile=o=>`<button class="setTile ${o===item?'chosen':''}" data-plate="${o.id}">
   <img loading="lazy" src="${covers[o.scene.location].set}" alt=""><div><b>${esc(o.scene.name)}</b><small>${o.part?'第 '+n(parts().indexOf(o.part))+' 场 · '+esc(o.part.place):o.scene.shots.length+' 个机位'}</small></div></button>`;
  root.innerHTML=nav+`<div class="preMain">${info('03　/　资产','场景图',btn('renderScene','参考出图')+btn('downloadPlate','下载 PNG','download')+btn('keepPlate','存入剧目','save','primary'))}
   <div class="plateBox"><canvas id="plate" aria-label="场景图预览"></canvas><span id="plateSize"></span></div>
   <div class="plateSettings"><div><strong>${esc(s.name)}</strong><small>${fromSet?'片场布景':'模板原景'} · ${catalog[s.location].name}　/　镜头首帧</small></div>
    <div class="spacer"></div><select id="plateShot" aria-label="场景机位">${s.shots.map((c,i)=>opt(i,'CAM '+n(i)+' · '+c.name,i===plateShot)).join('')}</select>
    <select id="plateMode" aria-label="材质">${opt('original','原色',plateMode==='original')+opt('white','白模',plateMode==='white')}</select>
    <select id="plateRatio" aria-label="场景画幅">${Object.keys(ratios).map(r=>opt(r,r,r===ratio)).join('')}</select></div>
   <div class="plateFooter"><span>已隐藏人物与辅助标记，保留道具和灯光。</span><div class="spacer"></div>${fromSet?btn('tuneSet','调整布景','cam'):btn('useTemplate','用此模板新建片场','plus')}</div></div>
   <div class="preRight setList"><h2>片场布景</h2>${options.map(tile).join('')}
   ${parts().some(p=>!linked(p))?'<h2 class="rule">待关联场次</h2>'+parts().map((p,i)=>linked(p)?'':`<button data-jump="${i}">${n(i)}　${esc(p.place)} ${icon('right')}</button>`).join(''):''}
   <h2 class="rule">模板库 · ${catalog.length}</h2><input type="search" id="plateSearch" placeholder="筛选模板" aria-label="筛选模板"><div class="tiles">${library.map(tile).join('')}</div></div>`;
  function draw(){
   const canvas=$('plate');
   plate(s,plateShot,canvas,960,plateMode,ratios[ratio],true);
   $('plateSize').textContent=ratio+'　'+dimensions(1920,aspect(ratio)).join(' × ')
  }
  draw();
  if(fromSet&&s.site){
   const box=document.createElement('div');root.querySelector('.setList').append(box);
   assetVersions(box,get().registry?.find(r=>r.uid===s.site),manager,persist,render,toast,story())
  }
  $('plateShot').onchange=e=>{plateShot=+e.target.value;draw()};
  $('plateRatio').onchange=e=>{ratio=e.target.value;draw()};
  $('plateMode').onchange=e=>{plateMode=e.target.value;draw()};
  $('plateSearch').oninput=e=>{for(const b of root.querySelectorAll('.tiles [data-plate]'))b.hidden=!searchSet(catalog[+b.dataset.plate.slice(1)],e.target.value)};
  for(const b of root.querySelectorAll('[data-plate]'))b.onclick=()=>{
   const scroll=b.closest('.setList').scrollTop;
   const term=$('plateSearch').value;plateId=b.dataset.plate;plateShot=0;render();$('plateSearch').value=term;$('plateSearch').oninput({target:$('plateSearch')});root.querySelector('.setList').scrollTop=scroll
  };
  if(fromSet)$('tuneSet').onclick=()=>enter(s,plateShot);
  else $('useTemplate').onclick=()=>{append(s);plateId='s'+get().active;enter(s,plateShot)};
  $('renderScene').onclick=()=>{
   const canvas=document.createElement('canvas'),p=get();
   plate(s,plateShot,canvas,1280,'white',ratios[ratio],true);
   const name=s.name.replace(/[\\/:*?"<>|]/g,'_')+'_场景_CAM'+n(plateShot)+'.png';
   if(fromSet)identify(p);
   const meta=plateSource(p,s,plateShot,'white',canvas);
   referenceImage(canvas,name,(file,generation)=>{
    if(p!==get())return;
    manager.savePlate(s,file,{...meta,generation})
   },'',{...story().brief,ratio})
  };
  $('downloadPlate').onclick=()=>output(s,plateShot,true,plateMode,ratios[ratio],false);
  $('keepPlate').onclick=()=>output(s,plateShot,true,plateMode,ratios[ratio],true)
 }
 function output(s,i,clean,mode,aspect,store){
  const canvas=document.createElement('canvas'),p=get();
  plate(s,i,canvas,1920,mode,aspect,clean,clean?0:s.shots[i].inSec||0);
  const name=s.name.replace(/[\\/:*?"<>|]/g,'_')+'_'+(clean?'空镜':'分镜')+'_CAM'+n(i)+(mode==='white'?'_白模':'')+'.png';
  if(store&&get().scenes.includes(s))identify(p);
  const meta=store?plateSource(p,s,i,mode,canvas):null;
  canvas.toBlob(blob=>{
   if(!blob)return toast('出图失败，请重试');
   if(store){if(p===get())manager.savePlate(s,new File([blob],name,{type:'image/png'}),meta);return}
   const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  })
 }
 function media(nav){
  const types={'图片':/\.(png|jpe?g|gif|webp|avif|bmp|tiff?)$/i,'视频':/\.(mp4|mkv|webm|avi|m4v|mov)$/i,'音频':/\.(mp3|wav|ogg|aac|flac|m4a)$/i,'全部':/./};
  const paths=(get().media||[]).filter(p=>types[mediaType].test(p));
  root.innerHTML=nav+'<div class="preMain">'+info('03　/　资产','其他素材',btn('importFiles','管理素材','folder','primary'))+
   '<div class="mediaTabs">'+Object.keys(types).map(t=>`<button data-media="${t}" class="${t===mediaType?'on':''}">${t}</button>`).join('')+'</div><div class="paper scroll fileList">'+
   (paths.map(path=>`<p>${icon('folder')} ${esc(path)}</p>`).join('')||'<div class="preEmpty">尚无匹配素材，请在素材目录中导入或刷新。</div>')+'</div></div><div class="preRight"><h2>素材索引</h2><p class="muted">显示剧目目录中的相对路径。导入素材后请保存剧目，以便下次继续使用。</p></div>';
  for(const b of root.querySelectorAll('[data-media]'))b.onclick=()=>{mediaType=b.dataset.media;render()};
  $('importFiles').onclick=()=>$('mediaFolder').click()
 }

 function plan(nav){
  const labels={exact:'有模板',similar:'可借用',missing:'缺模板',unknown:'待分场'};
  const rows=parts().map((p,i)=>{
   const m=sceneMatch(p.place),s=linked(p),t=catalog[locationOf(p.suggested)]||catalog[m.index];
   return {p,i,kind:m.kind,template:t?.name||'—',bound:s?catalog[s.location].name:'未关联'}
  });
  const count=k=>rows.filter(r=>r.kind===k).length;
  root.innerHTML=nav+`<div class="preMain">${info('03　/　资产','选景清单',rows.length?btn('downloadList','导出清单','download','primary'):'')}
  ${rows.length?`<div class="planSummary">${Object.entries(labels).map(([key,title])=>`<span>${title} <b>${count(key)}</b></span>`).join('')}</div>
   <div class="paper scroll planList"><div class="planRow"><span>场次 / 地点</span><span>模板覆盖</span><span>候选模板</span><span>实际布景</span><i></i></div>
   ${rows.map(({p,i,kind,template,bound})=>`<button class="planRow" data-fit="${kind}" data-jump="${i}"><div><b>${n(i)}　${esc(p.place)}</b><small>${esc(sceneLabel(p))}</small></div>
   <span>${labels[kind]}</span><span>${esc(template)}</span><span>${esc(bound)}</span>${icon('right')}</button>`).join('')}</div>`:
   empty('还没有分场','先拆解剧本，再按场次查看可用布景。')}</div>
   <div class="preRight"><h2>模板覆盖</h2><p class="muted">根据地点名称和别名推荐布景。点击场次可回到剧本校对，选择或更换片场。</p>
   <div class="guide"><b>可借用</b><code>现成布景只能近似表现该地点。临时关联后，清单仍会保留原场景需求。</code><b>缺模板</b><code>库里没有合适的场景。可以先留空，或手动选择替代布景。</code></div>
   <h2 class="rule">场景模板库 · ${catalog.length}</h2><div class="tiles">${catalog.map((t,i)=>`<button class="setTile" data-preview="${i}"><img loading="lazy" alt="" src="${covers[i].set}"><div>${t.name}</div></button>`).join('')}</div></div>`;
  for(const b of root.querySelectorAll('[data-preview]'))b.onclick=()=>{
   plateId='t'+b.dataset.preview;plateShot=0;assetType='place';render()
  };
  if($('downloadList'))$('downloadList').onclick=()=>{
   const lines=rows.map(({p,i,kind,template,bound})=>[n(i),p.place,sceneLabel(p),labels[kind],template,bound,p.people.join('、'),p.props.join('、')].join('　'));
   const a=document.createElement('a');a.download=get().name+'-选景清单.txt';
   a.href=URL.createObjectURL(new Blob(['\ufeff场次　地点　环境　模板覆盖　候选模板　实际布景　角色　道具\r\n'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
 }
 function assets(){
  const nav='<div class="preSide"><div class="sideTitle">资产分类</div>'+Object.entries(tags).map(([k,v])=>'<button class="typeBtn '+(assetType===k?'chosen':'')+'" data-type="'+k+'">'+icon(k==='people'?'walk':k==='props'?'cube':'library')+v+'<b>'+(k==='plan'?parts().length:k==='media'?get().media?.length||0:k==='place'?get().scenes.length:assetRows(k).size)+'</b></button>').join('')+'<div class="spacer"></div>'+btn('mediaFolder','剧目素材目录','folder')+'</div>';
  if(assetType==='place')plates(nav);
  else if(assetType==='plan')plan(nav);
  else if(assetType==='media')media(nav);
  else inventory(nav);
  $('mediaFolder').onclick=()=>document.querySelector('#drama [data-section="media"]').click();
  for(const b of root.querySelectorAll('[data-type]'))b.onclick=()=>{assetType=b.dataset.type;asset=search='';render()};
  for(const b of root.querySelectorAll('[data-jump]'))b.onclick=()=>{standalone=null;index=+b.dataset.jump;shot=0;mode='review';goto('script')};
 }
 function inventory(nav){
  const rows=assetRows(assetType),names=[...rows.keys()].filter(s=>s.toLowerCase().includes(search.toLowerCase()));
  if(!names.includes(asset))asset=names[0]||'';
  const occurrences=rows.get(asset)||[];
  root.innerHTML=nav+'<div class="preMain">'+info('03　/　资产',tags[assetType]+'清单','<input id="assetSearch" aria-label="搜索资产" placeholder="搜索'+tags[assetType]+'" value="'+esc(search)+'">')+
   (names.length?'<div class="assetGrid scroll">'+names.map((name,i)=>{
    const ids=rows.get(name);
    const preview='<div class="letterIcon">'+(assetType==='people'?esc(name.slice(0,1)):icon(assetType==='props'?'cube':'library'))+'</div>';
    return '<button class="assetCard '+(asset===name?'chosen':'')+'" data-asset="'+i+'">'+preview+'<div><b>'+esc(name)+'</b><small>'+ids.length+' 场 · '+ids.filter(j=>{const p=parts()[j],s=linked(p);return s&&match(s,p,assetType,name)}).length+' 已关联</small></div></button>'
   }).join('')+'</div>':empty('没有匹配的'+tags[assetType],'在剧本校对中添加或修改'+tags[assetType]+'。'))+'</div><div class="preRight"><h2>'+esc(asset||'出现位置')+'</h2><p class="muted">按场次指定对应的片场对象。选择后可在导演片场查看剧本名称。</p>'+
    occurrences.map(i=>{
     const p=parts()[i],s=linked(p),fact=p.info?.assets.find(a=>a.type===assetType&&a.name===asset);
     return '<div class="assetUse">'+(fact?'<p class="muted">'+(fact.voiceOnly?'仅声音 · ':'')+esc(fact.detail)+'</p>':'')+'<button data-jump="'+i+'">'+n(i)+'　'+esc(p.place)+icon('right')+'</button>'+
     (s?'<select aria-label="对应片场对象" data-bind="'+i+'">'+opt('','未对应')+kinds(s,assetType).map(([id,o])=>opt(id,o.name,match(s,p,assetType,asset)===id)).join('')+'</select>':'<small>待关联片场</small>')+'</div>'
    }).join('')+'</div>';
  if(asset){
   if(!get().registry)identify(get());
   const row=get().registry.find(r=>tag(r.kind,r.name)===tag(assetType,asset));
   assetVersions(root.querySelector('.preRight'),row,manager,persist,render,toast,story())
  }
  for(const b of root.querySelectorAll('[data-asset]'))b.onclick=()=>{asset=names[+b.dataset.asset];render()};
  $('assetSearch').oninput=e=>{if(e.isComposing)return;search=e.target.value;render();$('assetSearch').focus()};

  for(const b of root.querySelectorAll('[data-bind]'))b.onchange=()=>{
   const p=parts()[+b.dataset.bind],item=b.value;
   const conflict=p[assetType].find(name=>name!==asset&&item&&match(linked(p),p,assetType,name)===item);
   if(conflict){toast('该对象已对应 '+conflict+'，请先解除');render();return}
   p.bindings=p.bindings.filter(a=>a.type!==assetType||a.name!==asset);
   p.bindings.push({type:assetType,name:asset,item});persist();render()
  }
 }

 function boards(){
  const free=get().scenes.filter(s=>!s.uid||!parts().some(p=>p.link===s.uid));
  if(!part()&&!free.includes(standalone))standalone=get().scenes[get().active];
  if(!free.includes(standalone))standalone=null;
  const s=standalone||linked(part());
  const p=standalone?{place:s.name,lines:[],people:[],props:[]}:part();
  const nav=sidebar().replace('</div><div class="sideEnd">',(free.length?'<div class="sideSub">独立片场</div>':'')+
   free.map((d,i)=>`<button data-free="${i}" class="${d===standalone?'chosen':''}">${icon('cam')}<div><b>${esc(d.name)}</b><small>${d.shots.length} 镜</small></div></button>`).join('')+'</div><div class="sideEnd">');
  root.innerHTML=nav+'<div class="preMain">'+info('04　/　分镜',esc(p?.place||'分镜表'),s?btn('density',compact?'展开':'紧凑')+btn('addBoard','增加一镜','plus')+btn('openStage','进入导演片场','right','primary'):'')+
   (!s?'':
   `<div class="boardTable ${compact?'compact':''}"><div class="sceneMeta"><b>${esc(sceneLabel(p)||s.name)}</b><span>${esc([...p.people,...p.props].join('　'))}</span><div class="spacer"></div><strong id="duration"></strong></div>
    <div class="boardHead"><span>镜号</span><span>取景</span><span>内容 / 备注</span><span>时长</span><span>角度 / 焦距</span><span>运镜</span></div><div id="cards" class="scroll"></div></div>`)+'</div><div class="preRight" id="boardDetail"></div>';
  root.querySelector('.sideEnd').insertAdjacentHTML('beforebegin',btn('exportCsv','导出分镜表','download'));
  $('exportCsv').onclick=()=>{identify(get());persist();exportBoards(get())};
  if(standalone)root.querySelector('[data-part].chosen')?.classList.remove('chosen');
  wireSide();
  for(const b of root.querySelectorAll('[data-free]'))b.onclick=()=>{standalone=free[+b.dataset.free];shot=0;subject='';render()};
  if(!s){
   shot=Math.min(shot,Math.max(0,(p.drafts?.length||0)-1));
   draftPanel({root,p,project:get(),shot,select:i=>{shot=i;render()},persist,toast,link:()=>{mode='review';goto('script')}});
   return
  }
  const si=get().scenes.indexOf(s);activate(si);
  if(!standalone&&p.lines.length){
   $('addBoard').insertAdjacentHTML('beforebegin',btn('aiShots','智能拆镜'));
   $('aiShots').onclick=()=>{
    if(s.shots.length>=24)return toast('每场最多 24 镜');
    advise('shots',visual(story().brief)+'\n'+partText(p),{...p,available:24-s.shots.length},list=>{
     const copy=structuredClone(s);
     for(const [id,o] of Object.entries(copy.items))o.name=aliasFor(get(),s,id)||o.name;
     stageDrafts(copy,{drafts:list},aspect(story().brief?.ratio));
     const at=s.shots.length;
     if(adjust(shot,'append',copy.shots)){shot=at;render()}
    })
   }
  }
  shot=Math.min(shot,s.shots.length-1);
  const order=orderOf(s);
  const rowData=(c,i)=>{
   const pose=cameraAt(s,shotStart(s,i),i);
   const angle=pose.tilt<-65?'顶拍':pose.tilt<-8?'俯拍':pose.tilt>8?'仰拍':'平视';
   const motion=[...new Set((c.frames||[]).slice(1).map((f,j)=>motionLabel(c.frames[j],f)))];
   if(c.follow)motion.unshift('跟拍');
   return `<span title="机位 CAM ${n(i)}">${n(order.indexOf(i))}</span><canvas width="320" height="180"></canvas>
   <div><h3>${esc(c.name)}</h3><p>${esc(c.description||c.beat||c.note||'待补充')}</p></div><span>${takeLength(c)} s</span>
   <span>${angle}<small>${pose.mm} mm</small></span><span title="${esc(motion.join(' · '))}">${esc(motion[0]||'固定')}${motion.length>1?'…':''}</span>`
  };
  let cards;
  function rows(){
   $('duration').textContent=s.shots.length+' 镜　/　'+cutLength(s)+' 秒';
   if(!cards){
    $('cards').innerHTML=order.map((i,j)=>'<button data-board="'+j+'" data-camera="'+i+'"></button>').join('');
    cards=s.shots.map((_,i)=>$('cards').children[order.indexOf(i)])
   }
   cards.forEach((el,i)=>{
    el.classList.toggle('chosen',shot===i);
    el.innerHTML=rowData(s.shots[i],i);
    const dest=el.querySelector('canvas'),src=$('clips').children[i]?.querySelector('canvas');
    const r=story().brief?.ratio;
    if(s.shots[i].inSec||!src||Math.abs(src.width/src.height-aspect(r))>.015){
     plate(s,i,dest,320,'original',aspect(r),false,s.shots[i].inSec||0)
    }else{
     dest.width=src.width;dest.height=src.height;dest.getContext('2d').drawImage(src,0,0)
    }
    el.onclick=()=>{if(shot!==i)subject='';shot=i;if(!standalone)history.replaceState({part:p.uid,shot},'');detail()};el.ondblclick=()=>enter(s,i)
   })
  }
  function detail(){
   cards.forEach((el,i)=>el.classList.toggle('chosen',shot===i));
   const pos=order.indexOf(shot);
   const c=s.shots[shot],i=shot,cam=cameraAt(s,shotStart(s,i),i),targets=Object.entries(s.items).filter(([,o])=>!o.hide&&o.kind!=='lamp');
   const label=id=>aliasFor(get(),s,id)||s.items[id].name;
   if(!targets.some(([id])=>id===subject))subject=targets.find(([id])=>c.target===label(id))?.[0]||targets.find(([id])=>c.name.startsWith(label(id)))?.[0]||targets[0]?.[0];
   const field=(k,title,val,min,max)=>`<label>${title}<input type="number" data-optic="${k}" value="${val}" min="${min}" max="${max}" step="0.01"></label>`;
   $('boardDetail').innerHTML=`<div class="inlineHead"><h2>CAM ${n(i)}</h2><div class="spacer"></div><button id="prevBoard" ${pos?'':'disabled'}>上移</button><button id="nextBoard" ${pos===s.shots.length-1?'disabled':''}>下移</button></div>
   <div class="cutInfo">剪辑 ${cutStart(s,i)} s　·　表演 ${Number((shotStart(s,i)+(c.inSec||0)).toFixed(2))} s
   <label><input type="checkbox" id="keepPerformance" checked ${s.cut?'disabled':''}>换序保留表演</label></div>
   ${s.cut?'<button id="restoreOrder" class="subtle">恢复表演顺序</button>':''}
   ${c.target||c.framing?'<small>草稿意图　'+esc([c.target,c.framing].filter(Boolean).join(' · '))+'</small>':''}
   <input id="boardName" maxlength="28" value="${esc(c.name)}" aria-label="镜头名称">
   <div class="opticFields"><label>构图主体<select id="boardSubject">${targets.map(([id])=>opt(id,label(id),id===subject)).join('')}</select></label>
    <label>景别预设<select id="boardSize" ${subject?'':'disabled'}>${opt('','切换景别…')+quickSizes.map((v,j)=>opt(j,v)).join('')}</select></label>
    ${field('sec','时长 · 秒',c.sec,.5,30)}${field('mm','焦距 · mm',cam.mm,18,105)}${field('tilt','俯仰 · °',cam.tilt,-89,89)}${field('yaw','水平摇摄 · °',cam.yaw,-180,180)}</div>
   ${c.frames||c.follow?'<small>构图调整作用于镜头起点。运镜请在片场时间线编辑。</small>':''}
   <div class="preLine">${btn('boardPng','导出首帧','download')}${btn('directShot','调度此镜','cam','primary')}</div>
    <div class="trimBar"><label>入点 · 秒<input id="trimStart" type="number" min="0" step=".1" value="${c.inSec||0}"></label><label>出点 · 秒<input id="trimEnd" type="number" step=".1" max="${c.sec}" value="${c.outSec??c.sec}"></label><button id="trimApply">裁切</button><button id="trimClear">还原</button></div>
    <small>本镜表演区间 · 仅影响剪辑与交付</small>
    <h2 class="rule">画面内容</h2><textarea id="boardText" maxlength="2000" placeholder="动作、对白与构图意图"></textarea>`+
    (p.lines.length?'<h2 class="rule">剧本段落</h2><div class="beatList">'+p.lines.map((l,j)=>'<button data-beat="'+j+'" class="'+((c.refs?.includes(p.lineIds?.[j])||(c.beatId?c.beatId===p.lineIds?.[j]:c.beat===l))?'chosen':'')+'">'+lineHtml(l,j)+'</button>').join('')+'</div>':'')+
    (c.beat&&(c.beatId?!p.lineIds?.includes(c.beatId):!p.lines.includes(c.beat))?'<p class="warnText">保留了原关联段落，可重新选择。</p>':'')+
    (c.beat?btn('clearBeat','解除段落关联','','subtle'):'')+
    '<h2 class="rule">导演备注</h2><textarea id="shotNote" maxlength="2000" placeholder="画面重点、情绪、走位…"></textarea>';
   $('boardSubject').onchange=e=>subject=e.target.value;
   $('boardSize').onchange=e=>{
    if(e.target.value==='')return;
    adjust(i,'size',+e.target.value,subject);rows();detail()
   };
   $('boardName').onchange=e=>{
    const v=e.target.value.trim();if(!validName(v)){toast('请输入有效的镜头名称');e.target.value=c.name;return}
    adjust(i,'name',v);rows()
   };
   for(const f of root.querySelectorAll('[data-optic]'))f.onchange=()=>{
    const v=Number(Number(f.value).toFixed(2)),k=f.dataset.optic;
    if(!f.value||v<+f.min||v>+f.max){f.value=cam[k];return toast('请输入 '+f.min+' 至 '+f.max+' 之间的数值')}
    if(!adjust(i,k,v))f.value=cam[k];else f.value=v;
    rows()
   };
   function move(to){
    const keep=$('keepPerformance').checked;
    if(adjust(i,keep?'cut':'move',to)){shot=keep?i:to;render()}
   }
   $('prevBoard').onclick=()=>move(pos-1);$('nextBoard').onclick=()=>move(pos+1);
   if($('restoreOrder'))$('restoreOrder').onclick=()=>{adjust(i,'restore');render()};
   $('trimApply').onclick=()=>{
    const a=Number($('trimStart').valueAsNumber.toFixed(2)),b=Number($('trimEnd').valueAsNumber.toFixed(2));
    if(!(a>=0&&b<=c.sec&&Math.round((b-a)*100)>=10))return toast('请选择本镜内至少 0.1 秒的区间');
    if(adjust(i,'trim',[a,b]))render()
   };
   $('trimClear').onclick=()=>{if(adjust(i,'trim',[0,c.sec]))render()};
   $('boardText').insertAdjacentHTML('afterend',dialogueFields);
   for(const [id,key] of [['dialogue','dialogue'],['intent','intention']]){
    $(id).value=c[key]||'';$(id).onchange=e=>editShot(i,key,e.target.value)
   }
   $('boardText').value=c.description||'';
   $('boardText').onchange=e=>{editShot(i,'description',e.target.value);cards[i].querySelector('p').textContent=c.description||c.beat||c.note||'待补充'};
   $('boardPng').onclick=()=>output(s,i,false,'original',aspect(story().brief?.ratio),false);
   $('shotNote').value=c.note||'';
   const updateNote=field=>{
    if(field.isConnected){editShot(i,'note',field.value);cards[i].querySelector('p').textContent=c.description||c.beat||field.value||'待补充'}
   };
   $('shotNote').onchange=e=>updateNote(e.target);
   $('shotNote').oninput=e=>{const field=e.target;clearTimeout(timer);timer=setTimeout(()=>updateNote(field),350)};
   $('directShot').onclick=()=>enter(s,i);
   function assign(text,j){identify(get());editShot(i,'beat',text,p.lineIds?.[j]);cards[i].querySelector('p').textContent=c.description||text||c.note||'待补充';detail()}
   if($('clearBeat'))$('clearBeat').onclick=()=>assign('');
   for(const b of root.querySelectorAll('[data-beat]'))b.onclick=()=>assign(p.lines[+b.dataset.beat],+b.dataset.beat)
  }
  $('density').onclick=()=>{compact=!compact;render()};
  $('openStage').onclick=()=>enter(s,shot);
  $('addBoard').onclick=()=>{if(addShot(shot)){shot++;render()}};
  rows();detail();cards[shot].scrollIntoView({block:'nearest'})
 }
 $('setsBtn').onclick=()=>{if(page!=='sets')goto('sets')};
 $('modelSettings').onclick=()=>settings();
 bindLogo($('desk'),()=>goto('home'));
 for(const b of tabs.children)b.onclick=()=>{
  if(b.dataset.page==='studio'&&page!=='studio'){
   if(page==='assets'&&assetType==='place'&&plateId.startsWith('s'))return enter(get().scenes[+plateId.slice(1)],plateShot);
   const s=(page==='boards'&&standalone)||linked(part());
   if(s)return enter(s,page==='boards'?shot:s.at);
   if(part()&&!linked(part()))toast('当前场次尚未关联，已打开独立片场')
  }
  goto(b.dataset.page)
 };
 previous=get();mode=initial();
 if(Object.hasOwn(aspects,story().brief?.ratio))$('ratioMode').value=story().brief.ratio;
 $('drama').addEventListener('close',()=>{
  if(root.hidden||previous!==get())return;
  const create=$('drama').returnValue==='plan';$('drama').returnValue='';
  if(create){goto('home');wizard(root,manager)}
  else render()
 });
 const route=()=>{
  let key=location.hash.slice(1);
  if(key==='diagnostics'){key='home';openLogs()}const saved=history.state;
  if(key==='resume')try{key=localStorage.getItem('bailang.resume')||'home'}catch{key='home'}
  const i=key==='boards'&&saved?.part?parts().findIndex(p=>p.uid===saved.part):-1;
  if(i>=0){standalone=null;index=i;shot=Number.isInteger(saved.shot)?Math.max(0,saved.shot):0;page='boards'}
  goto(['home','script','assets','boards','sets'].includes(key)?key:'studio')
 };
 window.addEventListener('hashchange',route);
 route();
 return {reset}
}
