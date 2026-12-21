import official from './styles.json' with {type:'json'};
import {aspect,aspects} from './format.js';
const storeKey='bailang.personal.looks.v1';
function personal(){
 try{return JSON.parse(localStorage.getItem(storeKey)||'[]').filter(t=>typeof t.name==='string'&&typeof t.prompt==='string').map(t=>({...t,image:null,personal:true}))}catch{return []}
}
const none={name:'无风格',prompt:'',kind:''};
function modal(cls,html){
 const d=document.createElement('dialog');d.className='lookPicker '+cls;d.innerHTML=html;document.body.append(d);
 d.onclose=()=>d.remove();d.querySelector('.closeLook').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});
 d.showModal();return d
}
const rectangle=r=>'<i style="width:'+Math.round(24*Math.min(1,aspect(r)))+'px;height:'+Math.round(24/Math.max(1,aspect(r)))+'px"></i>';
function chooseRatio(btn,current,onChange){
 const d=modal('ratioPicker','<header>选择画幅<button class="closeLook" aria-label="关闭">×</button></header><section>'+Object.keys(aspects).map(r=>`<button data-ratio="${r}" aria-pressed="${r===current}"><span>${rectangle(r)}</span>${r}</button>`).join('')+'</section>');
 const r=btn.getBoundingClientRect();
 d.style.left=Math.max(8,Math.min(innerWidth-d.offsetWidth-8,r.left-15))+'px';
 d.style.top=(r.bottom+d.offsetHeight+10<innerHeight?r.bottom+7:Math.max(8,r.top-d.offsetHeight-7))+'px';
 for(const b of d.querySelectorAll('[data-ratio]'))b.onclick=()=>{onChange(b.dataset.ratio);d.close()}
}
function chooseStyle(brief,onChange){
 const d=modal('stylePicker',`<header><h2>视觉风格</h2><input type="search" placeholder="搜索风格" aria-label="搜索风格"><button class="closeLook" aria-label="关闭">×</button></header>
 <nav>${['官方','我的风格','真人','2D','3D'].map(t=>'<button>'+t+'</button>').join('')}<button id="createLook">＋ 创建风格</button></nav><section id="lookGrid"></section>
 <footer><div><b></b><small></small></div><button class="useLook">确定</button></footer>`);
 const $=s=>d.querySelector(s),grid=$('#lookGrid'),search=$('input');
 let current=[...official,...personal()].find(t=>t.name===brief.style)||(brief.style&&brief.style!=='无风格'?{name:brief.style,prompt:brief.stylePrompt||brief.style}:none),tab=current.personal?'我的风格':'官方';
 const tabs=d.querySelectorAll('nav button:not(#createLook)');
 function mark(){
  for(const b of grid.children)if(b.dataset.name)b.setAttribute('aria-pressed',String(b.dataset.name===current.name));
  $('footer b').textContent=current.name;$('footer small').textContent=current.prompt||'保留原稿的美术设定';
  $('footer small').title=current.prompt
 }
 function render(){
  const q=search.value.trim().toLowerCase();
  for(const b of tabs)b.setAttribute('aria-pressed',String(tab===b.textContent));
  const items=tab==='我的风格'?personal():tab==='官方'?[none,...official]:official.filter(t=>t.kind===tab);
  grid.replaceChildren();grid.scrollTop=0;
  for(const t of items.filter(t=>t.name.toLowerCase().includes(q)||t.prompt.toLowerCase().includes(q))){
   const b=document.createElement('button');b.dataset.name=t.name;b.title=t.prompt||t.name;
   if(t.image){const img=new Image();img.alt='';img.loading='lazy';img.src=t.image;b.append(img)}
   const title=document.createElement('span');title.textContent=t.name;b.append(title);grid.append(b);
   b.onclick=()=>{current=t;mark()};b.ondblclick=()=>$('.useLook').click()
  }
  if(!grid.children.length)grid.textContent=tab==='我的风格'&&!q?'还没有个人风格，点击右上角创建。':'没有匹配的风格';
  mark()
 }
 for(const b of tabs)b.onclick=()=>{tab=b.textContent;render()};
 search.oninput=render;
 $('#createLook').onclick=()=>{
  const form=modal('customLook','<header>创建风格<button class="closeLook" aria-label="关闭">×</button></header><section><label>名称<input maxlength="30" placeholder="例如 雨夜旧城"></label><label>风格提示词<textarea maxlength="1200" placeholder="描述色彩、光线、画风和质感"></textarea></label><p role="status"></p><button class="useLook">保存到我的风格</button></section>');
  form.querySelector('.useLook').onclick=()=>{
   const name=form.querySelector('input').value.trim(),prompt=form.querySelector('textarea').value.trim(),message=form.querySelector('p');
   if(!name||!prompt){message.textContent='请填写名称和风格提示词';return}
   if([none,...official,...personal()].some(t=>t.name===name)){message.textContent='已有同名风格';return}
   const next={name,prompt,personal:true};
   try{localStorage.setItem(storeKey,JSON.stringify([next,...personal()]))}catch{message.textContent='本地存储不足，未保存';return}
   current=next;tab='我的风格';search.value='';form.close();render()
  }
 };
 $('.useLook').onclick=()=>{onChange(current);d.close()};
 render();grid.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
}
export function wireLooks(root,brief,save){
 const style=root.querySelector('[data-look]'),ratio=root.querySelector('[data-aspect]');
 if(!style||!ratio)return;
 function refresh(){
  style.textContent=brief.style||'无风格';style.title='选择风格 · '+style.textContent;
  const r=Object.hasOwn(aspects,brief.ratio)?brief.ratio:'16:9';ratio.innerHTML=rectangle(r)+r
 }
 style.onclick=()=>chooseStyle(brief,t=>{brief.style=t.name;brief.stylePrompt=t.prompt;refresh();save('style')});
 ratio.onclick=()=>chooseRatio(ratio,brief.ratio,r=>{brief.ratio=r;refresh();save('ratio')});
 refresh()
}
export const buttons='<button type="button" data-look aria-label="选择风格"></button><button type="button" data-aspect aria-label="选择画幅"></button>';
