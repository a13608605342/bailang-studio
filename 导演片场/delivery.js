import {dimensions,aspects} from './format.js';
import {Output,Mp4OutputFormat,BufferTarget,CanvasSource,canEncodeVideo} from 'mediabunny';
import {cutAt,cutLength,orderOf,takeLength,cutStart} from './cuts.js';
import {shotStart,round} from './motion.js';
import {cameraAt} from './camera-motion.js';
const $=id=>document.getElementById(id);
function download(file,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export function exportBoards(p){
 const rows=[['场次','场景','镜号','镜头','对白','原文','画面','秒','景别意图','焦距 mm','运镜意图','备注','镜头 ID','片场 ID','表演入点','表演出点']];
 const linked=new Set();
 function add(part,index,s){
  if(s)linked.add(s);
  const list=s?orderOf(s).map(i=>s.shots[i]):part.drafts||[];
  list.forEach((c,j)=>{
   const start=s?shotStart(s,s.shots.indexOf(c)):0;
   rows.push([index,part.place,j+1,c.name,c.dialogue,c.beat,c.description,takeLength(c),c.framing,c.mm,c.intention,c.note,c.uid,s?.uid,s?round(start+(c.inSec||0)):'',s?round(start+(c.outSec??c.sec)):''])
  })
 }
 p.story?.parts.forEach((a,i)=>add(a,i+1,p.scenes.find(s=>s.uid&&s.uid===a.link)));
 p.scenes.forEach((s,i)=>{if(!linked.has(s))add({place:s.name},'独立 '+(i+1),s)});
 const field=v=>{const s=String(v??'');return '"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'};
 download(new Blob(['\ufeff'+rows.map(r=>r.map(field).join(',')).join('\r\n')],{type:'text/csv'}),p.name+'_分镜表.csv')
}
export function deliver(p,current,view,restore,shot){
 const modal=document.createElement('dialog');modal.id='delivery';modal.className='aiDialog';
 const linked=(p.story?.parts||[]).map(a=>p.scenes.find(s=>s.uid&&s.uid===a.link)).filter(Boolean);
 const missing=(p.story?.parts.length||0)-linked.length;
 modal.innerHTML=`<div class="aiRow"><h2>导出预演</h2><div class="spacer"></div><button id="closeDelivery">关闭</button></div>
 <label>范围<select id="exportScope"><option value="one">当前镜头</option><option value="scene" selected>当前场次</option>
 <option value="linked" ${linked.length?'':'disabled'}>剧本顺序 · ${linked.length} 场已布景</option><option value="all">全部片场 · 按片场顺序</option></select></label>
 <div class="aiRow"><label>长边<select id="videoSize"><option>640</option><option selected>1280</option><option>1920</option></select></label>
 <label>帧率<select id="videoRate"><option>12</option><option selected>24</option><option>25</option><option>30</option></select></label>
 <label>材质<select id="videoLook"><option value="white">白模</option><option value="original">原色</option><option value="cast">角色分色</option></select></label></div>
 <p id="videoSummary"></p><progress id="encoding" max="1" value="0" hidden></progress><p id="encodeMessage"></p>
 <video controls id="rendered" hidden></video><div class="aiRow"><button id="abortEncoding" hidden>停止导出</button><div class="spacer"></div><button id="saveMovie" hidden>保存 MP4</button><button id="encode" class="go">生成 MP4</button></div>`;
 document.body.append(modal);modal.showModal();
 const ratio=$('ratioMode').value,aspect=aspects[ratio];
 let busy=false,stop=false,url='';
 const scope=()=>$('exportScope').value;
 const timeline=()=>(scope()==='all'?p.scenes:scope()==='linked'?linked:[current]).map(s=>({s,len:scope()==='one'?takeLength(s.shots[shot]):cutLength(s)}));
 const total=()=>round(timeline().reduce((t,r)=>t+r.len,0));
 function summary(){
  $('videoSummary').textContent=ratio+' · '+total()+' 秒 · 无声视频，采用分镜剪辑顺序和入出点。'+(scope()==='linked'&&missing?'跳过 '+missing+' 场未布景内容。':'');
  if(url)URL.revokeObjectURL(url);url='';$('rendered').hidden=$('saveMovie').hidden=true;$('rendered').removeAttribute('src');$('rendered').load();$('encodeMessage').textContent=''
 }
 modal.onchange=summary;summary();
 modal.oncancel=e=>{if(busy){e.preventDefault();stop=true}};
 $('closeDelivery').onclick=()=>modal.close();$('abortEncoding').onclick=()=>stop=true;
 modal.onclose=()=>{if(url)URL.revokeObjectURL(url);modal.remove()};
 $('encode').onclick=async()=>{
  if(busy)return;summary();
  const fps=+$('videoRate').value,w=+$('videoSize').value,[width,height]=dimensions(w,aspect),bitrate=Math.round(w*w*2.3);
  const board=document.createElement('canvas');board.width=width;board.height=height;
  const duration=total(),count=Math.ceil(duration*fps-1e-6),queue=timeline();
  if(duration*bitrate/8>360000000){$('encodeMessage').textContent='导出预计超过 360 MB，请分场导出或降低分辨率。';return}
  busy=true;stop=false;
  const lock=[...modal.querySelectorAll('select,#closeDelivery,#encode')];lock.forEach(o=>o.disabled=true);
  $('abortEncoding').hidden=$('encoding').hidden=false;
  let output,active,lastShot=-1,dynamic=true;
  try{
   let codec;
   for(const k of ['avc','vp9'])if(await canEncodeVideo(k,{width,height,bitrate})){codec=k;break}
   if(!codec)throw Error('当前浏览器没有可用的视频编码器，请使用桌面版 Edge 或 Chrome。');
   const target=new BufferTarget();output=new Output({target,format:new Mp4OutputFormat({fastStart:'in-memory'})});
   const video=new CanvasSource(board,{codec,bitrate});output.addVideoTrack(video,{frameRate:fps});await output.start();
   let part=0,base=0;
   for(let f=0;f<count;f++){
    if(stop)throw Error('已停止导出');
    const time=f/fps;
    while(part<queue.length-1&&time>=round(base+queue[part].len)){base=round(base+queue[part].len);part++}
    const {s}=queue[part];
    if(active!==s){
     view.update(s,true);active=s;lastShot=-1;
     dynamic=Object.values(s.items).some(o=>!o.hide&&(o.states?.length||o.keys?.length||o.moves?.length))
    }
    const at=cutAt(s,time-base+(scope()==='one'?cutStart(s,shot):0));
    if(lastShot!==at.i||dynamic||s.shots[at.i].frames?.length||s.shots[at.i].follow){
     view.frameAt(s,at.time,true);view.film(cameraAt(s,at.time,at.i,true),board,w,$('videoLook').value,aspect);lastShot=at.i
    }
    await video.add(time,Math.min(1/fps,duration-time));
    if(f%4===0||f===count-1){
     $('encoding').value=(f+1)/count;$('encodeMessage').textContent='第 '+(part+1)+' 场　'+(f+1)+' / '+count+' 帧';
     await new Promise(ok=>setTimeout(ok,0))
    }
   }
   video.close();await output.finalize();output=null;
   const file=new Blob([target.buffer],{type:'video/mp4'});
   $('encodeMessage').textContent=width+' × '+height+' · '+fps+' fps · '+codec.toUpperCase()+' · '+(file.size/1048576).toFixed(2)+' MB';
   $('saveMovie').hidden=$('rendered').hidden=false;
   $('rendered').src=url=URL.createObjectURL(file);
   $('saveMovie').onclick=()=>download(file,p.name+'_'+scope()+'_预演.mp4')
  }catch(e){if(output)await output.cancel().catch(()=>{});$('encodeMessage').textContent=e.message}
  finally{busy=false;lock.forEach(o=>o.disabled=false);$('abortEncoding').hidden=$('encoding').hidden=true;view.update(current,true);restore()}
 }
}
