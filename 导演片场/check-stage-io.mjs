import fs from 'node:fs';
import {decode} from './project.js';

export function stageIO(page,web){
 const click=selector=>page.locator(selector).first().click();
 const open=async obj=>{
  await page.setInputFiles('#load',{name:'fixture.bailang.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
  await click('#accept');await page.waitForSelector('#drama',{state:'hidden'})
 };
 const snapshot=async()=>{
  const download=page.waitForEvent('download');
  await click('#project');await click('#downloadCopy');
  const path=await (await download).path();await click('#closeDrama');
  return decode(fs.readFileSync(path,'utf8'))
 };
 const saveReopen=async before=>{
  if(!web){await open(before);return snapshot()}
  await click('[data-page=script]');await click('#openSpace');
  await page.waitForSelector('#mySpace output:text("共"), #mySpace output:text("空间里")');
  await click('#syncSpace');await page.waitForSelector('#mySpace output:text("已保存")');
  await click('#closeSpace');await page.reload();await page.waitForSelector('#openSpace');
  await click('#openSpace');await page.waitForSelector('#spaceRows button');
  page.once('dialog',d=>d.accept());await click('#spaceRows button');await page.waitForSelector('#mySpace',{state:'hidden'});
  await click('[data-page=studio]');return snapshot()
 };
 return {open,snapshot,saveReopen}
}
