'use strict';
const enc = new TextEncoder(), dec = new TextDecoder('utf-8',{fatal:true});
function assert(ok,msg){if(!ok)throw Error(msg)}
const sizeLimit=12*1024*1024;
function encode64(bytes) {
 let s=''; for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(s);
}
function decode64(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
function csvOut(rows,sep=',',nl='\r\n'){
 return rows.map(row=>row.map(v=>{let s=String(v);return /["\r\n]/.test(s)||s.includes(sep)?'"'+s.replaceAll('"','""')+'"':s}).join(sep)).join(nl);
}
function csvIn(bytes){
 let str;
 try{str=dec.decode(bytes)}catch{throw Error('请将文本另存为 UTF-8 CSV 后再打开。')}
 assert(!str.includes('\0'),'仅支持 UTF-8 编码的文本。');
 const bom=bytes[0]===239&&bytes[1]===187&&bytes[2]===191;
 const first=str.split(/\r|\n/,1)[0].replace(/"(?:[^"]|"")*"/g,'');
 const sep=[',',';','\t','|'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
 const nl=str.match(/\r\n|\n|\r/)?.[0]||'\r\n', end=/[\r\n]$/.test(str);
 let rows=[],row=[],v='',quoted=false,closed=false;
 for(let i=0;i<str.length;i++){
  let c=str[i];
  if(quoted){if(c==='"'){if(str[i+1]==='"'){v+=c;i++}else{quoted=false;closed=true}}else v+=c;continue}
  if(c===sep||c==='\r'||c==='\n'){
   row.push(v);v='';closed=false;
   assert(row.length<=250,'最多支持 250 列。');
   if(c!==sep){rows.push(row);row=[];if(c==='\r'&&str[i+1]==='\n')i++}
  }else if(c==='"'&&!v&&!closed)quoted=true;
  else{assert(!closed&&c!=='"','CSV 引号不配对，请检查第 '+(rows.length+1)+' 条记录。');v+=c}
 }
 assert(!quoted,'CSV 中有未闭合的引号。');
 if(!end)rows.push([...row,v]);
 let head=rows.shift()||[];
 assert(head.length>0&&head.length<=250,'请检查表头，最多支持 250 列。');
 assert(rows.length*head.length<=500000,'单次支持 50 万个单元格，请拆分后导入。');
 const lengths=rows.map(r=>r.length);
 rows.forEach((r,i)=>{assert(r.length<=head.length,'第 '+(i+2)+' 条记录超过表头列数。');while(r.length<head.length)r.push('')});
 return {head,rows,locked:new Set(),save(changes,deleted){
  const result=[head];
  rows.forEach((r,i)=>{if(deleted.has(i))return;let a=r.map((x,j)=>changes.get(i+','+j)??x);while(a.length>lengths[i]&&!a.at(-1))a.pop();result.push(a)});
  return enc.encode((bom?'\ufeff':'')+csvOut(result,sep,nl)+(end?nl:''));
 }};
}
function xml(b){
 assert(b,'工作簿结构不完整。');
 const s=dec.decode(b);
 assert(!/<!DOCTYPE|<!ENTITY/i.test(s),'不支持带外部实体的工作簿。');
 let x=new DOMParser().parseFromString(s,'application/xml');
 assert(!x.querySelector('parsererror'),'无法解析工作簿 XML。');return x;
}
const tags=(x,t)=>Array.from(x.getElementsByTagNameNS('*',t));
function letter(n){return (n>=26?letter(Math.floor(n/26)-1):'')+String.fromCharCode(65+n%26)}
function xlsxIn(bytes){
 let total=0;
 let files=fflate.unzipSync(bytes,{filter:e=>{
  total+=e.originalSize;
  assert(total<45*1024*1024&&e.originalSize<24*1024*1024,'工作簿解压后过大，请拆分。');
  assert(!e.name.includes('..')&&!e.name.startsWith('/')&&!e.name.includes('\\'),'工作簿路径异常。');return true
 }});
 const book=xml(files['xl/workbook.xml']),sheet=tags(book,'sheet').find(s=>!['hidden','veryHidden'].includes(s.getAttribute('state')));
 assert(sheet&&!Object.keys(files).some(k=>/vbaProject|_xmlsignatures/i.test(k)),'请选择普通、未签名的 XLSX 文件。');
 const id=Array.from(sheet.attributes).find(a=>a.localName==='id').value;
 let target=tags(xml(files['xl/_rels/workbook.xml.rels']),'Relationship').find(r=>r.getAttribute('Id')===id).getAttribute('Target');
 const key=target.startsWith('/')?target.slice(1):'xl/'+target;
 let doc=xml(files[key]),data=tags(doc,'sheetData')[0];
 assert(data&&!tags(doc,'sheetProtection').length&&!tags(doc,'mergeCell').length,'请先取消工作表保护或合并单元格，或导出为 CSV。');
 const strings=x=>tags(x,'t').map(t=>t.textContent).join('');
 const shared=files['xl/sharedStrings.xml']?tags(xml(files['xl/sharedStrings.xml']),'si').map(strings):[];
 let rows=[],locked=new Set(),cells=new Map(),width=0;
 for(const c of tags(data,'c')){
  const ref=c.getAttribute('r'),match=/^([A-Z]+)(\d+)$/.exec(ref);
  assert(match,'无效的单元格地址。');
  const j=[...match[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1,i=+match[2]-1;
  let t=c.getAttribute('t'),v=tags(c,'v')[0]?.textContent||'',f=tags(c,'f')[0];
  if(t==='inlineStr')v=strings(c);
  if(t==='s')v=shared[+v]??'';
  if(f)v=v||'='+f.textContent;
  if(!v&&!f)continue;
  width=Math.max(width,j+1);
  assert(width<=250&&(i+1)*width<=500000,'超出 250 列或 50 万个单元格限制。');
  if(!rows[i])rows[i]=[];
  rows[i][j]=v;cells.set(ref,c);
  if(f||!['s','inlineStr'].includes(t)||tags(c,'r').length)locked.add((i-1)+','+j);
 }
 assert(rows[0]?.some(Boolean),'请将表头放在工作表第一行。');
 rows=Array.from({length:rows.length},(_,i)=>Array.from({length:width},(_,j)=>rows[i]?.[j]??''));
 const head=rows.shift();
 return {head,rows,locked,sheet:sheet.getAttribute('name'),save(changes,deleted){
  assert(!deleted.size,'Excel 不支持直接删除整行。');
  const copy=doc.cloneNode(true),ns=doc.documentElement.namespaceURI;
  const nodes=new Map(tags(copy,'c').map(c=>[c.getAttribute('r'),c]));
  for(let [k,v] of changes){
   let [i,j]=k.split(',').map(Number),ref=letter(j)+(i+2),c=nodes.get(ref);
   assert(c&&!locked.has(k),'无法修改受保护的单元格。');
   c.replaceChildren();c.setAttribute('t','inlineStr');
   let is=copy.createElementNS(ns,'is'),t=copy.createElementNS(ns,'t');
   t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=v;is.append(t);c.append(is);
  }
  let out={...files,[key]:enc.encode(new XMLSerializer().serializeToString(copy))};
  return fflate.zipSync(out,{level:4});
 }};
}
function parse(name,bytes){
 assert(bytes.length>0&&bytes.length<=sizeLimit,'请选择非空、大小不超过 12 MB 的文件。');
 assert(/\.(csv|tsv|xlsx)$/i.test(name),'支持 CSV、TSV 和 XLSX 文件。');
 let d=/\.xlsx$/i.test(name)?xlsxIn(bytes):csvIn(bytes);
 assert(d.rows.length&&d.head.some(s=>s.trim()),'第一行需为表头，且至少有一条数据。');
 d.headings=d.head.map((t,j)=>t.trim()||letter(j));return d;
}
