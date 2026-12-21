export const chapter=/^(?:#{1,5}\s*)?(?:第\s*([〇零两一二三四五六七八九十百千\d]+)\s*集|EP(?:ISODE)?[. -]*(\d+))/i;
const serial=/^(\d+)[-–]\d+(?=\s|[\u4e00-\u9fff])/;
function number(text){
 if(/^\d+$/.test(text))return Number(text);
 let total=0,d=0;
 for(const c of text.replaceAll('两','二').replaceAll('〇','零')){
  const unit={十:10,百:100,千:1000}[c];
  if(unit){total+=(d||1)*unit;d=0}else d=d*10+'零一二三四五六七八九'.indexOf(c)
 }
 return total+d
}
export function episodes(text){
 const list=[];let offset=0,explicit=false;
 for(const [line,raw] of text.split('\n').entries()){
  const s=raw.trim(),m=s.match(chapter),auto=s.match(serial);
  if(m||auto&&(!explicit||Number(auto[1])>list.at(-1)?.no)&&Number(auto[1])!==list.at(-1)?.no){
   const no=m?number(m[1]||m[2]):Number(auto[1]);
   const title=m?s.slice(m[0].length).replace(/^[：:、.·\s—-]+/,'').slice(0,80):'';
   if(m)explicit=true;
   list.push({line,start:offset,content:m?Math.min(text.length,offset+raw.length+1):offset,no,title,explicit:!!m})
  }
  offset+=raw.length+1
 }
 if(!list.length)list.push({line:0,start:0,content:0,no:1,title:'',explicit:false});
 return list.map((e,i)=>{
  const end=list[i+1]?.start??text.length;
  return {...e,end,body:text.slice(e.content,end).trim(),label:'第 '+e.no+' 集'+(e.title?'　'+e.title:'')}
 })
}
export function partGroups(data){
 const text=data.parsed||'',lines=text.split('\n'),filled=[],list=episodes(text);
 lines.forEach((s,i)=>{if(s.trim())filled.push(i)});
 let last=-1;
 return data.parts.map(p=>{
  let at=p.start;
  const hit=i=>i>last&&[p.head,p.lines[0]].includes(lines[i]?.trim());
  if(!hit(at)&&hit(filled[at]))at=filled[at];
  last=at;
  return Math.max(0,list.findLastIndex(e=>e.line<=at))
 })
}
export function writeEpisode(source,i,title,body){
 const list=episodes(source),e=list[i],add=!e;
 if(!body.trim()||episodes(body).length>1||body.split('\n').some(l=>chapter.test(l.trim())))throw Error('仅填写本集正文，集号与集名由上方生成。');
 const no=e?.no??Math.max(...list.map(v=>v.no))+1;
 const next='第'+no+'集'+(title.trim()?'　'+title.trim():'')+'\n'+body.trim();
 const prefix=add?(list[0].explicit?'':'第1集\n')+source.trimEnd()+'\n\n':source.slice(0,e.start);
 const result=prefix+next+(!add&&e.end<source.length?'\n\n'+source.slice(e.end):'');
 if(result.length>300000)throw Error('整剧超过 30 万字，未修改。');
 return result
}

// 只合并连续的叙事节拍，保留作者的分场、转场、跳时和分集。
export function combineBeats(rows,isHeading,maxLines=40){
 const scenes=[];
 for(const p of rows){
  const last=scenes.at(-1),line=p.lines[0]||'';
  if(!last||last.place!==p.place||last.space!==p.space||last.when!==p.when||
    last.info?.episode!==p.info?.episode||last.lines.length+p.lines.length>maxLines||
    isHeading(line)||chapter.test(line)||/^(?:转场|切至|闪回|回忆|次日|翌日|次年|后来|.*?(?:小时|分钟|天|年|月|周|日)后[，。、\s])/.test(line)){
   scenes.push(p);continue
  }
  last.lines.push(...p.lines);
  for(const field of ['people','props'])last[field]=[...new Set([...last[field],...p[field]])];
  if(!p.info)continue;
  for(const k of ['goal','turn','continuity'])if(p.info[k]!==last.info[k])last.info[k]+=' → '+p.info[k];
  for(const item of p.info.assets){
   const same=last.info.assets.find(a=>a.type===item.type&&a.name===item.name);
   if(!same)last.info.assets.push(item);
   else{
    if(same.detail!==item.detail)same.detail+=' → '+item.detail;
    same.voiceOnly=same.voiceOnly&&item.voiceOnly
   }
  }
 }
 return scenes
}
