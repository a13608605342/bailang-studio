import {decode,validName} from './project.js';
export const suffix='.bailang.json',historyDir='99_历史版本';
export const categories={
 '剧本原稿':'01_剧本/原稿','剧本修订':'01_剧本/修订稿','分镜':'02_分镜','片场参考':'03_片场','角色':'04_资产/角色','场景':'04_资产/场景','道具':'04_资产/道具','其他素材':'04_资产/其他','审片':'07_白模预演/审片','交付':'07_白模预演/交付'
};
// Read legacy media without recreating discontinued module directories.
const roots=[...new Set(Object.values(categories).map(p=>p.split('/')[0])),'05_故事板','06_声音'];
const pad=n=>String(n).padStart(2,'0');
const reserved=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
export function safeName(name){
 return validName(name)&&name===name.trim()&&!/[\\/:*?|.]$|[\\/:*?|]/.test(name)&&!reserved.test(name)
}
function segment(name){
 if(!name||name==='.'||name==='..'||/[\\/:*?"<>|\x00-\x1f]|[. ]$/.test(name)||reserved.test(name))throw Error('文件名中包含不支持的字符');
 return name
}
function clean(s){const t=s.replace(/[\\/:*?|]/g,'_').trim().replace(/[. ]+$/,'');return !t||reserved.test(t)?'_'+t:t}
export function actors(p){
 return [...new Set(p.scenes.flatMap(s=>Object.values(s.items).filter(o=>o.kind==='a'||o.kind==='b').map(o=>clean(o.name))))]
}
export function assignFolders(p){
 const used=new Set(p.scenes.filter(s=>s.folder).map(s=>s.folder.toLowerCase()));
 p.scenes.forEach((s,i)=>{
  if(s.folder)return;
  const base='S'+pad(i+1)+'_'+clean(s.name);
  let path=base,j=2;
  while(used.has(path.toLowerCase()))path=base+'_'+j++;
  s.folder=path;used.add(path.toLowerCase())
 })
}
export function folders(p){
 assignFolders(p);
 const dirs=new Set([...Object.values(categories),historyDir]);
 for(const name of actors(p))dirs.add(categories['角色']+'/'+name);
 for(const s of p.scenes)for(const kind of ['片场参考','场景'])dirs.add(categories[kind]+'/'+s.folder);
 return [...dirs]
}
async function subdir(root,path,create=false){
 if(path)for(const part of path.split('/'))root=await root.getDirectoryHandle(segment(part),{create});
 return root
}
async function exists(dir,name){
 try{await dir.getFileHandle(segment(name));return true}
 catch(e){if(e.name==='NotFoundError')return false;if(e.name==='TypeMismatchError')return true;throw e}
}
async function read(dir,file){
 return (await (await dir.getFileHandle(segment(file))).getFile()).text()
}
async function write(dir,name,content,replace=false){
 if(!replace&&await exists(dir,name))throw Error('已存在同名文件，未覆盖。');
 const file=await dir.getFileHandle(segment(name),{create:!replace}),out=await file.createWritable();
 try{
  await out.write(content);await out.close()
 }catch(e){await out.abort().catch(()=>{});throw e}
}
export async function fingerprint(text){
 const value=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(value),v=>v.toString(16).padStart(2,'0')).join('')
}
export async function connect(root){
 const files=[];
 for await(const f of root.values())if(f.kind==='file'&&f.name.endsWith(suffix))files.push(f.name);
 const file=files.includes(root.name+suffix)?root.name+suffix:files.length===1?files[0]:null;
 if(!file)throw Error(files.length?'目录中有多个剧目文件，请让主文件和目录同名。':'请选择直接包含 .bailang.json 文件的剧目目录。');
 const raw=await read(root,file),project=decode(raw);
 assignFolders(project);
 return {root,file,base:await fingerprint(raw),project}
}
export async function versions(root){
 let dir;
 try{dir=await subdir(root,historyDir)}catch(e){if(e.name==='NotFoundError')return [];throw e}
 const list=[];
 for await(const f of dir.values()){
  if(f.kind!=='file'||!f.name.endsWith(suffix))continue;
  const info=await f.getFile();
  list.push({name:f.name,number:Number(/_v(\d+)(?:_|\.)/i.exec(f.name)?.[1]||0),time:info.lastModified,size:info.size})
 }
 return list.sort((a,b)=>b.number-a.number||b.time-a.time)
}
export async function loadVersion(root,name){
 const p=decode(await read(await subdir(root,historyDir),name));assignFolders(p);return p
}
async function snapshot(root,stem,raw,list){
 const dir=await subdir(root,historyDir,true);
 if(list.length&&await read(dir,list[0].name)===raw)return list[0];
 const now=new Date(),number=(list[0]?.number||0)+1;
 const tag=now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())+'_'+pad(now.getHours())+pad(now.getMinutes())+pad(now.getSeconds());
 const name=stem+'_v'+String(number).padStart(3,'0')+'_'+tag+suffix;
 await write(dir,name,raw);
 if(await read(dir,name)!==raw)throw Error('版本备份校验失败，主文件保持原样。');
 const entry={name,number};list.unshift(entry);return entry
}
export async function scan(root){
 const list=[];
 async function visit(d,rel){
  for await(const f of d.values()){
   const path=rel+'/'+f.name;
   if(f.kind==='directory'){await visit(f,path);continue}
   if(f.name.startsWith('.')||f.name.endsWith(suffix)||f.name.endsWith('.png.bailang-source.json')||/^(desktop\.ini|thumbs\.db)$/i.test(f.name))continue;
   list.push(path)
  }
 }
 for(const title of roots){
  try{await visit(await subdir(root,title),title)}
  catch(e){if(e.name!=='NotFoundError')throw e}
 }
 return list.sort()
}
async function copyStructure(root,p){
 const cache=new Map([['',root]]);
 for(const path of folders(p)){
  let dir=root,rel='';
  for(const part of path.split('/')){
   rel+='/'+part;
   if(!cache.has(rel))cache.set(rel,await dir.getDirectoryHandle(segment(part),{create:true}));
   dir=cache.get(rel)
  }
 }
}
function conflict(){return Error('磁盘中的剧目已被修改。未覆盖，请先下载当前副本，再重新打开剧目目录。')}
export async function saveFolder(binding,project,creating=false){
 const {root,file,base}=binding;
 const previous=creating?null:await read(root,file);
 if(!creating&&await fingerprint(previous)!==base)throw conflict();
 const p=decode(JSON.stringify(project));
 assignFolders(p);
 await copyStructure(root,p);
 p.media=await scan(root);
 const data=JSON.stringify(p,null,2);decode(data);
 const list=await versions(root),stem=file.slice(0,-suffix.length);
 if(previous!==null)await snapshot(root,stem,previous,list);
 const entry=await snapshot(root,stem,data,list);
 if(previous!==data){
  if(!creating&&previous!==await read(root,file))throw conflict();
  await write(root,file,data,!creating)
 }
 if(await read(root,file)!==data)throw Error('保存后校验失败，请检查历史版本。');
 return {base:await fingerprint(data),project:p,version:entry.number}
}
export async function createFolder(parent,project,source=null){
 if(!safeName(project.name))throw Error('请输入可用作 Windows 文件夹名的剧目名称。');
 const name=project.name;
 if(await exists(parent,name))throw Error('已存在同名目录或文件。请选择其他名称，或从「打开目录」进入已有剧目。');
 if(project.media?.length&&!source)throw Error('此文件引用了素材，请打开原剧目目录后再另存，避免遗漏素材。');
 const media=source?await scan(source):[];
 if(source){
  const inside=await source.resolve(parent);
  if(inside)throw Error('请选择原剧目以外的父目录。')
 }
 const root=await subdir(parent,name,true),file=name+suffix;
 for await(const f of root.values())throw Error('目录已被使用，请换一个名称。');
 for(const path of media){
  const parts=path.split('/'),filename=parts.pop(),folder=parts.join('/');
  const data=await (await (await subdir(source,folder)).getFileHandle(segment(filename))).getFile();
  await write(await subdir(root,folder,true),filename,data)
 }
 const info=['# '+name,'','在百浪导演片场的「剧目管理」中打开本目录。Ctrl + S 更新 '+file+' 并保留历史版本。','','01 剧本 · 02 分镜 · 03 片场 · 04 资产 · 07 白模预演 · 99 历史版本','','请整体移动或备份剧目目录。素材按相对路径索引，历史版本只保存剧目数据，不包含素材副本。'];
 await write(root,'00_剧目说明.md',info.join('\r\n'));
 return {root,file,...await saveFolder({root,file},project,true)}
}
export async function saveReference(root,path,source){
 const index=path.lastIndexOf('/'),dest=await subdir(root,path.slice(0,index));
 const name=path.slice(index+1);
 await write(dest,name+'.bailang-source.json',JSON.stringify({file:name,...source},null,2))
}
export async function importMedia(root,folder,files){
 if(!Object.values(categories).some(p=>folder===p||folder.startsWith(p+'/')))throw Error('请选择素材分类');
 const dest=await subdir(root,folder,true),paths=[];
 for(const file of files){
  segment(file.name);
  const dot=file.name.lastIndexOf('.'),stem=dot>0?file.name.slice(0,dot):file.name,ext=dot>0?file.name.slice(dot):'';
  let name=file.name,n=2;
  while(await exists(dest,name)||name.endsWith('.png')&&await exists(dest,name+'.bailang-source.json'))name=stem+'_'+(n++)+ext;
  await write(dest,name,file);
  paths.push(folder+'/'+name)
 }
 return paths
}
