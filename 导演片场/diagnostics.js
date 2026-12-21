const key='bailang.diagnostics.v1',limit=500,session=crypto.randomUUID().slice(0,6);
let rows=[],panel,paint=()=>{},persistent=true;
try{const old=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(old))rows=old.filter(r=>typeof r?.text==='string').slice(-limit)}catch{}
function store(){
 try{localStorage.setItem(key,JSON.stringify(rows));persistent=true}catch{persistent=false}
 paint()
}
// Only pass fixed labels, counts and status codes here. Never log payloads or exception messages.
export function logEvent(area,text,error=false){
 rows.push({at:new Date().toISOString(),session,area,text,error});
 if(rows.length>limit)rows.shift();
 store()
}
export function errorKind(e){
 const message=String(e?.message||'');
 const http=message.match(/HTTP (\d{3})/);
 if(http)return 'HTTP '+http[1];
 if(e?.name==='AbortError')return '已取消';
 if(e?.name==='TimeoutError'||message.includes('超时'))return '超时';
 if(/权限|读写授权/.test(message)||e?.name==='NotAllowedError')return '权限不足';
 if(/磁盘中的剧目/.test(message))return '磁盘版本冲突';
 if(/JSON/.test(message))return 'JSON 解析失败';
 if(/截断/.test(message))return '输出被截断';
 if(/跨域|网络/.test(message))return '网络或跨域失败';
 if(/未找到|移动/.test(message)||e?.name==='NotFoundError')return '文件不存在';
 return ['TypeError','RangeError','SyntaxError','QuotaExceededError','ReferenceError'].includes(e?.name)?e.name:'处理或校验失败'
}
export function openLogs(){
 if(!panel){
  panel=document.createElement('dialog');panel.id='diagnostics';
  panel.innerHTML='<section><strong>运行日志</strong><select aria-label="筛选日志"><option>全部</option><option>异常</option><option>模型</option><option>存储</option><option>系统</option></select><button>导出 JSON</button><button>清空</button><button aria-label="关闭日志">关闭</button></section><small></small><pre></pre>';
  document.body.append(panel);
  const [download,clear,close]=panel.querySelectorAll('button'),filter=panel.querySelector('select'),out=panel.querySelector('pre');
  const visible=()=>rows.filter(r=>filter.value==='全部'||(filter.value==='异常'?r.error:r.area===filter.value));
  paint=()=>{
   if(!panel.open)return;
   const list=visible();
   panel.querySelector('small').textContent=(persistent?'本机最近 500 条':'当前页面 · 本地存储不可用')+'　/　显示 '+list.length+' 条　/　当前会话 '+session;
   out.textContent=list.slice().reverse().map(r=>new Date(r.at).toLocaleString('zh-CN',{hour12:false})+'  '+r.session+'  '+(r.error?'! ':'')+r.area+'  '+r.text).join('\n')||'暂无记录'
  };
  filter.onchange=paint;close.onclick=()=>panel.close();
  clear.onclick=()=>{if(confirm('清空本机当前账号的全部运行日志？')){rows=[];store()}};
  download.onclick=()=>{
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(visible(),null,2)],{type:'application/json'}));
   a.download='百浪日志-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
 }
 if(!panel.open)panel.showModal();paint()
}
export function bindLogo(node,normal){
 let count=0,timer;
 node.addEventListener('click',e=>{
  if(!e.isTrusted||e.detail===0){normal?.();return}
  clearTimeout(timer);
  if(++count===10){count=0;openLogs();return}
  timer=setTimeout(()=>{if(count===1)normal?.();count=0},450)
 })
}
window.addEventListener('error',e=>logEvent('系统',errorKind(e.error)+' · '+e.lineno+':'+e.colno,true));
window.addEventListener('unhandledrejection',e=>logEvent('系统','异步异常 · '+errorKind(e.reason),true));
logEvent('系统',location.protocol==='file:'?'桌面版启动':'网页端启动');
