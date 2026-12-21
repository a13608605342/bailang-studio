(()=>{
const owner=window.studioAccount;
const prefix='space.'+owner.id+'.';
window.studioStore=Object.fromEntries(['getItem','setItem','removeItem'].map(k=>[k,(key,...v)=>localStorage[k](prefix+key,...v)]));
let active=null;
function bind(value){active=value}
async function api(path,data){
 const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{'X-Workspace':owner.id,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 const v=await r.json();if(!r.ok)throw Error(v.error);return v
}
window.studioSpace={detach(){bind(null)},connect({snapshot,load}){
 const button=document.createElement('button');button.id='openSpace';button.textContent='我的空间';button.title=owner.name+' · 本地模拟服务';
 document.querySelector('#modelSettings').before(button);
 const css=document.createElement('style');css.textContent='#openSpace{color:#ffd26b;white-space:nowrap}#mySpace{width:min(600px,90vw);padding:24px;border-radius:16px;background:#1c1f25;border:1px solid #42454f;color:#f5f6f8;color-scheme:dark;max-height:85vh;overflow:auto;font-size:14px}#mySpace::backdrop{background:#07090cb0}#mySpace section{display:flex;align-items:center;gap:10px;margin:12px 0}#mySpace h2,#mySpace strong{margin:0 auto 0 0}#mySpace strong{overflow-wrap:anywhere}#mySpace button,#mySpace select{background:#2c3039;padding:6px 12px;height:34px;color:#f7f7fa;border-radius:7px;cursor:pointer}#mySpace .gold{background:#ffd26b;color:#232019}#mySpace article{border-top:1px solid #383d48;padding:4px 0}#mySpace small{color:#aeb6c6;display:block;font-weight:400;margin-top:4px}#mySpace p{line-height:1.7;color:#acb5c3}#mySpace output{display:block;margin:14px 0;color:#ffd26b}';document.head.append(css);
 const d=document.createElement('dialog');d.id='mySpace';document.body.append(d);
 d.innerHTML='<section><h2>我的空间</h2><span></span><button id="leaveSpace">退出账号</button><button id="closeSpace">×</button></section><small id="serviceState"></small><p>保存当前剧目的剧本、分镜和片场数据。外部素材文件仍保留在原目录，模型密钥仅在此浏览器使用。</p><section><button id="syncSpace" class="gold">保存到空间</button><button id="copySpace">另存副本</button></section><output role="status"></output><div id="spaceRows"></div>';
 const $=s=>d.querySelector(s),notice=$('output');$('span').textContent=owner.name;
 const gallery=document.createElement('section');gallery.style.cssText='overflow-x:auto;padding-bottom:6px';d.append(gallery);
 async function thumbnails(info){
  gallery.replaceChildren();
  const result=await fetch('/oss/models/manifest.json',{headers:{'X-Workspace':owner.id}});
  if(!result.ok)return;
  const m=await result.json();
  if(!m.assets?.length)return;
  $('#serviceState').textContent='本机服务 · '+info.templates+' 个场景模板 · 模拟 OSS · '+m.assets.length+' 个模型';
  for(const a of m.assets.slice(0,12)){
   const link=document.createElement('a'),img=document.createElement('img');
   link.style.cssText='width:102px;flex:none;color:#cad0db;text-align:center;text-decoration:none;font-size:12px';
   img.style.cssText='display:block;background:#2c3039;border-radius:9px;width:100%;height:78px;object-fit:contain;margin-bottom:6px';
   img.src=m.base+a.thumb;img.alt=a.name;link.href=m.base+a.model;link.download=a.id+'.glb';link.title='下载 GLB';
   link.append(img,document.createTextNode(a.name));gallery.append(link)
  }
 }
 let busy=false;
 async function task(fn){if(busy)return;busy=true;notice.textContent='正在连接…';try{await fn()}catch(e){notice.textContent=e.message}finally{busy=false}}
 async function list(){
  const rows=await api('projects'),info=await api('health');
  $('#serviceState').textContent='本机服务 · '+info.templates+' 个场景模板 · '+(info.modelsReady?'模型清单已挂载':'等待模型库发布');
  if(info.modelsReady)thumbnails(info).catch(()=>gallery.replaceChildren());
  $('#spaceRows').replaceChildren();$('#copySpace').hidden=!active;
  $('#syncSpace').textContent=active?'更新至新版本':'保存到空间';
  for(const r of rows){
   const row=document.createElement('article');row.innerHTML='<section><strong></strong><select aria-label="剧目版本"></select><button>打开</button></section>';
   row.querySelector('strong').textContent=(r.id===active?.id?'当前 · ':'')+r.name;
   const date=document.createElement('small');date.textContent=new Date(r.updated).toLocaleString('zh-CN');row.querySelector('strong').append(date);
   const select=row.querySelector('select');for(let n=r.rev;n>0;n--)select.add(new Option('v'+n,n));
   row.querySelector('button').onclick=()=>{if(!confirm('打开版本会关闭当前剧目，请确认已保存当前内容。'))return;
    task(async()=>{const v=await api('projects/'+r.id+'/'+select.value);await load(v.project);bind({id:r.id,rev:r.rev});d.close()})};
   $('#spaceRows').append(row)
  }
  notice.textContent=rows.length?'共 '+rows.length+' 部剧目':'空间里还没有剧目。'
 }
 function push(copy){task(async()=>{
  const target=copy?null:active;
  const result=await api('projects'+(target?'/'+target.id:''),{baseRev:target?.rev||0,project:snapshot()});
  bind({id:result.id,rev:result.rev});await list();notice.textContent='已保存 · '+result.name+' · v'+result.rev
 })}
 $('#syncSpace').onclick=()=>push(false);$('#copySpace').onclick=()=>push(true);
 $('#leaveSpace').onclick=()=>task(async()=>{await api('logout',{});bind(null);location.reload()});
 $('#closeSpace').onclick=()=>d.close();
 button.onclick=()=>{d.showModal();task(list)};
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}}
})();
