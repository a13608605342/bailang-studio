// Read the held directions on every animation frame, independently of OS key repeat.
export function roamKeys({enabled,move,render}){
 const keys=new Set(),directions=['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE'];
 let raf=0,last=0,boost=false;
 function stop(){
  cancelAnimationFrame(raf);raf=0;keys.clear();boost=false
 }
 function advance(dt){
  const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const y=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
  const z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
  const n=Math.hypot(x,y,z);if(!n)return;
  const k=dt*(boost?5.8:1.85)/n;
  move(x*k,y*k,z*k);render(true)
 }
 function step(now){
  if(!enabled()||!keys.size){stop();return}
  const elapsed=Math.max(0,(now-last)/1000);
  if(elapsed>0){last=now;advance(Math.min(.09,elapsed))}
  raf=requestAnimationFrame(step)
 }
 function press(e){
  boost=e.shiftKey;
  if(!directions.includes(e.code))return false;
  e.preventDefault();
  if(e.repeat||!enabled()||keys.has(e.code))return true;
  keys.add(e.code);
  if(!raf){
   last=performance.now();
   advance(1/60);raf=requestAnimationFrame(step)
  }
  return true
 }
 function release(){
  const redraw=keys.size&&enabled();stop();if(redraw)render(false)
 }
 window.addEventListener('keyup',e=>{
  boost=e.shiftKey;
  if(keys.has(e.code)){
   if(keys.size===1)release();else keys.delete(e.code)
  }
 });
 window.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Escape')release()},true);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.addEventListener('focusin',e=>{if(e.target.matches('input,select,textarea,[contenteditable]'))release()});
 return {press,stop}
}
export function resizeTimeline(){
 const body=document.body,bar=document.getElementById('railGrip'),footer=bar.parentElement;
 const key='bailang.stage.railHeight';
 const max=()=>Math.max(165,Math.min(innerHeight-365,Math.floor(innerHeight*.61)));
 let value=0,start=null;
 try{value=Number(localStorage.getItem(key))||0}catch{}
 function resize(px){
  const n=Math.max(155,Math.min(max(),Math.round(px)));
  if(px)body.style.setProperty('--rail-height',n+'px');else body.style.removeProperty('--rail-height');
  bar.setAttribute('aria-valuemin',155);bar.setAttribute('aria-valuemax',max());
  bar.setAttribute('aria-valuenow',footer.offsetHeight)
 }
 function save(px){
  value=px?footer.offsetHeight:0;
  try{localStorage.setItem(key,String(value))}catch{}
 }
 bar.onpointerdown=e=>{
  if(e.button)return;
  e.preventDefault();start={height:footer.offsetHeight,y:e.clientY};
  bar.setPointerCapture(e.pointerId);body.classList.add('resizingRail')
 };
 bar.onpointermove=e=>{if(start)resize(start.height+start.y-e.clientY)};
 bar.onlostpointercapture=()=>{if(start)save(true);body.classList.remove('resizingRail');start=null};
 bar.ondblclick=()=>{resize(0);save(false)};
 bar.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','Home'].includes(e.key))return;
  e.preventDefault();const n=e.key==='Home'?0:footer.offsetHeight+(e.key==='ArrowUp'?24:-24);resize(n);save(n)
 };
 window.addEventListener('resize',()=>resize(value));resize(value)
}
