function prettyFormat(kind,v){
 if(kind==='date')return dateFormats[v]+'  ·  '+({iso:'YYYY-MM-DD',us:'MM/DD/YYYY',uk:'DD/MM/YYYY',cn:L('Chinese','中文'),slash:'YYYY/MM/DD',en:L('English','英文')})[v];
 return amountFormats[v].replace('至少两位小数',L('min. 2 decimals','至少两位小数'))
}
function picker(id,label,values,val){
 return '<label class="field">'+label+'<select id="'+id+'">'+Object.entries(values).map(([k,v])=>'<option value="'+k+'" '+(k===val?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
}
let formatKind;
function formats(kind){
 if(finished||busy)return;
 formatKind=kind;
 const date=kind==='date',opts=db.format;
 let src=date?'order':'money';
 let cols=db.headings.filter((x,i)=>db.types[i]===kind);
 let choices=Object.fromEntries(Object.keys(date?dateFormats:amountFormats).map(v=>[v,prettyFormat(kind,v)]));
 const input=date?L({auto:'Auto · flag ambiguity',us:'Month / Day / Year',uk:'Day / Month / Year'},dateOrders):L({auto:'Auto · flag ambiguity',us:'Decimal point  1,234.56',eu:'Decimal comma  1.234,56'},moneyOrders);
 const desc=date?L('Source order only resolves ambiguous dates like 03/04/2026. Clear dates keep their meaning.','原表顺序只用于判断 03/04/2026 之类的歧义值。含义明确的日期保持原意。'):L('The source separator resolves values like 1,234. All decimal digits and currency symbols are retained.','原表分隔符用于判断 1,234 之类的歧义值。保留小数精度和货币符号。');
 let body='<p>'+L('Applies to ','适用列 ')+esc(cols.join(' · '))+'</p><div class="fieldpair">'+picker('sourceFormat',L('Read source as','原表读法'),input,opts[src])+picker('targetFormat',L('Output format','目标格式'),choices,opts[kind])+'</div><p class="fine">'+desc+'</p><div id="formatExample"></div>';
 dialog(date?L('Date format','日期格式'):L('Amount format','金额格式'),body,btn('close',L('Cancel','取消'))+btn('useFormat',L('Update tasks','更新任务'))+btn('stageFormat',L('Apply to preview','加入预览'),'primary'));
 modal.className='formatModal';
 showExamples();
}
function selectedFormat(){return {...db.format,[formatKind]:$('#targetFormat').value,[formatKind==='date'?'order':'money']:$('#sourceFormat').value}}
function showExamples(){
 const opts=selectedFormat(),ex=[],kind=formatKind;
 let count=0,unknown=0;
 db.rows.forEach((r,i)=>r.forEach((v,j)=>{
  if(db.types[j]!==kind||!v.trim()||db.locked.has(i+','+j))return;
  let out=scanCell(v,kind,opts);
  if(out?.[0]===kind){count++;if(ex.length<3)ex.push([i+2,v,out[1]])}
  else if(out&&catalog[out[0]][3]==='alert')unknown++;
 }));
 const applied=db.issues.some(g=>g.kind===kind&&g.state==='done');
 $('#formatExample').innerHTML='<div class="example"><div class="flex"><b>'+L(n(count)+' cells would change',n(count)+' 个单元格将变化')+'</b><div class="grow"></div>'+L(n(unknown)+' flagged',n(unknown)+' 个待核对')+'</div>'+ex.map(([i,v,to])=>'<div class="change"><small>#'+i+'</small><span>'+esc(v)+'</span>'+icon('arrow')+'<strong>'+esc(to)+'</strong></div>').join('')+'</div>'+(applied?'<p class="warn">'+L('This replaces the current format preview for these columns only.','这将替换这些列现有的格式预览，其他任务保持不变。')+'</p>':'');
 $('[data-act=stageFormat]').disabled=!count;
}
async function changeFormat(doStage){
 const opts=selectedFormat(),kind=formatKind;
 const selected=new Set([...chosen].map(id=>db.issues[id].key)),old=new Map(db.issues.map(g=>[g.key,g]));
 const next=analyse({...db},opts);
 next.issues=next.issues.map(g=>channel(g.kind)===kind?g:{...old.get(g.key),id:g.id});
 db=next;db.result=null;chosen=new Set(db.issues.filter(g=>selected.has(g.key)).map(g=>g.id));
 const g=db.issues.find(g=>g.kind===kind);
 focusId=g?.id??-1;page=0;filter='all';modal.close();render();
 if(doStage&&g)await stage([g]);
 toast(L('Format updated. Other tasks are unchanged.','格式已更新，其他任务保持不变。'))
}
function formatControls(){
 if(finished)return '';
 return ['date','amount'].filter(k=>db.types.includes(k)).map(k=>btn('format-'+k,(k==='date'?L('Date','日期'):L('Amount','金额'))+' '+icon('chevron'),'mini formatBtn',busy)).join('')
}
function issueBytes(){
 const c=changes(),rows=[L(['Check','Source row','Column','Original value','Suggested change','Status'],['检查项','原表行号','字段','原值','建议值','状态'])];
 for(const g of db.issues)if(g.state!=='done')for(const e of g.edits){
  if(!c.deleted.has(e.i))rows.push([titleOf(g.kind),e.i+2,e.j<0?L('Entire row','整行'):db.headings[e.j],e.from,e.to??'',g.alert?L('Flagged','仅提示'):L('Pending','待处理')])
 }
 return safeCSV(rows)
}
function safeCSV(rows){return enc.encode('\ufeff'+csvOut(rows.map(r=>r.map(s=>/^[\s\uFEFF]*[=+@-]/.test(s)?"'"+s:s))))}
