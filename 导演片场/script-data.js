import {chapter,partGroups} from './episodes.js';
import {identifyPart} from './cuts.js';
export const example='第 1 场  普通教室  内  黄昏\n人物：林夏、周屿\n道具：书包、信封\n\n△ 下课铃响，林夏把一封信塞进书包。\n周屿：你明天还来吗？\n林夏（低声）：也许吧。\n△ 她拉上拉链，望向窗外。\n\n第 2 场  学校走廊  内  傍晚\n人物：林夏、周屿\n\n△ 林夏背着书包停在楼梯口。\n周屿：等等，你的信。\n\n第 3 场  现代街道  外  夜\n人物：林夏\n道具：信封\n\n△ 林夏沿街走远，手里攥着信封。';
export const list=s=>[...new Set(s.split(/[、,，;；｜|/]+/u).map(v=>v.trim()).filter(Boolean))];
const heading=/^(?:第\s*[零一二三四五六七八九十百千万\d]+\s*[场幕]|场景?\s*[：:]\s*|场[次景]\s*[\d一二三四五六七八九十]+|(?:场景?|SC(?:ENE)?\.?)\s*\d+|\d+[-–.]\d+(?=\s|[\u4e00-\u9fff])|\d+[.、:：）)](?=\s|[\u4e00-\u9fff])|\d+(?=\s|[内外])|(?:INT|EXT|INT\/EXT)\.?\s+|[内外][.．、]\s*)/i;
const day=/黄昏|凌晨|清晨|傍晚|白天|深夜|午后|上午|下午|早晨|晚上|黎明|白昼|日落|日出|夜晚|NIGHT|DAY|[日夜昼晨晚昏]/i;
const props=['书包','讲台','黑板','信封','行李箱','手机','钢笔','铅笔','笔记本','电脑','相机','纸箱','长椅','长凳','咖啡杯','水杯','雨伞','钥匙','照片','手表','轿车','茶几','沙发','鲜花','花瓶','绿植','台灯','自行车'];
const peopleTag=/^(?:出场人物|出场角色|人物|角色|演员)\s*[:：]\s*/;
const propsTag=/^(?:道具|物品|陈设|重要道具)\s*[:：]\s*/;
export function dialogue(line){
 if(/^(?:第\s*[零〇一二三四五六七八九十百千万两\d]+\s*[章节集卷部回幕]|序章|楔子|尾声|后记|引子|番外|剧名|标题|作者|场次|时间|地点|故事梗概)\s*[:：]/.test(line))return '';
 const m=line.match(/^([^：:\s（）()【】△▲]{1,18})(?:\s*[(（][^）)]*[）)])?\s*[：:]\s*(.+)$/);
 return m&&!/(?:屏幕文字|屏显|屏幕字幕|画面文字|信息提示|短信内容)$/.test(m[1])&&!/[，。！？“”‘’…；、,!?]/.test(m[1])&&!/^(音效|音乐|镜头|字幕|画面|旁白|转场|动作|时间|地点|环境|特写|备注|场景)$/.test(m[1])?m[1]:''
}
export function isSceneHeading(line){
 const title=line.replace(/^[#\s【\[]+/,'');
 return heading.test(title)||/^.{1,32}\s+(?:[日夜昼晨晚昏]\s*[内外]|[内外]\s*[日夜昼晨晚昏])$/.test(title)
}
export function breakdown(text,old=[],parsed=''){
 const lines=text.replace(/\r/g,'').split('\n'),scenes=[];
 const hasScene=lines.some(l=>isSceneHeading(l.trim()));
 let part=null;
 const castListed=new Set(),propsListed=new Set();
 function addLine(line){
  if(peopleTag.test(line)){
   castListed.add(part);
   part.people.push(...list(line.replace(peopleTag,'')).flatMap(n=>n.split(/\s+/)).filter(n=>n!=='无'))
  }else if(propsTag.test(line)){
   propsListed.add(part);
   part.props.push(...list(line.replace(propsTag,'')).filter(n=>n!=='无'))
  }else part.lines.push(line)
 }
 function start(head,index){
  let clean=head.replace(/^[#\s【\[]+/,'').replace(/[】\]]$/,'');
  const prefix=clean.match(heading)?.[0]||'';
  const fields=clean.slice(prefix.length).split(/[\s,，、:：|｜/·—\-]+/).filter(Boolean);
  let space=/INT|^内/i.test(prefix)?'内':/EXT|^外/i.test(prefix)?'外':'',when='';
  const place=[];
  for(let f of fields){
   if(/^(?:内景?|外景?)$/.test(f)){space=f[0];continue}
   if(/^(?:内|外)[日夜昼晨晚昏]$/.test(f)){space=f[0];when=f[1];continue}
   if(f.match(day)?.[0]===f){when=f;continue}
   if(/^[日夜昼晨晚昏][内外]$/.test(f)){space=f[1];when=f[0];continue}
   place.push(f)
  }
  part={head,place:place.join(' ')||'未命名场景',space,when,people:[],props:[],lines:[],start:index,link:'',bindings:[]};scenes.push(part)
 }
 for(const [i,raw] of lines.entries()){
  const line=raw.trim();if(!line)continue;
  if(chapter.test(line)){part=null;if(!hasScene)start(line,i);continue}
  if(isSceneHeading(line)){
   start(line,i);continue
  }
  if(part)addLine(line)
 }
 if(!scenes.length&&text.trim()){
  start('未分场',0);
  for(const line of lines.map(s=>s.trim()).filter(Boolean))addLine(line)
 }
 const groups=partGroups({parsed:text,parts:scenes}),before=partGroups({parsed,parts:old});
 const actors=new Set();
 for(const s of scenes){
  if(!castListed.has(s))for(const l of s.lines){const name=dialogue(l);if(name)s.people.push(name)}
  for(const n of s.people)actors.add(n)
 }
 const used=new Set();
 for(const s of scenes){
  const text=s.lines.join('\n');
  s.people=[...new Set(castListed.has(s)?s.people:[...s.people,...[...actors].filter(n=>text.includes(n))])];
  const action=s.lines.filter(line=>!dialogue(line)).join('\n');
  s.props=[...new Set(propsListed.has(s)?s.props:[...s.props,...props.filter(n=>action.includes(n))])];
  const group=groups[scenes.indexOf(s)],peers=old.filter((o,i)=>before[i]===group);
  const exact=peers.filter(o=>o.head===s.head&&!used.has(o));
  const byPlace=peers.filter(o=>o.place===s.place&&!used.has(o));
  const prior=exact.length===1?exact[0]:byPlace.length===1&&scenes.filter((p,i)=>groups[i]===group&&p.place===s.place).length===1?byPlace[0]:null;
  identifyPart(s,prior);
  if(prior){
   used.add(prior);s.link=prior.link;
   for(const k of ['place','space','when','people','props'])if(prior.edited?.includes(k))s[k]=prior[k];
   s.edited=prior.edited||[];
   s.bindings=prior.bindings.filter(b=>s[b.type].includes(b.name))
  }
 }
 return scenes
}
export function readStory(story){
 function valid(test){if(!test)throw Error('剧本数据无效')}
 const str=v=>{valid(typeof v==='string');return v};
 const arr=v=>{valid(Array.isArray(v));return v.map(str)};
 valid(story&&Array.isArray(story.parts));
 const parts=story.parts.map(p=>{
  valid(p&&Number.isInteger(p.start)&&p.start>=0&&Array.isArray(p.bindings));
  const row={head:str(p.head),place:str(p.place),when:str(p.when),space:str(p.space),people:arr(p.people),props:arr(p.props),lines:arr(p.lines),start:p.start,link:str(p.link),bindings:p.bindings.map(b=>{
   valid(b&&['people','props'].includes(b.type));return {type:b.type,name:str(b.name),item:str(b.item)}
  })};
  if(p.edited)row.edited=arr(p.edited);
  if(p.info){
   const v=p.info,info={};valid(Array.isArray(v.assets));
   for(const k of ['episode','goal','turn','continuity','blocking','body'])info[k]=str(v[k]);
   info.assets=v.assets.map(a=>{valid(['people','props'].includes(a.type));return {name:str(a.name),detail:str(a.detail),type:a.type,voiceOnly:!!a.voiceOnly}});
   if(v.proposal!==undefined)info.proposal=str(v.proposal);
   row.info=info
  }
  return row
 });
 const result={source:str(story.source),parsed:str(story.parsed),parts};
 if(story.writerNotes!==undefined)result.writerNotes=str(story.writerNotes);
 if(story.previousSource!==undefined)result.previousSource=str(story.previousSource);
 if(story.report!==undefined)result.report=str(story.report);
 if(story.brief!==undefined){
  valid(story.brief&&typeof story.brief==='object'&&!Array.isArray(story.brief));
  result.brief={};
  for(const k of ['genre','style','stylePrompt','ratio','format','idea','audience','hook','synopsis','outline'])
   if(story.brief[k]!==undefined)result.brief[k]=str(story.brief[k])
 }
 return result
}
