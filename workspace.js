function render(keep=false){
 let scr=$('.scroll'),x=keep?scr?.scrollLeft:0,y=keep?scr?.scrollTop:0,q=$('.queue')?.scrollTop;
 const c=changes(),len=db.issues.length,pc=len?Math.round(100*c.complete/len):100;
 const detected=new Set(db.issues.map(g=>g.kind)).size;
 const meta=wordRows(db.rows.length)+' · '+db.head.length+L(' columns',' 列')+' · '+(db.sheet?L('Sheet ','工作表 ')+esc(db.sheet)+L(' · text only',' · 仅处理文本'):db.name.split('.').pop().toUpperCase()+' UTF-8');
 const clue=db.keys.length?L('Based on ','依据 ')+db.keys.slice(0,3).map(k=>esc(k.slice(0,18))).join(' · '):L('General format checks','按通用规则检查');
 const hero='<section class="hero"><div class="file"><div class="flex"><div class="fileicon">'+icon('file')+'</div><div style="min-width:0"><div class="flex"><h1 title="'+esc(db.name)+'">'+esc(db.name)+'</h1><span class="chip">'+(finished?L('Complete','已完成'):db.demo?L('Sample','示例文件'):L('Scanned','已分析'))+'</span></div><div class="meta">'+meta+'</div></div></div><p>'+icon('sparkle')+'<strong>'+typeOf(db)+'</strong> &nbsp; '+clue+'</p></div><div class="numbers">'+[[detected,L('Issue types','命中类型')],[c.affected.size,L('Rows to review','待处理行')],[c.edited.size,L('Cells edited','已改单元格')]].map(([v,t])=>'<div class="stat"><b class="num">'+n(v)+'</b>'+t+'</div>').join('')+'<div class="ring" style="--p:'+pc+'%"><span><b>'+pc+'%</b>'+L('Resolved','处理进度')+'</span></div></div></section>';
 const g=db.issues[focusId];
 const flagCount=db.issues.filter(a=>a.alert).length;
 const queueHTML=db.issues.map(a=>{
  const done=a.state==='done',progress=a.state==='busy',kind=channel(a.kind);
  let label=done?icon('check')+L('Done','已处理'):progress?L('Working','处理中'):a.alert?L('Inspect','查看'):a.manual?L('Review','待复核'):L('Fix','待处理');
  let detail=a.code?esc(a.code)+' · ':'';
  detail+=wordRows(a.rows.size);
  if(a.kind===kind)detail+=' · '+esc(prettyFormat(kind,db.format[kind]).split(' · ')[0]);
  const arrow=kind&&!finished?'<button class="arrowpick" data-act="format-'+kind+'" title="'+titleOf(kind)+'" aria-label="'+titleOf(kind)+'" '+(busy?'disabled':'')+'>'+icon('chevron')+'</button>':'';
  return '<div class="row '+(focusId===a.id?'active':'')+'"><input type="checkbox" aria-label="'+L('Select ','选择')+titleOf(a.kind)+'" data-pick="'+a.id+'" '+(chosen.has(a.id)?'checked ':'')+(done||busy||finished||a.alert?'disabled':'')+'><div class="tile">'+icon(a.icon)+'</div><button class="label" data-act="focus-'+a.id+'"><strong>'+titleOf(a.kind)+'</strong><small>'+detail+'</small></button>'+arrow+btn((a.alert?'focus-':'do-')+a.id,label,'pill '+(done?'done'+(last===a.id?' pop':''):progress?'busy':a.alert?'inspect':a.manual?'review':'wait'),busy||finished)+'</div>'
 }).join('');
 const todo=db.issues.filter(a=>a.state==='pending'&&!a.alert);
 const todoInfo=L(todo.length+' pending · '+flagCount+' flagged',todo.length+' 待处理 · '+flagCount+' 仅提示');
 let left='<section class="panel tasks"><div class="paneltop"><h2>'+L('Cleaning tasks','清洗任务')+'</h2><span class="count">'+len+'</span><div class="grow"></div>'+btn('undo',icon('undo')+L('Undo','撤销上一步'),'quiet mini',!c.complete||busy||finished)+'</div><div class="tools"><label><input type="checkbox" id="all" '+(todo.length&&todo.every(a=>chosen.has(a.id))?'checked ':'')+(!todo.length||busy||finished?'disabled':'')+'>'+L('Select all','全选')+'</label><div class="grow"></div>'+todoInfo+'</div><div class="queue">'+(queueHTML||'<div class="empty">'+L('No issues found by these checks.','当前规则未发现问题。')+'</div>')+'</div><div class="queuefoot">'+btn('batch',L('Fix selected','处理选中')+(chosen.size?' ('+chosen.size+')':''),'',!chosen.size||busy||finished)+btn('auto',icon('sparkle')+L('Fix all','一键处理'),'primary',!todo.length||busy||finished)+'</div></section>';
 const hint=g?'<div class="hint"><span>'+esc(descOf(g.kind))+(g.state==='done'?L(' Applied to preview.',' 已加入预览。'):'')+'</span>'+(g.alert?btn('issues',L('Export issues','导出问题'),'mini on'):btn('do-'+g.id,g.state==='done'?L('Undo task','撤销此项'):g.manual?L('Review','去复核'):L('Apply','处理此项'),'mini on',busy||finished))+'</div>':'';
 let ids=db.rows.map((_,i)=>i);
 if(g)ids=ids.filter(i=>g.rows.has(i));
 else if(filter==='pending')ids=ids.filter(i=>c.affected.has(i));
 else if(filter==='changed')ids=[...new Set(c.logs.map(e=>e.i))].sort((a,b)=>a-b);
 const N=60;page=Math.max(0,Math.min(page,Math.ceil(ids.length/N)-1));
 const part=ids.slice(page*N,page*N+N);
 function table(orig){
  let lines=part.map(i=>{
   let removed=c.deleted.has(i),dup=c.pending.get(i+',-1');
   return '<tr><td>'+n(i+2)+'</td>'+db.rows[i].map((v,j)=>{
    let k=i+','+j,changed=c.edited.has(k),value=orig?v:c.edited.get(k)??v,pid=c.pending.get(k)??dup;
    const cls=removed&&!orig?'removed':changed?'good':pid!=null?'bad':'';
    return '<td class="'+cls+'" title="'+esc((changed?v+' → '+c.edited.get(k):value)+(removed?L(' · Removed',' · 预览中已删除'):''))+'" '+(pid!=null&&!finished?'data-act="focus-'+pid+'"':'')+'>'+esc(value)+'</td>'
   }).join('')+'</tr>'
  }).join('');
  return '<section class="side">'+(compare?'<div class="sidecap">'+(orig?L('Original','原始数据'):L('Preview','清洗预览'))+'</div>':'')+'<div class="holder"><div class="scroll"><table><thead><tr><th>#</th>'+db.headings.map(v=>'<th title="'+esc(v)+'">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+lines+'</tbody></table>'+(!lines?'<div class="empty">'+L('No matching records','没有符合条件的记录')+'</div>':'')+'</div></div></section>'
 }
 let right='<section class="panel preview"><div class="paneltop"><h2>'+L('Data preview','数据预览')+'</h2><div class="grow"></div>'+formatControls()+'<select aria-label="'+L('Filter rows','显示范围')+'" id="view">'+(g?'<option value="focus">'+titleOf(g.kind)+'</option>':'')+[['all',L('All rows','全部数据')],['pending',L('Pending','只看待处理')],['changed',L('Changed','只看改动')]].map(([v,t])=>'<option value="'+v+'" '+(!g&&filter===v?'selected':'')+'>'+t+'</option>').join('')+'</select>'+btn('compare',icon('split')+(compare?L('Exit comparison','退出对照'):L('Compare','对照原表')),compare?'on mini':'mini')+'</div><div class="tools"><span><i class="dot yellow"></i>'+L('Pending','待处理')+'</span><span><i class="dot green"></i>'+L('Changed','已修改')+'</span>'+(c.deleted.size?'<span>'+L('Strikethrough = removed','划线表示删除')+'</span>':'')+'<div class="grow"></div>'+(g?btn('reset',L('All rows','显示全部')+icon('x'),'quiet'):L('Original row numbers','按原表行号排列'))+'</div><div class="grid">'+(compare?table(true):'')+table(false)+'</div>'+hint+'<div class="page flex">'+wordRows(ids.length)+'<div class="grow"></div>'+btn('prev',icon('prev'),'mini',page===0)+(page+1)+' / '+Math.max(1,Math.ceil(ids.length/N))+btn('next',icon('next'),'mini',(page+1)*N>=ids.length)+'</div></section>';
 let foot='<div class="foot">'+icon('shield')+'<div><b>'+(finished?esc(notice):L('Preview only · Original unchanged','预览模式 · 原文件未修改'))+'</b><br><small>'+esc(db.demo?demoMessage():backupText())+'</small></div><div class="grow"></div>'+(c.affected.size?btn('issues',icon('down')+L('Issues','问题清单'),'quiet mini',busy):'')+(finished?btn('log',icon('down')+L('Export log','导出日志'))+btn('report',L('Report','导出报告'))+btn('save',L('Export data','导出清洗结果'),'primary'):btn('resetAll',L('Reset','重置预览'),'quiet',busy||!c.complete)+btn('final',L('Review & save','检查并确认')+' '+icon('arrow'),'primary',busy||!c.logs.length))+'</div>';
 app.className='wrap'+(finished?' finished':'');
 app.innerHTML=hero+(finished?foot+'<section class="panel report"><h2>'+L('Cleaning summary','清洗结果')+' · '+fmt(db.when)+'</h2>'+summary(c)+bars(c)+'<p>'+progressText(c)+'</p></section>':'')+'<div class="workspace">'+left+right+'</div>'+(finished?'':foot);
 $('.queue').scrollTop=q||0;
 let panes=[...document.querySelectorAll('.scroll')];
 if(compare){
  let a=panes[0].querySelectorAll('th'),b=panes[1].querySelectorAll('th');
  const widths=Array.from(a,(th,j)=>Math.ceil(Math.max(th.getBoundingClientRect().width,b[j].getBoundingClientRect().width)));
  widths.forEach((w,j)=>{a[j].style.minWidth=b[j].style.minWidth=w+'px'});
 }
 for(let pane of panes){
  pane.scrollLeft=x||0;pane.scrollTop=y||0;
  if(compare)pane.onscroll=()=>{let other=panes.find(o=>o!==pane);other.scrollLeft=pane.scrollLeft;other.scrollTop=pane.scrollTop}
 }
 if(g&&!keep){
  let j=g.edits[0].j;if(j>=0)for(let p of panes){let cell=p.querySelectorAll('th')[j+1];if(cell)p.scrollLeft=Math.max(0,cell.offsetLeft-p.clientWidth/2+cell.offsetWidth/2)}
 }
 last=-1;
}
function progressText(c){return L(c.complete+' tasks completed · '+(db.issues.length-c.complete)+' unresolved',c.complete+' 组已完成 · '+(db.issues.length-c.complete)+' 组未处理')}
function backupText(){
 return (db.backupPath?L('Backup · ','原始备份 · ')+db.backupPath:db.requested?L('Backup download requested. Check Downloads.','已请求下载备份，请检查下载目录。'):L('Automatic backup off','自动备份已关闭'))+(!db.token?L(' · Copy only',' · 副本模式'):'')
}
