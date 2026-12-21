import {prepareAtoms} from './atoms.js';
import {logEvent,errorKind} from './diagnostics.js';
import {versionAsset} from './registry.js';
import {decode,validName} from './project.js';
import {assignFolders,safeName,createFolder,connect,saveFolder,versions,loadVersion,actors,categories,scan,importMedia,saveReference} from './drama-fs.js';
import {recent,remember,forget,libraries,rememberLibrary,oldCopies} from './recent.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(id,text,i='',style='')=>'<button type="button" id="'+id+'" class="'+style+'">'+(i?icon(i):'')+text+'</button>';
const stamp=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
const summary=p=>p.scenes.length+' 场 · '+p.scenes.reduce((n,s)=>n+s.shots.length,0)+' 镜';
const signature=p=>JSON.stringify({...p,active:0,scenes:p.scenes.map(s=>({...s,at:0,sel:''}))},
 (_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const supported=typeof window.showDirectoryPicker==='function';
const pickerHelp='当前窗口无法选择目录。请在桌面版 Edge 或 Chrome 中打开本地 HTML，或使用单文件导入和下载副本。';
const permissionHelp='目录没有读写授权。请重新选择剧目目录，或下载副本保留当前修改。';
async function permission(root){
 if(!root.requestPermission)return;
 const status=await root.requestPermission({mode:'readwrite'});
 if(status!=='granted')throw Error(permissionHelp)
}
async function pick(){
 if(!supported)throw Error(pickerHelp);
 return window.showDirectoryPicker({mode:'readwrite',id:'bailang-dramas'})
}
function issue(e){
 if(e.name==='NotAllowedError'||e.name==='SecurityError')return permissionHelp;
 if(e.name==='NotFoundError')return '目录或主文件已移动，请重新打开目录。';
 if(e.name==='QuotaExceededError')return '空间不足。请检查磁盘空间，下载副本保留当前修改。';
 if(e instanceof SyntaxError)return '文件内容不完整，无法打开剧目。';
 return e.message||'操作未完成，当前剧目已保留。'
}
export function createManager({get,replace,store,toast,cacheKey}){
 let link=null,saved='',busy=false,viewNo=0,volatile=false,restoring=true,reviewing=false,autoError="";
 const modal=$('drama'),main=$('dramaContent'),note=$('feedback');
 const warn=message=>{note.textContent=message;note.hidden=!message};
 const title=(text,sub='')=>'<h3>'+text+'</h3>'+(sub?'<p class="dramaSub">'+sub+'</p>':'');
 function page(name,content){
  viewNo++;warn('');
  for(const b of modal.querySelectorAll('nav button'))b.classList.toggle('on',b.dataset.section===name);
  main.innerHTML=content;main.scrollTop=0;
  if(!modal.open)modal.showModal()
 }
 function status(){
  const p=get();
  const dirty=saved!==signature(p);
  $('saved').textContent=link?(dirty?(reviewing?'历史预览 · 请手动保存':autoError||'待自动保存 · 每分钟'):'已存到剧目目录'):'未关联目录';
  $('saved').title=link?link.root.name+' / '+link.file:'点「保存剧目」选择保存位置';
  $('saved').classList.toggle('dirty',Boolean(link&&dirty));
  $('export').classList.toggle('dirty',Boolean(link&&dirty));
  $('export').title=$('saved').textContent+' · 保存剧目 Ctrl + S';
 }
 async function indexRoot(parent){
  let count=0,failed=0;
  for await(const root of parent.values()){
   if(root.kind!=='directory')continue;
   try{
    const data=await connect(root);
    if(!await remember({root,scanned:true},data.project))volatile=true;
    count++
   }catch(e){if(!e.message?.startsWith('请选择直接包含'))failed++}
  }
  return {count,failed}
 }
 async function register(parent){
  try{await rememberLibrary(parent)}catch{toast('无法记住总目录，请下次重新关联')}
 }
 const granted=async root=>!root.queryPermission||await root.queryPermission({mode:'readwrite'})==='granted';
 async function restore(){
  const initial=signature(get());
  try{
   const last=(await recent())[0];
   if(last?.time&&await granted(last.root)&&location.hash!=='#home'){
    const data=await connect(last.root),missing=await prepareAtoms(data.project);
    if(!busy&&!link&&initial===signature(get())&&!modal.open){
     link={root:last.root,id:last.id,file:data.file,base:data.base};saved=signature(data.project);replace(data.project);if(missing)toast(missing+" 个模型缺失 · 已保留引用并显示线框")
    }
   }
  }catch{}finally{restoring=false;status()}
  for(const r of await libraries())try{if(await granted(r.root))await indexRoot(r.root)}catch{}
 }
 const ready=restore();
 function scanDirs(refresh){
  return transaction(async()=>{
   const parent=await pick();
   const {count,failed}=await indexRoot(parent);
   if(count)await register(parent);
   await refresh();logEvent('存储','扫描目录 · '+count+' 个剧目 · '+failed+' 个异常',failed>0);
   toast(count?'已识别 '+count+' 个本地剧目'+(failed?'，另有 '+failed+' 个目录读取失败':''):'未找到剧目，请选择存放多个剧目文件夹的上一级目录')
  })
 }
 window.addEventListener('beforeunload',e=>{
  if(link&&(busy||saved!==signature(get()))){e.preventDefault();e.returnValue=true}
 });
 setInterval(async()=>{
  if(!link||busy||restoring||reviewing||saved===signature(get()))return;
  busy=true;
  try{await save(true)}
  catch(e){logEvent('存储','自动保存失败 · '+errorKind(e),true);autoError='自动保存失败 · 请手动保存';toast(autoError+' · '+issue(e))}
  finally{busy=false;status()}
 },60000);
 async function transaction(action){
  if(busy)return;
  busy=true;modal.setAttribute('aria-busy','true');$('export').disabled=true;
  warn('');
  try{await action()}
  catch(e){
   if(e.name!=='AbortError'){
    logEvent('存储','目录操作失败 · '+errorKind(e),true);if(!modal.open)home();
    warn(issue(e))
   }
  }finally{if($('saved').textContent==='正在保存…')status();busy=false;modal.removeAttribute('aria-busy');$('export').disabled=false}
 }
 const on=(id,fn)=>$(id).onclick=()=>transaction(fn);
 function download(){
  const p=get(),data=JSON.stringify(p,null,2);decode(data);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download=p.name.replace(/[\\/:*?"<>|]/g,'_')+'.bailang.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  if(modal.open)warn('已请求下载剧目副本。外部素材需随剧目目录一起保留。')
 }
 async function activate(p,binding,fromHistory=false){
  const missing=await prepareAtoms(p);
  link=binding;reviewing=fromHistory;autoError="";
  if(!fromHistory)saved=link?signature(p):'';
  if(!fromHistory)volatile=!(await remember(link,p));
  modal.close();replace(p);status();logEvent('存储',fromHistory?'预览历史版本':link?'打开本地剧目':'载入副本');
  toast(missing?missing+' 个模型缺失 · 已保留引用并显示线框':fromHistory?'已载入历史版本 · Ctrl + S 确认保存':'已打开剧目 · '+p.name)
 }
 function confirm(p,binding,history=false){
  page(history?'history':'home',title(history?'恢复历史版本':'打开剧目','「'+escape(p.name)+'」　'+summary(p))+
   '<p>'+(history?'载入后先检查画面。按 Ctrl + S 才会更新主文件，现有版本将保留。':'切换后会关闭当前剧目。')+'</p>'+
   '<div class="notice">如果当前剧目有尚未保存的修改，请先下载副本。</div><div class="actions">'+btn('backup','下载当前副本','download')+btn('backDrama','取消')+btn('accept',history?'载入版本':'确认切换','','primary')+'</div>');
  $('backup').onclick=download;$('backDrama').onclick=home;
  on('accept',()=>activate(p,binding,history))
 }
 async function openRoot(root){
  const data=await connect(root);confirm(data.project,{root,file:data.file,base:data.base})
 }
 async function save(auto=false){
  if(restoring)await ready;
  if(!link){if(!supported){download();toast('已请求下载副本 · 此窗口不支持目录直存');return}return createForm()}
  const started=performance.now(),target=link,p=get();assignFolders(p);
  $('saved').textContent='正在保存…';
  const data=structuredClone(p);
  if(auto){if(!await granted(target.root))throw Error(permissionHelp)}
  else await permission(target.root);
  const run=()=>saveFolder(target,data);
  const result=navigator.locks?await navigator.locks.request('bailang-save:'+target.file,run):await run();
  if(link!==target||get()!==p)return;
  reviewing=false;autoError='';target.base=result.base;saved=signature(result.project);p.media=result.project.media;
  volatile=!(await remember(target,p));store();status();
  logEvent('存储',(auto?'自动':'手动')+'保存成功 · v'+result.version+' · '+Math.round(performance.now()-started)+' ms');
  if(auto){toast("已自动保存 · "+target.root.name);return}
  if(modal.open)modal.close();
  toast('已保存到 '+target.root.name+' · v'+String(result.version).padStart(3,'0'))
 }
 async function home(){
  const p=get();
  page('home','<div class="nowDrama"><div><strong>'+escape(p.name)+'</strong><small>'+summary(p)+'　'+($('saved').textContent)+'</small></div>'+btn('renameButton','改名','edit')+'</div>'+
   '<div class="locationLine">'+icon('folder')+'<span>'+escape(link?link.root.name+' / '+link.file:'尚未关联剧目目录')+'</span></div>'+
   '<div class="fileActions">'+btn('newProject','新建剧目','plus','primary')+btn('openFolder','打开剧目目录','folder')+btn('saveAs','另存到新目录','save')+'</div>'+
   '<div class="slimActions">'+btn('openProject','导入单文件')+btn('downloadCopy','下载副本','download')+'</div>'+
   '<div class="recentHead">最近打开 <small>本地目录</small></div><div id="recentList"></div>');
  const token=viewNo;
  $('newProject').onclick=()=>{if($('pre').hidden)$('desk').click();modal.close('plan')};
  $('renameButton').onclick=rename;
  $('saveAs').onclick=()=>createForm();
  on('openFolder',async()=>openRoot(await pick()));
  $('downloadCopy').onclick=download;
  $('openProject').onclick=()=>{$('load').value='';$('load').click()};
  if(!supported)warn(pickerHelp);else if(volatile)warn('无法持久记录最近打开的目录。下次请重新打开目录。');
  const rows=await recent();
  const legacy=await oldCopies();
  try{const raw=localStorage.getItem(cacheKey);if(raw){const project=decode(raw);legacy.unshift({name:project.name,project})}}catch{}
  if(token!==viewNo)return;
  if(legacy.length){
   const select=document.createElement('select');select.add(new Option('找回旧暂存 · 打开后请另存到目录',''));
   legacy.forEach((r,i)=>select.add(new Option(r.name,String(i))));
   select.onchange=()=>{if(select.value)reopen(legacy[+select.value])};
   $('recentList').before(select)
  }
  if(!rows.length)$('recentList').innerHTML='<p class="dramaSub">新建或打开剧目后，可以从这里继续。</p>';
  for(const row of rows){
   const node=document.createElement('div');node.className='recentItem';
   node.innerHTML='<button class="recentGo">'+icon(row.root?'folder':'film')+'<span><b>'+escape(row.name)+'</b><small>'+escape(row.root?.name||'单文件副本')+' · '+row.count+' 场 · '+stamp(row.time)+'</small></span></button><button title="仅从最近列表移除">'+icon('close')+'</button>';
   node.firstChild.onclick=()=>reopen(row);
   node.lastChild.onclick=()=>transaction(async()=>{await forget(row.id);await home()});
   $('recentList').append(node)
  }
 }
 function rename(){
  page('home',title('修改剧目名称','只改剧目标题，已关联的目录和文件名保持原样。')+
   '<input id="rename" class="dramaInput" maxlength="28" aria-label="剧目名称"><div class="actions">'+btn('backDrama','返回')+btn('applyName','确认改名','','primary')+'</div>');
  $('rename').value=get().name;$('backDrama').onclick=home;
  $('applyName').onclick=()=>{
   const name=$('rename').value.trim();if(!validName(name))return warn('请输入有效剧目名');
   get().name=name;store();home()
  }
 }
 function createForm(){
  let parent=null;
  page('home',title('另存到新目录','将当前调度、机位与目录中的素材保存为独立剧目。')+
   '<label class="dramaLabel" for="newName">剧目名称</label><input id="newName" class="dramaInput" maxlength="28" placeholder="输入剧目名称">'+
   '<label class="dramaLabel">保存位置</label><div class="locationLine">'+icon('folder')+'<span id="chosenPath"></span>'+btn('chooseParent','选择父目录')+'</div>'+
   '<p class="dramaSub">自动新建同名文件夹，分开保存剧本、分镜、片场、资产、白模预演和历史版本。已有同名目录不会被覆盖。</p>'+
   '<div class="actions">'+btn('backDrama','返回')+btn('createOnDisk','保存并进入','save','primary')+'</div>');
  const input=$('newName');
  input.value=get().name;
  function path(){ $('chosenPath').textContent=parent?parent.name+' / '+(input.value.trim()||'剧目名称'):'选择存放剧目的上一级文件夹' }
  input.oninput=path;path();input.focus();
  if(!supported)warn(pickerHelp);
  $('backDrama').onclick=home;
  on('chooseParent',async()=>{parent=await pick();path()});
  function nextProject(){
   const name=input.value.trim();
   if(!safeName(name))throw Error('请输入 1 至 28 字的剧目名称，不含 Windows 文件名禁用字符。');
   const p=structuredClone(get());
   p.name=name;
   assignFolders(p);return p
  }
  on('createOnDisk',async()=>{
   const p=nextProject();
   if(!parent){parent=await pick();path()}
   if(link)await permission(link.root);
   const result=await createFolder(parent,p,link?.root);
   await register(parent);
   await activate(result.project,{root:result.root,file:result.file,base:result.base})
  })
 }
function needsFolder(section){
  if(link)return false;
  page(section,title('尚未关联剧目目录','已经有剧目文件夹？直接打开该目录。只有单文件时，可以先另存到新目录。')+
    '<div class="actions">'+btn('openFolder','打开剧目目录','folder')+btn('saveAs','另存到新目录','save','primary')+'</div>');
  on('openFolder',async()=>openRoot(await pick()));$('saveAs').onclick=()=>createForm();return true
 }
 async function history(){
  if(needsFolder('history'))return;
  page('history',title('历史版本','每次保存不同内容时保留一版。恢复只载入剧目数据，素材文件不会被改写。')+'<div id="pastList">正在读取…</div>');
  const root=$('pastList');await permission(link.root);
  const rows=await versions(link.root);root.textContent=rows.length?'':'尚未生成历史版本。';
  for(const v of rows){
   const row=document.createElement('div');row.className='recentItem';
   row.innerHTML='<span><b>'+escape(v.name)+'</b><small>'+stamp(v.time)+' · '+Math.ceil(v.size/1024)+' KB</small></span><button>恢复</button>';
   row.lastChild.onclick=()=>transaction(async()=>confirm(await loadVersion(link.root,v.name),link,true));
   root.append(row)
  }
 }
 async function media(){
  if(needsFolder('media'))return;
  const p=get();assignFolders(p);
  page('media',title('素材目录','把文件复制到所选分类，按相对路径记录。同名文件自动加序号。')+
    '<div class="assetTools"><select id="assetKind" aria-label="素材类别"></select><select id="assetPart" aria-label="归属"></select>'+btn('importMedia','导入素材','plus','primary')+'</div>'+
    '<div class="locationLine">'+icon('folder')+'<span id="destination"></span></div>'+
    '<div class="recentHead"><span id="assetCount">读取中…</span>'+btn('rescan','刷新目录','reset')+'</div><div id="assetList"></div>');
  const kind=$('assetKind'),part=$('assetPart');
  for(const name in categories)kind.add(new Option(name,name));
  kind.value='角色';
  const folder=()=>categories[kind.value]+(part.value?'/'+part.value:'');
  function details(){
   part.replaceChildren();
   if(['片场参考','场景'].includes(kind.value)){
    for(const s of p.scenes)part.add(new Option(s.name,s.folder));
    part.selectedIndex=p.active
   }else if(kind.value==='角色'){
    for(const actor of actors(p))part.add(new Option(actor,actor))
   }
   part.hidden=!part.length;part.onchange=()=>$('destination').textContent=folder();part.onchange()
  }
  kind.onchange=details;details();
  const list=$('assetList'),count=$('assetCount');
  async function inspect(sync){
   const files=await scan(link.root),missing=(p.media||[]).filter(name=>!files.includes(name));
   const names=[...missing,...files];count.textContent='目录中 '+files.length+' 个文件'+(missing.length?' · '+missing.length+' 个路径失效':'');
   list.replaceChildren();
   for(const path of names){
    const row=document.createElement('div');row.className='assetPath';row.textContent=path;
    if(missing.includes(path)){row.classList.add('missing');row.prepend('缺失　')}
    list.append(row)
   }
   if(!names.length)list.textContent='还没有素材。导入后会显示文件在剧目中的位置。';
   if(sync){p.media=files;store()}
  }
  $('importMedia').onclick=()=>{$('pickAssets').value='';$('pickAssets').click()};
  $('pickAssets').onchange=e=>transaction(async()=>{
   const files=Array.from(e.target.files);if(!files.length)return;
   const paths=await importMedia(link.root,folder(),files);await inspect(true);
   warn('已复制 '+paths.length+' 个文件。按 Ctrl + S 将素材索引写入剧目。')
  });
  on('rescan',()=>inspect(true));
  await permission(link.root);await inspect(false)
 }
 for(const b of modal.querySelectorAll('nav button'))b.onclick=()=>transaction(({home,media,history})[b.dataset.section]);
 $('closeDrama').onclick=()=>{if(!busy)modal.close()};
 modal.oncancel=e=>{if(busy)e.preventDefault()};
 $('project').onclick=()=>transaction(async()=>{await ready;await home()});
 $('export').onclick=()=>transaction(save);
 $('load').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{confirm(decode(await file.text()),null)}
  catch{page('home',title('无法打开剧目','请选择有效的 .bailang.json 文件。原剧目已保留。')+btn('backDrama','返回'));$('backDrama').onclick=home}
 };
 function shortcut(e){
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){
   e.preventDefault();
   if(!busy&&!e.repeat&&(!modal.open||$('assetList')||$('recentList'))){document.activeElement?.blur();$('export').click()}
   return true
  }
  return modal.open||busy
 }
 function reopen(row){
  return transaction(async()=>{
   if(row.root){await permission(row.root);await openRoot(row.root)}
   else confirm(decode(JSON.stringify(row.project)),null)
  })
 }
 async function start(p){
  if(busy)return;
  busy=true;
  try{
   assignFolders(p);decode(JSON.stringify(p));
   if(link&&saved!==signature(get())&&!window.confirm('当前剧目还有未保存的修改，确定放弃修改并创建新剧目？'))return false;
   const parent=await pick(),result=await createFolder(parent,p);
   await register(parent);
   await activate(result.project,{root:result.root,file:result.file,base:result.base});
   return true
  }catch(e){if(e.name!=='AbortError'){logEvent('存储','创建失败 · '+errorKind(e),true);throw Error(issue(e))}}
  finally{busy=false}
 }
 function savePlate(scene,file,source){
  return transaction(async()=>{
   if(restoring)await ready;
   if(needsFolder('media'))return;
   const p=get();assignFolders(p);
   const folder=categories['场景']+(p.scenes.includes(scene)?'/'+scene.folder:'');
   await permission(link.root);
   const [path]=await importMedia(link.root,folder,[file]);
   let failed=false;
   if(source)try{await saveReference(link.root,path,source)}catch{failed=true}
   if(scene.site)versionAsset(p,scene.site,path,file.name,source);
   p.media=[...new Set([...(p.media||[]),path])];store();
   if(failed){toast('图片已写入，来源记录保存失败 · '+path);return}
   toast('已写入 '+path+' · Ctrl + S 保存素材索引')
  })
 }
 async function reference(path){
  if(restoring)await ready;
  if(!link||!path||!path.startsWith('04_资产/')||!get().media?.includes(path))return;
  const parts=path.split('/'),name=parts.pop();let dir=link.root;
  for(const k of parts)dir=await dir.getDirectoryHandle(k);
  return (await dir.getFileHandle(name)).getFile()
 }
 function keepAsset(asset,file,title,done){
  return transaction(async()=>{
   if(restoring)await ready;
   if(needsFolder('media'))return;
   const p=get();
   const folder=categories[{people:'角色',props:'道具',place:'场景'}[asset.kind]];
   const label=safeName(asset.name)?asset.name:asset.uid;
   await permission(link.root);
   const [path]=await importMedia(link.root,folder+'/'+label,[file]);
   versionAsset(p,asset.uid,path,title||file.name);
   p.media=[...new Set([...(p.media||[]),path])];store();done();toast('参考图已入库，请保存剧目')
  })
 }
 return {scanDirs,openSnapshot:p=>activate(p,null),status,shortcut,ready,download,start,reopen,supported,savePlate,reference,keepAsset,currentId:()=>link?.id,
  openDirectory:()=>transaction(async()=>openRoot(await pick()))}
}
