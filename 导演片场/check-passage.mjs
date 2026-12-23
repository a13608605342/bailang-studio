import {chromium} from 'playwright-core';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {stageIO} from './check-stage-io.mjs';
import {createProject,createScene} from './project.js';
import {identify} from './cuts.js';
import {hall} from './landmarks.js';
import {planScript} from './space-intent.js';
import {acceptSpaces,generateSite} from './script-space.js';
import {sample,shotStart} from './motion.js';
import {cameraAt} from './camera-motion.js';
import {breadth} from './scale.js';
import {distance} from './space-traffic.js';

const file=name=>new URL(name,import.meta.url);
const scenario="第1集 放榜\n\n1-1 学校走廊 内 日\n人物：小满\n△ 小满站在公告栏前，看着名单。\n\n1-2 学校走廊 内 夜\n人物：小满\n△ 小满从楼梯口快步走到公告栏前，停下。\n\n1-3 学校走廊 内 日\n人物：小满、阿禾\n△ 小满站在公告栏前。阿禾站在楼梯口，两人隔着半条走廊。\n△ 小满转身朝走廊尽头走去。阿禾等了两秒，跟上去。";
function seed(text=''){
 const p=createProject('走廊试排');
 p.scenes=[createScene(6)];p.scenes[0].shots.length=1;
 p.story={source:text,parsed:'',parts:[],brief:{ratio:'16:9'}};
 identify(p);return p
}
const cast=s=>Object.values(s.items).filter(o=>!o.hide&&['a','b'].includes(o.kind));
const moving=s=>cast(s).filter(o=>o.keys);
const start=o=>o.keys.find(k=>['walk','run'].includes(k.action)).time;
const scenes=p=>p.story.parts.map(part=>p.scenes.find(s=>s.uid===part.link)).filter(s=>s?.template==='hall');
const order=s=>moving(s).sort((a,b)=>start(a)-start(b));

