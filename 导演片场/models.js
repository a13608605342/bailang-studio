import {bindLogo,errorKind,logEvent} from './diagnostics.js';
import {visual} from './format.js';
import {decompose} from './pipeline.js';
import {makePrompt,parseAnswer} from './direction.js';
const $=id=>document.getElementById(id);
const endpoints={chat:'chat/completions',responses:'responses',edits:'images/edits'};
const configKey='bailang.providers.v1',profiles={};
const labels={llm:'LLM 文本',image:'图片模型'};
function address(input,protocol){
 let url;
 try{url=new URL(input)}catch{throw Error('请输入完整的接口地址')}
 if(!(url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))||url.username||url.password||url.search||url.hash)
  throw Error('使用 HTTPS 或本机服务地址，地址中请勿附带密钥、参数或锚点');
 const path=url.pathname.replace(/\/+$/,'');
 const tail=Object.values(endpoints).find(v=>path.endsWith('/'+v));
 if(tail&&tail!==endpoints[protocol])throw Error('协议和接口路径不一致，请检查设置');
 if(path.endsWith('/images/generations'))throw Error('场景图必须使用支持参考图的编辑接口');
 url.pathname=tail?path:(path||'/v1')+'/'+endpoints[protocol];
 return url.href
}
function profile(kind,raw){
 const protocol=kind==='image'?'edits':raw.protocol==='responses'?'responses':'chat';
 const model=raw.model.trim(),url=address(raw.url.trim(),protocol);
 if(!model)throw Error('请填写模型名称');
 return {url,protocol,model,key:typeof raw.key==='string'?raw.key.trim():''}
}
for(const k in labels){
 try{profiles[k]=profile(k,JSON.parse(localStorage.getItem(configKey))[k])}catch{}
}
let sequence=0;
async function request(config,body,signal){
 const label='#'+(++sequence)+' '+(!body?'连接测试':config.protocol==='chat'?'Chat':config.protocol==='responses'?'Responses':'图片');
 const start=performance.now(),duration=()=>Math.round(performance.now()-start)+' ms';
 logEvent('模型',label+' · 发送请求');
 try{
  const data=await send(config,body,signal);
  const n=Number(data.usage?.total_tokens);
  logEvent('模型',label+' · 收到响应 · '+duration()+(Number.isFinite(n)?' · '+n+' tokens':''));
  return data
 }catch(e){
  logEvent('模型',label+' · '+errorKind(signal.aborted?signal.reason:e)+' · '+duration(),true);
  throw e
 }
}
async function send(config,body,signal){
 const headers={};
 if(config.key)headers.Authorization='Bearer '+config.key;
 const test=!body;
 if(!test&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const url=test?config.url.slice(0,-endpoints[config.protocol].length)+'models':config.url;
 let response;
 try{
  response=await fetch(url,{method:test?'GET':'POST',headers,signal,body,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
 }catch{
  throw Error(signal.aborted?'已停止等待响应':'请求失败，请检查网络、地址和服务端跨域设置')
 }
 if(!response.ok)throw Error('接口返回 HTTP '+response.status+'，请核对地址、权限和模型参数');
 let data;
 try{data=await response.json()}catch{throw Error('接口未返回 JSON 数据')}
 if(data?.error||!data)throw Error('服务未返回有效结果');
 return data
}
const requestStats=new WeakMap();
function dialog(title,body){
 const el=document.createElement('dialog');el.className='aiDialog';el.id='aiDialog';
 el.innerHTML=`<div class="aiRow"><h2>${title}</h2><div class="spacer"></div><button id="aiClose" aria-label="关闭">×</button></div>${body}<div class="aiProgress" hidden><div><span>处理中</span><time></time></div><progress aria-label="模型处理进度"></progress></div><p id="aiStatus" role="status"></p>`;
 const mark=$('desk').querySelector('img').cloneNode();
 mark.className='logBrand';bindLogo(mark);el.querySelector('.aiRow').prepend(mark);
 document.body.append(el);
 let controller;
 $('aiClose').onclick=()=>el.close();
 el.onclose=()=>{controller?.abort();el.remove()};
 const meter=el.querySelector('.aiProgress'),bar=meter.querySelector('progress');
 const status=msg=>{
  el.querySelector('#aiStatus').textContent=msg;
  const stage=msg.match(/^(?:\d+ \/ [34]　[^·\n]+|分集规划|分集提炼 [0-9 /]+)/);
  if(controller&&stage)logEvent('模型',stage[0].trim()+(msg.includes(' · 校正')||msg.includes(' · 复查')?' · 校验重试':''));
  const step=msg.match(/^(\d+)\s*\/\s*(\d+)/);
  if(step){bar.max=Number(step[2]);bar.value=Number(step[1])-1}
  else bar.removeAttribute('value')
 };
 async function run(fn,timeout=600000){
  if(controller)return;
  controller=new AbortController();
  const task=el.querySelector('#layoutText')?'AI 布景':el.querySelector('#writingInput')?'AI 编剧':el.querySelector('#flowIntro')?'一键拆剧本':el.querySelector('#apiKey')?'模型设置':'模型辅助';
  logEvent('模型',task+' · 开始');
  const stats={calls:0};requestStats.set(controller.signal,stats);
  const timer=setTimeout(()=>controller?.abort(),timeout);
  const controls=[...el.querySelectorAll('input,textarea,button:not(#aiClose),select')].filter(c=>!c.disabled);
  controls.forEach(c=>c.disabled=true);status('正在请求…');
  const since=performance.now(),label=meter.querySelector('span');
  const tick=()=>{
   const sec=Math.floor((performance.now()-since)/1000);
   meter.querySelector('time').textContent='已用 '+Math.floor(sec/60)+' 分 '+String(sec%60).padStart(2,'0')+' 秒';
   if(stats.calls)meter.querySelector('time').textContent+=' · 第 '+stats.calls+' 次请求，等待 '+Math.floor((performance.now()-stats.start)/1000)+' 秒';
   label.textContent=bar.hasAttribute('value')?'第 '+(bar.value+1)+' / '+bar.max+' 阶段':'模型处理中'
  };
  meter.hidden=!el.querySelector('#writingInput,#flowIntro,#layoutText,#relayFlow');
  tick();const clock=setInterval(tick,500);
  if(!meter.hidden)meter.scrollIntoView({block:'nearest'});
  try{
   await fn(controller.signal);
   controller.signal.throwIfAborted();
   logEvent('模型',task+' · 完成 · '+Math.round((performance.now()-since)/1000)+' 秒')
  }catch(e){
   const reason=controller.signal.aborted?(el.open?'任务超时':'关闭窗口取消'):errorKind(e);
   logEvent('模型',task+' · '+reason,true);status(e.message)
  }
  finally{clearInterval(clock);meter.hidden=true;clearTimeout(timer);controller=null;controls.forEach(c=>c.disabled=false)}
 }
 el.showModal();return {el,status,run}
}
export function settings(kind='llm'){
 const drafts={llm:{...profiles.llm},image:{...profiles.image}};
 const {el,status,run}=dialog('模型设置',`
 <div class="aiRow aiTabs"><button data-channel="llm">LLM 文本</button><button data-channel="image">图片模型</button></div>
 <button id="dsPreset">使用 DeepSeek 文本预设</button>
 <label>供应商 · 自定义 OpenAI 兼容接口<select id="protocol"></select></label>
 <label>接口地址<input id="endpoint" autocomplete="off" type="url"></label>
 <label>模型名称<input id="modelName" autocomplete="off" maxlength="180" placeholder="填写供应商给出的模型 ID"></label>
 <label>API Key<div class="aiRow"><input id="apiKey" type="password" autocomplete="off" placeholder="输入 API Key，保存后自动记住"><button id="testApi">测试连接</button></div></label>
 <p>连接测试仅读取模型列表。文本和图片配置分别保存在当前浏览器，包含 API Key。修改接口地址会清空密钥。</p>
 <div class="aiRow"><button id="forgetApi">移除此配置</button><div class="spacer"></div><button id="saveApi" class="go">保存当前配置</button></div>`);
 function show(k){
  kind=k;status('');
  const c=drafts[k];
  for(const b of el.querySelectorAll('[data-channel]'))b.classList.toggle('selected',b.dataset.channel===kind);
  $('protocol').innerHTML=k==='llm'?'<option value="chat">Chat Completions</option><option value="responses">Responses</option>':'<option value="edits">Images Edits · 白模参考图</option>';
  $('protocol').value=c.protocol||(k==='llm'?'chat':'edits');
  $('endpoint').value=c.url||'';$('modelName').value=c.model||'';$('apiKey').value=c.key||'';
  $('endpoint').placeholder='https://api.example.com/v1/'+endpoints[$('protocol').value]
 }
 const read=()=>({protocol:$('protocol').value,url:$('endpoint').value,model:$('modelName').value,key:$('apiKey').value.trim()});
 const current=()=>profile(kind,read());
 const write=()=>{
  try{localStorage.setItem(configKey,JSON.stringify(profiles))}
  catch{status('本地存储不可用，设置仅本页有效');return}
  el.close()
 };
 for(const b of el.querySelectorAll('[data-channel]'))b.onclick=()=>{drafts[kind]=read();show(b.dataset.channel)};
 $('endpoint').oninput=()=>{$('apiKey').value='';status('')};
 $('protocol').onchange=()=>{
  $('endpoint').value=$('endpoint').value.replace(/\/(chat\/completions|responses)\/?$/,'');
  $('endpoint').placeholder='https://api.example.com/v1/'+endpoints[$('protocol').value];status('')
 };
 $('dsPreset').onclick=()=>{
  drafts[kind]=read();
  const url='https://api.deepseek.com/chat/completions';
  drafts.llm={protocol:'chat',model:'deepseek-flash',url,key:drafts.llm.url===url?drafts.llm.key:''};show('llm')
 };
 $('saveApi').onclick=()=>{try{profiles[kind]=current();write()}catch(e){status(e.message)}};
 $('forgetApi').onclick=()=>{delete profiles[kind];write()};
 $('testApi').onclick=()=>run(async signal=>{
  const c=current(),data=await request(c,undefined,signal);
  if(!Array.isArray(data.data))throw Error('未获取模型列表，暂时无法验证连接');
  status(data.data.some(m=>m.id===c.model)?'已连接，列表中包含此模型。尚未调用生成。':'已连接，但列表中未找到此模型。')
 },15000);
 show(kind)
}
export function callDialog(kind,title,body){
 const c=profiles[kind];
 if(!c||(!c.key&&new URL(c.url).hostname==='api.deepseek.com'&&title==='一键拆剧本')){settings(kind);return}
 const ui=dialog(title,`<p id="provider"></p>${body}<p>确认后向上述接口发送预览内容，供应商可能计费。关闭窗口会停止等待。</p><div class="aiRow" id="aiActions"><button id="aiEdit">模型设置</button><div class="spacer"></div><button class="go" id="aiRun">确认发送</button></div>`);
 $('provider').textContent=c.model+' · '+c.url+(c.key?'':' · 未填写密钥');
 $('aiEdit').onclick=()=>{ui.el.close();ui.el.remove();settings(kind)};
 return {...ui,c}
}

export function referenceImage(canvas,name,save,description='',brief={}){
 const ui=callDialog('image',canvas?'白模参考出图':'生成资产参考图',`<div class="aiImages"><figure id="aiSource"><figcaption>白模空镜</figcaption></figure><figure id="aiResult" hidden><figcaption>模型返回</figcaption></figure></div>
 <label>场景要求<textarea id="promptText" rows="3">保持参考图的机位、透视、门窗位置和家具布局。补充真实材质与自然光，生成无人场景图，不添加文字。</textarea></label>`);
 if(!ui)return;
 const {el,run,status}=ui;
 const c={...ui.c};
 if(canvas)$('aiSource').append(canvas);
 else{
  c.url=c.url.replace(/images\/edits$/,'images/generations');
  $('aiSource').hidden=true;$('promptText').value=description;
  $('provider').textContent=c.model+' · '+c.url+(c.key?'':' · 未填写密钥')
 }
 if(visual(brief))$('promptText').value+='\n画风仅作表现参考，保留主体、数量、布局。\n'+visual(brief);
 $('aiRun').onclick=()=>run(async signal=>{
  const prompt=$('promptText').value.trim();
  if(!prompt)throw Error('请填写场景要求');
  let form={model:c.model,prompt};
  if(canvas){
  const image=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
  if(!image||signal.aborted)throw Error('无法获取白模图');
  form=new FormData();form.set('model',c.model);form.set('prompt',prompt);form.set('image',image,'reference.png');
  }
  const result=await request(c,form,signal);
  if(!el.open)return;
  const raw=result.data?.[0]?.b64_json;
  if(!raw||typeof raw!=='string'||raw.length>42000000)throw Error('需要接口返回 b64_json 图片数据，暂不读取外链。');
  let bitmap;
  try{
   const binary=atob(raw);
   bitmap=await createImageBitmap(new Blob([Uint8Array.from(binary,x=>x.charCodeAt(0))]))
  }catch{throw Error('无法解析服务返回的图片')}
  if(!el.open){bitmap.close();return}
  const dest=document.createElement('canvas');dest.width=bitmap.width;dest.height=bitmap.height;
  dest.getContext('2d').drawImage(bitmap,0,0);bitmap.close();
  const png=await new Promise(ok=>dest.toBlob(ok,'image/png'));
  if(!el.open)return;
  if(!png)throw Error('无法保存图片，请检查返回尺寸');
  $('aiResult').hidden=false;$('aiResult').append(dest);
  $('aiRun').hidden=true;
  const file=new File([png],name,{type:'image/png'});
  for(const [title,fn] of [['下载 PNG',()=>{
   const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }],['存入剧目',()=>{el.close();save(file,{model:c.model,protocol:c.protocol,width:dest.width,height:dest.height})}]]){
   const b=document.createElement('button');b.textContent=title;b.onclick=fn;$('aiActions').append(b)
  }
  status('请核对机位、陈设与门窗。结果不会替换分镜取景图。')
 })
}

export function advise(kind,input,ctx,apply){
 const title=({write:'生成剧本',parse:'智能拆场',shots:'智能拆镜',blocking:'智能选景与站位',build:'按剧本搭景',art:'参考图提示词'})[kind];
 const ui=callDialog('llm',title,`<label>将发送以下内容<textarea readonly id="promptText"></textarea></label><pre id="suggestions" hidden></pre>`);
 if(!ui)return;
 const {el,c,run,status}=ui,prompt=$('promptText');prompt.value=makePrompt(kind,input);
 $('aiRun').onclick=()=>run(async signal=>{
  const args=c.protocol==='chat'?{model:c.model,messages:[{role:'user',content:prompt.value}]}:{model:c.model,input:prompt.value};
  if(new URL(c.url).hostname==='api.deepseek.com'&&c.protocol==='chat')Object.assign(args,{response_format:{type:'json_object'},thinking:{type:'enabled'},max_tokens:16384});
  const data=await request(c,args,signal);
  if(!el.open)return;
  const raw=c.protocol==='chat'?data.choices?.[0]?.message?.content:data.output_text||data.output?.flatMap(m=>m.content||[]).map(x=>x.text).join('');
  let result;
  try{result=parseAnswer(kind,raw,ctx)}catch(e){throw Error(e instanceof SyntaxError?'返回内容无法解析，未修改剧目。':e.message)}
  const preview=$('suggestions');preview.hidden=false;
  preview.textContent=typeof result==='string'?result:kind==='parse'?result.map((r,i)=>`${i+1}　${r.place} · ${r.when}　${r.lines.length} 行\n${r.people.join('、')}　${r.props.join('、')}　${r.template}`).join('\n\n'):
   kind==='shots'?result.map((r,i)=>`${i+1}　${r.name} · ${r.sec} 秒 · ${r.framing}\n${r.description}\n${r.dialogue}`).join('\n\n'):
   [result.template+' · '+result.light,...result.actors.concat(result.items).map(o=>`${o.name}　X ${o.x}　Z ${o.z}　${o.yaw}°${o.keys?'　含走位':''}`)].join('\n');
  $('aiRun').hidden=true;
  const add=document.createElement('button');add.id=kind==='shots'?'appendAi':'acceptProposal';add.className='go';add.textContent=kind==='shots'?'追加分镜':['blocking','build'].includes(kind)?'预览搭景':kind==='write'?'放入编辑器':'采用建议';
  add.onclick=()=>{try{if(apply(result)!==false)el.close()}catch(e){status(e.message)}};
  $('aiActions').append(add);status('请检查建议，确认后再采用。')
 })
}

export function jsonClient(c,signal){return async prompt=>{
   signal.throwIfAborted();
   const args=c.protocol==='chat'?{model:c.model,messages:[{role:'user',content:prompt}]}:{model:c.model,input:prompt};
   if(new URL(c.url).hostname==='api.deepseek.com'&&c.protocol==='chat')Object.assign(args,{response_format:{type:'json_object'},thinking:{type:'enabled'},max_tokens:16384});
   const stats=requestStats.get(signal);
   if(stats){stats.calls++;stats.start=performance.now()}
   const timeout=AbortSignal.timeout(600000);
   const response=await request(c,args,AbortSignal.any([signal,timeout])).catch(e=>{
    if(timeout.aborted)throw Error('本次模型请求已等待 10 分钟，已超时。请在当前窗口重试。');
    throw e
   });
   signal.throwIfAborted();
   if(response.choices?.[0]?.finish_reason==='length'||response.status==='incomplete')throw Error('模型输出被截断，请提高输出上限或分集处理。未应用。');
   const content=c.protocol==='chat'?response.choices?.[0]?.message?.content:response.output_text||response.output?.flatMap(m=>m.content||[]).map(x=>x.text).join('');
   if(!content)throw Error('模型没有返回文本，未应用');return content
  }}
export function breakdownDialog(data,apply){
 const source=data.source,brief=structuredClone(data.brief||{}),cache=new Map();
 const ui=callDialog('llm','一键拆剧本',`<div id="flowIntro"><p>分场与资产　→　故事设定与分集　→　正文与导演分镜　→　连续性复核</p>
 <label>原稿预览<textarea readonly id="flowSource"></textarea></label>
 <p>按段、逐场多次调用。发送原稿、故事设定、大纲、风格提示词、画幅及中间结果。失败时可在此窗口重试，已通过的步骤会保留。</p></div><div id="flowPreview" hidden><div class="aiRow" id="flowTabs"></div><pre id="flowContent"></pre><div id="flowCount"></div></div>`);
 if(!ui)return;
 const {el,c,run,status}=ui;el.classList.add('breakdownDialog');$('aiClose').title='关闭并放弃未采用的结果';
 const sourceBox=$('flowSource');sourceBox.value=source+'\n\n【设定】\n'+JSON.stringify(brief,null,2);
 const button=$('aiRun'),edit=$('aiEdit');
 button.textContent='开始拆解';
 button.onclick=()=>run(async signal=>{
  button.textContent='继续拆解';
  const result=await decompose(source,brief,jsonClient(c,signal),status,cache);
  if(!el.open||signal.aborted)return;
  const {parts,brief:b,report}=result;
  const head=(p,i)=>p.info.episode+'　场 '+(i+1)+'　'+[p.place,p.space,p.when].join(' · ');
  const views={
   '故事设定':[b.idea,b.hook,b.synopsis,b.audience].join('\n\n'),
   '分集大纲':b.outline,
   '剧本正文':parts.map((p,i)=>head(p,i)+'\n'+p.info.body).join('\n\n'),
   '分镜剧本':parts.map((p,i)=>head(p,i)+'\n'+p.info.blocking+'\n'+p.drafts.map((c,j)=>`\n${j+1}　${c.name}　${c.framing}　${c.mm} mm　${c.sec} s\n${c.description}\n${c.intention}\n${c.dialogue}`).join('\n')).join('\n\n'),
   '资产与接戏':parts.map((p,i)=>head(p,i)+'\n'+p.info.assets.map(a=>a.name+'　'+a.detail).join('\n')+'\n接戏　'+p.info.continuity).join('\n\n'),
   '复核意见':report
  };
  $('flowIntro').hidden=true;$('flowPreview').hidden=false;
  $('aiActions').previousElementSibling.textContent='本轮调用已结束。采用结果只更新当前剧目。请检查角色知情范围、引语归属和跨场道具状态。';
  for(const [name,text] of Object.entries(views)){
   const tab=document.createElement('button');tab.textContent=name;$('flowTabs').append(tab);
   tab.onclick=()=>{for(const b of $('flowTabs').children)b.classList.toggle('selected',b===tab);$('flowContent').textContent=text;$('flowContent').scrollTop=0}
  }
  $('flowTabs').firstChild.click();
  const assets=new Set(parts.flatMap(p=>['场景 '+p.place,...p.info.assets.map(a=>a.type+a.name)]));
  $('flowCount').textContent=parts.length+' 场　·　'+parts.reduce((n,p)=>n+p.drafts.length,0)+' 镜　·　'+assets.size+' 项资产　·　'+(report.match(/待核对 ·/g)||[]).length+' 条待核对';
  button.hidden=edit.hidden=true;
  const accept=document.createElement('button');accept.className='go';accept.id='applyBreakdown';accept.textContent='采用拆解结果';
  accept.onclick=()=>{try{if(apply(structuredClone(result))!==false)el.close()}catch(e){status(e.message)}};
  $('aiActions').append(accept);
  status('采用后更新设定、大纲和未关联的分镜草稿。保留原稿及已有片场，已关联场次的建议单独列出。')
 },7200000)
}
