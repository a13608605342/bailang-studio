// Keep the input and its pointer capture alive throughout a move. One drag,
// key hold, or sequence of typed digits becomes one undo entry.
export function bindAxis(el,{read,set,snapshot,commit,preview,restore}){
 const host=el.closest('.axisField');
 const limit=n=>Math.round(100*Math.max(+el.min,Math.min(+el.max,n)))/100;
 let before=null,gesture=null,timer=0;
 const show=()=>{el.value=read()};
 function apply(n,display=true){
  if(!Number.isFinite(n))return;
  const value=limit(n);
  if(value!==read()){
   before??=snapshot();set(value);preview()
  }
  if(display)show()
 }
 function finish(){
  clearTimeout(timer);gesture=null;show();
  if(before!==null){commit(before);before=null}
 }
 el.oninput=()=>{if(el.value!=='')apply(el.valueAsNumber,false)};
 el.onblur=finish;
 el.onchange=()=>{if(!gesture)finish()};
 el.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();el.blur()}
  if(e.key==='Escape'){e.preventDefault();if(before!==null){restore(before);preview();before=null}el.blur()}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault();apply(read()+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?.01:.1))
  }
 };
 el.onkeyup=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown')finish()};
 for(const handle of host.querySelectorAll('[data-dir]')){
  const dir=Number(handle.dataset.dir);
  handle.onpointerdown=e=>{
   if(e.button!==0||gesture)return;
   e.preventDefault();document.activeElement?.blur();handle.setPointerCapture(e.pointerId);
   const step=e.shiftKey?.01:.1;
   gesture={y:e.clientY,start:read(),moved:false,step};
   if(!dir)return;
   const tick=()=>{if(gesture&&!gesture.moved){apply(read()+dir*step);timer=setTimeout(tick,85)}};
   apply(read()+dir*step);timer=setTimeout(tick,320)
  };
  handle.onpointermove=e=>{
   if(!gesture||!handle.hasPointerCapture(e.pointerId))return;
   const dy=gesture.y-e.clientY;
   if(!gesture.moved&&Math.abs(dy)<3)return;
   clearTimeout(timer);gesture.moved=true;
   apply(gesture.start+dy*(gesture.step===.01?.002:.01))
  };
  handle.onlostpointercapture=finish;
  handle.onclick=e=>{if(e.detail===0&&dir){apply(read()+dir*.1);finish()}}
 }
}
