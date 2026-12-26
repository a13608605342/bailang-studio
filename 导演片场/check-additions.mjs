import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createProject,createScene,decode} from './project.js';
import {identify} from './cuts.js';
import {generate,update,libraryRows} from './check-reflow.mjs';
import {planReflow,acceptReflow,changesOf,selectedStage,conflicts,chooseChange} from './space-reflow.js';
import {revisionPending} from './space-record.js';
import {stageIO} from './check-stage-io.mjs';

const file=p=>new URL(p,import.meta.url);
const text='第1集 迟到\n\n1-1 小餐厅 内 日\n人物：阿青\n△ 阿青望向窗外。\n\n1-2 小餐厅 内 夜\n人物：阿青\n△ 阿青在等人。\n\n1-3 小餐厅 内 清晨\n人物：阿青、陆川\n△ 陆川背对着阿青。';
const rewrite=text.replace('人物：阿青\n△ 阿青在等人。','人物：阿青、陆川\n△ 阿青在等人。餐桌上放着一封信封。右侧有一个纸箱。\n△ 陆川从门口走到纸箱旁。');
const stage=(p,i=1)=>p.scenes.find(s=>s.uid===p.story.parts[i].link);
const find=(s,name)=>Object.values(s.items).find(o=>!o.hide&&o.name===name);
const all=t=>new Set(changesOf(t).map(r=>r.uid));
const reopen=p=>decode(JSON.stringify(p));
function checkNew(s,base){
 assert(find(s,'陆川')?.keys?.some(k=>k.action==='walk'),'missing walk');
 assert(find(s,'信封')?.y>.5,'missing table placement');
 assert.equal(find(s,'纸箱')?.y,0);
 const end=find(s,'陆川').keys.at(-1),box=find(s,'纸箱');
 assert(Math.hypot(end.x-box.x,end.z-box.z)<1.8,'unreachable prop');
 assert(s.shots.slice(base.shots.length).some(c=>c.target==='陆川'));
 assert.deepEqual(s.shots[0],base.shots[0]);assert.deepEqual(find(s,'阿青'),find(base,'阿青'));
 assert.deepEqual(s.shell,base.shell);
 assert.deepEqual(s.shots.slice(0,base.shots.length).map(c=>[c.uid,c.sec]),base.shots.map(c=>[c.uid,c.sec]))
}
export function additionData(){
 const rows=libraryRows(),p=generate(text,rows),s=stage(p);
 const person=find(s,'阿青');
 person.keys=[{x:person.x,y:0,z:person.z,yaw:person.yaw,time:0}];
 s.shots[0].mm=65;s.cut=s.shots.map(c=>c.uid).reverse();
 update(p,rewrite);
 const before=JSON.stringify(p),part=p.story.parts[1],proposal=planReflow(p,part,rows),ids=all(proposal);
 const extra=proposal.items.filter(r=>r.added&&r.next);
 assert.equal(extra.length,3,JSON.stringify([extra.map(r=>r.label),proposal.notes]));
 assert.equal(conflicts(proposal,ids),'');
 const actor=extra.find(r=>r.label==='陆川'),box=extra.find(r=>r.label==='纸箱');
 assert(actor.requires?.includes(box.uid));
 const full=acceptReflow(p,proposal,ids);checkNew(full,s);
 assert.equal(find(full,'陆川').kind,find(stage(p,2),'陆川').kind);
 assert.deepEqual(full.cut.slice(0,s.shots.length),s.cut);
 assert.equal(before,JSON.stringify(p));
 chooseChange(proposal,ids,box.uid,false);
 assert(!ids.has(actor.uid));
 assert(!proposal.shots.some(r=>ids.has(r.uid)&&r.requires?.includes(actor.uid)));
 assert.throws(()=>acceptReflow(p,proposal,new Set([actor.uid])),/关联/);
 const partial=acceptReflow(p,proposal,ids);
 assert(find(partial,'信封')&&!find(partial,'陆川')&&!find(partial,'纸箱'));
 assert.deepEqual(selectedStage(proposal,new Set()),s);
 const retry=structuredClone(p);Object.assign(stage(retry),partial);
 assert.equal(planReflow(retry,retry.story.parts[1],rows).items.filter(r=>r.added&&r.next).length,2);
 const count=structuredClone(retry);update(count,rewrite.replace('一封','两封'));
 const more=planReflow(count,count.story.parts[1],rows);
 assert.equal(more.items.filter(r=>r.added&&r.next?.kind==='letter').length,1,more.notes.join(' '));
 const crowded=structuredClone(p),packed=stage(crowded);
 while(Object.keys(packed.items).length<50)packed.items['extra'+(++packed.seq)]={...person,uid:crypto.randomUUID(),hide:true};
 const fullStage=planReflow(crowded,crowded.story.parts[1],rows);
 assert(!fullStage.items.some(r=>r.added));assert(fullStage.notes.some(n=>n.includes('已满')));
 Object.assign(s,full);
 const saved=reopen(p),part2=saved.story.parts[1],done=stage(saved);
 assert.equal(changesOf(planReflow(saved,part2,rows)).length,0);
 assert(!revisionPending(part2,done));
 part2.people.push('宋然');assert(revisionPending(part2,done));
 const roster=planReflow(saved,part2,rows);
 assert(roster.items.some(r=>r.added&&r.label==='宋然'&&r.next),roster.notes.join(' '));
 find(done,'信封').hide=true;
 const hidden=planReflow(saved,part2,rows);
 assert(!hidden.items.some(r=>r.added&&r.label==='信封'));
 assert(hidden.notes.some(n=>n.includes('隐藏')));
 const bad=structuredClone(saved);stage(bad).rehearsal.inventory[0][1]=-2;
 assert.throws(()=>reopen(bad),/调度基准/);
 const old=structuredClone(p);delete stage(old).rehearsal.inventory;delete stage(old).rehearsal.roster;reopen(old);

 const raw='第1集 守候\n\n1-1 候场室 内 日\n人物：小方\n△ 小方在等人。';
 const empty=generate(raw,rows);
 update(empty,raw+'\n△ 一张餐桌上放着一封信封。\n△ 小方从门口走到餐桌前。');
 const withHost=planReflow(empty,empty.story.parts[0],rows);
 const table=withHost.items.find(r=>r.added&&r.next?.asset),letter=withHost.items.find(r=>r.label==='信封');
 assert(table&&letter?.requires.includes(table.uid),withHost.notes.join(' '));
 const keep=all(withHost);chooseChange(withHost,keep,table.uid,false);
 assert(!keep.has(letter.uid));assert(!find(selectedStage(withHost,keep),'信封'));
 const missing=generate(raw,rows),a=missing.story.parts[0];
 a.props.push('信封','无匹配样品');a.people.push('旁人');
 a.info={assets:[{name:'旁人',voiceOnly:true}]};
 const loose=planReflow(missing,a,rows);
 assert(!changesOf(loose).length);
 assert.match(loose.notes.join(' '),/台面/);assert.match(loose.notes.join(' '),/未匹配/);
 a.info.body='关宁：我来了。\n△ 关宁从门口走到窗边。';
 const body=planReflow(missing,a,rows,true);
 assert(body.items.some(r=>r.label==='关宁'&&r.added&&r.next?.keys),body.notes.join(' '));
 const moving=generate(raw.replace('在等人','从门口走到窗边'),rows),manual=find(stage(moving,0),'小方');
 manual.keys[0].yaw=53;
 update(moving,moving.story.source.replace('小方\n','小方、余浩\n')+'\n△ 余浩从门口快步走到右侧。\n洪亮（画外音）：等等。');
 const avoid=planReflow(moving,moving.story.parts[0],rows);
 assert(avoid.items.some(r=>r.added&&r.label==='余浩'&&r.next),avoid.notes.join(' '));
 assert(!avoid.items.some(r=>r.label==='洪亮'));
 assert.deepEqual(find(acceptReflow(moving,avoid,all(avoid)),'小方'),manual);
 const hall='第1集 值日\n\n1-1 学校走廊 内 日\n人物：秦老师\n△ 秦老师在公告栏前停下。';
 const corridor=generate(hall,rows);
 update(corridor,hall.replace('秦老师\n','秦老师、晓禾\n')+'\n△ 晓禾从楼梯口跑到窗边。右侧有一个书包。');
 const route=planReflow(corridor,corridor.story.parts[0],rows);
 assert(route.items.some(r=>r.label==='晓禾'&&r.next?.keys?.some(k=>k.action==='run')),route.notes.join(' '));
 const taken=acceptReflow(corridor,route,all(route));
 assert(find(taken,'书包'));assert.deepEqual(find(taken,'秦老师'),find(stage(corridor,0),'秦老师'));
 console.log('PASS additions, cast, table/floor, dependencies, hold edits, counts, repeat, corridor, body, voice, legacy, missing supports')
}
export async function additionCase(page,web=false){
 const {open,snapshot,saveReopen}=stageIO(page,web);
 const click=s=>page.locator(s).first().click();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(!web){
  const fresh=createProject('补入回归');fresh.scenes=[createScene(6)];
  fresh.story={source:'',parsed:'',parts:[],brief:{ratio:'16:9'}};identify(fresh);await open(fresh)
 }
 await click('[data-page=script]');await click('#write');await page.fill('#source',text);
 await click('#buildSpaces');await page.waitForSelector('#spaceScreen canvas:visible');
 await click('#spaceApply');await page.waitForSelector('#spaces',{state:'hidden'});
 await click('[data-page=script]');await click('[data-part="1"]');await click('#editStage');
 await page.locator('#focal').evaluate(el=>{el.value=68;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))});
 await click('#tree .row:has-text("阿青")');await click('#toggleKey');
 const base=await saveReopen(await snapshot()),s=stage(base);
 assert.equal(s.shots[0].mm,68);assert(find(s,'阿青').keys?.length);
 await click('[data-page=script]');await click('#write');await page.fill('#source',rewrite);
 await click('#parseScript');await click('[data-part="1"]');
 const preview=async()=>{
  await click('#reflowStage');
  await page.waitForFunction(()=>document.querySelector('#flowList p')||document.querySelector('#flowStatus.warn'));
  assert.equal(await page.isDisabled('#flowApply'),false,await page.innerText('#reflow'));
  assert.match(await page.innerText('#flowList details'),/阿青/);
  assert.match(await page.innerText('#flowList details'),/CAM 01/);
  assert.match(await page.innerText('#flowList'),/新增人物与道具 · 3/);
  await click('#flowShots button:has-text("陆川")');
  assert.match(await page.innerText('#flowShot'),/陆川/);
  assert(await page.locator('#flowNext').evaluate(c=>c.width>400&&c.getBoundingClientRect().height>100))
 };
 await preview();
 if(!web&&process.argv.includes('--shot')){
  fs.mkdirSync(file('../outputs/'),{recursive:true});
  await page.screenshot({path:fileURLToPath(file('../outputs/改稿自动补入.png'))})
 }
 const box=page.locator('#flowList [aria-label="纸箱"]'),actor=page.locator('#flowList [aria-label="陆川"]');
 await box.uncheck();assert(await actor.isDisabled()&&!await actor.isChecked());
 assert.equal(await page.locator('#flowShots button:has-text("陆川")').count(),0);
 await click('#reflow [data-close]');await click('#editStage');
 const canceled=stage(await snapshot());assert.deepEqual(canceled.items,s.items);assert.deepEqual(canceled.shots,s.shots);
 await click('[data-page=script]');await preview();
 await click('#flowApply');await page.waitForSelector('#reflow',{state:'hidden'});
 const adopted=await snapshot();checkNew(stage(adopted),s);
 await click('#undo');const undo=stage(await snapshot());
 assert.deepEqual(undo.items,s.items);assert.deepEqual(undo.shots,s.shots);assert.equal(undo.seq,s.seq);assert.deepEqual(undo.rehearsal,s.rehearsal);
 await click('#redo');const final=await saveReopen(await snapshot()),done=stage(final);
 checkNew(done,s);assert.deepEqual(done.rehearsal,stage(adopted).rehearsal);
 for(const i of [0,2])assert.deepEqual(stage(final,i),stage(base,i));
 assert.equal(final.scenes.length,base.scenes.length);assert.deepEqual(errors,[]);
 console.log('PASS',web?'web':'file','supplement, compare pickup camera, deselect, cancel, apply, undo/redo, hand edits, isolation, reload twice')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(!process.argv.includes('--ui'))additionData();
 if(!process.argv.includes('--data')){
  const browser=await chromium.launch({channel:process.env.BAILANG_BROWSER||'msedge',args:['--enable-unsafe-swiftshader']});
  try{
   const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(18000);
   await page.goto(file('百浪 · 导演片场.html').href+'#studio');
   await additionCase(page)
  }finally{await browser.close()}
 }
}