function verify(scenes,wait){
 assert.equal(scenes.length,3);
 const [still,walk,chase]=scenes;
 const flight=s=>Object.values(s.items).find(o=>o.kind==='hallStair');
 for(const s of scenes){
  assert.equal(flight(s).origin,flight(still).origin);
  assert.equal(flight(s).z-hall.landing/2,hall.d/2)
 }
 assert.notEqual(flight(still).uid,flight(walk).uid);
 assert(!moving(still).length);
 assert.equal(moving(walk).length,1);
 const [a]=moving(walk);
 assert(distance(sample(a,0),hall.entry)<.25);
 assert(Math.abs(a.z-hall.bays[1].board)<1.1);
 assert(a.x<0&&a.keys.at(-1).time<=walk.shots[0].sec);
 assert(walk.shots[0].frames&&walk.shots[1].target);
 const [leader,second]=order(chase);
 assert(leader&&second);
 assert(Math.abs(start(second)-start(leader)-wait)<.001);
 assert(distance(sample(leader,0),sample(second,0))>5.9);
 assert(distance(leader,second)<2.5);
 assert(distance(sample(second,0),sample(second,start(second)))<.001);
 assert(distance(sample(leader,start(second)),sample(leader,0))>.65);
 assert(leader.z<second.z);
 for(const s of scenes){
  assert(!s.shell&&s.shots.length>=2);
  const actors=cast(s);
  for(let i=1;i<s.shots.length;i++){
   const t=shotStart(s,i);
   for(const o of actors)assert(distance(sample(o,t-.01),sample(o,t))<.04);
  }
  for(let i=0;i<=shotStart(s,s.shots.length)*100;i++){
   const pos=actors.map(o=>sample(o,i/100));
   for(const [j,p] of pos.entries()){
    assert(Math.abs(p.x)+breadth(actors[j])/2<hall.walkWidth/2);
    assert(Math.abs(p.z)+breadth(actors[j])/2<hall.walkDepth/2)
   }
   if(actors.length>1)assert(distance(...pos)>(breadth(actors[0])+breadth(actors[1]))/2+.14)
  }
  for(const [j,shot] of s.shots.entries()){
   if(!shot.frames)continue;
   const t=shotStart(s,j);
   assert(cameraAt(s,t,j).z-cameraAt(s,t+shot.sec-.01,j).z>3)
  }
 }
 console.log('verified',scenes.map(s=>s.shots.length),leader.name,start(leader),second.name,start(second))
}
function offline(){
 const waiting=planScript(seed('第1集 放榜\n\n1-1 学校走廊 内 日\n人物：小满、阿禾\n△ 小满站在楼梯口。阿禾站在公告栏前。'),[]);
 const pair=cast(generateSite(waiting,waiting.sites[0])[0].s);
 assert(pair.length===2&&pair.some(a=>distance(a,hall.entry)<.25)&&distance(...pair)>4);
 const p=seed(scenario.replaceAll('小满','夏岚').replaceAll('阿禾','唐青').replace('两秒','1.5秒').replaceAll('学校走廊','教学楼走廊'));
 const original=JSON.stringify(p);
 const plan=planScript(p,[]),site=plan.sites[0];site.result=generateSite(plan,site);
 verify(scenes(acceptSpaces(plan).project),1.5);
 for(const bay of [0,1,2]){
  site.scenes[1].bay=bay;const changed=generateSite(plan,site);
  const a=moving(changed[1].s)[0];
  assert(Math.abs(a.z-hall.bays[bay].board)<.25);
  assert(!moving(changed[0].s).length)
 }
 const fixed={uid:crypto.randomUUID(),name:'已编排',sec:.6,mm:53,framing:'近景',target:'夏岚'};
 site.scenes[1].bay=1;site.scenes[1].p.drafts=[fixed];
 const tight=generateSite(plan,site)[1];
 assert.equal(tight.s.shots[0].uid,fixed.uid);assert.equal(tight.s.shots[0].mm,53);
 assert(!moving(tight.s).length&&tight.notes.some(t=>t.includes('时长')));
 assert.equal(JSON.stringify(p),original);
 console.log('PASS alternate names, wait, three stops, short draft and isolation')
}
export async function passageCase(page,web=false,source=scenario){
 const {open,snapshot,saveReopen}=stageIO(page,web);
 const click=s=>page.locator(s).first().click();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const wait=()=>page.waitForSelector('#spaceScreen canvas:visible');
 const custom=source!==scenario;
 const capture=async(label,sel)=>{
  if(web||!process.argv.includes('--shots'))return;
  fs.mkdirSync(file('../outputs/'),{recursive:true});
  const path=fileURLToPath(file('../outputs/'+(custom?'长稿':'放榜')+'走廊-'+label+'.png'));
  if(sel)await page.locator(sel).screenshot({path});else await page.screenshot({path})
 };
 const seek=async t=>{
  await page.locator('#spaceTime').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},t);
  await page.waitForFunction(v=>document.querySelector('#spaceClock').textContent.startsWith(v),t.toFixed(2))
 };
 if(!web)await open(seed());
 await click('[data-page=script]');await click('#write');await page.fill('#source',source);
 const build=async()=>{await click('#buildSpaces');await wait();await click('#spaceList button:has-text("学校走廊")');await wait()};
 await build();await click('#spaceScenes [data-take="1"]');await wait();
 const image=()=>page.locator('#spaceScreen canvas').evaluate(c=>c.toDataURL());
 const initial=await image();
 await page.selectOption('#spaces [data-option=bay]','0');await wait();assert.notEqual(await image(),initial);
 await page.selectOption('#spaces [data-option=stop]','window');await wait();await capture('换站位');
 await click('#spaceBack');await click('[data-page=studio]');assert.equal(scenes(await snapshot()).length,0);
 await click('[data-page=script]');await build();
 for(const i of [0,1,2]){
  await click('#spaceScenes [data-take="'+i+'"]');await wait();
  await capture(i+'全貌');
  if(i===2){
   const el=page.locator('#spaces [data-start-walk]').last();
   await el.click();assert.equal(+await page.inputValue('#spaceTime'),+await el.getAttribute('data-start-walk'));
   await capture('跟随')
  }
  const count=await page.locator('#spaceShots button').count()-1;
  for(let j=0;j<count;j++){
   await click('#spaceShots [data-shot="'+j+'"]');await wait();
   const t=+await page.inputValue('#spaceTime');
   await capture(i+'镜'+j,'#spaceScreen canvas');
   if((await page.innerText('#spaceShots .on')).includes('跟移')){
    await seek(t+2);await capture(i+'途中','#spaceScreen canvas')
   }
  }
 }
 await click('#spaceApply');await page.waitForSelector('#spaces',{state:'hidden'});
 const result=await snapshot();verify(scenes(result),custom?.8:2);
 const reopened=await saveReopen(result);
 assert.deepEqual(scenes(reopened),scenes(result));
 const takes=scenes(reopened);
 for(const [index,s] of takes.entries()){
  await click('[data-page=script]');
  await click('[data-part="'+reopened.story.parts.findIndex(p=>p.link===s.uid)+'"]');await click('#editStage');
  if(index===1){
   const eye='#tree .row:has-text("楼梯间") .eye';
   await click(eye);await page.waitForSelector(eye+'.hidden',{state:'attached'});
   await click('#undo');await page.waitForSelector(eye+':not(.hidden)',{state:'attached'})
  }
  for(const a of moving(s)){
   await click('#tree .row:has-text("'+a.name+'")');await click('#checkWalk');
   await page.waitForSelector('#walkReport [data-done]',{state:'attached'});
   assert.equal(await page.locator('#walkReport [data-obstacle]').count(),0,await page.innerText('#walkReport'));
   await click('#walkClose')
  }
  for(const [i,c] of s.shots.entries())for(const a of cast(s).filter(o=>!c.target||c.target===o.name)){
   await page.locator('#clips .clip').nth(i).click();
   await click('#inspectView');await page.selectOption('#cameraReport select',Object.keys(s.items).find(id=>s.items[id]===a));
   await page.waitForSelector('#cameraReport [aria-busy="false"] [data-sample]');
   const checks=await page.locator('#cameraReport [data-sample]').evaluateAll(els=>els.map(el=>[+el.dataset.sample,el.dataset.verdict,el.innerText.match(/可见 (\d+)%/)?.[1]]));
   console.log(index,c.name,a.name,Math.min(...checks.map(r=>+r[2])),[...new Set(checks.map(r=>r[1]))].join('/'));
   if(c.frames)await capture(index+'检查'+a.name,'#cameraReport');
   assert(checks.every(([,v])=>v==='clear'||c.target&&v==='cropped'),JSON.stringify(checks));
   await click('#reportClose')
  }
 }
 await click('[data-page=script]');
 await click('[data-part="'+reopened.story.parts.findIndex(p=>p.link===takes[1].uid)+'"]');await click('#editStage');
 await page.locator('#clips .clip').last().click();const before=await snapshot();
 const mm=+await page.inputValue('#focal')+2;
 await page.locator('#focal').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))},mm);
 const after=await saveReopen(await snapshot()),[first,walk,last]=scenes(after);
 assert.deepEqual(first,scenes(before)[0]);assert.deepEqual(last,scenes(before)[2]);
 assert.equal(walk.shots.at(-1).mm,mm);assert.deepEqual(walk.items,takes[1].items);
 assert.deepEqual(errors,[]);
 if(!web&&process.argv.includes('--sample'))fs.writeFileSync(file('../outputs/'+(custom?'长稿':'放榜')+'走廊.bailang.json'),JSON.stringify(reopened,null,2),{flag:'wx'});
 console.log('PASS',web?'web':'file','passage rendered, camera change isolated, reload twice')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 offline();
 if(!process.argv.includes('--data')){
  const browser=await chromium.launch({channel:process.env.BAILANG_BROWSER||'msedge',args:['--enable-unsafe-swiftshader']});
  try{
   const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(15000);
   await page.goto(file('百浪 · 导演片场.html').href+'#studio');
   const path=process.argv.find(a=>a.endsWith('.txt'));
   await passageCase(page,false,path?fs.readFileSync(path,'utf8'):scenario)
  }finally{await browser.close()}
 }
}
