const fs=require('fs');
process.chdir(__dirname);
const online=process.argv.includes('--local-web');
const js=require('esbuild').buildSync({entryPoints:['editor.js'],bundle:true,define:online?{localStorage:'window.studioStore'}:{},minify:true,write:false,target:'chrome115'}).outputFiles[0].text;
const read=file=>fs.readFileSync(file,'utf8');
function offline(){
 const root='../本地双端/data/objects/models',latest=JSON.parse(read(root+'/manifest.json')).releaseId;
 const releases={},blobs={};
 for(const id of fs.readdirSync(root+'/releases')){
  const dir=root+'/releases/'+id;
  if(!fs.existsSync(dir+'/manifest.json'))continue;
  const {assets}=JSON.parse(read(dir+'/manifest.json'));
  releases[id]=assets.map(({id,name,rev,sha256,category,role,state,placement,aliases,tags,functions:uses,size,anchors,thumb,model})=>{
   blobs[sha256]??=fs.readFileSync(dir+'/'+model).toString('base64');
   return {id,name,rev,sha256,category,role,state,placement,aliases,tags,functions:uses,size,anchors,thumb:'data:image/'+(thumb.endsWith('webp')?'webp':'png')+';base64,'+fs.readFileSync(dir+'/'+thumb).toString('base64')}
  })
 }
 if(!releases[latest])throw Error('请先发布模型库');
 return 'window.atomBundle='+JSON.stringify({latest,releases,blobs})+';'
}
fs.writeFileSync(online?'../本地双端/stage.html':'百浪 · 导演片场.html',read('layout.html')
 .replace('<body>',online?'<body><script>window.studioAccount=/*ACCOUNT*/</script><script src="/workspace.js"></script>':'<body>')
 .replace('/*style*/',()=>['style','pre','workbench','script-room','creative','space-panel'].map(name=>read(name+'.css')).join('\n'))
 .replace('/*app*/',()=>((online?"":offline())+js).replace(/<\/script/gi,'<\\/script'))
 .replace('/*license*/',()=>read('../LICENSE')+'\n'+read('../THIRD_PARTY.md')+'\n'+require('./drama-skills.json').license+'\n'+read('node_modules/three/LICENSE')+'\nSAT.js\n'+read('node_modules/sat/LICENSE')+'\nMediabunny 1.66.7 https://github.com/Vanilagy/mediabunny\n'+read('node_modules/mediabunny/LICENSE')));
