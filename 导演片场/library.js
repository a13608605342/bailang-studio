import {kitChoices,furnished} from './kits.js';
import covers from './covers.json';
import {catalog,searchSet} from './catalog.js';
import {validName} from './project.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),num=n=>String(n).padStart(2,'0');
function unique(project,name){
 const used=new Set(project.scenes.map(s=>s.name));
 if(!used.has(name))return name;
 let i=2;
 while(used.has(name.slice(0,22)+' · '+i))i++;
 return name.slice(0,22)+' · '+i
}
function titleInput(el){
 el.oninput=()=>el.setCustomValidity('');
 return ()=>{
  const value=el.value.trim();
  if(validName(value))return value;
  el.setCustomValidity('请输入场次名称，避免使用尖括号、双引号和 &');el.reportValidity()
 }
}
export function openLibrary(project,append,preview){
 const modal=$('library'),grid=$('setGrid'),query=$('query'),field=$('sceneTitle'),readName=titleInput(field);
 let category='全部',selected=-1,keepAll=true;
 const highlight=()=>{for(const b of grid.children)b.setAttribute('aria-pressed',Number(b.dataset.location)===selected)};
 function pick(id){
  if(selected===id)return;
  selected=id;highlight();
  const t=catalog[id],n=project.scenes.filter(s=>s.location===id).length;
  $('heroImage').src=covers[id].frame;$('locationName').textContent=t.name;
  const choices=kitChoices(t.key),kit=$('kit');
  $('kitBox').hidden=!choices.length;
  kit.replaceChildren(new Option('原始布置',''),...choices.map(([k,title])=>new Option(title,k)));
  kit.onchange=()=>{
   const value=kit.value;
   if(value)$('heroImage').src=preview(furnished(id,value));
   else $('heroImage').src=covers[id].frame;
   $('description').textContent=value?'保留空间和外围陈设，换入中心家具、对应站位及示例机位。':t.summary
  };
  $('description').textContent=t.summary;$('area').textContent=t.size;
  field.value=unique(project,t.name);field.setCustomValidity('');
  $('uses').textContent=n?'本剧目已有 '+n+' 场使用此布景，新场独立保存。':'新场次将添加到剧目末尾。'
 }
 function render(){
  const term=query.value.trim().toLowerCase();
  const matches=catalog.map((_,id)=>id).filter(i=>{
   const t=catalog[i];
   return (category==='全部'||category===t.category)&&searchSet(t,term)
  });
  grid.replaceChildren();grid.scrollTop=0;$('noMatches').hidden=!!matches.length;
  $('createScene').disabled=!matches.length;
  $('library').classList.toggle('empty',!matches.length);
  $('setCount').textContent=matches.length+' 套布景';
  for(const b of $('filters').children)b.classList.toggle('on',b.textContent===category);
  for(const i of matches){
   const t=catalog[i],b=document.createElement('button');
   b.className='setCard';b.dataset.location=i;
   b.innerHTML='<img loading="lazy" alt=""><div><b>'+t.name+'</b><small>'+t.category+'</small></div>';
   b.firstChild.src=covers[i].set;
   b.onclick=()=>pick(i);grid.append(b)
  }
  if(matches.length&&!matches.includes(selected))pick(matches[0]);
  highlight()
 }
 function shotCount(all){
  keepAll=all;$('singleShot').classList.toggle('on',!all);$('exampleShots').classList.toggle('on',all)
 }
 $('filters').replaceChildren();
 for(const label of ['全部',...new Set(catalog.map(t=>t.category))]){
  const b=document.createElement('button');b.textContent=label;
  b.onclick=()=>{category=label;render()};$('filters').append(b)
 }
 query.value='';query.oninput=render;
 $('clearSearch').onclick=()=>{category='全部';query.value='';render()};
 $('singleShot').onclick=()=>shotCount(false);$('exampleShots').onclick=()=>shotCount(true);
 $('useSet').onsubmit=e=>{
  e.preventDefault();if($('createScene').disabled)return;
  const name=readName();if(!name)return;
  const scene=furnished(selected,$('kit').value);scene.name=name;if(!keepAll)scene.shots.length=1;
  modal.close();append(scene)
 };
 $('exitLib').onclick=()=>modal.close();
 shotCount(true);render();modal.showModal()
}
export function sceneList({project,dialog,switchScene,append,remove,rename}){
 const modal=$('dialog');
 function form(i,copy){
  const source=project.scenes[i];
  dialog(copy?'复制为新场次':'修改场次名称','<form id="sceneForm"><input id="editTitle" maxlength="28" required aria-label="场次名称"><p class="note">'+(copy?'保留当前布景、人物、灯光与全部机位。复制后可以独立调度。':'修改名称不会改变布景。')+'</p><div class="line"><button id="backList" type="button">返回</button><button type="submit" id="applyTitle">确定</button></div></form>');
  const field=$('editTitle'),read=titleInput(field);
  field.value=copy?unique(project,source.name.slice(0,22)+' 副本'):source.name;field.focus();field.select();
  $('backList').onclick=list;
  $('sceneForm').onsubmit=e=>{
   e.preventDefault();const name=read();if(!name)return;
   if(copy){modal.close();const next=structuredClone(source);delete next.folder;delete next.uid;for(const obj of Object.values(next.items))delete obj.uid;
    const mapping=new Map();
    for(const c of next.shots)if(c.uid){const key=c.uid;c.uid=crypto.randomUUID();mapping.set(key,c.uid)}
    if(next.cut)next.cut=next.cut.map(key=>mapping.get(key));next.name=name;append(next)}
   else{rename(i,name);list()}
  }
 }
 function drop(i){
  dialog('移除场次','<p>从本剧目移除第 '+num(i+1)+' 场「'+project.scenes[i].name+'」及其中的所有镜头？此操作无法撤销，片场库中的布景会保留。</p><div class="line"><button id="backList">取消</button><button id="confirmDrop">移除场次</button></div>');
  $('backList').onclick=list;$('confirmDrop').onclick=()=>{modal.close();remove(i)}
 }
 function list(){
  dialog('剧目场次 · '+project.scenes.length,'<div id="sceneList"></div><button class="libOpen" id="openSets">'+icon('library')+'从片场库新建场次</button>');
  const root=$('sceneList');
  project.scenes.forEach((scene,i)=>{
   const entry=document.createElement('div'),sec=+scene.shots.reduce((n,s)=>n+s.sec,0).toFixed(2);
   entry.className='sceneEntry'+(project.active===i?' selected':'');
   entry.innerHTML='<button class="enterScene" id="scene'+i+'"><strong>'+num(i+1)+'</strong><img alt=""><div><b>'+scene.name+'</b><small>'+catalog[scene.location].name+'　·　'+scene.shots.length+' 镜 / '+sec+' 秒</small></div></button>';
   entry.querySelector('img').src=covers[scene.location].set;
   entry.firstChild.onclick=()=>switchScene(i);
   for(const [action,label,fn] of [['edit','重命名',()=>form(i,false)],['copy','复制场次',()=>form(i,true)],['remove','移除场次',()=>drop(i)]]){
    const b=document.createElement('button');b.title=label;b.dataset.action=action;b.innerHTML=icon(action);
    b.disabled=action==='remove'&&project.scenes.length===1;b.onclick=fn;entry.append(b)
   }
   root.append(entry)
  });
  root.children[project.active].scrollIntoView({block:'nearest'});
  $('openSets').onclick=()=>{modal.close();$('libraryBtn').click()}
 }
 list()
}
