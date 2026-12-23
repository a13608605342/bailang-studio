import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createProject,createScene,decode} from './project.js';
import {identify} from './cuts.js';
import {sample,shotStart,round} from './motion.js';
import {stageIO} from './check-stage-io.mjs';
import {planScript,library} from './space-intent.js';
import {generateSite,acceptSpaces} from './script-space.js';
import {interactionCue,canPerform} from './space-interactions.js';
import {obstacle,objectFrame} from './space-coverage.js';
import {distance} from './space-traffic.js';

const file=p=>new URL(p,import.meta.url);
const sampleText='第1集 空座\n\n1-1 小餐厅 内 日\n人物：苗苗、丁叔\n△ 苗苗望着窗外。\n\n1-2 小餐厅 内 夜\n人物：苗苗、丁叔\n△ 丁叔拉开窗边的椅子。\n苗苗：她会来吗？\n\n1-3 小餐厅 内 清晨\n人物：苗苗\n△ 窗边的椅子依旧拉在外面。';
function seed(source=''){
 const p=createProject('空座');
 p.scenes=[createScene(6)];p.scenes[0].shots.length=1;
 p.story={source,parsed:'',parts:[],brief:{ratio:'16:9'}};identify(p);return p
}
const items=s=>Object.values(s.items).filter(o=>!o.hide);
const take=(p,n)=>p.scenes.find(s=>s.uid===p.story.parts[n-1].link);
const pulled=s=>items(s).find(o=>o.asset&&o.keys?.some(k=>k.action==='glide'));
const mover=s=>items(s).find(o=>o.keys?.some(k=>k.action==='pull'));
const same=(s,o)=>items(s).find(a=>a.origin===o.origin);
function verify(p,parts,length){
 const [base,act,held]=parts.map(n=>take(p,n)),a=mover(act),chair=pulled(act);
 assert(a&&chair&&chair.origin);
 const stationary=same(base,chair),copy=same(held,chair);
 assert(stationary&&copy&&stationary.uid!==copy.uid&&chair.uid!==copy.uid);
 assert(distance(chair,stationary)<.001);
 assert(!stationary.keys&&!copy.keys&&!mover(held));
 assert.equal(held.takeFrom.stage,act.uid);
 assert.equal(held.takeFrom.item.origin,chair.origin);
 assert.equal(held.takeFrom.time,shotStart(act,act.shots.length));
 assert.equal(held.takeFrom.edge,'end');
 assert(distance(copy,sample(chair,held.takeFrom.time))<.001);
 assert(Math.abs(distance(copy,chair)-length)<.011);
 assert(items(act).filter(o=>o.asset&&o.keys).length===1);
 const i=act.shots.findIndex(c=>c.name.endsWith('推拉动作'));
 assert(i>0&&act.shots[i].beatId&&act.shots[i].target===chair.name);
 const first=shotStart(act,i),last=shotStart(act,i+1);
 for(const o of [a,chair])for(const t of [first,last])assert(distance(sample(o,t-.01),sample(o,t))<.01);
 const [,left,right]=chair.keys;
 assert(left.time>first&&right.time<last);
 for(let t=left.time;t<right.time;t+=.04){
  const body=sample(a,t),seat=sample(chair,t);
  assert(body.reach>.99&&Math.abs(distance(body,seat)-distance(a,chair))<.015)
 }
 return {act,held,chair,a,i}
}
export function interactionData(){
 // A centre ray is clear but the lower part of the object is hidden.
 const unit={x:0,y:0,z:0,yaw:32,size:1};
 const volume=obstacle(unit,{size:[.6,1,.6]});
 const low=obstacle({...unit,z:1,yaw:0},{size:[1,.46,.12]});
 const cam={x:0,y:.5,z:2.5,mm:26,yaw:0,tilt:0};
 assert(!low.blocks(cam,{...unit,y:.5}));
 assert(objectFrame(cam,volume,unit,[],[low],1).blocked>.2);
 assert.equal(objectFrame(cam,volume,unit,[],[],1).blocked,0);
 assert(objectFrame({...cam,mm:100},volume,unit,[],[],1).cropped>0);
 const shell={w:6,d:6,door:'left'},subject={...unit,yaw:0,asset:{id:'a'},origin:'1'};
 const rowsById=new Map(['a','b'].map(id=>[id,{id,size:[.5,.8,.03]}]));
 const jobs=[{cue:{assetId:'a',axis:'front',length:1.2},actor:{size:1}}];
 assert(canPerform(shell,[subject],rowsById,jobs,()=>()=>true));
 assert(!canPerform(shell,[subject],rowsById,jobs,()=>()=>false));
 assert(!canPerform(shell,[subject,{...subject,asset:{id:'b'},z:.675}],rowsById,jobs,()=>()=>true));
 const path=file('../本地双端/data/objects/models/releases/'+library.release+'/manifest.json');
 const manifest=JSON.parse(fs.readFileSync(fs.existsSync(path)?path:file('../本地双端/data/objects/models/manifest.json')));
 const rows=manifest.assets.filter(r=>!r.testOnly).map(r=>({...r,ref:{release:library.release,id:r.id,rev:r.rev,sha:r.sha256}}));
 const original=seed(sampleText),stamp=JSON.stringify(original);
 const tested=[];
 for(const [title,noun,verb] of [['办公室','办公椅','拉开'],['候车大厅','行李箱','往左挪动'],['病房','轮椅','向前推'],['教室','移动黑板','向后推'],['书房','茶几','挪开'],['酒店','行李箱','往右挪动']]){
  if(!rows.some(row=>[row.name,...row.aliases||[]].includes(noun)))continue;
  const story='第1集 整理\n\n1-1 '+title+' 内 日\n人物：小乔\n△ 小乔把'+noun+verb+'30厘米。\n\n1-2 '+title+' 内 夜\n人物：安宁\n△ '+noun+'仍在移动后的位置。';
  const next=planScript(seed(story),rows),site=next.sites[0];
  site.result=generateSite(next,site);
  const copy=acceptSpaces(next).project,stage=take(copy,1),o=pulled(stage);
  assert(o,title+' '+site.result[0].notes.join(' '));
  const target=same(take(copy,2),o);
  assert(!target.keys&&distance(target,sample(o,shotStart(stage,stage.shots.length)))<.001);
  assert(Math.abs(distance(o,target)-.3)<.011);
  assert.equal(take(copy,2).takeFrom.item.origin,o.origin);
  tested.push(title+'·'+noun)
 }
 const plan=planScript(original,rows),site=plan.sites[0],action=site.scenes[1],held=site.scenes[2];
 const build=()=>{site.result=generateSite(plan,site);return acceptSpaces(plan).project};
 const p=build();verify(p,[1,2,3],.45);
 const invalid=structuredClone(p);take(invalid,3).takeFrom.item.origin='!';
 assert.throws(()=>decode(JSON.stringify(invalid)));
 for(const text of ['丁叔没有拉开窗边的椅子','丁叔准备拉开椅子','丁叔拉开窗帘，回头看着椅子','丁叔拉开轮椅']){
  assert(!interactionCue({...action,lines:[{text}]}))
 }
 action.moveLength=.3;verify(build(),[1,2,3],.3);
 held.carryFrom=0;assert(!take(build(),3).takeFrom);
 delete held.carryFrom;action.omit=true;
 assert(!take(build(),3).takeFrom);action.omit=false;
 held.lines.push({text:'闪回'});assert(!take(build(),3).takeFrom);held.lines.pop();
 site.window=false;assert(!pulled(take(build(),2)));
 site.window=true;
 action.p.drafts=[{uid:crypto.randomUUID(),name:'手调',sec:.8,mm:43,framing:'中景',target:'丁叔'}];
 const kept=take(build(),2);assert(!pulled(kept)&&kept.shots[0].uid===action.p.drafts[0].uid&&kept.shots.length===1);
 assert.equal(stamp,JSON.stringify(original));
 console.log('PASS sweep, access, framing, exclusions, draft, flashback, source and decode',tested.join(' / '))
}
export async function interactionCase(page,web=false,source=sampleText){
 const full=source!==sampleText,parts=full?[4,7,13]:[1,2,3];
 const {open,snapshot,saveReopen}=stageIO(page,web);
 const click=sel=>page.locator(sel).first().click();
 const wait=()=>page.waitForSelector('#spaceScreen canvas:visible');
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(!web){const p=seed();if(full)p.name='家具调度试排';await open(p)}
 await click('[data-page=script]');await click('#write');await page.fill('#source',source);
 await click('#buildSpaces');await wait();
 await click('#spaceCarry');await wait();
 const choose=async(k,v)=>{await page.selectOption('#spaces [data-option='+k+']',String(v));await wait()};
 assert.equal(+await page.inputValue('#spaces [data-option=carryFrom]'),parts[1]);
 await choose('carryFrom',0);assert(await page.isHidden('#spaceCarry'));
 await choose('carryFrom',parts[1]);
 await click('#spaceScenes [data-take="1"]');await wait();
 await choose('moveLength',.3);
 await click('#spaces [data-action-time]:has-text("移动后")');
 await page.waitForSelector('#spaceShots button.on:has-text("推拉动作")');
 if(!web&&process.argv.includes('--shots')){
  fs.mkdirSync(file('../outputs/'),{recursive:true});
  const path=name=>fileURLToPath(file('../outputs/'+(full?'长稿':'空座')+'拉椅-'+name+'.png'));
  await page.screenshot({path:path('调度')});
  await click('#spaces [data-action-time]:has-text("拉开")');
  await page.locator('#spaceTime').evaluate(el=>{el.value=+el.value+.64;el.dispatchEvent(new Event('input'))});
  await page.waitForFunction(()=>document.querySelector('#spaceClock').textContent.startsWith(Number(document.querySelector('#spaceTime').value).toFixed(2)));
  await page.locator('#spaceScreen canvas').screenshot({path:path('动作')})
 }
 await click('#spaceApply');await page.waitForSelector('#spaces',{state:'hidden'});
 const original=await snapshot();verify(original,parts,.3);
 const p=await saveReopen(original),{act,held,chair,a,i}=verify(p,parts,.3);
 const enter=async n=>{
  await click('[data-page=script]');await click('[data-part="'+(n-1)+'"]');await click('#editStage')
 };
 await enter(parts[1]);
 await click('#tree .row:has-text("'+a.name+'")');await click('#checkWalk');
 await page.waitForSelector('#walkReport [data-done]',{state:'attached'});
 assert.equal(await page.locator('#walkReport [data-obstacle]').count(),0,await page.innerText('#walkReport'));
 await click('#walkClose');await page.locator('#clips .clip').nth(i).click();
 for(const subject of [chair,a]){
  await click('#inspectView');await page.selectOption('#cameraReport select',Object.keys(act.items).find(k=>act.items[k]===subject));
  await page.waitForSelector('#cameraReport [aria-busy="false"] [data-sample]');
  const checks=await page.locator('#cameraReport [data-sample]').evaluateAll(els=>els.map(el=>[+el.dataset.sample,el.dataset.verdict,+el.innerText.match(/可见 (\d+)%/)?.[1]]));
  assert(checks.length>=3&&checks.every(([,v,n])=>n>=75&&['clear','cropped'].includes(v)),JSON.stringify(checks));
  console.log(subject.name,'min visibility',Math.min(...checks.map(c=>c[2])));
  await click('#reportClose')
 }
 await enter(parts[2]);
 const copy=same(held,chair),x=round(copy.x+.12);
 await click('#tree .row:has-text("'+copy.name+'")');
 const before=await snapshot();
 await page.fill('#props [data-key=x]',String(x));await page.press('#props [data-key=x]','Tab');
 const after=await saveReopen(await snapshot());
 assert.equal(same(take(after,parts[2]),chair).x,x);
 for(const n of parts.slice(0,2))assert.deepEqual(take(after,n),take(before,n));
 assert.deepEqual(errors,[]);
 if(!web&&process.argv.includes('--sample')){
  fs.mkdirSync(file('../outputs/'),{recursive:true});
  fs.writeFileSync(file('../outputs/'+(full?'长稿':'空座')+'家具调度.bailang.json'),JSON.stringify(p,null,2),{flag:'wx'})
 }
 console.log('PASS',web?'web':'file',parts.join('/'),p.story.parts.length,'scenes',p.story.parts.reduce((n,_,i)=>n+take(p,i+1).shots.length,0),'shots, isolated edit and two reloads')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 interactionData();
 if(!process.argv.includes('--data')){
  const browser=await chromium.launch({channel:process.env.BAILANG_BROWSER||'msedge',args:['--enable-unsafe-swiftshader']});
  try{
   const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(16000);
   await page.goto(file('百浪 · 导演片场.html').href+'#studio');
   const path=process.argv.find(a=>a.endsWith('.txt'));
   await interactionCase(page,false,path?fs.readFileSync(path,'utf8'):sampleText)
  }finally{await browser.close()}
 }
}
