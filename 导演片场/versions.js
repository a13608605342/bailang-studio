import {visual} from './format.js';
import {referenceImage,advise} from './models.js';
import {esc} from './desk.js';
const $=id=>document.getElementById(id);
export function assetVersions(parent,asset,manager,save,render,toast,story={}){
 if(!asset)return;
 const box=document.createElement('div');box.className='versions';parent.prepend(box);
 const type=asset.kind==='people'?'角色':asset.kind==='place'?'场景':'道具';
 const prefix=asset.kind==='people'?'白底角色设定图，左侧面部近照，右侧同一造型正面、侧面和背面全身三视图。':'白底单个道具展示，细节清晰。';
 const list=asset.versions;
 box.innerHTML=`<div class="inlineHead"><h2>${type}参考图</h2><div class="spacer"></div><small>${list.length} 版</small></div>
 <img alt="资产预览" id="revisionPreview" hidden>
 <p class="muted" id="assetInfo"></p>
 ${list.length?'<div class="preLine"><select id="versionSelect" aria-label="选择版本"></select><button id="approveVersion">定版</button></div>':''}
 <div class="preLine"><button id="uploadRef">导入参考图</button><input hidden type="file" id="refInput" accept="image/png,image/jpeg,image/webp">${asset.kind!=='place'?'<button id="generateRef">生成参考图</button>':''}</div>
 ${asset.kind!=='place'?'<details><summary>造型与状态描述</summary><textarea id="describeRef" maxlength="2000"></textarea><button id="suggestArt">生成提示词</button></details>':''}`;
 const keep=file=>manager.keepAsset(asset,file,file.name,render);
 $('uploadRef').onclick=()=>$('refInput').click();
 $('refInput').onchange=e=>{
  const file=e.target.files[0];if(!file)return;
  if(!/image\/(png|webp|jpeg)$/.test(file.type))return toast('请选择 PNG、JPEG 或 WebP 图片');
  keep(file)
 };
 if($('generateRef')){
  const desc=$('describeRef');const details=story.parts?.flatMap(p=>p.info?.assets||[]).filter(a=>a.type===asset.kind&&a.name===asset.name).map(a=>a.detail)||[];
  desc.value=asset.name+'。'+prefix+(details[0]||'');
  $('suggestArt').onclick=()=>advise('art',type+'　'+desc.value+'\n'+visual(story.brief),{},text=>{desc.value=text;desc.closest('details').open=true});
  $('generateRef').onclick=()=>referenceImage(null,asset.name.replace(/[\\/:*?"<>|]/g,'_')+'_参考.png',keep,desc.value,story.brief)
 }
 const info=$('assetInfo');
 if(!list.length){info.textContent='待补充 · '+asset.name;return}
 const select=$('versionSelect'),approve=$('approveVersion'),picture=$('revisionPreview');
 function display(id){
  select.replaceChildren(...list.map((v,i)=>new Option((v.uid===asset.selected?'✓ ':'')+'V'+(i+1)+' '+v.title,v.uid)));
  select.value=id;preview()
 }
 async function preview(){
  const v=list.find(v=>v.uid===select.value);picture.hidden=true;
  approve.disabled=v.uid===asset.selected;approve.textContent=approve.disabled?'已定版':'定版';
  info.textContent=v.path;
  try{
   const file=await manager.reference(v.path);
   if(!file)throw Error();
   if(!picture.isConnected||v.uid!==select.value)return;
   const url=URL.createObjectURL(file);picture.src=url;
   try{await picture.decode();if(v.uid===select.value)picture.hidden=false}finally{URL.revokeObjectURL(url)}
  }catch{if(v.uid===select.value)info.textContent=v.path+' · 请检查目录授权和文件是否存在'}
 }
 select.onchange=preview;
 approve.onclick=()=>{asset.selected=select.value;save();display(asset.selected);toast('已设为当前定版，旧版本已保留')};
 display(asset.selected||list.at(-1).uid)
}
