import {unzipSync} from 'three/addons/libs/fflate.module.js';

// Read only the main WordprocessingML part. No embedded media or external links.
function wordText(bytes){
 const key='word/document.xml';
 const doc=unzipSync(bytes,{filter:f=>f.name===key&&f.originalSize<=16*1024*1024})[key];
 if(!doc)throw Error();
 const xml=new TextDecoder('utf-8',{fatal:true}).decode(doc);
 if(/<!DOCTYPE/i.test(xml))throw Error();
 const tree=new DOMParser().parseFromString(xml,'application/xml'),ns=tree.documentElement.namespaceURI;
 const body=tree.getElementsByTagNameNS(ns,'body')[0];
 if(!body||tree.querySelector('parsererror'))throw Error();
 const lines=[];
 for(const para of body.getElementsByTagNameNS(ns,'p')){
  let line='';
  for(const node of para.getElementsByTagNameNS(ns,'*')){
   if(node.localName==='t')line+=node.textContent;
   else if(node.localName==='tab')line+='\t';
   else if(node.localName==='br'||node.localName==='cr')line+='\n'
  }
  lines.push(line)
 }
 return lines.join('\n')
}
export async function readScript(file){
 const word=/\.docx$/i.test(file.name);
 if(/\.doc$/i.test(file.name))throw Error('请在 Word 中另存为 .docx 后导入。');
 if(file.size>40*1024*1024)throw Error('文件超过 40 MB，请另存为纯文本后导入。');
 let raw;
 try{
  const data=new Uint8Array(await file.arrayBuffer());
  raw=word?wordText(data):new TextDecoder('utf-8',{fatal:true}).decode(data)
 }catch{throw Error(word?'无法读取 Word 正文，请使用未加密的 DOCX 或另存为 TXT。':'请使用 UTF-8 编码的文本文件。')}
 if(!raw.trim()||raw.length>300000)throw Error('请选择非空正文，最多 30 万字符。');
 return raw.replace(/\r\n?/g,'\n')
}
