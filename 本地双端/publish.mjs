import {verifyScale} from '../导演片场/scale-check.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const src=fs.realpathSync(process.argv[2]||'work/models/dist');
const dest=path.join(path.resolve(process.env.BAILANG_DATA||path.join(import.meta.dirname,'data')),'objects','models');
const m=JSON.parse(fs.readFileSync(path.join(src,'manifest.json'),'utf8').replace(/^\uFEFF/,''));
assert(/^[a-z0-9_-]+$/i.test(m.releaseId));
const folder=path.join(dest,'releases',m.releaseId);
function copy(rel,ext,expected){
 assert(typeof rel==='string'&&/^storage\/[a-zA-Z0-9_./-]+$/.test(rel)&&!rel.includes('..')&&ext.includes(path.extname(rel)));
 const full=fs.realpathSync(path.join(src,rel));assert(full.startsWith(src+path.sep));
 const bytes=fs.readFileSync(full);assert(bytes.length);
 if(expected)assert.equal(createHash('sha256').update(bytes).digest('hex'),expected);
 const out=path.join(folder,rel);fs.mkdirSync(path.dirname(out),{recursive:true});
 if(fs.existsSync(out))assert(bytes.equals(fs.readFileSync(out)),'同一版本的资源发生更改');
 else fs.writeFileSync(out,bytes,{flag:'wx'})
}
m.assets=m.assets.filter(a=>!a.testOnly);assert(m.assets.length);
verifyScale(m);
for(const a of m.assets){
 assert(/^[a-f0-9]{64}$/.test(a.sha256));copy(a.model,['.glb'],a.sha256);copy(a.thumb,['.png','.webp']);
 for(const view of Object.values(a.views||{}))copy(view,['.png','.webp'])
}
const snapshot={schemaVersion:m.schemaVersion,releaseId:m.releaseId,coordinateSystem:m.coordinateSystem,assets:m.assets,clusters:m.clusters,base:'/oss/models/releases/'+m.releaseId+'/'};
const json=JSON.stringify(snapshot);
const file=path.join(folder,'manifest.json');
if(fs.existsSync(file))assert.equal(fs.readFileSync(file,'utf8'),json);
else fs.writeFileSync(file,json,{flag:'wx'});
const tmp=path.join(dest,'manifest-'+process.pid+'.tmp');
fs.writeFileSync(tmp,json);fs.renameSync(tmp,path.join(dest,'manifest.json'));
console.log(snapshot.releaseId,m.assets.length,'verified GLBs');
