import {relayBatches,parseRelay} from './relay.js';
import {callDialog,jsonClient} from './models.js';
import {esc} from './desk.js';
import {identify} from './cuts.js';
import {decode} from './project.js';

const $=id=>document.getElementById(id);
const scope={seen:'在场',mention:'仅提及',unknown:'待核对'};
function evidence(p,r,parts){
 const i=parts.findIndex(q=>q.uid===r.from),q=parts[i];
 const source=q?'参考第 '+(i+1)+' 场 · '+(r.edge==='start'?'开场':'收场')+
  (q.site===p.site?'':' · 需先确认同一地点'):r.from?'原建议来源已变更':'无明确承接';
 return '<b>'+source+'</b><p>'+esc(r.reason)+'</p>'+r.props.map(o=>{
  const line=p.lineIds.indexOf(o.lineId);
  const state=o.scope==='seen'&&[o.start,o.end].some(Boolean)?' · '+esc(o.start||'未知')+' → '+esc(o.end||'未知'):'';
  return '<div><strong>'+scope[o.scope]+' · '+esc(o.name)+'</strong>'+state+
   '<small>第 '+(line+1)+' 行　'+esc(p.lines[line])+'</small></div>'
 }).join('')
}
export function relayPanel(p,{get,render,persist,toast}){
 const project=get(),story=project.story,parts=story.parts;
 const section=document.createElement('details');section.className='siteChoice relay';
 section.innerHTML='<summary>接戏依据'+(p.relay?' · '+p.relay.props.length+' 项':' · AI 核对全剧')+'</summary>'+
  (p.relay?evidence(p,p.relay,parts):'<p>按原稿检查闪回、跨场承接与道具的可见状态。建议要由导演确认。</p>')+
  '<button id="reviewRelay">AI 核对全剧接戏</button>';
 $('linkBox').prepend(section);
 if(p.relay){
  const pending=[...new Set(p.relay.props.filter(a=>a.scope==='seen'&&!p.props.includes(a.name)).map(a=>a.name))];
  for(const name of pending){
   const add=document.createElement('button');add.textContent='加入本场道具 · '+name;
   add.onclick=()=>{
    p.props.push(name);p.edited=[...new Set([...(p.edited||[]),'props'])];
    persist();render();toast('已加入道具清单，片场保持原样')
   };
   section.querySelector('button:last-child').before(add)
  }
 }
 $('reviewRelay').onclick=()=>{
  if(story.source!==story.parsed)return toast('请先校对已修改的原稿');
  const stamp=JSON.stringify(story),batches=relayBatches(story);
  const ui=callDialog('llm','全剧接戏核对','<div id="relayFlow"><p>共 '+parts.length+' 场，分 '+batches.length+' 批核对。仅保存选中场次的接戏建议。原稿、道具清单与片场不变。</p>'+
   '<details id="relayPrompt"><summary>查看发送内容</summary><textarea readonly></textarea></details><div id="relayRows"></div></div>');
  if(!ui)return;
  const {el,run,status,c}=ui,rows=$('relayRows'),send=$('aiRun');
  $('relayPrompt').querySelector('textarea').value=batches.map(b=>b.prompt).join('\n\n');
  let notes=[];
  send.onclick=()=>run(async signal=>{
   const request=jsonClient(c,signal);
   for(const batch of batches){
    if(notes.length>=batch.end)continue;
    status('正在核对第 '+(batch.start+1)+' 至 '+batch.end+' 场的接戏依据…');
    const raw=await request(batch.prompt);
    try{notes.push(...parseRelay(raw,parts,batch))}catch(e){throw Error(e instanceof SyntaxError?'返回的 JSON 无法读取，未采用。':e.message)}
   }
   if(!el.open)return;
   rows.innerHTML=notes.map((r,i)=>'<article><label><input type="checkbox" value="'+i+'" '+(parts[i].relay?'':'checked')+'>'+
    esc((i+1)+'　'+parts[i].head)+(parts[i].relay?' · 已有笔记，勾选会替换':'')+'</label>'+evidence(parts[i],r,parts)+'</article>').join('');
   send.hidden=true;
   const accept=document.createElement('button');accept.id='saveRelay';accept.className='go';accept.textContent='保存所选建议';
   accept.onclick=()=>{
    try{
     if(get()!==project||story!==get().story||stamp!==JSON.stringify(story))throw Error('剧本已更新，请重新核对');
     const indexes=[...rows.querySelectorAll(':checked')].map(b=>+b.value);
     if(!indexes.length)return status('请勾选需要保留的建议');
     const copy=structuredClone(project);
     for(const i of indexes)copy.story.parts[i].relay=notes[i];
     identify(copy);decode(JSON.stringify(copy));
     for(const i of indexes)parts[i].relay=notes[i];
     identify(project);persist();el.close();render();$('linkBox').querySelector('.relay').open=true;
     toast('已保存 '+indexes.length+' 场接戏建议，片场未改动')
    }catch(e){status(e.message)}
   };
   $('aiActions').append(accept);status('逐场核对原稿依据，取消勾选即可跳过。')
  },Math.max(600000,batches.length*600000))
 }
}
