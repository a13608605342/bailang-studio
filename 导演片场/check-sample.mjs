import {chromium} from 'playwright-core';
import {readFileSync, mkdirSync} from 'node:fs';
import {decode} from './project.js';
import {strict as assert} from 'node:assert';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

const file = path=>new URL(path,import.meta.url);
const source = readFileSync(file('../示例/两场餐厅戏.txt'),'utf8');
const manifest=JSON.parse(readFileSync(file('../本地双端/data/objects/models/manifest.json'),'utf8'));
const ref=JSON.parse(readFileSync(file('./layouts.json'),'utf8')).release;
assert.match(ref,/^sample-/);
assert.equal(ref,manifest.releaseId);
assert.equal(manifest.assets.length,3);
const browser=await chromium.launch({channel:process.env.BAILANG_BROWSER||'msedge',args:['--enable-unsafe-swiftshader']});
const web=process.argv.includes('--web');
let server,tmp;
try {
  const page=await browser.newPage({viewport:{width:1420,height:880}});
  const errors=[];
  page.on('pageerror',err=>{console.error(err.message);errors.push(err.message)});
  page.setDefaultTimeout(15000);
  const click=s=>page.locator(s).first().click();
  if(web) {
    tmp=await mkdtemp(join(tmpdir(),'bailang-sample-'));
    execFileSync(process.execPath,['本地双端/publish.mjs','work/models/dist'],{
      cwd:fileURLToPath(file('../')),windowsHide:true,env:{...process.env,BAILANG_DATA:tmp}
    });
    server=spawn(process.execPath,['--no-warnings','server.mjs'],{
      cwd:fileURLToPath(file('../本地双端/')),windowsHide:true,env:{...process.env,BAILANG_DATA:tmp,WEB_PORT:'3290',API_PORT:'3291'}
    });
    await new Promise((resolve,reject)=>{
      server.stdout.on('data',b=>{if(String(b).includes(':3290'))resolve()});
      server.on('exit',()=>reject(Error('测试服务未能启动，请检查 3290 和 3291 端口')));
      server.on('error',reject);
    });
    await page.goto('http://127.0.0.1:3290/');
    await click('.row a');
    await click('button[type=button]');
    await page.fill('#account','示例测试');
    await page.fill('#pass',crypto.randomUUID());
    await click('button[type=submit]');
    await page.waitForSelector('#openSpace');
    await click('[data-page=studio]');
  } else {
    await page.goto(file('../百浪 · 工作台.html').href);
    await click('.row a[href$="#studio"]');
  }
  await click('[data-page=script]');
  await click('#write');
  await page.fill('#source',source);
  await click('#buildSpaces');
  await page.waitForSelector('#spaceApply:enabled');
  assert.match(await page.innerText('#spaceApply'),/2 场/);
  await page.waitForSelector('#spaceScreen canvas:visible');
  if(process.argv.includes('--shots')) {
    mkdirSync(file('../outputs/'),{recursive:true});
    await page.screenshot({path:join(import.meta.dirname,'../outputs/sample.png')});
    const scene = page.locator('#spaceScreen canvas').first();
    for (const [shot, name] of [[0,'wide'],[2,'cup']]) {
      await click('#spaces [data-shot="'+shot+'"]');
      await scene.screenshot({path:join(import.meta.dirname,'../outputs/'+name+'.png')});
    }
  }
  await click('#spaceApply');
  await page.waitForSelector('#spaces',{state:'hidden'});
  async function save(){
    const download=page.waitForEvent('download');
    await click('#project');await click('#downloadCopy');
    const path=await (await download).path();
    await click('#closeDrama');
    const bytes=readFileSync(path);
    return {project:decode(bytes.toString('utf8')),bytes};
  }
  const atom=(s,role)=>Object.values(s.items).find(o=>o.asset?.id===manifest.assets.find(a=>a.role===role).id);
  function check(p) {
    assert.equal(p.story.source.trim(),source.trim());
    const scenes=p.scenes.slice(-2);
    const [day,night]=scenes;
    assert.notEqual(day.uid,night.uid);
    for(const s of scenes) {
      assert.ok(s.shots.length);
      const objects=Object.values(s.items).filter(o=>o.kind==='atom');
      assert.equal(objects.filter(o=>o.asset.id==='furniture_dining_chair_01').length,2);
      for(const o of objects) {
        const row=manifest.assets.find(a=>a.id===o.asset.id);
        assert.deepEqual(o.asset,{release:ref,id:row.id,rev:row.rev,sha:row.sha256});
      }
    }
    const table=atom(day,'table'),other=atom(night,'table');
    assert.deepEqual([table.x,table.z,table.yaw],[other.x,other.z,other.yaw]);
    assert.ok(Math.abs(atom(day,'thermos').y-(table.y+.76*table.size))<.001);
    assert.equal(atom(night,'thermos'),undefined);
    return scenes.map(s=>s.uid);
  }
  const {project,bytes}=await save();
  const ids=check(project);
  await page.setInputFiles('#load',{name:'sample.bailang.json',mimeType:'application/json',buffer:bytes});
  await click('#accept');await page.waitForSelector('#drama',{state:'hidden'});
  const reopened=await save();
  assert.deepEqual(check(reopened.project),ids);
  assert.deepEqual(errors,[]);
  console.log('PASS',web?'web':'offline',ref,'2 scenes, shared layout, prop isolation, save and reopen');
  const {passageCase}=await import('./check-passage.mjs');
  const {interactionCase,interactionData}=await import('./check-interactions.mjs');
  const {reflowCase,reflowData}=await import('./check-reflow.mjs');
  const {additionCase,additionData}=await import('./check-additions.mjs');
  if(!web){interactionData();reflowData();additionData()}
  for(const [account,run] of [['走廊试排',passageCase],['物件试排',interactionCase],['局部重排',reflowCase],['补入回归',additionCase]]){
   if(web){
    await click('[data-page=script]');await click('#openSpace');await page.waitForSelector('#mySpace output:text("空间里"), #spaceRows button');
    await click('#leaveSpace');await click('button[type=button]');
    await page.fill('#account',account);await page.fill('#pass',crypto.randomUUID());
    await click('button[type=submit]');await page.waitForSelector('#openSpace')
   }
   await run(page,web)
  }
} finally {
  await browser.close();
  if(server?.pid && server.exitCode===null && server.signalCode===null) {
    const done=once(server,'exit');
    server.kill();await done;
  }
  if(tmp)await rm(tmp,{recursive:true,force:true,maxRetries:3});
}
