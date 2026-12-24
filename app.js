const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal'),native=window.chrome?.webview;
let backup=true,sound=true,db,focusId=-1,page=0,compare=false,chosen=new Set(),busy=false,finished=false,filter='all',last=-1,notice='',seq=0;
try{backup=localStorage.backup!=='false';sound=localStorage.sound!=='false'}catch{}
const icons={chevron:'M5 9l7 7 7-7',
 folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3z M3 10h18',
 settings:'M3 7h3m4 0h11M3 17h11m4 0h3M6 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M14 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',check:'M4 12l5 5L20 6',
 file:'M5 3h10l4 4v14H5z M14 3v6h5M8 12h8m-8 4h8m-4-4v4',
 sparkle:'M10 3q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9z M19 2v6m-3-3h6',
 users:'M5 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0M2 20v-1q0-5 7-5t7 5v1M16 5q6 3 0 6m2 4q4 1 3 5',
 calendar:'M4 5h16v16H4z M8 3v5m8-5v5M4 11h16M8 15h2m4 0h2',
 mail:'M3 5h18v14H3zM3 6l9 7 9-7',space:'M3 8v8h18V8M7 12V5h10v7',
 coin:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v12',
 copy:'M8 8h12v12H8zM4 16V4h12',split:'M3 4h18v16H3z M12 4v16',
 undo:'M3 10l5-5m-5 5 5 5M3 10h11q7 0 7 9',next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',
 down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',x:'M5 5l14 14M5 19 19 5',arrow:'M4 12h16m-7-7 7 7-7 7',
 history:'M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4-1v6l4 2'
};
function icon(id){return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="'+icons[id]+'"/></svg>'}
function esc(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')}
const n=x=>x.toLocaleString('en-US'),btn=(act,text,cls='',disabled=false)=>'<button class="'+cls+'" data-act="'+act+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
const fmt=t=>new Date(t).toLocaleString('sv-SE');
function toast(msg){let el=$('#toast');el.textContent=msg;el.className='show';clearTimeout(toast.id);toast.id=setTimeout(()=>el.className='',3200)}
function dialog(title,body,actions=''){
 modal.className='';modal.scrollTop=0;modal.innerHTML='<div class="flex"><h2>'+title+'</h2><div class="grow"></div><button class="quiet mini" data-act="close" aria-label="'+L('Close','关闭')+'">'+icon('x')+'</button></div>'+body+(actions?'<div class="actions">'+actions+'</div>':'');
 if(!modal.open)modal.showModal();
}
function error(e){if(e.name==='AbortError')return;dialog(L('Unable to complete','操作未完成'),'<p>'+esc(errorText(String(e.message||e)))+'</p>',btn('close',L('OK','知道了'),'primary'))}
function changes(){
 let edited=new Map(),deleted=new Set(),pending=new Map(),affected=new Set(),logs=[],complete=0;
 for(let g of db.issues)if(g.state==='done'&&isRemoval(g.kind))g.edits.forEach(e=>deleted.add(e.i));
 for(let g of db.issues){
  if(g.state==='done')complete++;
  for(let e of g.edits){
   const k=e.i+','+e.j;
   if(g.state!=='done'){if(!deleted.has(e.i)){pending.set(k,g.id);affected.add(e.i)}continue}
   if(e.j!==-1&&(e.from===e.to||deleted.has(e.i)))continue;
   if(e.j!==-1)edited.set(k,e.to);
   logs.push({...e,kind:g.kind,title:titleOf(g.kind),time:g.time});
  }
 }
 return {edited,deleted,pending,affected,logs,complete}
}
function totals(c){
 let groups=new Map();
 for(let e of c.logs)groups.set(e.title,(groups.get(e.title)||0)+1);
 return [...groups]
}
function bars(c){
 let a=totals(c),max=Math.max(1,...a.map(x=>x[1]));
 return a.map(([t,v])=>'<div class="flex">'+t+'<div class="grow"></div><b>'+n(v)+([titleOf('dup'),titleOf('blank')].includes(t)?L(' rows',' 行'):L(' cells',' 处'))+'</b></div><div class="bar"><div style="width:'+100*v/max+'%"></div></div>').join('')
}
function summary(c){
 const a=[[db.rows.length,L('Source rows','原始行数')],[db.rows.length-c.deleted.size,L('Final rows','清洗后行数')],[c.edited.size,L('Cells edited','修改单元格')],[c.deleted.size,L('Rows removed','移除行数')]];
 return '<div class="summary">'+a.map(([v,l])=>'<div><b>'+n(v)+'</b>'+l+'</div>').join('')+'</div>'
}
