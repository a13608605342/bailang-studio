import {callDialog,jsonClient} from './models.js';
import {episodes,writeEpisode} from './episodes.js';
import {compose,material} from './writer.js';
import {wireLooks,buttons} from './looks.js';
const $=id=>document.getElementById(id);
function editEpisode(data,index,commit,restore=false){
 const list=episodes(data.source),e=list[index],d=document.createElement('dialog');
 d.className='aiDialog epDialog';
 d.innerHTML=`<div class="aiRow"><h2>${restore?'上一次采用前的全剧原稿':e?'编辑第 '+e.no+' 集':'新增第 '+(Math.max(...list.map(t=>t.no))+1)+' 集'}</h2><div class="spacer"></div><button id="cancelEp">关闭</button></div>
 ${restore?'':'<label>集名<input id="epTitle" maxlength="80" placeholder="可选"></label>'}
 <label>${restore?'全剧快照':'本集正文'}<textarea id="epContent" maxlength="300000" placeholder="填写本集内容，无需再写集号"></textarea></label>
 <p id="epStatus"></p><div class="aiRow"><div class="spacer"></div><button id="applyEp" class="go">${restore?'恢复此版本':'保存本集'}</button></div>`;
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 $('cancelEp').onclick=()=>d.close();
 if(!restore)$('epTitle').value=e?.title||'';
 $('epContent').value=restore?data.previousSource:e?.body||'';
 $('epContent').readOnly=restore;
 $('applyEp').onclick=()=>{
  try{
   const next=restore?data.previousSource:writeEpisode(data.source,index,$('epTitle').value,$('epContent').value);
   commit(next,restore?0:index);d.close()
  }catch(e){$('epStatus').textContent=e.message}
 }
}
function writer(data,index,plan,commit,onOutline){
 const list=episodes(data.source),ui=callDialog('llm','AI 编剧',`<div id="writingInput">
 <div class="aiRow"><select id="writingMode" aria-label="创作任务"><option value="adapt">忠实改编</option><option value="create">按设定创作</option><option value="plan">规划分集大纲</option></select>
 <select id="writingTarget" aria-label="目标集"></select><label id="planCount">计划集数 <input id="epCount" type="number" min="1" max="60"></label></div>
 <label>创作要求<input id="epNote" placeholder="可选，如保留第一人称和开放式结尾" maxlength="4000"></label>
 <label>发送素材 · 含故事设定、风格、画幅与前后文<textarea readonly id="promptText"></textarea></label>
 <p id="writingSteps"></p></div>
 <div id="writingResult" hidden><div class="compare"><label>原文<textarea readonly id="originalText"></textarea></label><label>候选稿 · 可修改<textarea id="resultText"></textarea></label></div><pre id="causalReview"></pre></div>`);
 if(!ui)return;
 const {el,run,c,status}=ui,cache=new Map();
 el.classList.add('epDialog');
 const mode=$('writingMode'),target=$('writingTarget'),count=$('epCount'),note=$('epNote'),button=$('aiRun'),source=data.source;
 for(const [i,e] of list.entries())target.add(new Option(e.label,i));
 if(source.trim())target.add(new Option('＋ 续写下一集',list.length));
 target.value=String(Math.max(0,index));mode.value=plan?'plan':list[+target.value]?.body?'adapt':'create';
 count.value=String(Math.min(60,Math.max(list.length,episodes(data.brief.outline||'').length)));
 function job(){
  if(mode.value==='plan'&&!count.checkValidity())throw Error('请填写 1 至 60 的整数');
  return material(data,mode.value,+target.value,Number(count.value),note.value)
 }
 function preview(){
  const planning=mode.value==='plan';
  $('planCount').hidden=!planning;target.hidden=planning;
  $('writingSteps').textContent=planning?'按人物选择和转折规划各集。未分集的故事可预览分段位置，再决定是否插入集标题。':'提取事件与知情范围 → 撰写本集 → 独立审稿和修订。本步只生成正文。采用后点「一键拆剧本」生成分镜。';
  status('');
  try{$('promptText').value=job().input}catch(e){$('promptText').value='';status(e.message)}
 }
 target.onchange=()=>{mode.value=list[+target.value]?.body?'adapt':'create';preview()};
 count.required=true;count.oninput=note.oninput=mode.onchange=preview;preview();
 button.onclick=()=>run(async signal=>{
  const task=job(),result=await compose(task,jsonClient(c,signal),status,cache);
  if(!el.open||signal.aborted)return;
  const planning=task.mode==='plan';
  el.querySelector('.compare label').firstChild.textContent=result.divided?'分集预览':'原文';
  $('writingInput').hidden=true;$('writingResult').hidden=false;$('originalText').value=planning?result.divided||data.brief.outline||data.source:task.original;
  $('resultText').value=result.text;$('causalReview').textContent=result.analysis;
  $('aiEdit').hidden=button.hidden=true;
  const warning=$('aiActions').previousElementSibling;warning.hidden=true;
  const split=document.createElement('button');
  if(result.divided){
   split.id='useDivision';split.textContent='采用大纲并插入集标题';
   split.onclick=()=>{
    const text=$('resultText').value.trim();if(!text||data.source!==source)return status('大纲为空或原文已变动');
    data.brief.outline=text;commit(result.divided,0);el.close()
   };
   $('aiActions').append(split)
  }
  const accept=document.createElement('button'),back=document.createElement('button');
  accept.id='acceptProposal';accept.textContent=planning?'采用分集大纲':task.next?'追加新集':'采用第 '+task.no+' 集';accept.className='go';
  back.textContent='返回调整';$('aiActions').append(back,accept);
  back.onclick=()=>{warning.hidden=false;split.remove();back.remove();accept.remove();$('writingInput').hidden=false;$('writingResult').hidden=true;$('aiEdit').hidden=button.hidden=false;preview()};
  status(result.divided?'左侧为分集预览。仅采用大纲会保留现有原稿和集次。':planning?'原稿不会修改。':'采用后保留上一次全剧原稿，分镜需重新拆解。');
  accept.onclick=()=>{
   try{
    if(data.source!==source)throw Error('原稿已变化，请重新生成');
    const text=$('resultText').value.trim();if(!text)throw Error('候选稿为空');
    if(planning)onOutline(text);
    else commit(writeEpisode(source,task.index,list[task.index]?.title||episodes(data.brief.outline||'').find(e=>e.no===task.no)?.title||'',text),task.index,'第 '+task.no+' 集 · 采用前的编剧复核\n'+result.analysis);
    el.close()
   }catch(e){status(e.message)}
  }
 },1800000)
}
export function episodeBar({root,data,mode,selected,choose,commit,onOutline,save}){
 const bar=document.createElement('div');bar.className='episodeBar';
 bar.innerHTML=`<select id="episodeSelect" aria-label="分集目录"></select><button id="editEp">编辑本集</button><button id="addEp">＋ 新增一集</button>${data.previousSource!==undefined?'<button id="restoreEp">上版原稿</button>':''}<div class="spacer"></div>${mode==='brief'?'':buttons}<button id="planEp">AI 规划分集</button>`;
 root.querySelector('.scriptBar').after(bar);
 const sel=$('episodeSelect');
 function refresh(){
  const list=episodes(data.source),old=sel.options.length?+sel.value:selected;
  const labels=list.map(e=>e.label),key=JSON.stringify(labels);
  if(sel.dataset.key!==key){
   sel.dataset.key=key;sel.replaceChildren(new Option('全剧 · '+list.length+' 集',-1));
   labels.forEach((label,i)=>sel.add(new Option(label,i)));
   sel.value=String(list[old]?old:-1)
  }
  $('addEp').disabled=!data.source.trim();
  $('editEp').disabled=+sel.value<0&&list.length>1
 }
 refresh();
 sel.onchange=()=>choose(+sel.value);
 sel.title='定位全剧原文，筛选场次目录。只修改一集请点编辑本集。';
 $('editEp').onclick=()=>editEpisode(data,Math.max(0,+sel.value),commit);
 $('addEp').onclick=()=>editEpisode(data,episodes(data.source).length,commit);
 if($('restoreEp'))$('restoreEp').onclick=()=>editEpisode(data,0,commit,true);
 if(data.writerNotes&&$('aiWrite')){
  const read=document.createElement('button');read.textContent='上次复核';read.id='readWriterNotes';
  $('aiWrite').after(read);read.onclick=()=>{
   const d=document.createElement('dialog');d.className='aiDialog epDialog';
   d.innerHTML='<div class="aiRow"><h2>上次采用时的编剧记录</h2><div class="spacer"></div><button>关闭</button></div><pre style="max-height:60vh"></pre>';
   d.querySelector('pre').textContent=data.writerNotes;d.querySelector('button').onclick=()=>d.close();
   d.onclose=()=>d.remove();document.body.append(d);d.showModal()
  }
 }
 $('planEp').onclick=()=>writer(data,0,true,commit,onOutline);
 if($('aiWrite'))$('aiWrite').onclick=()=>{
  const list=episodes(data.source);
  const cursor=$('source')?.selectionStart||0;
  writer(data,+sel.value>=0?+sel.value:Math.max(0,list.findLastIndex(e=>e.start<=cursor)),false,commit,onOutline)
 };
 wireLooks(root,data.brief,save);
 return refresh
}
