import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createProject,createScene,decode} from './project.js';
import {identify} from './cuts.js';
import {breakdown} from './script-data.js';
import {library,planScript} from './space-intent.js';
import {generateSite,acceptSpaces} from './script-space.js';
import {planReflow,acceptReflow,changesOf,selectedStage,conflicts} from './space-reflow.js';
import {revisionPending} from './space-record.js';
import {stageIO} from './check-stage-io.mjs';
import {distance} from './space-traffic.js';

const file=p=>new URL(p,import.meta.url);
const source='第1集 排练\n\n1-1 小餐厅 内 日\n人物：江雨、李师傅\n△ 江雨望着窗外。\n\n1-2 小餐厅 内 夜\n人物：江雨、李师傅\n△ 李师傅拉开窗边的椅子。\n江雨：怎么还没来？\n\n1-3 小餐厅 内 清晨\n人物：江雨\n△ 窗边的椅子依旧拉在外面。';
const revised=source.replace('椅子。','椅子30厘米。');
const stage=(p,i=1)=>p.scenes.find(s=>s.uid===p.story.parts[i].link);
const person=s=>Object.values(s.items).find(o=>o.name==='江雨'&&!o.hide);
const shifted=s=>Object.values(s.items).find(o=>o.keys?.some(k=>k.action==='glide'));
const actor=s=>Object.values(s.items).find(o=>o.keys?.some(k=>k.action==='pull'));
export function generate(text,rows){
 const p=createProject('重排测试');p.scenes=[createScene(6)];p.scenes[0].shots.length=1;
 p.story={source:text,parsed:'',parts:[],brief:{ratio:'16:9'}};identify(p);
 const plan=planScript(p,rows);
 for(const site of plan.sites)site.result=generateSite(plan,site);
 return decode(JSON.stringify(acceptSpaces(plan).project))
}
export function update(p,text){
 p.story.parts=breakdown(text,p.story.parts,p.story.parsed);
 p.story.source=p.story.parsed=text;identify(p);return p
}
const all=t=>new Set(changesOf(t).map(r=>r.uid));
const approx=(s,d)=>assert(Math.abs(distance(shifted(s),shifted(s).keys.at(-1))-d)<.012);
export function libraryRows(){
 const path=file('../本地双端/data/objects/models/releases/'+library.release+'/manifest.json');
 const manifest=JSON.parse(fs.readFileSync(fs.existsSync(path)?path:file('../本地双端/data/objects/models/manifest.json')));
 return manifest.assets.filter(r=>!r.testOnly).map(r=>({...r,ref:{release:library.release,id:r.id,rev:r.rev,sha:r.sha256}}))
}
export function reflowData(){
 const rows=libraryRows();
 const original=generate(source,rows),p=structuredClone(original),s=stage(p),side=person(s);
 assert(s.rehearsal);approx(s,.45);
 s.shots[0].mm=71;s.shots[0].note='手调';s.shots[0].inSec=.1;s.shots[0].outSec=s.shots[0].sec;
 s.shots[0].frames=[{time:.1,x:1,y:1.4,z:1,yaw:0,tilt:-2,mm:71,ease:'linear'}];
 s.cut=s.shots.map(c=>c.uid).reverse();
 const k={x:side.x,y:0,z:side.z,yaw:side.yaw};
 side.keys=[{...k,time:0,action:'hand'},{...k,time:1}];
 update(p,source.replace('怎么还没来','快到几点了'));
 assert(!revisionPending(p.story.parts[1],s));
 assert.equal(changesOf(planReflow(p,p.story.parts[1],rows)).length,0);
 update(p,revised);
 const before=JSON.stringify(p),part=p.story.parts[1],plan=planReflow(p,part,rows);
 assert(revisionPending(part,s));
 assert.equal(plan.shots[0].reason,'已手调');assert(plan.items.find(r=>r.uid===side.uid).protected);
 assert.equal(changesOf(plan).filter(r=>r.group).length,2,plan.notes.join(' '));
 assert(conflicts(plan,new Set([shifted(s).uid])));
 assert.deepEqual(selectedStage(plan,new Set()),s);
 const next=acceptReflow(p,plan,all(plan));approx(next,.3);
 assert.equal(JSON.stringify(p),before);
 assert.deepEqual(person(next),side);assert.deepEqual(s.shots[0],next.shots[0]);
 assert.deepEqual(next.cut,s.cut);assert.deepEqual(s.shell,next.shell);
 assert.deepEqual(next.shots.map(c=>[c.uid,c.sec]),s.shots.map(c=>[c.uid,c.sec]));
 assert(!revisionPending(part,next));
 const approved=structuredClone(p);approved.scenes[approved.scenes.indexOf(stage(approved))]=next;
 const reloaded=decode(JSON.stringify(approved));
 assert.deepEqual(stage(reloaded).shots[0],s.shots[0]);
 assert.deepEqual(person(stage(reloaded)),side);
 assert.equal(changesOf(planReflow(reloaded,reloaded.story.parts[1],rows)).length,0);
 update(reloaded,source.replace('椅子。','椅子35厘米。'));
 const again=planReflow(reloaded,reloaded.story.parts[1],rows);
 approx(acceptReflow(reloaded,again,all(again)),.35);
 const locked=structuredClone(p);
 actor(stage(locked)).keys[0].yaw=13;
 const protectedPlan=planReflow(locked,locked.story.parts[1],rows);
 assert(!changesOf(protectedPlan).some(r=>r.group||r.uid===shifted(stage(locked)).uid));
 const old=structuredClone(p);delete stage(old).rehearsal;
 const legacy=planReflow(old,old.story.parts[1],rows);
 assert(!legacy.base);assert.throws(()=>acceptReflow(old,legacy,new Set()));
 const bad=structuredClone(p);stage(bad).rehearsal.items[0][1]='bad';
 assert.throws(()=>decode(JSON.stringify(bad)),/调度基准/);
 const body=structuredClone(original),b=body.story.parts[1];
 b.info={body:'△ 李师傅拉开窗边的椅子30厘米。'};
 const edit=planReflow(body,b,rows);
 assert(edit.input.body);approx(selectedStage(edit,all(edit)),.3);
 const walk='第1集 车站\n\n1-1 学校走廊 内 日\n人物：文茜\n△ 文茜从楼梯口快步走到公告栏前，停下。';
 const street=generate(walk,rows);
 update(street,walk.replace('快步走到','跑到'));
 const route=planReflow(street,street.story.parts[0],rows);
 assert(changesOf(route).some(r=>r.type==='人物'&&r.next.keys?.some(k=>k.action==='run')),route.notes.join(' '));
 let count=0;
 for(const [place,item] of [['办公室','办公椅'],['候车大厅','行李箱'],['病房','轮椅'],['书房','茶几']]){
  if(!rows.some(row=>[row.name,...row.aliases||[]].includes(item)))continue;
  const src='第1集 重排\n\n1-1 '+place+' 内 日\n人物：阿宁\n△ 阿宁把'+item+'往后挪动30厘米。';
  const job=generate(src,rows);update(job,src.replace('30厘米','20厘米'));
  const t=planReflow(job,job.story.parts[0],rows);
  assert(changesOf(t).some(r=>r.group),place+' '+t.notes.join(' '));
  approx(acceptReflow(job,t,all(t)),.2);count++
 }
 console.log('PASS reflow protections, repeated edits, body, old files, invalid data, corridor, additional settings',count)
}
export async function reflowCase(page,web=false){
 const {open,snapshot,saveReopen}=stageIO(page,web);
 const click=s=>page.locator(s).first().click();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(!web){
  const fresh=createProject('局部重排');fresh.scenes=[createScene(6)];
  fresh.story={source:'',parsed:'',parts:[],brief:{ratio:'16:9'}};identify(fresh);await open(fresh)
 }
 await click('[data-page=script]');await click('#write');await page.fill('#source',source);
 await click('#buildSpaces');await page.waitForSelector('#spaceScreen canvas:visible');
 await click('#spaceApply');await page.waitForSelector('#spaces',{state:'hidden'});
 await click('[data-page=script]');await click('[data-part="1"]');await click('#editStage');
 await page.locator('#focal').evaluate(el=>{el.value=68;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))});
 await click('#tree .row:has-text("江雨")');await click('#toggleKey');
 const base=await saveReopen(await snapshot()),s=stage(base);
 assert.equal(s.shots[0].mm,68);assert(person(s).keys?.length);approx(s,.45);
 await click('[data-page=script]');await click('#write');await page.fill('#source',revised);
 await click('#parseScript');await click('[data-part="1"]');
 const preview=async()=>{
  await click('#reflowStage');
  await page.waitForFunction(()=>document.querySelector('#flowList p')||document.querySelector('#flowStatus.warn'));
  assert.equal(await page.isDisabled('#flowApply'),false,await page.innerText('#reflow'));
  assert.match(await page.innerText('#flowList details'),/江雨/);assert.match(await page.innerText('#flowList details'),/CAM 01/);
  assert.equal(await page.locator('#flowList [data-change="'+s.shots[0].uid+'"]').count(),0);
  const pair=page.locator('#flowList label:has(em) input');
  assert.equal(await pair.count(),2);
  await pair.first().uncheck();assert(!await pair.last().isChecked());
  const lens=page.locator('#flowList [data-change="'+s.shots[1].uid+'"]');
  assert(await lens.isDisabled()&&!await lens.isChecked());
  await pair.last().check();assert(await pair.first().isChecked());
  assert(!await lens.isDisabled()&&!await lens.isChecked());
  await lens.check()
  await click('#flowShots button[data-cam="1"]');
  await page.locator('#flowTime').evaluate(el=>{el.value=+el.value+1.6;el.dispatchEvent(new Event('input'))});
  assert(await page.locator('#flowNext').evaluate(c=>c.width>400&&c.getBoundingClientRect().height>100))
 };
 await preview();
 if(!web&&process.argv.includes('--shot')){
  fs.mkdirSync(file('../outputs/'),{recursive:true});
  await page.screenshot({path:fileURLToPath(file('../outputs/局部重排对比.png'))})
 }
 await click('#reflow [data-close]');await click('#editStage');
 const canceled=await snapshot();assert.deepEqual(stage(canceled).shots,s.shots);assert.deepEqual(stage(canceled).items,s.items);
 await click('[data-page=script]');await preview();
 await click('#flowApply');await page.waitForSelector('#reflow',{state:'hidden'});
 const adopted=await snapshot();approx(stage(adopted),.3);
 await click('#undo');const undo=stage(await snapshot());
 assert.deepEqual(undo.items,s.items);assert.deepEqual(undo.shots,s.shots);assert.deepEqual(undo.rehearsal,s.rehearsal);
 await click('#redo');const final=await saveReopen(await snapshot()),done=stage(final);
 approx(done,.3);assert.deepEqual(done.shots[0],s.shots[0]);assert.deepEqual(person(done),person(s));
 assert.deepEqual(done.rehearsal,stage(adopted).rehearsal);
 for(const i of [0,2])assert.deepEqual(stage(final,i),stage(base,i));
 assert.equal(final.scenes.length,base.scenes.length);assert.deepEqual(errors,[]);
 console.log('PASS',web?'web':'file','script revision, compare, cancel, apply, undo, redo, preserve manual lens and key, other scenes, reopen twice')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(!process.argv.includes('--ui'))reflowData();
 if(!process.argv.includes('--data')){
  const browser=await chromium.launch({channel:process.env.BAILANG_BROWSER||'msedge',args:['--enable-unsafe-swiftshader']});
  try{
   const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(15000);
   await page.goto(file('百浪 · 导演片场.html').href+'#studio');
   await reflowCase(page)
  }finally{await browser.close()}
 }
}
