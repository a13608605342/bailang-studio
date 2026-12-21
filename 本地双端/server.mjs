import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID as id,randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {decode} from '../导演片场/project.js';
import {catalog} from '../导演片场/catalog.js';
const root=import.meta.dirname,base=path.resolve(root,'..'),data=path.resolve(process.env.BAILANG_DATA||path.join(root,'data'));
const web=Number(process.env.WEB_PORT||3190),api=Number(process.env.API_PORT||3191),host='127.0.0.1',origin='http://'+host+':'+web;
const bucket=path.join(data,'objects'),models=path.join(bucket,'models');
fs.mkdirSync(models,{recursive:true});
const db=new DatabaseSync(path.join(data,'accounts.sqlite'));
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT UNIQUE,salt TEXT,pw TEXT); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner TEXT,expires INTEGER); CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,owner TEXT,name TEXT,rev INTEGER,updated INTEGER); CREATE TABLE IF NOT EXISTS revisions(project TEXT,rev INTEGER,hash TEXT,PRIMARY KEY(project,rev));');
const q=s=>db.prepare(s),hash=s=>createHash('sha256').update(s).digest('hex'),cookieName='bl'+web;
function check(test,status=400,message='请求格式错误'){if(!test)throw Object.assign(Error(message),{status})}
function send(res,x,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(x))}
async function read(req){
 const chunks=[];let n=0;for await(const c of req){n+=c.length;check(n<=5*1024*1024,413,'快照超过 5 MB');chunks.push(c)}
 try{return JSON.parse(Buffer.concat(chunks).toString())}catch{check(false)}
}
const mime={'.glb':'model/gltf-binary','.json':'application/json','.mp4':'video/mp4','.png':'image/png','.webp':'image/webp','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'};
function stream(req,res,file){
 check(fs.existsSync(file)&&fs.statSync(file).isFile(),404,'资源不存在');
 const size=fs.statSync(file).size,headers={'Content-Type':mime[path.extname(file)],'Accept-Ranges':'bytes'};
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 let start=0,end=size-1;
 if(range){start=+range[1];end=Math.min(end,range[2]?+range[2]:end);check(start<=end,416);headers['Content-Range']='bytes '+start+'-'+end+'/'+size}
 res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
 if(!size||req.method==='HEAD')return res.end();
 const reader=fs.createReadStream(file,{start,end});reader.on('error',()=>res.destroy());res.on('close',()=>reader.destroy());reader.pipe(res)
}
function user(req){
 const token=hash(req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'');
 return {token,u:q('SELECT id,name FROM users JOIN sessions ON users.id=sessions.owner WHERE token=? AND expires>?').get(token,Date.now())}
}
const slots=new Set();
async function backend(req,res,p){
 const post=req.method==='POST';
 if(post)check(req.headers.origin===origin&&req.headers['content-type']?.startsWith('application/json'),403,'请使用工作台入口');
 if(p==='/api/health')return send(res,{ok:true,templates:catalog.length,storage:'local',modelsReady:fs.existsSync(path.join(models,'manifest.json'))});
 if(post&&['/api/register','/api/login'].includes(p)){
  const body=await read(req),name=String(body.name||'').trim().normalize('NFKC').toLowerCase(),pw=body.password;
  check(/^[\p{L}\p{N}_.-]{2,32}$/u.test(name)&&typeof pw==='string'&&pw.length>=8&&pw.length<=128,400,'用户名 2–32 位，密码 8–128 位');
  check(slots.size<5,429,'请稍后重试');slots.add(req);
  try{
   let u=q('SELECT * FROM users WHERE name=?').get(name);
   const salt=u?.salt||randomBytes(16).toString('hex'),key=await promisify(scrypt)(pw,salt,64);
   if(p==='/api/register'){
    u={id:id(),name};check(q('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(u.id,name,salt,key.toString('hex')).changes,409,'该账号已存在')
   }else check(u&&timingSafeEqual(Buffer.from(u.pw,'hex'),key),401,'账号或密码不正确');
   const token=randomBytes(32).toString('hex');q('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),user(req).token);
   q('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),u.id,Date.now()+604800000);
   res.setHeader('Set-Cookie',cookieName+'='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800');
   return send(res,{name})
  }finally{slots.delete(req)}
 }
 const {token,u}=user(req);check(u,401,'请重新登录');
 if(req.headers['x-workspace'])check(req.headers['x-workspace']===u.id,401,'账号已切换，请刷新');
 if(p==='/api/logout'&&post){q('DELETE FROM sessions WHERE token=?').run(token);res.setHeader('Set-Cookie',cookieName+'=; Path=/; Max-Age=0');return send(res,{ok:true})}
 if(p==='/api/me')return send(res,u);
 if(p==='/api/templates')return send(res,catalog.map(({key,name,w,d,shell,family,parts})=>({key,name,w,d,shell,family,parts})));
 if(p.startsWith('/oss/models/')&&!post){
  const file=path.resolve(models,p.slice(12));
  check(file.startsWith(models+path.sep)&&['.glb','.png','.webp','.json'].includes(path.extname(file))&&fs.existsSync(file)&&fs.realpathSync(file).startsWith(fs.realpathSync(models)+path.sep),404);
  return stream(req,res,file)
 }
 if(p==='/api/projects'&&!post)return send(res,q('SELECT id,name,rev,updated FROM projects WHERE owner=? ORDER BY updated DESC').all(u.id));
 const m=p.match(/^\/api\/projects(?:\/([\da-f-]+)(?:\/(\d+))?)?$/);check(m,404);
 const input=post?await read(req):null;
 const pid=m[1]||id(),old=q('SELECT id,name,rev,updated FROM projects WHERE id=? AND owner=?').get(pid,u.id);
 if(m[1])check(old,404,'未找到剧目');
 const dir=path.join(bucket,'users',u.id,'projects',pid);
 if(!post){
  check(old,404);const rev=m[2]?Number(m[2]):old.rev,row=q('SELECT hash FROM revisions WHERE project=? AND rev=?').get(pid,rev);check(row,404);
  const bytes=fs.readFileSync(path.join(dir,row.hash+'.json'));check(hash(bytes)===row.hash,500,'快照校验失败');
  return send(res,{...old,rev,project:JSON.parse(bytes)})
 }
 check(!m[2]&&input?.baseRev===(old?.rev||0),409,'版本已变化，请另存副本或重新打开');
 let project;try{project=decode(JSON.stringify(input.project))}catch{check(false,400,'剧目校验失败，未写入')}
 const bytes=JSON.stringify(project),key=hash(bytes),rev=input.baseRev+1,updated=Date.now();
 fs.mkdirSync(dir,{recursive:true});const out=path.join(dir,key+'.json');
 if(!fs.existsSync(out)){const tmp=out+'.'+id();fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,out)}
 db.exec('BEGIN IMMEDIATE');
 try{
  if(old)check(q('UPDATE projects SET rev=?,name=?,updated=? WHERE id=? AND owner=? AND rev=?').run(rev,project.name,updated,pid,u.id,input.baseRev).changes,409,'更新冲突');
  else q('INSERT INTO projects VALUES(?,?,?,?,?)').run(pid,u.id,project.name,rev,updated);
  q('INSERT INTO revisions VALUES(?,?,?)').run(pid,rev,key);db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 send(res,{id:pid,rev,updated,name:project.name})
}
function serve(port,fn){
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  try{
   check(req.headers.host===host+':'+port,403);
   check(['GET','HEAD','POST'].includes(req.method),405);
   const p=decodeURIComponent(new URL(req.url,origin).pathname);await fn(req,res,p)
  }catch(e){if(res.headersSent)return res.destroy();if(!e.status)console.error(e.message);send(res,{error:e.status?e.message:'本地服务错误'},e.status||500)}
 });
 server.listen(port,host,()=>console.log('Ready http://'+host+':'+port))
}
serve(api,backend);
serve(web,(req,res,p)=>{
 if(p.startsWith('/api/')||p.startsWith('/oss/')){
  const r=http.request({hostname:host,port:api,path:req.url,method:req.method,headers:{...req.headers,host:host+':'+api}},s=>{res.writeHead(s.statusCode,s.headers);s.pipe(res)});
  r.on('error',()=>res.destroy());req.pipe(r);return
 }
 if(p==='/')return stream(req,res,path.join(base,'百浪 · 工作台.html'));
 if(p==='/workspace.js')return stream(req,res,path.join(root,'workspace.js'));
 check(p==='/导演片场/百浪 · 导演片场.html',404);
 const {u}=user(req);
 if(!u)return stream(req,res,path.join(root,'login.html'));
 const html=fs.readFileSync(path.join(root,'stage.html'),'utf8');
 res.writeHead(200,{'Content-Type':mime['.html']});res.end(html.replace('/*ACCOUNT*/',()=>JSON.stringify(u)))
})
