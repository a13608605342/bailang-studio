import {esc,choices} from './desk.js';
import {revisionPending} from './space-record.js';
import {icon} from './icons.js';
import {dialogue,isSceneHeading} from './script-data.js';

const $=id=>document.getElementById(id);
const num=i=>String(i+1).padStart(2,'0');
const icons={
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
 magic:'M9 3q0 7 7 8-7 1-7 9-1-8-7-9 6-1 7-8ZM19 2v6m-3-3h6M18 15v6m-3-3h6',
 page:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h6',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
 half:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 2v20M9 3v18M6 5v14M3 8v8',
 exit:'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6'
};
const glyph=k=>icons[k]?`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="${icons[k]}"/></svg>`:icon(k);
const tool=(id,text,k,label=text,cl='')=>`<button id="${id}" class="${cl}" aria-label="${label}" title="${label}">${k?glyph(k):''}${text}</button>`;
const chapter=/^(第\s*[0-9零〇一二三四五六七八九十百两]+\s*集|EP(?:ISODE)?[. ]*\d+)/i;
function episode(p,explicit){
 const m=p.head.match(/^(\d+)[–.-]\d+/);
 return p.info?.episode||explicit||p.head.match(chapter)?.[1]||(m?'第 '+m[1]+' 集':'')
}
function groups(data){
 const lines=data.parsed.split('\n');let at=0,current='';
 return data.parts.map(p=>{
  while(at<=p.start&&at<lines.length){
   const title=lines[at++].trim().match(chapter);
   if(title)current=title[1]
  }
  return episode(p,current)
 })
}
function offsets(text){
 const result=[0];
 for(let i=0;i<text.length;i++)if(text[i]==='\n')result.push(i+1);
 return result
}
// AI 分场以非空行计数，本地分场以原稿行计数。用原文核对定位点。
function positions(text,parts){
 const lines=text.split('\n'),starts=offsets(text),filled=[];
 lines.forEach((l,i)=>{if(l.trim())filled.push(i)});
 let last=-1;
 return parts.map(p=>{
  const matches=j=>j>last&&lines[j]!==undefined&&[p.head,p.lines[0]].includes(lines[j].trim());
  let j=p.start;
  if(!matches(j)){
   if(matches(filled[j]))j=filled[j];
   else {
    let k=last+1;
    while(k<lines.length&&!matches(k))k++;
    if(k<lines.length)j=k
   }
  }
  last=j;
  return starts[j]??0
 })
}
function outlineRows(text){
 const lines=text.split('\n'),rows=[],starts=offsets(text);
 const hasHeaders=lines.some(s=>chapter.test(s.trim()));
 lines.forEach((l,i)=>{
  const s=l.trim();if(!s||hasHeaders&&!chapter.test(s))return;
  rows.push({start:starts[i],title:s.slice(0,50)})
 });
 return rows
}
function markupLine(raw){
 const l=raw.trim();
 if(!l)return raw;
 if(isSceneHeading(l)||chapter.test(l))return '<strong>'+esc(raw)+'</strong>';
 if(/^(出场人物|人物|角色|演员|道具|物品|陈设)\s*[:：]/.test(l))return '<em>'+esc(raw)+'</em>';
 if(dialogue(l)){
  const pos=raw.search(/[：:]/)+1;
  return '<b>'+esc(raw.slice(0,pos))+'</b>'+esc(raw.slice(pos))
 }
 return esc(raw)
}
// A native textarea owns input, selection, undo and IME. The mirror only paints text.
function ink(source){
 const mirror=$('inkLayer'),container=source.parentElement;
 let pending;
 const sync=()=>{mirror.scrollTop=source.scrollTop};
 const draw=()=>{
  const text=source.value;
  clearTimeout(pending);
  const paint=()=>{
   if(!source.isConnected)return;
   mirror.innerHTML=text.split('\n').map(markupLine).join('\n')+'\n';
   container.classList.add('inked');sync()
  };
  if(matchMedia('(forced-colors: active)').matches||text.length>65000){
   container.classList.remove('inked');mirror.replaceChildren();
   if(!matchMedia('(forced-colors: active)').matches)pending=setTimeout(paint,300)
  }else paint()
 };
 source.addEventListener('scroll',sync);
 source.addEventListener('compositionstart',()=>container.classList.add('composing'));
 source.addEventListener('compositionend',()=>{container.classList.remove('composing');draw()});
 return draw
}
export function jump(field,start,end=start){
 field.focus({preventScroll:true});field.setSelectionRange(start,end);
 const span=document.createElement('div'),style=getComputedStyle(field);
 for(const k of ['font','lineHeight','padding','letterSpacing','wordBreak','overflowWrap','whiteSpace','tabSize'])span.style[k]=style[k];
 Object.assign(span.style,{position:'fixed',visibility:'hidden',width:field.clientWidth+'px',top:'0',left:'0'});
 span.textContent=field.value.slice(0,start);
 const caret=document.createElement('span');caret.textContent='\u200b';span.append(caret);
 document.body.append(span);field.scrollTop=Math.max(0,caret.offsetTop-58);span.remove()
}
function prose(l,i){
 const who=dialogue(l);
 if(!who)return `<div class="actionText"><small>${num(i)}</small><p>${esc(l)}</p></div>`;
 const colon=l.search(/[：:]/),cue=l.slice(who.length,colon).trim();
 return `<div class="spoken"><small>${num(i)}</small><div><b>${esc(who)}</b>${cue?'<em>'+esc(cue)+'</em>':''}<p>${esc(l.slice(colon+1).trim())}</p></div></div>`
}
function side(parts,linked){
 const count=parts.filter(p=>linked(p)).length;
 return `<div class="sceneRail">
  <div class="railHead">${glyph('list')} 场次目录 <span>${parts.length}</span></div>
  <label class="sceneFind">${glyph('search')}<input id="sceneFind" type="search" placeholder="搜场次、地点、角色" aria-label="搜索场次、地点、人物、道具或对白"></label>
  <div class="railFilters"><button data-filter="all">全部</button><button data-filter="todo">待关联</button><button data-filter="done">已关联</button></div>
  <div class="sceneNav"></div>
  <div class="railFoot"><div>片场关联 <b>${count} / ${parts.length}</b></div><progress max="${parts.length}" value="${count}"></progress></div>
 </div>`
}
function draftTools(){
 return `<div class="manuscript">
  <div class="manuTools">${tool('readFile','导入原稿','folder','导入 DOCX、TXT、Markdown 或 Fountain')}<input hidden type="file" id="rawFile" accept=".docx,.txt,.md,.fountain,text/plain">
   ${tool('demo','试用示例','book')}${tool('aiWrite','AI 编剧','magic','改编手写故事、创作本集或续写下一集')}
   <div class="spacer"></div>
   ${tool('formatGuide','格式参考','help')}<span class="toolRule"></span>${tool('saveSource','','download','下载原稿 TXT')}
  </div>
  <dialog id="syntaxGuide" class="scriptGuide"><div>剧本格式参考${tool('guideClose','','close','关闭')}</div>
   <p>每场从独立一行的场头开始。人物和道具可省略，空镜可写“人物：无”。</p>
   <p>用「第1集　集名」标记每集。分集目录定位全剧原文并筛选场次，点「编辑本集」只修改这一集。</p>
   <pre>第 1 场　普通教室　内　黄昏\n人物：林夏、周屿\n道具：书包、信封\n\n△ 林夏把信塞进书包。\n周屿（低声）：等一下。</pre>
   <p>也支持 “1-2 走廊 夜 内” 和 “INT. CLASSROOM - DAY”。</p>
   <h3>选择拆解方式</h3><p>按场头分场在本机完成。仅 AI 分场适合格式不规则的原稿。一键拆剧本还会生成拍摄正文、场次资产与分镜草稿。模型请求发送前需要确认。</p></dialog>
  <div class="inkWell"><div id="inkLayer" aria-hidden="true"></div>
   <textarea id="source" maxlength="300000" spellcheck="false" aria-label="剧本原稿" placeholder="在这里写下第一场，或粘贴剧本…"></textarea>
   <div class="startDraft" aria-hidden="true"><span>场头示例</span><strong>1-1　街角咖啡馆　内　夜</strong><p>△ 门铃响起。她把手里的信收进外套。</p><b>林夏（低声）：</b>你还是来了。</div>
  </div>
  <div class="manuFoot"><div class="draftInfo"><span id="draftState"></span><span id="letters"></span></div><div class="spacer"></div>
   ${tool('parseScript','按场头分场',null,'本地分场，不调用模型','primary')}<span class="toolRule"></span>
   ${tool('aiParse','仅 AI 分场',null,'由模型识别不规则场头')}${tool('pipeline','一键拆剧本','magic','AI 分场、改编正文、提取资产并设计分镜')}</div>
 </div>`
}
function notesView(data,outline){
 const model=data.brief||{};
 const field=(key,title,ph)=>`<label class="noteField">${title}<textarea data-brief="${key}" maxlength="${key==='outline'?100000:12000}" placeholder="${ph}">${esc(model[key])}</textarea></label>`;
 return `<div class="storyDesk"><div class="storyPane">
  <div class="noteTitle"><h2>${outline?'分集大纲':'故事设定'}</h2>${tool('aiWrite','AI 编剧','magic','根据故事设定生成剧本')}</div>
  ${outline?field('outline','分集内容','第 1 集　重逢\n写下本集的冲突、转折和悬念…\n\n第 2 集　来信'):
   `<div class="storyFields scroll">${field('idea','一句话故事','谁想做什么，又遇到了怎样的阻碍？')}${field('synopsis','故事梗概','从故事开场写起，梳理人物关系、转折和结局…')}</div>`}
  <div class="notesFoot"><span id="noteCount"></span><div class="spacer"></div>${tool('continueWriting',outline?'写剧本原稿':'写分集大纲','right',outline?'写剧本原稿':'写分集大纲','primary')}</div></div>
  <div class="storySide scroll">${outline?`<h3>分集目录</h3><div id="outlineLinks"></div><h3>一句话故事</h3><p>${esc(model.idea||'尚未填写')}</p>${tool('backBrief','修改设定','edit')}`:
  `<h3>作品信息</h3>${choices(model)}${field('audience','目标受众','这部作品拍给谁看？')}${field('hook','核心看点','最吸引观众的地方是什么？')}`}</div></div>`
}

