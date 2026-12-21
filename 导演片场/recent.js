const records=new Map();
let opening;
function database(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const request=indexedDB.open('bailang-director-folders'+(globalThis.studioAccount?.id||''),1);
  request.onupgradeneeded=()=>request.result.createObjectStore('opened',{keyPath:'id'});
  request.onerror=()=>reject(request.error);request.onsuccess=()=>resolve(request.result)
 });
 return opening
}
async function run(method,arg){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('opened',method==='getAll'?'readonly':'readwrite');
  const store=tx.objectStore('opened'),op=method==='getAll'?store.getAll():store[method](arg);
  tx.oncomplete=()=>resolve(op.result);tx.onabort=()=>reject(tx.error)
 })
}
async function all(){
 try{
  for(const row of await run('getAll'))records.set(row.id,row)
 }catch{}
 return [...records.values()].sort((a,b)=>b.time-a.time)
}
export async function recent(){return (await all()).filter(r=>r.root&&!r.library)}
export async function oldCopies(){return (await all()).filter(r=>r.project&&!r.root)}
export async function libraries(){return (await all()).filter(r=>r.library)}
export async function rememberLibrary(root){
 for(const r of await libraries())if(await r.root.isSameEntry(root))return;
 const row={root,library:true,id:crypto.randomUUID(),time:Date.now()};
 await run('put',row);records.set(row.id,row)
}
export async function remember(link,p){
 if(!link?.root)return true;
 const list=await recent();
 let id=link?.id;
 if(!id)for(const row of list){
  if(link?.root&&row.root&&await row.root.isSameEntry(link.root).catch(()=>false)){id=row.id;break}
 }
 id??=crypto.randomUUID();
 const record={id,name:p.name,count:p.scenes.length,location:p.scenes[p.active].location,shots:p.scenes.reduce((n,s)=>n+s.shots.length,0),time:link.scanned?(list.find(r=>r.id===id)?.time||0):Date.now(),root:link.root};
 if(link)link.id=id;
 records.set(id,record);
 try{await run('put',record);return true}catch{return false}
}
export async function forget(id){
 records.delete(id);await run('delete',id).catch(()=>{})
}
