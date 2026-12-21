import {locationOf} from './catalog.js';
import {wireLooks,buttons} from './looks.js';
import {identify} from './cuts.js';
import {readScript} from './script-file.js';
import covers from './covers.json' with {type:'json'};
import {createProject,createScene} from './project.js';
import {safeName} from './drama-fs.js';
import {recent} from './recent.js';
import {breakdown} from './script-data.js';
import {icon} from './icons.js';

const $=id=>document.getElementById(id);
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const settings=[
 ['genre','题材','未指定','校园','都市','爱情','家庭','悬疑','喜剧','奇幻','历史'],
 ['format','类型','真人短剧','动画短剧','短片','广告','其他']
];
export function choices(data){
 return '<div class="choices">'+settings.map(([k,title,...values])=>`<label>${title}<select data-brief="${k}">${values.map(v=>`<option${data[k]===v?' selected':''}>${v}</option>`).join('')}</select></label>`).join('')+'<label>风格'+buttons.split('</button>')[0]+'</button></label><label>画幅'+buttons.split('</button>')[1]+'</button></label></div>'
}
export function notes(data,outline){
 const fields=outline?[['outline','分集大纲','每集一段，记录本集的冲突、转折与结尾。']]:
  [['idea','一句话故事','谁想做什么？遇到了什么阻碍？'],['audience','目标受众','希望谁来看？'],['hook','核心看点','故事里最吸引人的部分'],['synopsis','故事梗概','人物关系、故事走向与结局…']];
 return `<div class="paper brief scroll"><h2>${outline?'分集大纲':'故事设定'}</h2>${outline?'':choices(data)}
 ${fields.map(([k,title,ph])=>`<label>${title}<textarea maxlength="${k==='outline'?100000:12000}" data-brief="${k}" placeholder="${ph}">${esc(data[k])}</textarea></label>`).join('')}</div>`
}
export function wizard(root,manager){
 const dialog=document.createElement('dialog');
 dialog.id='wizard';root.append(dialog);
 let name='',path='',script='',idea='',brief={style:'无风格',ratio:'16:9'},busy=false;
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 dialog.onclose=()=>dialog.remove();
 function draw(second=false){
  const imported=path==='text';
  dialog.innerHTML=`<div class="wizardHead"><h2>新建剧目</h2><div class="spacer"></div><button id="dismiss" aria-label="关闭">${icon('close')}</button></div>
   <div class="wizardBody"><div class="steps"><b>1</b>选择起点<i></i><b class="${second?'':'later'}">2</b>${second?esc(name):'填写内容'}</div>
   ${!second?`<label>剧目名称<input id="dramaName" maxlength="28" placeholder="给这部剧取个名字" value="${esc(name)}"></label>
    <div class="paths">${[['text','edit','我有剧本','粘贴正文或导入文本，按场次拆解。','导入剧本'],['idea','letter','从创意开始','写下一句话和故事设定，再展开大纲。','记录创意']].map(([key,ico,title,hint,cta])=>`<button data-start="${key}" class="${path===key?'chosen':''}">${icon(ico)}<strong>${title}</strong><span>${hint}</span><b>${cta} →</b></button>`).join('')}</div>`:
   `<div class="inlineHead"><strong>${imported?'剧本正文':'一句话故事'}</strong><div class="spacer"></div>${imported?'<button id="chooseText">'+icon('folder')+'导入文本</button><input type="file" hidden id="scriptFile" accept=".docx,.txt,.md,.fountain">':''}</div>
    <textarea id="startingText" maxlength="${imported?300000:12000}" placeholder="${imported?'粘贴剧本，或导入 Word (.docx) / TXT / MD / Fountain':'写下人物、目标和阻碍。创意将保存到故事设定。'}">${esc(imported?script:idea)}</textarea>
    ${choices(brief)}<small>选择保存位置后，将创建同名剧目文件夹。布景可稍后在剧本中关联。</small>`}
    <div id="wizardError" role="alert"></div></div>
   <div class="wizardFoot">${second?'<button id="previous">上一步</button>':''}<div class="spacer"></div>
    <button class="primary" id="nextStep">${second?'选择目录并创建':'下一步'} ${icon('right')}</button></div>`;
  const warn=t=>$('wizardError').textContent=t;
  $('dismiss').onclick=()=>dialog.close();
  if(!second){
   $('dramaName').oninput=e=>{name=e.target.value;warn('')};
   for(const b of dialog.querySelectorAll('[data-start]'))b.onclick=()=>{
    path=b.dataset.start;
    for(const el of dialog.querySelectorAll('[data-start]'))el.classList.toggle('chosen',el===b);
    if(name.trim())$('nextStep').click();else $('dramaName').focus()
   };
   $('nextStep').onclick=()=>{
    name=name.trim();
    if(!safeName(name))return warn('请输入 1 至 28 字的有效剧目名称。');
    if(!path)return warn('请选择从剧本或创意开始。');
    draw(true)
   };
   return
  }
  const text=$('startingText');
  for(const el of dialog.querySelectorAll('[data-brief]')){
   const change=()=>brief[el.dataset.brief]=el.value;el.onchange=change;change()
  }
  wireLooks(dialog,brief,()=>{});
  text.oninput=()=>{if(imported)script=text.value;else idea=text.value;warn('')};
  if(imported){
   $('chooseText').onclick=()=>$('scriptFile').click();
   $('scriptFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
     const raw=await readScript(f);
     if(!text.isConnected)return;
     if(text.value.trim()&&!confirm('用所选文件替换本次输入的正文？'))return;
     text.value=raw;text.oninput()
    }catch(err){warn(err.message)}finally{e.target.value=''}
   }
  }
  $('previous').onclick=()=>draw();
  async function finish(){
   if(busy)return;
   if(!text.value.trim())return warn(imported?'请先输入或导入剧本。':'请先写下一句话故事。');

   const p=createProject(name),scene=createScene(locationOf('neutral')),source=imported?script:'';
   p.scenes=[scene];scene.shots.length=1;scene.at=0;
   p.version=9;p.story={brief:{...brief,idea:imported?'':idea},source,parsed:source,parts:source?breakdown(source):[]};
   identify(p);busy=true;dialog.inert=true;
   try{if(await manager.start(p))dialog.close()}
   catch(e){warn(e.message)}
   finally{busy=false;dialog.inert=false}
  }
  $('nextStep').onclick=()=>finish();
  if(!manager.supported){$('nextStep').disabled=true;warn('请在支持目录读写的 Chrome 或 Edge 中创建剧目。')}
 }
 draw();dialog.showModal();$('dramaName').focus()
}
export async function desk(root,p,manager,go){
 const current=p.scenes[p.active];
 root.innerHTML=`<div class="libraryHome scroll">
  <section class="welcome"><div class="intro"><div class="kicker">百浪　 /　 导演工作台</div>
  <h1>从剧本到片场</h1><p>写下故事，搭好场景，再逐镜推敲。</p>
  <div class="homeActions"><button id="begin">${icon('plus')}新建剧目</button><button id="scanDirs">关联剧目总目录</button><button id="openDir">${icon('folder')}打开单个剧目</button><button id="openJson">导入单文件</button></div></div>
  <div class="reel" aria-hidden="true">${[1,3,5].map(i=>`<img src="${covers[i].frame}" alt="">`).join('')}</div></section>
  <div class="libraryBar"><h2>我的剧目</h2><span id="dramaCount"></span><div class="spacer"></div>
  <select id="filterDrama" aria-label="来源"><option value="">全部来源</option><option value="current">当前剧目</option><option value="dir">本地目录</option></select>
  <input id="findDrama" type="search" placeholder="搜索剧目名称" aria-label="搜索剧目名称"></div>
  <div id="dramaGrid"></div></div>`;
 $('begin').onclick=()=>wizard(root,manager);
 $('openDir').onclick=manager.openDirectory;
 $('openJson').onclick=()=>{$('load').value='';$('load').click()};
 const grid=$('dramaGrid'),query=$('findDrama'),filter=$('filterDrama');
 const now={name:p.name,kind:'current',folder:!!manager.currentId(),location:current.location,count:p.scenes.length,shots:p.scenes.reduce((a,s)=>a+s.shots.length,0)};
 let rows=now.folder?[now]:[];
 $('scanDirs').onclick=()=>manager.scanDirs(refresh);
 function show(){
  const shown=rows.filter(r=>(!filter.value||r.kind===filter.value||filter.value==='dir'&&r.folder)&&r.name.toLowerCase().includes(query.value.trim().toLowerCase()));
  $('dramaCount').textContent=shown.length;
  grid.innerHTML=shown.map((r,i)=>`<button class="poster" data-drama="${i}" ${r===now?'id="continueDrama"':''}>
   <div class="posterImg">${covers[r.location]?`<img alt="" src="${covers[r.location].frame}">`:icon('film')}<span>${r===now?'当前剧目':'本地目录'}</span></div>
   <div class="posterText"><strong>${esc(r.name)}</strong><small>${r.count} 个片场${r.shots?'　·　'+r.shots+' 镜':''}${r.time?'　·　'+new Date(r.time).toLocaleDateString('zh-CN'):''}</small>${icon('right')}</div></button>`).join('')||'<p class="tip">没有匹配的剧目。可关联存放多个剧目的上一级目录。</p>';
  for(const b of grid.querySelectorAll('button'))b.onclick=()=>{const r=shown[+b.dataset.drama];if(r===now)go('script');else manager.reopen(r)}
 }
 query.oninput=filter.onchange=show;show();
 async function refresh(){
  const list=await recent();if(!grid.isConnected)return;
  rows=now.folder?[now]:[];
  rows.push(...list.filter(r=>r.id!==manager.currentId()).map(r=>({...r,kind:'dir'})));show()
 }
 await manager.ready;await refresh()
}