export function createScriptRoom(){
 let query='',filter='all',focus=false,size=17,light=false,anchor=null,reading='body',cursor;
 try{
  size=Math.min(23,Math.max(15,+localStorage.getItem('bailang.script.size')||17));
  light=localStorage.getItem('bailang.script.paper')==='light'
 }catch{}
 function reset(){query='';filter='all';focus=false;anchor=null;reading='body';cursor=null}
 function render({root,mode,data,index,selected,groupsByPart,name,linked,stageLink,directorNotes,select}){
  const parts=data.parts,p=parts[index],review=mode==='review',write=mode==='write',hasNav=(review||write)&&parts.length>0;
  const episodes=hasNav?groups(data):[];
  const tabs=[['brief','故事设定'],['outline','分集大纲'],['write','剧本原稿'],['review',data.report?'分场审阅':'分场校对']];
  const sceneLabel=()=>[p.space?p.space+'景':'',p.when].filter(Boolean).join(' · ');
  const reviewPage=()=>`<div class="reader">
   <div class="readerBar"><div class="prevNext">${tool('prevScene','','left','上一场')}<span>${num(index)} / ${num(parts.length-1)}</span>${tool('nextScene','','right','下一场')}</div>
   <div class="spacer"></div>${tool('locateText','定位原稿','edit','回到这一场的原稿位置')}</div>
   <div class="reading scroll"><article><div class="${p.info?'directorRead':''}">
    <div class="sceneCode">${esc(episodes[index])}${episodes[index]?'　/　':''}场次 ${num(index)}</div>
    <div class="sceneHeading"><h2>${esc(p.place)}</h2><span>${esc(sceneLabel())}</span></div>
    <div class="castLine"></div>
    ${p.info?`<div class="readChoice"><button data-read="body">拍摄正文</button><button data-read="source">对应原稿</button><button data-read="notes">导演笔记</button></div>
     <div data-reading="body"><div class="screenplay">${p.info.body.split(/\r?\n/).map(prose).join('')}</div></div>
     ${directorNotes(p,data.report)}`:''}
    <div class="actionBlock" data-reading="source">${p.lines.map(prose).join('')||'<p class="tip">本场还没有正文，可在原稿中补充。</p>'}</div>
    <div class="endScene">${index===parts.length-1?'末场结束':'本场结束'}</div>
   </div></article></div></div>`;
  const inspector=()=>`<div class="sceneDetails scroll">
   <div class="inspectTitle"><h2>场次信息</h2><span id="checkedFields"></span></div>
   <div class="metaFields">${[['place','地点'],['space','内 / 外'],['when','时段'],['people','角色'],['props','道具']].map(([k,t])=>`<label>${t}<input data-field="${k}" value="${esc(Array.isArray(p[k])?p[k].join('、'):p[k])}" placeholder="${Array.isArray(p[k])?'用顿号分隔':'待补充'}"></label>`).join('')}</div>
   <div class="inspectTitle stageTitle"><h2>导演片场</h2><span>${linked(p)?'已关联':'待关联'}</span></div><div id="linkBox">${stageLink(p)}</div>
  </div>`;
  root.innerHTML=`<div class="scriptBar"><div class="scriptName" title="${esc(name)}">${glyph('book')}<h1>${esc(name)}</h1></div>
   <nav aria-label="剧本工作区">${tabs.map(([id,text])=>`<button id="${id}" aria-current="${mode===id?'page':'false'}">${text}</button>`).join('')}</nav>
   <div class="readerTools">${write||review?'<button id="buildSpaces" title="从剧本生成可编辑的三维片场">剧本搭景</button>':''}${tool('smaller','A−',null,'缩小字号')}${tool('larger','A+',null,'放大字号')}${tool('paperTheme','','half','切换浅色或深色稿纸')}
    <span class="toolRule"></span>${tool('readFocus','专注','expand','切换专注模式')}</div></div>
   <div class="roomBody mode-${mode}">${hasNav?side(selected<0?parts:parts.filter((_,i)=>groupsByPart[i]===selected),linked):''}
    <div class="scriptCanvas">${write?draftTools():review?reviewPage():notesView(data,mode==='outline')}</div>
    ${review?inspector():''}</div>`;
  const body=root.querySelector('.roomBody');
  function style(){
   body.classList.toggle('focused',focus);
   root.classList.toggle('lightStock',light);
   root.style.setProperty('--readSize',size+'px');
   $('smaller').disabled=size<=15;$('larger').disabled=size>=23;
   $('paperTheme').setAttribute('aria-pressed',String(light));
   $('readFocus').setAttribute('aria-pressed',String(focus));
   $('readFocus').innerHTML=glyph(focus?'exit':'expand')+(focus?'退出专注':'专注');
   $('readFocus').title=focus?'退出专注 (Esc)':'专注模式';
   if($('inkLayer'))$('inkLayer').scrollTop=$('source').scrollTop
  }
  function resize(step){
   size+=step;style();
   try{localStorage.setItem('bailang.script.size',String(size))}catch{}
  }
  $('smaller').onclick=()=>resize(-1);$('larger').onclick=()=>resize(1);
  $('paperTheme').onclick=()=>{light=!light;style();try{localStorage.setItem('bailang.script.paper',light?'light':'dark')}catch{}};
  $('readFocus').onclick=()=>{
   focus=!focus;style();root.querySelector('.sceneNav .chosen')?.scrollIntoView({block:'nearest'})
  };
  root.onkeydown=e=>{
   if(!root.classList.contains('pre-script')||e.isComposing||document.querySelector('dialog[open]'))return;
   if(focus&&e.key==='Escape'){focus=false;style()}
  };
  style();
  const nav=root.querySelector('.sceneNav');
  function directory(){
   if(!nav)return;
   const term=query.trim().toLowerCase(),out=[];
   let prev='';
   parts.forEach((s,i)=>{
    if(selected>=0&&groupsByPart[i]!==selected)return;
    const bound=linked(s),group=episodes[i];
    if(filter==='done'&&!bound||filter==='todo'&&bound)return;
    if(term&&![num(i),group,s.place,s.head,s.when,...s.people,...s.props,...s.lines,s.info?.body].some(v=>v?.toLowerCase().includes(term)))return;
    if(group&&group!==prev)out.push(`<div class="episodeLabel">${esc(group)}</div>`);
    prev=group;
    const pending=revisionPending(s,bound);
    const state=pending?'动作有修改':bound?'已关联':s.drafts?.length?'有分镜':'待关联';
    out.push(`<button data-part="${i}" aria-current="${i===index?'true':'false'}" class="${i===index?'chosen':''}"><span>${num(i)}</span><div><b>${esc(s.place)}</b><small>${esc([s.space?s.space+'景':'',s.when].filter(Boolean).join(' · ')||'待补充')}</small></div><i class="${bound?'bound':s.drafts?.length?'planned':''}" title="${state}" aria-label="${state}"></i></button>`)
   });
   nav.innerHTML=out.join('')||'<div class="emptyRail">暂无匹配场次<button id="clearFilter">清除筛选</button></div>';
   if($('clearFilter'))$('clearFilter').onclick=()=>{filter='all';query=$('sceneFind').value='';directory()};
   for(const b of root.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
   if(!term)nav.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
  }
  const starts=()=>positions(data.source,parts);
  function openScene(i){
   if(data.source!==data.parsed){
    if($('source'))jump($('source'),starts()[i]);
    return
   }
   select(i,'review')
  }
  if(nav){
   directory();
   nav.onclick=e=>{const b=e.target.closest('[data-part]');if(b)openScene(+b.dataset.part)};
   $('sceneFind').value=query;
   $('sceneFind').oninput=e=>{query=e.target.value;directory()};
   $('sceneFind').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)nav.querySelector('[data-part]')?.click()};
   for(const b of root.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;directory()}
  }
  function updateFields(){
   root.querySelector('.sceneHeading h2').textContent=p.place;
   root.querySelector('.sceneHeading span').textContent=sceneLabel();
   root.querySelector('.castLine').innerHTML=p.people.length?'<em>出场</em>'+p.people.map(name=>'<span>'+esc(name)+'</span>').join(''):'';
   $('checkedFields').textContent=p.edited?.length?'已校对 '+p.edited.length+' 项':data.report?'拆解结果':'分场结果';
   directory()
  }
  if(review){
   updateFields();
   if(p.info){
    const buttons=root.querySelectorAll('[data-read]');
    function switchText(value){
     reading=value;
     for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.read===reading));
     for(const panel of root.querySelectorAll('[data-reading]'))panel.hidden=panel.dataset.reading!==reading
    }
    for(const b of buttons)b.onclick=()=>switchText(b.dataset.read);
    switchText(reading)
   }
   $('prevScene').disabled=index===0||selected>=0&&groupsByPart[index-1]!==selected;$('nextScene').disabled=index===parts.length-1||selected>=0&&groupsByPart[index+1]!==selected;
   $('prevScene').onclick=()=>openScene(index-1);$('nextScene').onclick=()=>openScene(index+1);
   $('locateText').onclick=()=>{anchor=starts()[index];select(index,'write')};
   return {updateFields}
  }
  if(write){
   const source=$('source');source.value=data.source;
   const draw=ink(source);
   const remember=()=>{
    if(source.isConnected)cursor={index,start:source.selectionStart,end:source.selectionEnd,top:source.scrollTop}
   };
   source.addEventListener('blur',remember);
   source.addEventListener('scroll',remember);
   if(anchor!==null){jump(source,anchor);anchor=null}
   else if(cursor?.index===index){
    source.setSelectionRange(cursor.start,cursor.end);source.scrollTop=cursor.top
   }
   else if(p&&index&&data.source===data.parsed){
    const pos=starts()[index];jump(source,pos);source.blur()
   }
   $('formatGuide').onclick=()=>$('syntaxGuide').showModal();
   $('guideClose').onclick=()=>$('syntaxGuide').close();
   $('saveSource').onclick=()=>{
    const link=document.createElement('a');link.download=name+'_原稿.txt';
    link.href=URL.createObjectURL(new Blob(['\ufeff',source.value],{type:'text/plain;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   };
   return {update(){
    draw();
    const changed=data.source!==data.parsed,blank=!source.value.trim();
    body.classList.toggle('stale',changed&&!!p);
    body.classList.toggle('emptyDraft',!source.value);
    $('draftState').textContent=blank?'等待录入':changed?(p?'原稿已修改，请重新分场':'待分场'):data.report?'已拆解 '+parts.length+' 场':'已分场 '+parts.length+' 场';
    $('review').title=changed?'更新分场后可校对':!p?'请先录入并分场':'查看当前场次';
    $('saveSource').disabled=blank;
    $('demo').hidden=!!source.value;
    $('letters').textContent=(selected>=0?'全剧 ':'')+source.value.length.toLocaleString('zh-CN')+' 字符';
    $('pipeline').disabled=$('aiParse').disabled=$('parseScript').disabled=blank;
    $('review').disabled=!p||changed
   }}
  }
  if($('backBrief'))$('backBrief').onclick=()=>select(index,'brief');
  return {preview(){
   const text=data.brief?.[mode==='outline'?'outline':'synopsis']||'';
   $('noteCount').textContent=(mode==='outline'?'大纲':'梗概')+'　'+text.length.toLocaleString('zh-CN')+' 字符';
   if(mode!=='outline')return;
   const rows=outlineRows(text),holder=$('outlineLinks');
   holder.innerHTML=rows.map((r,i)=>`<button data-jump="${r.start}"><span>${num(i)}</span><b>${esc(r.title)}</b></button>`).join('')||'<p>用“第 1 集”等标题分集，也可以每段写一集。</p>';
   holder.onclick=e=>{const b=e.target.closest('[data-jump]');if(b)jump(root.querySelector('[data-brief=outline]'),+b.dataset.jump)}
  }}
 }
 return {render,reset}
}
