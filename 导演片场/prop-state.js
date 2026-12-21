// Discrete performance events. The base pose belongs to the scene, never to a shot.
export function stateAt(o,time){
 const event=o.states?.findLast(k=>k.time<=time);
 if(!event)return o;
 return event.asset?{...o,asset:event.asset}:{...o,flipped:event.flipped}
}
export function removeState(o,time){
 const next=o.states?.filter(k=>k.time!==time);
 if(next?.length)o.states=next;
 else delete o.states
}
export function setState(o,time,value){
 if(!time){
  if(value.asset)o.asset=value.asset;
  else if(value.flipped)o.flipped=true;
  else delete o.flipped;
  return
 }
 const next=(o.states||[]).filter(k=>k.time!==time);
 if(next.length>=256)throw Error('一个道具每场最多切换 256 次');
 next.push({time,...value});
 o.states=next.sort((a,b)=>a.time-b.time)
}
