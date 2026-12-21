const {chromium}=require('playwright-core'),esbuild=require('esbuild'),fs=require('fs');
process.chdir(__dirname);
(async()=>{
 const js=esbuild.buildSync({stdin:{contents:`
 import {setup} from './view.js';
 import {locations,createScene} from './project.js';
 const c=document.querySelector('#stage'),photo=document.querySelector('#film'),view=setup(c);
 const image=canvas=>canvas.toDataURL('image/webp',.8);
 window.count=locations.length;window.renderCover=i=>{
  const d=createScene(i);d.sel='cam';view.update(d);view.stage(false,false);
  view.film(d.shots[0],photo,448);
  return {set:image(c),frame:image(photo)}
 }`,resolveDir:__dirname},bundle:true,write:false,format:'iife'}).outputFiles[0].text;
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-first-run']});
 try{
  const p=await b.newPage();
  await p.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<div id="axis"></div><canvas id="stage" style="width:396px;height:266px"></canvas><canvas id="film"></canvas>'}));
  await p.goto('http://localhost/');
  await p.addScriptTag({content:js});const items=JSON.parse(fs.readFileSync('covers.json')).slice(0,Number(process.argv[2]||8)),count=await p.evaluate(()=>window.count);
  if(!count)throw Error('没有可绘制的布景');
  for(let i=items.length;i<count;i++){
   const item=await p.evaluate(i=>window.renderCover(i),i);if(item.set.length<1200||item.frame.length<700)throw Error('empty '+i);
   items.push(item);if(items.length%10===8){fs.writeFileSync('covers.json',JSON.stringify(items));console.log(items.length)}
  }
  fs.writeFileSync('covers.json',JSON.stringify(items));console.log('Rendered',items.length,'sets')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
