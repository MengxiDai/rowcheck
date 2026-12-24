const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function ping(){
 if(!sound)return;
 const a=$('#sound');a.currentTime=0;a.play().catch(()=>{})
}
let queue=[],active;
function review(){
 if(!queue.length)return;
 active=queue.shift();focusId=active.id;page=0;render();
 let opts='',conflict=active.kind==='conflict';
 if(conflict){
  opts='<p>ID <b>'+esc(active.code)+'</b> · '+L('Choose the correct name.','请选择应保留的姓名。')+'</p>'+[...active.options].map(([v,rows],i)=>'<label class="option"><input type="radio" name="standard" value="'+i+'"><span>'+esc(v)+'<small>'+L('Rows ','原表行号 ')+rows.slice(0,12).map(x=>x+2).join(', ')+' · '+wordRows(rows.length)+'</small></span></label>').join('')
 }else{
  opts='<p class="warn">'+wordRows(active.edits.length)+' · '+L('Source rows ','原表行号 ')+active.edits.slice(0,24).map(e=>e.i+2).join(', ')+(active.edits.length>24?' …':'')+'</p>'
 }
 dialog(titleOf(active.kind),'<p>'+descOf(active.kind)+'</p>'+opts,btn('skip',L('Skip','暂时跳过'))+btn('approve',conflict?L('Use name','统一姓名'):isRemoval(active.kind)?L('Remove rows','确认删除'):L('Clear markers','清空占位符'),'primary',conflict))
}
async function stage(groups){
 busy=true;
 for(let g of groups){
  g.state='busy';render(true);await sleep(760);
  g.state='done';g.time=Date.now();g.seq=++seq;last=g.id;chosen.delete(g.id);render(true);ping();
 }
 busy=false;render(true);
}
async function start(list){
 if(busy||finished)return;
 queue=list.filter(g=>g.manual);
 const auto=list.filter(g=>!g.manual);
 if(auto.length)await stage(auto);
 if(queue.length)review();
 else toast(L('Preview updated. Original unchanged.','已加入清洗预览，原文件未修改'))
}
function undo(g){
 if(!g||finished)return;
 g.state='pending';if(g.kind==='conflict')g.edits.forEach(e=>e.to=null);
 render(true)
}
function settings(){
 dialog(L('Workspace settings','工作台设置'),picker('language','Language / 界面语言',{en:'English',zh:'简体中文'},lang)+'<label class="option"><input id="backup" type="checkbox" '+(backup?'checked':'')+'><span>'+L('Back up on import','打开文件时自动备份')+'<small>'+L(native?'Save to RowCheck Backups next to the original file.':'Request a download of the original file.',native?'保存到原文件旁的 RowCheck Backups 文件夹。':'浏览器将下载一份原始文件。')+'</small></span></label><label class="option"><input id="ding" type="checkbox" '+(sound?'checked':'')+'><span>'+L('Play a sound after each task','处理完成提示音')+'</span></label><p>'+limits()+'</p><div class="flex">'+btn('demo-en','English sample','mini')+btn('demo-zh','中文示例','mini')+'</div>',btn('close',L('Cancel','取消'))+btn('prefs',L('Save settings','保存设置'),'primary'))
}
function finalReview(){
 const c=changes(),pending=db.issues.length-c.complete;
 dialog(L('Review changes','确认清洗结果'),summary(c)+bars(c)+(pending?'<p class="warn">'+L(pending+' unresolved tasks. Their values will be kept unless the row is removed.',pending+' 组未处理，未删行的原值将保留。')+'</p>':'')+'<p>'+L('Check your edits before saving. Export a log and a report after saving.','请核对修改。保存后可导出日志和报告。')+'</p>'+(db.write?'<label class="option"><input type="checkbox" id="overwrite"><span>'+L('Replace original file','改为写回原文件')+'<small>'+esc(db.name)+' · '+esc(backupText())+'</small></span></label>':''),btn('close',L('Go back','返回检查'))+btn('confirm',L('Save a copy','确认并另存副本'),'primary'))
}
function logBytes(){
 let c=changes();
 let data=[L(['Time','Check','Source row','Field','Original','Result','Action'],['处理时间','类型','原表行号','字段','原值','新值','操作'])];
 for(let e of c.logs)data.push([fmt(e.time),e.title,e.i+2,e.j===-1?L('Entire row','整行'):db.headings[e.j],e.from,e.to,e.j===-1?L('Remove','删除'):L('Edit','修改')]);
 return safeCSV(data)
}
function reportBytes(){
 const c=changes();
 let doc='<!doctype html><html lang="'+document.documentElement.lang+'"><meta charset="utf-8"><title>RowCheck</title><style>body{font:15px "Segoe UI","Microsoft YaHei",sans-serif;color:#163548;max-width:740px;margin:60px auto;padding:20px}.summary,.flex{display:flex;gap:14px}.grow{flex:1}.summary{margin:32px 0;justify-content:space-between}.summary b{display:block;font-size:26px}.bar{background:#e8eff0;height:12px;margin:8px 0 16px}.bar div{background:#07836d;height:100%}</style><h1>RowCheck · '+L('Cleaning report','清洗报告')+'</h1><p>'+esc(db.name)+' · '+fmt(db.when)+' · '+typeOf(db)+'</p>'+summary(c)+bars(c)+'<p>'+progressText(c)+'</p><ul>'+db.issues.filter(g=>g.state!=='done').map(g=>'<li>'+titleOf(g.kind)+' · '+wordRows(g.rows.size)+'</li>').join('')+'</ul></html>';
 return enc.encode(doc)
}
let rpcResolve;
if(native)native.addEventListener('message',event=>{const cb=rpcResolve;rpcResolve=null;cb?.(event.data)});
function rpc(action,data={}){return new Promise((ok,fail)=>{
 assert(!rpcResolve,'上一项操作尚未完成。');
 rpcResolve=r=>r.error?fail(Error(r.error)):r.cancel?fail(new DOMException('已取消','AbortError')):ok(r);
 try{
  if(action==='drop')native.postMessageWithAdditionalObjects({action},[data.file]);
  else native.postMessage({action,lang,...data})
 }catch(e){rpcResolve=null;fail(e)}
})}
function download(name,bytes){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function save(kind){
 let ext=db.name.split('.').pop(),base=db.name.slice(0,-ext.length-1);
 let name=base+({issues:L('_issues.csv','_问题清单.csv'),log:L('_log.csv','_清洗日志.csv'),report:L('_report.html','_清洗报告.html'),copy:L('_clean.','_已清洗.')+ext,write:'.'+ext})[kind];
 let bytes;
 if(kind==='issues')bytes=issueBytes();
 else if(kind==='log')bytes=logBytes();
 else if(kind==='report')bytes=reportBytes();
 else{
  const c=changes();bytes=db.result||db.save(c.edited,c.deleted);
  let check=parse(name,bytes);
  assert(check.rows.length===db.rows.length-c.deleted.size,'文件校验未通过。');
  let index=0;
  db.rows.forEach((r,i)=>{if(!c.deleted.has(i)){
   const out=check.rows[index++];assert(r.every((v,j)=>(c.edited.get(i+','+j)??v)===out[j]),'第 '+(i+2)+' 行校验未通过，已停止保存。');
  }});
  db.result=bytes
 }
 if(native){
  const r=await rpc(kind,{name,bytes:encode64(bytes),token:db.token||''});return L('Saved to ','已保存到 ')+r.path
 }
 if(kind==='write'){
  throw Error(L('Use the Windows app to replace an original file.','请使用 Windows 版写回原件。'))
 }
 download(name,bytes);return L('Download requested · ','已请求下载 ')+name
}
function sample(locale=lang){
 const name=locale==='en'?'Payments_May.csv':'收付款流水_05月.csv';
 db=analyse(parse(name,decode64(locale==='en'?'EN_SAMPLE':'SAMPLEHERE')));
 Object.assign(db,{demo:true,name});reset()
}
function reset(){
 focusId=-1;filter='all';finished=false;compare=false;chosen.clear();page=0;busy=false;notice='';queue=[];db.result=null;render();window.scrollTo(0,0)
}
function replaceOK(){return !busy&&(finished||!changes().logs.length||confirm(L('Discard this preview and open another file?','打开其他文件会放弃当前预览，继续吗？')))}
async function openFile(file,handle){
 let next;
 try{
  busy=true;
  let name,bytes,token;
  if(native&&(!file||native.postMessageWithAdditionalObjects)){
   let r=file?await rpc('drop',{file}):await rpc('open');name=r.name;bytes=decode64(r.bytes);token=r.token
  }else{
   if(!file){
    if(!window.showOpenFilePicker){$('#upload').click();return}
    [handle]=await showOpenFilePicker({types:[{description:L('Data files','数据表'),accept:{'text/csv':['.csv','.tsv','.xlsx']}}]});file=await handle.getFile();
   }
   assert(file.size<=sizeLimit,'文件超过 12 MB。');name=file.name;bytes=new Uint8Array(await file.arrayBuffer())
  }
  toast(L('Scanning locally…','正在本地分析…'));await sleep(50);
  next=analyse(parse(name,bytes));
  let backupPath='',requested=false;
  if(token){
   let r=await rpc('accept',{token,backup});backupPath=r.backup
  }else if(backup){
   let bak=name.replace(/(\.[^.]+)$/,L('_backup_','_原始备份_')+fmt(Date.now()).replace(/\D/g,'')+'$1');
   if(native){let saved=await rpc('backup',{name:bak,bytes:encode64(bytes)});backupPath=saved.path}
   else{download(bak,bytes);requested=true}
  }
  Object.assign(next,{name,token,handle,original:bytes,write:!!token,backupPath,requested});
  db=next;reset();toast(L('Scan complete · '+db.issues.length+' tasks','分析完成 · 发现 '+db.issues.length+' 组问题'))
 }catch(e){
  if(e.name==='AbortError'&&file&&native&&backup)toast(L('Backup canceled. File not loaded.','备份已取消，未导入文件'));
  else error(e)
 }finally{busy=false}
}
header();$('#help').onclick=showHelp;
$('#open').onclick=()=>{if(replaceOK())openFile()};
$('#settings').onclick=()=>{if(!busy)settings()};
$('#upload').onchange=e=>{let f=e.target.files[0];if(f)openFile(f);e.target.value=''};
document.ondragover=e=>{e.preventDefault();if(!busy&&!modal.open)$('#drop').className='show'};
document.ondragleave=e=>{if(!e.relatedTarget)$('#drop').className=''};
document.ondrop=async e=>{
 e.preventDefault();$('#drop').className='';
 if(modal.open||!e.dataTransfer.files.length||!replaceOK())return;
 const f=e.dataTransfer.files[0];let handle;
 try{handle=await e.dataTransfer.items[0].getAsFileSystemHandle()}catch{}
 await openFile(f,handle)
};
document.onchange=e=>{
 let t=e.target;
 if(['sourceFormat','targetFormat'].includes(t.id))showExamples();
 if(t.id==='view'){filter=t.value;focusId=-1;page=0;render()}
 if(t.id==='overwrite')$('[data-act="confirm"]').textContent=t.checked?L('Replace original','确认写回原文件'):L('Save a copy','确认并另存副本');
 if(t.name==='standard')$('[data-act="approve"]').disabled=false;
 if(t.dataset.pick!=null){let id=+t.dataset.pick;if(t.checked)chosen.add(id);else chosen.delete(id);render(true)}
 if(t.id==='all'){chosen=new Set(t.checked?db.issues.filter(g=>g.state==='pending').map(g=>g.id):[]);render(true)}
};
document.addEventListener('click',async e=>{
 let act=e.target.closest('[data-act]')?.dataset.act;if(!act||(busy&&act!=='compare'))return;
 let [cmd,k]=act.split('-'),g=db.issues[+k];
 try{
 switch(cmd){
  case 'close':modal.close();break;
  case 'prefs':{
   let next=$('#language').value,b=$('#backup').checked,d=$('#ding').checked;
   if(native)await rpc('prefs',{backup:b,sound:d,lang:next});else try{localStorage.backup=b;localStorage.sound=d;localStorage.language=next}catch{}
   lang=next;backup=b;sound=d;modal.close();header();render(true);toast(L('Settings saved','设置已保存'));break
  }
  case 'demo':modal.close();if(replaceOK())sample(k);break;
  case 'format':formats(k);break;
  case 'useFormat':case 'stageFormat':await changeFormat(cmd==='stageFormat');break;
  case 'focus':focusId=g.id;page=0;render();break;
  case 'reset':focusId=-1;filter='all';page=0;render();break;
  case 'compare':compare=!compare;render(true);break;
  case 'next':page++;render();break;
  case 'prev':page--;render();break;
  case 'undo':undo(db.issues.filter(a=>a.state==='done').sort((a,b)=>b.seq-a.seq)[0]);break;
  case 'resetAll':if(confirm(L('Undo all preview changes?','撤销全部预览改动？'))){db.issues.forEach(a=>{a.state='pending';if(a.kind==='conflict')a.edits.forEach(e=>e.to=null)});reset()}break;
  case 'do':if(g.state==='done')undo(g);else await start([g]);break;
  case 'auto':case 'batch':await start(db.issues.filter(a=>a.state==='pending'&&!a.alert&&(cmd==='auto'||chosen.has(a.id))));break;
  case 'skip':modal.close();if(queue.length)review();break;
  case 'approve':
   if(active.kind==='conflict'){
    let v=[...active.options.keys()][+$('input[name=standard]:checked').value];
    assert(!/^\s*[=+@-]/.test(v),'此姓名可能被表格软件识别为公式，请手动核实。');
    active.edits.forEach(e=>e.to=v)
   }
   modal.close();await stage([active]);if(queue.length)review();else toast(L('Review complete. Preview updated.','复核完成，修改已加入预览'));break;
  case 'final':finalReview();break;
  case 'confirm':{
   const write=$('#overwrite')?.checked;modal.close();busy=true;
   notice=await save(write?'write':'copy');db.when=Date.now();finished=true;busy=false;focusId=-1;filter='all';page=0;render();ping();window.scrollTo(0,0);break
  }
  case 'issues':case 'report':case 'log':case 'save':busy=true;toast(await save(cmd==='save'?'copy':cmd));busy=false;break;
 }
 }catch(ex){busy=false;db.result=null;error(ex)}
});
sample();
