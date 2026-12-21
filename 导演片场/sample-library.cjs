// Build a separate sample release. Installation is explicit and will not replace a production library.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright-core');
const {buildSync} = require('esbuild');
const root = path.resolve(__dirname,'..');
const dist = path.join(root,'work/models/dist');
const sha = data=>createHash('sha256').update(data).digest('hex');
const json = data=>JSON.stringify(data,null,2)+'\n';
function put(file,bytes) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,bytes);
}

async function main() {
  const js = buildSync({entryPoints:[path.join(__dirname,'sample-models.js')],bundle:true,
    write:false,format:'iife',globalName:'BailangDemo'}).outputFiles[0].text;
  const browser = await chromium.launch({channel:process.env.BAILANG_BROWSER||'msedge',headless:true,
    args:['--enable-unsafe-swiftshader']});
  let models;
  try {
    const page = await browser.newPage();
    await page.addScriptTag({content:js});
    models = await page.evaluate(()=>window.BailangDemo.createModels());
  } finally { await browser.close(); }

  const assets = models.map(({meta,glb,png})=>{
    const bytes=Buffer.from(glb,'base64'), picture=Buffer.from(png,'base64');
    const model='storage/'+meta.category+'/'+meta.id+'/r1.glb', thumb='storage/thumbnails/'+meta.id+'/r1.png';
    put(path.join(dist,model),bytes);
    put(path.join(dist,thumb),picture);
    return {...meta,rev:1,state:'default',model,thumb,sha256:sha(bytes),thumbSha256:sha(picture),
      placement:{allowed:[meta.category==='prop'?'table':'floor'],clearanceM:0},
      tags:['示例','餐厅'],source:{type:'procedural',license:'LicenseRef-Bailang-1.0',recipe:'sample-models.js'}};
  });
  const item=(id,z,yaw)=>({id,x:0,y:0,z,yaw,size:1});
  const groups=[{id:'cluster_dining_set',name:'双人餐桌',variants:[{v:'2',items:[
    item('furniture_dining_table_01',0,0),item('furniture_dining_chair_01',-.82,0),
    item('furniture_dining_chair_01',.82,180)
  ]}]}];
  const metadata={schemaVersion:1,coordinateSystem:{handedness:'right',unit:'meter',up:'+Y',front:'+Z',origin:'底面中心'},assets,clusters:[]};
  const releaseId='sample-'+sha(json({metadata,groups})).slice(0,20);
  const manifest=path.join(dist,'manifest.json'), layouts=json({release:releaseId,groups});
  put(manifest,json({releaseId,...metadata}));
  put(path.join(dist,'../layouts.json'),layouts);
  const {verifyScale}=await import('./scale-check.mjs');
  console.log(verifyScale({releaseId,...metadata}));
  if (!process.argv.includes('--install')) return;
  if (process.env.BAILANG_DATA) throw Error('请在独立副本中取消 BAILANG_DATA 后再安装示例');
  const target=path.join(root,'本地双端/data/objects/models');
  const layout=path.join(__dirname,'layouts.json');
  function isSample(value){return /^sample-[a-f0-9]{20}$/.test(value)}
  if (fs.existsSync(target) && !isSample(JSON.parse(fs.readFileSync(path.join(target,'manifest.json'),'utf8')).releaseId))
    throw Error('已有其他发布库，请改用新克隆的工作目录');
  if (fs.existsSync(layout) && !isSample(JSON.parse(fs.readFileSync(layout,'utf8')).release))
    throw Error('已有非示例布局，请保留并改用独立工作目录');
  execFileSync(process.execPath,[path.join(root,'本地双端/publish.mjs'),dist],{stdio:'inherit'});
  put(layout,layouts);
  console.log('已安装示例发布与餐桌组合，请重新构建。');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
