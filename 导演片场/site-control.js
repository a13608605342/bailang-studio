import {esc} from './desk.js';
import {tag} from './registry.js';
import {identify,uuid} from './cuts.js';
import {validName,decode} from './project.js';
import {loaded} from './atoms.js';
import {fixedSet} from './continuity.js';

const $=id=>document.getElementById(id);
function dressing(o){
 if(o.keys||o.states||o.flipped)return false;
 if(o.asset)return ['furniture','architecture'].includes(loaded(o.asset)?.row.category);
 return !['bag','phone','letter','blueEnvelope','cup','report','box','car'].includes(o.kind)
}
export function siteControl(p,scene,{get,persist,render,toast}){
 const project=get(),places=project.registry?.filter(a=>a.kind==='place')||[];
 if(!p.site||!places.length)return;
 const here=places.find(a=>a.uid===p.site),sets=project.sets||[];
 const count=project.story.parts.filter(q=>q.site===p.site).length;
 const detail=document.createElement('details');detail.className='siteChoice';
 detail.innerHTML='<summary>地点 · '+esc(here.name)+'　'+count+' 场</summary>'+
  '<p>同一地点可沿用布景。只改本场归属，保留原场头、现有机位与调度。</p>'+
  '<select id="sitePick" aria-label="剧目地点"><option value="">按场头 · '+esc(p.place)+'</option>'+
  places.map(a=>'<option value="'+a.uid+'" '+(a.uid===p.siteAs?'selected':'')+'>'+esc(a.name)+'</option>').join('')+
  '<option value="+">＋ 新建独立地点</option></select><input id="siteName" hidden maxlength="28" placeholder="给这个地点起名"><button id="siteApply">确认地点</button>';
 $('linkBox').prepend(detail);
 const sel=$('sitePick'),input=$('siteName');
 sel.onchange=()=>{input.hidden=sel.value!=='+';if(!input.hidden)input.focus()};
 $('siteApply').onclick=()=>{
  let id=sel.value;
  if(id==='+'){
   const name=input.value.trim();
   if(!validName(name)||places.some(r=>tag('place',name)===tag('place',r.name)))return toast('请输入未使用的有效地点名');
   id=uuid();project.registry.push({uid:id,kind:'place',name,versions:[],selected:''})
  }
  if(id)p.siteAs=id;else delete p.siteAs;
  identify(project);persist();render();toast('已更新本场地点归属')
 };
 if(!scene)return;
 const used=sets.find(t=>t.uid===scene.setVersion);
 const freeze=document.createElement('details');freeze.className='siteChoice';freeze.id='fixSet';
 const items=Object.entries(scene.items).filter(([,o])=>!o.hide&&!['a','b','lamp'].includes(o.kind));
 const title=here.name.slice(0,18)+' · V'+(sets.filter(a=>a.site===p.site).length+1);
 freeze.innerHTML='<summary>'+(used?'采用 '+esc(used.title)+' · 另存布景':'另存为定版布景')+'</summary>'+
  '<p>保存开场的房间和勾选的陈设。人物、灯光、机位和动作不入版。定版后改戏不会重写此版。</p>'+
  '<input id="fixedTitle" maxlength="28" aria-label="布景版本名" value="'+esc(title)+'"><div class="fixedItems">'+
  items.map(([id,o])=>'<label><input type="checkbox" value="'+esc(id)+'" '+(dressing(o)?'checked':'')+'>'+esc(o.name)+'</label>').join('')+
  '</div><button id="fixApply">保存为新版本</button>';
 $('detach').before(freeze);
 const stamp=JSON.stringify(scene);
 $('fixApply').onclick=()=>{
  try{
   if(stamp!==JSON.stringify(scene))throw Error('片场已变化，请重新核对');
   const name=$('fixedTitle').value.trim();
   if(sets.some(a=>a.site===p.site&&a.title===name))throw Error('同一地点已有这个版本名');
   const ids=[...freeze.querySelectorAll(':checked')].map(x=>x.value);
   const set=fixedSet(scene,name,ids);
   const copy=structuredClone(project);(copy.sets??=[]).push(set);identify(copy);
   const checked=decode(JSON.stringify(copy)).sets.at(-1);
   (project.sets??=[]).push(checked);persist();render();toast('已定版 · '+name+'，同地点新场可选用')
  }catch(e){toast(e.message)}
 }
}
