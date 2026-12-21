import {loaded,loadAtom,variants,modelParts} from './atoms.js';
import {stateAt,setState,removeState} from './prop-state.js';

const labels={closed:'闭合',open:'打开'};
const phone=o=>o.kind==='phone'||(o.asset&&loaded(o.asset)?.row.role==='phone');
const label=row=>labels[row.state]||row.name;
const same=(a,b)=>a?.sha===b?.sha&&a?.id===b?.id;
export function stateLabel(o){
 if(phone(o))return o.flipped?'翻扣':'正面向上';
 if(!o.asset)return '';
 const row=loaded(o.asset)?.row;
 if(!row)return '模型缺失';
 return variants(o.asset).length?label(row):''
}
export function propName(row){
 if(!variants(row.ref).length)return row.name;
 const alias=row.aliases?.find(n=>/（[^）]+）$/.test(n));
 return alias?.split('（')[0]||row.name.replace(/^(打开|闭合|展开|折叠)的/,'')
}
function button(parent,title,action){
 const b=document.createElement('button');
 b.textContent=title;b.onclick=action;parent.append(b);return b
}
export function statePanel(root,o,timeline,change,toast){
 const time=timeline.time,now=stateAt(o,time);
 const choices=phone(o)?[
  {id:'up',title:'正面向上',active:!now.flipped,value:{flipped:false}},
  {id:'down',title:'翻扣',active:!!now.flipped,value:{flipped:true}}
 ]:o.asset?variants(o.asset).map(a=>({id:a.state,title:label(a),active:same(now.asset,a.ref),value:{asset:a.ref}})):[];
 if(!choices.length&&!o.states){root.remove();return}
 const title=document.createElement('div');
 title.textContent='道具状态 · '+(time?time.toFixed(2)+' 秒起':'表演开场');
 root.append(title);
 const row=document.createElement('div');row.className='line';root.append(row);
 for(const choice of choices){
  const b=button(row,choice.title,async()=>{
   if(choice.active)return;
   b.disabled=true;
   try{
    if(choice.value.asset)await loadAtom(choice.value.asset);
    if(!root.isConnected||timeline.playing||time!==timeline.time){toast('时刻或对象已变化，请重新选择');return}
    change(()=>setState(o,time,choice.value))
   }catch(e){toast(e.message)}
   finally{b.disabled=false}
  });
  b.dataset.state=choice.id;b.setAttribute('aria-pressed',String(choice.active));b.classList.toggle('on',choice.active)
 }
 const rail=document.createElement('div');rail.className='stateList';root.append(rail);
 for(const t of [0,...(o.states||[]).map(k=>k.time)]){
  const text=stateLabel(stateAt(o,t))||'待核对';
  const b=button(rail,(t?t+'s':'开场')+' · '+text,()=>timeline.seek(t));
  b.dataset.stateTime=t;b.title='定位到 '+t+' 秒';
  if(t===time&&t>0)button(rail,'移除此切换',()=>change(()=>removeState(o,t))).className='clearState'
 }
 const hint=document.createElement('p');hint.className='note';
 hint.textContent='移动播放头后选择状态，持续到下一次切换。仅改本场。';
 root.append(hint)
}

export function lookPanel(root,o,time,change,toast){
 const {names,materials}=modelParts(stateAt(o,time).asset);
 if(!names.length&&!materials.size)return;
 const look=o.look||{colors:[],hidden:[]};
 const panel=document.createElement('details');panel.id='modelLook';
 panel.innerHTML='<summary>模型外观'+(o.look?' · 已调整':'')+'</summary><p class="note">仅改这件道具，同名材质与部件在各状态共用。</p>';
 function apply(next){
  change(()=>{if(next?.colors.length||next?.hidden.length)o.look=next;else delete o.look});
  const current=document.getElementById('modelLook');if(current)current.open=true
 }
 function field(type,name){
  const row=document.createElement('label'),input=document.createElement('input');
  input.type=type;input.dataset.part=name;row.append(input,name);panel.append(row);return input
 }
 for(const [name,color] of materials){
  const input=field('color',name);
  input.value=look.colors.find(a=>a.name===name)?.color||color;
  input.onchange=()=>{
   const colors=look.colors.filter(a=>a.name!==name);
   if(input.value!==color)colors.push({name,color:input.value});
   if(colors.length>128){toast('已达到材质数量上限');return}
   apply({...look,colors})
  }
 }
 if(names.length>1)for(const name of names){
  const input=field('checkbox',name);input.checked=!look.hidden.includes(name);
  input.onchange=()=>{
   const hidden=look.hidden.filter(n=>n!==name);if(!input.checked)hidden.push(name);
   if(hidden.length>512||names.every(n=>hidden.includes(n))){input.checked=true;toast('请至少保留一个可见部件');return}
   apply({...look,hidden})
  }
 }
 if(o.look)button(panel,'恢复模型原貌',()=>apply(null));
 root.append(panel)
}
