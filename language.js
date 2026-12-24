let lang='en';
try{if(localStorage.language==='zh')lang='zh'}catch{}
const L=(en,zh)=>lang==='zh'?zh:en;
const english={
 conflict:['Name conflicts','One ID has multiple names. Choose the correct spelling or skip.'],
 date:['Date format','Standardize valid text dates. Use the arrow to choose a format.'],
 trim:['Extra whitespace','Trim leading and trailing spaces without changing internal spaces.'],
 email:['Email domain case','Lowercase the domain after @ and preserve the username.'],
 amount:['Amount format','Change separators or pad decimals without rounding or converting currencies.'],
 dup:['Duplicate rows','Keep the first exact match. Row removal is available for CSV and TSV only.'],
 blank:['Empty rows','Remove rows that contain only whitespace or empty fields. CSV and TSV only.'],
 nulls:['Missing value markers','Clear cells containing NULL, N/A, #N/A, NaN, 无数据 or 暂无. Verify these are placeholders first.'],
 width:['Full-width characters','Convert full-width Latin letters and digits in general text to standard width. Skip names and IDs.'],
 bool:['Boolean values','Normalize Yes/No, 是/否, True/False and 1/0 to TRUE or FALSE in recognized flag fields.'],
 ambiguous:['Ambiguous dates','The day and month could be swapped. Select the source order only if you know it.'],
 badDate:['Unrecognized dates','The date is invalid or unsupported. Verify against the source.'],
 badMoney:['Unclear amounts','Check grouping or select the source decimal separator to resolve ambiguous values.'],
 badEmail:['Email structure','Check spaces, the @ sign and basic domain structure. Mailbox existence is not verified.'],
 missing:['Missing key values','Empty ID, name, date, amount or email fields. No values are inferred.']
};
const titleOf=k=>L(english[k][0],catalog[k][0]),descOf=k=>L(english[k][1],catalog[k][1]);
const typeOf=d=>L({'财务流水':'Financial transactions','销售订单':'Sales orders','库存记录':'Inventory','人事记录':'HR records','联系信息':'Contacts','通用表格':'General table'}[d.type],d.type);
const wordRows=x=>L(n(x)+(x===1?' row':' rows'),n(x)+' 行');
const demoMessage=()=>L('Sample data · Drop a CSV, TSV or XLSX file here to scan your own data.','示例数据 · 拖入 CSV、TSV 或 XLSX 文件即可检查自己的数据。');
function header(){
 document.documentElement.lang=L('en','zh-CN');
 document.title='RowCheck · '+L('Data cleaning workspace','数据清洗工作台');
 $('.subtitle').textContent=L('Data cleaning workspace','数据清洗工作台');
 $('#drop').textContent=L('Drop to analyze locally','松开以分析本地文件');
 $('#local').innerHTML=icon('shield')+L('Local only','仅本机处理');
 $('#settings').innerHTML=icon('settings');$('#settings').title=L('Workspace settings · Language','工作台设置 · 语言');
 $('#open').innerHTML=icon('folder')+L('Open file','打开文件');
 $('#help').innerHTML=L('Checks','检查范围')+' · '+Object.keys(catalog).length;
}
function showHelp(){
 let hits=new Set(db.issues.map(g=>g.kind));
 let content='<p>'+L('RowCheck 0.2 checks Chinese and English tables on this device. This file matches '+hits.size+' of '+Object.keys(catalog).length+' checks. One check can create several tasks.','RowCheck 0.2 在本机检查中英文数据。本表命中 '+hits.size+' 类，共支持 '+Object.keys(catalog).length+' 类检查。同一类可能产生多个任务。')+'</p>';
 for(let [mode,label] of [['auto',L('Automatic fixes','自动修正')],['review',L('Approval required','需要确认')],['alert',L('Flags only','仅提示')]]){
  let list=Object.keys(catalog).filter(k=>catalog[k][3]===mode);
  content+='<h3>'+label+' · '+list.length+'</h3>'+list.map(k=>'<div class="rule"><div class="tile">'+icon(catalog[k][2])+'</div><div><b>'+titleOf(k)+'</b>'+(hits.has(k)?'<span class="pill done">'+L('Found','已发现')+'</span>':'')+'<small>'+descOf(k)+'</small></div></div>').join('')
 }
 content+='<p>'+limits()+'</p>';
 dialog(L('Available checks','检查范围'),content,btn('close',L('Done','关闭'),'primary'));
 modal.className='wide';modal.scrollTop=0
}
function limits(){return L('UTF-8 CSV, TSV and XLSX · 12 MB, 250 columns and 500,000 cells per file. XLSX edits are limited to plain text on the first visible sheet. No row removal, formula or numeric formatting changes in Excel.','支持 UTF-8 CSV、TSV 和 XLSX。单个文件最多 12 MB、250 列、50 万个单元格。Excel 只处理第一张可见工作表的普通文本，不删行，不修改公式和数字格式。')}
function errorText(s){
 if(lang==='zh'||!/[一-龥]/.test(s))return s;
 for(const [p,v] of [
 [/引号/,'Invalid CSV quoting. Check the source file.'],[/UTF-8/,'Please use a UTF-8 encoded file.'],[/12 MB|12MB/,'Choose a non-empty file up to 12 MB.'],[/250|50 万/,'The file exceeds 250 columns or 500,000 cells.'],[/原文件已/,'The source changed. Save a new copy instead.'],[/表头/,'Check the header row, column counts and data rows.'],[/未被占用/,'Choose a new file name with the same extension.'],[/合并|保护/,'Merged cells or protected sheets are not supported.'],[/校验/,'Verification failed. The file was not saved.'],[/路径|拖入/,'Use Open file to select this file.'],[/工作簿|工作表/,'Unsupported workbook. Try an unprotected XLSX or CSV.'],[/公式/,'This name may be interpreted as a formula. Check the source.'],[/CSV/,'Choose a CSV, TSV or XLSX file.']])if(p.test(s))return v;
 return 'Could not complete this operation. Please check your file and try again.'
}
