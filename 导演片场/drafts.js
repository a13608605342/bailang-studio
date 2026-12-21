import {visual} from './format.js';
import {advise} from './models.js';
import {partText} from './direction.js';
import {identify,uuid} from './cuts.js';
import {quickSizes} from './composition.js';
import {validName} from './project.js';
import {esc} from './desk.js';
import {icon} from './icons.js';

const $=id=>document.getElementById(id);
const n=i=>String(i+1).padStart(2,'0');
export const dialogueFields='<h2 class="rule">对白与运镜</h2><textarea id="dialogue" maxlength="2000" placeholder="每行一句，支持多人对白"></textarea><textarea id="intent" maxlength="2000" placeholder="角度、构图与运镜意图"></textarea>';
const defaults=[24,35,50,65,85,50];
export {stageDrafts} from './staging.js';
export function draftPanel({root,p,project,shot,select,persist,link,toast}){
 const list=p.drafts||[],main=root.querySelector('.preMain'),detail=$('boardDetail');
 const top=main.querySelector('.preTop');
 top.insertAdjacentHTML('beforeend','<button id="addBoard">'+icon('plus')+'增加一镜</button><button id="bindBoard" class="primary">'+icon('library')+'关联片场</button>');
 $('bindBoard').onclick=link;
 if(p.lines.length&&list.length<24){
  const ai=document.createElement('button');ai.textContent='分镜建议';ai.id='suggestDrafts';
  $('addBoard').before(ai);
  ai.onclick=()=>advise('shots',visual(project.story?.brief)+'\n'+partText(p),{...p,available:24-list.length},rows=>{
   const start=list.length;list.push(...rows);store();select(start)
  })
 }
 function store(){identify(project);p.drafts=list;persist()}
 $('addBoard').onclick=()=>{
  if(list.length>=24)return toast('每场最多支持 24 镜');
  const at=list.length?shot+1:0;
  list.splice(at,0,{uid:uuid(),name:'新镜头',sec:3,mm:50});store();select(at)
 };
 main.insertAdjacentHTML('beforeend',`<div class="boardTable draftTable">
 <div class="sceneMeta"><b>待关联片场</b><span>关联后显示机位取景</span><div class="spacer"></div><strong id="duration"></strong></div>
 <div class="boardHead"><span>镜号</span><span>取景</span><span>画面 / 剧本</span><span>时长</span><span>景别 / 焦距</span><span>主体</span></div>
 <div id="cards" class="scroll"></div></div>`);
 if(!list.length){
  main.insertAdjacentHTML('beforeend','<div class="preEmpty">'+icon('film')+'<h2>这场还没有分镜</h2><p>先写镜头和时长，取景留空。</p><button class="primary" id="firstDraft">创建第一镜</button></div>');
  $('firstDraft').onclick=$('addBoard').onclick;
  detail.innerHTML='<h2>本场原文</h2><p class="muted">选择一段作为第一镜的内容。</p><div class="beatList draftBeats"></div>'
 }else{
  shot=Math.min(shot,list.length-1);
  const c=list[shot],cards=$('cards');
  function refresh(){
   $('duration').textContent=list.length+' 镜　/　'+Number(list.reduce((sum,x)=>sum+x.sec,0).toFixed(2))+' 秒';
   list.forEach((x,i)=>{
    let b=cards.children[i];
    if(!b){
     b=document.createElement('button');cards.append(b);b.dataset.board=i;b.onclick=()=>select(i);
     b.classList.toggle('chosen',i===shot)
    }
    b.innerHTML=`<span>${n(i)}</span><div class="blankFrame" aria-label="尚无取景"></div><div><h3>${esc(x.name)}</h3><p>${esc(x.description||x.beat||x.note||'待补充')}</p></div><span>${x.sec} s</span><span>${esc(x.framing||'—')}<small>${x.mm} mm</small></span><span>${esc(x.target||'—')}</span>`
   })
  }
  refresh();cards.children[shot].scrollIntoView({block:'nearest'});
  const field=(key,title,min,max)=>`<label>${title}<input data-optic="${key}" type="number" step=".01" min="${min}" max="${max}" value="${c[key]}"></label>`;
  detail.innerHTML=`<div class="inlineHead"><h2>草稿 ${n(shot)}</h2><div class="spacer"></div><button id="prevBoard" ${shot?'':'disabled'}>上移</button><button id="nextBoard" ${shot<list.length-1?'':'disabled'}>下移</button></div>
   <input id="boardName" maxlength="28" value="${esc(c.name)}" aria-label="镜头名称">
   <div class="opticFields"><label>构图主体<select id="boardSubject"><option value="">暂不指定</option>${[...new Set([...p.people,...p.props,c.target].filter(Boolean))].map(v=>`<option ${v===c.target?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
   <label>预期景别<select id="boardSize"><option value="">待定</option>${quickSizes.map((v,j)=>`<option value="${j}" ${v===c.framing?'selected':''}>${v}</option>`).join('')}</select></label>
   ${field('sec','时长 · 秒',.5,30)}${field('mm','焦距 · mm',18,105)}</div>
   <h2 class="rule">画面内容</h2><textarea id="boardText" maxlength="2000" placeholder="动作、对白与构图意图"></textarea>
   <h2 class="rule">剧本段落</h2><div class="beatList"></div>
   ${c.beat?'<button class="subtle" id="clearBeat">解除段落关联</button>':''}
   <h2 class="rule">导演备注</h2><textarea id="shotNote" maxlength="2000"></textarea>
   <div class="preLine"><button id="splitDraft">拆成两镜</button><button id="joinDraft" ${shot+1<list.length?'':'disabled'}>合并下镜</button><button id="deleteDraft">删除本镜</button></div>`;
  const move=to=>{list.splice(to,0,...list.splice(shot,1));store();select(to)};
  $('prevBoard').onclick=()=>move(shot-1);$('nextBoard').onclick=()=>move(shot+1);
  $('splitDraft').onclick=()=>{
   if(list.length>=24||c.sec<1)return toast('需要至少 1 秒且场内少于 24 镜');
   const sec=Number((c.sec/2).toFixed(2)),other={...c,uid:uuid(),name:c.name.slice(0,23)+' · 续',sec};
   c.sec=Number((c.sec-sec).toFixed(2));list.splice(shot+1,0,other);store();select(shot+1)
  };
  $('joinDraft').onclick=()=>{
   const next=list[shot+1];if(!next||next.sec+c.sec>30)return toast('合并后时长不能超过 30 秒');
   if(!confirm('保留当前镜头的构图，合并两镜的画面、原文、台词、备注与时长？'))return;
   const fields=['description','dialogue','note','intention','beat'];
   const merged=Object.fromEntries(fields.map(k=>[k,[...new Set([c[k],next[k]].filter(Boolean))].join('\n')]));
   if(fields.some(k=>k!=='beat'&&merged[k].length>2000))return toast('合并后字段超过 2000 字');
   const refs=[...new Set([...(c.refs||[c.beatId]),...(next.refs||[next.beatId])].filter(Boolean))];
   Object.assign(c,merged,{refs,sec:Number((next.sec+c.sec).toFixed(2))});if(refs.length)c.beatId=refs[0];
   list.splice(shot+1,1);store();select(shot)
  };
  $('deleteDraft').onclick=()=>{
   if(!confirm('删除本镜草稿？'))return;
   list.splice(shot,1);store();select(Math.max(0,shot-1))
  };
  $('boardName').onchange=e=>{
   const v=e.target.value.trim();
   if(!validName(v)){e.target.value=c.name;return toast('请输入有效镜头名')}
   c.name=v;store();refresh()
  };
  for(const el of detail.querySelectorAll('[data-optic]'))el.onchange=()=>{
   const k=el.dataset.optic,v=Number(Number(el.value).toFixed(2));
   if(!el.value||v<+el.min||v>+el.max){el.value=c[k];return toast('范围为 '+el.min+' 至 '+el.max)}
   c[k]=v;el.value=v;store();refresh()
  };
  $('boardSubject').onchange=e=>{c.target=e.target.value;store();refresh()};
  $('boardSize').onchange=e=>{
   const k=e.target.value;c.framing=quickSizes[k]||'';
   if(k!==''){c.mm=defaults[k];detail.querySelector('[data-optic=mm]').value=c.mm}
   store();refresh()
  };
  $('boardText').insertAdjacentHTML('afterend',dialogueFields);
  for(const [id,key] of [['shotNote','note'],['boardText','description'],['dialogue','dialogue'],['intent','intention']]){
   $(id).value=c[key]||'';$(id).oninput=e=>{c[key]=e.target.value;store();refresh()}
  }
  if($('clearBeat'))$('clearBeat').onclick=()=>{delete c.beat;delete c.beatId;delete c.refs;store();select(shot)};
  if(c.beat&&!p.lineIds?.includes(c.beatId)){
   const note=document.createElement('p');note.className='warnText';note.textContent='原文有变，保留原段落 · '+c.beat;
   $('clearBeat').before(note)
  }
 }
 const beats=detail.querySelector('.beatList');
 p.lines.forEach((text,j)=>{
  const b=document.createElement('button');b.textContent=n(j)+'　'+text;b.dataset.beat=j;
  if(list[shot]?.refs?.includes(p.lineIds?.[j])||list[shot]?.beatId&&list[shot].beatId===p.lineIds?.[j])b.classList.add('chosen');
  b.onclick=()=>{
   if(!list.length)list.push({uid:uuid(),name:'新镜头',sec:3,mm:50});
   identify(project);const c=list[shot]||list[0];delete c.refs;c.beat=text;c.beatId=p.lineIds[j];store();select(Math.min(shot,list.length-1))
  };
  beats.append(b)
 })
}
