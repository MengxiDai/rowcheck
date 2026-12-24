const defaults={order:'auto',date:'iso',money:'auto',amount:'plain'};
const dateFormats={iso:'2026-05-23',slash:'2026/05/23',us:'05/23/2026',uk:'23/05/2026',cn:'2026年5月23日',en:'May 23, 2026'};
const amountFormats={plain:'12345.60',group:'12,345.60',space:'12 345.60',eu:'12.345,60',fixed:'12345.60 · 至少两位小数',fixedGroup:'12,345.60 · 至少两位小数'};
const dateOrders={auto:'自动 · 跳过歧义',us:'月 / 日 / 年',uk:'日 / 月 / 年'};
const moneyOrders={auto:'自动 · 跳过歧义',us:'小数点 1,234.56',eu:'小数逗号 1.234,56'};
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function readDate(s,order){
 let m,year,month,day;
 if(m=/^(\d{4})([-./])(\d\d?)\2(\d\d?)$/.exec(s)){year=m[1];month=m[3];day=m[4]}
 else if(m=/^(\d{4})年(\d\d?)月(\d\d?)日?$/.exec(s)){[,year,month,day]=m}
 else if(m=/^(\d\d?)([-./])(\d\d?)\2(\d{4})$/.exec(s)){
  const a=+m[1],b=+m[3];year=m[4];
  if(a>0&&b>0&&a<=12&&b<=12&&a!==b&&order==='auto')return 'ambiguous';
  [month,day]=(a>12||(order==='uk'&&b<=12))?[b,a]:[a,b]
 }else if(m=/^([a-z]+) (\d{1,2}),? (\d{4})$/i.exec(s)||/^(\d{1,2})[- ]([a-z]+)[- ](\d{4})$/i.exec(s)){
  const word=isNaN(m[1])?m[1]:m[2];day=isNaN(m[1])?m[2]:m[1];year=m[3];
  month='january february march april may june july august september october november december'.split(' ').findIndex(v=>[v,v.slice(0,3)].includes(word.toLowerCase()))+1;
 }else return null;
 let d=new Date(Date.UTC(+year,+month-1,+day));
 if(+year<1000||d.getUTCFullYear()!==+year||d.getUTCMonth()+1!==+month||d.getUTCDate()!==+day)return null;
 return [year,String(month).padStart(2,'0'),String(day).padStart(2,'0')]
}
function dateOut([y,m,d],f){
 return {iso:y+'-'+m+'-'+d,slash:y+'/'+m+'/'+d,us:m+'/'+d+'/'+y,uk:d+'/'+m+'/'+y,cn:y+'年'+Number(m)+'月'+Number(d)+'日',en:months[+m-1]+' '+Number(d)+', '+y}[f]
}
function moneyOut(text,source,target){
 let s=text.normalize('NFKC').replace(/\u2212/g,'-');
 let m=/^(\(?\s*-?\s*(?:(?:CAD|RMB|CNY|EUR|USD|GBP|AUD|HKD|CA\$|US\$|[$¥€£])\s*)?-?\s*)(\d[\d .,]*\d|\d)(\s*(?:元|CAD|RMB|CNY|EUR|USD|GBP|AUD|HKD|[$¥€£])?\s*\)?)$/i.exec(s);
 if(!m||(m[1].includes('(')&&m[1].includes('-'))||m[1].startsWith('(')!==m[3].endsWith(')')||(m[1].match(/-/g)||[]).length>1||m[1].startsWith('(-'))return null;
 let v=m[2];
 const us=/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?: \d{3})+)(?:\.\d+)?$/.test(v);
 const eu=/^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?: \d{3})+)(?:,\d+)?$/.test(v);
 if(!us&&!eu)return null;
 if(us&&eu&&/[.,]/.test(v)&&source==='auto')return null;
 let european=eu&&(!us||source==='eu');
 let [a,b='']=v.replace(european?/[. ]/g:/[, ]/g,'').split(european?',':'.');
 if(target==='fixed'||target==='fixedGroup')b=b.padEnd(2,'0');
 if(['group','fixedGroup','space','eu'].includes(target))a=a.replace(/\B(?=(\d{3})+(?!\d))/g,target==='eu'?'.':target==='space'?' ':',');
 return m[1]+a+(b?(target==='eu'?',':'.')+b:'')+m[3]
}
const catalog={
 conflict:['姓名不一致','同一编号对应多个姓名。选择正确写法后统一，或暂时跳过。','users','review'],
 date:['日期格式不统一','统一有效文本日期。点击下拉箭头选择写法。','calendar','auto'],
 trim:['多余空格','去掉文本两端的空白，保留内部空格。','space','auto'],
 email:['邮箱域名大小写','只把 @ 后的域名改为小写，保留用户名。','mail','auto'],
 amount:['金额格式不统一','统一金额分隔符，可补足小数位。保留币种和有效精度。','coin','auto'],
 dup:['完全重复的记录','保留第一次出现的原始记录。仅 CSV 和 TSV 可删行。','copy','review'],
 blank:['空白行','删除所有字段均为空或仅含空白的行。仅 CSV 和 TSV。','space','review'],
 nulls:['缺失值占位符','将整格的 NULL、N/A、#N/A、NaN、无数据、暂无清为空值。请先核实含义。','file','review'],
 width:['全角字母和数字','将全角英文字母、数字转为半角。编号和姓名列不单独改写。','space','auto'],
 bool:['布尔值写法混用','在明确的状态标志列将是、否、Yes、No、True、False、1、0 统一为 TRUE 或 FALSE。','check','auto'],
 ambiguous:['日期顺序有歧义','月和日都不超过 12。点箭头指定原表顺序，无法确定时保留原值。','calendar','alert'],
 badDate:['日期无法确认','日期列中存在无效日期或不支持的写法。请对照来源核实。','calendar','alert'],
 badMoney:['金额无法确认','金额分组异常或小数符号有歧义。可选择原表小数符号后重新检查。','coin','alert'],
 badEmail:['邮箱格式可疑','检查邮箱列的 @、空格和域名基本结构。不能验证邮箱是否真实存在。','mail','alert'],
 missing:['关键字段为空','标记编号、姓名、日期、金额、邮箱列的空白值，不推测缺失内容。','file','alert']
};
const channel=k=>['ambiguous','badDate','date'].includes(k)?'date':['amount','badMoney'].includes(k)?'amount':null;
const isRemoval=k=>k==='dup'||k==='blank';
const missingToken=s=>/^(?:null|n\/a|#n\/a|nan|无数据|暂无)$/i.test(s);
function columnType(s){
 if(/编号|编码|序号|单号|^id$|(?:client|customer|employee|supplier|user|member|product|stockitem|transaction|invoice|order|account|payment|record)(id|number|no|code)$/.test(s))return 'id';
 if(/日期|生日|年月日|下单时间|交易时间|创建时间|^(?:date|day|dob|birthday|birthdate|dateofbirth|date(?:received|paid|created|updated|issued|shipped|posted|due|sold)|(?:.*(?:start|end|invoice|delivery|pay|purchase|order|due|ship|payment|transaction|posting|sale|hire|birth|settlement|trade|created|updated|paid|value|effective))date)$/.test(s))return 'date';
 if(/邮箱|邮件地址|电邮|email/.test(s))return 'email';
 if(/金额|余额|收入|支出|单价|总价|价格|成本|薪资|工资|付款额|应收款|应付款|营收|利润|费用|税额|成交额|销售额|amount|price|balance|revenue|salary|subtotal|profit|^((net|gross|total|unit|tax|order|sales|invoice|transaction|line|payment)?(total|cost|sales|debit|credit|payment|fee|tax|value|paid|expense|income|charges?))$/.test(s))return 'amount';
 if(/^(?:是否.+|已付款|已启用|启用|激活|有效|isactive|ispaid|isvalid|isdeleted|isenabled|active|enabled|verified|paidflag|flag|isverified|hasconsent|subscribed|.*flag)$/.test(s))return 'bool';
 if(/姓名|名称|名字|name$/.test(s))return 'name';
 return 'text'
}
function scanCell(from,t,opts){
 let s=from.trim(),kind='trim',to=s;
 if(!s&&['date','amount','id','name','email'].includes(t))return ['missing',null];
 if(!from)return;
 if(missingToken(s))return ['nulls',''];
 if(/^[=+@]/.test(s)&&!['email','amount','date'].includes(t))return;
 if(t==='date'){
  let dt=readDate(s.normalize('NFKC'),opts.order);
  if(dt==='ambiguous')return ['ambiguous',null];
  if(!dt)return ['badDate',null];
  to=dateOut(dt,opts.date);kind='date'
 }else if(t==='amount'){
  to=moneyOut(s,opts.money,opts.amount);kind='amount';
  if(to===null)return ['badMoney',null]
 }else if(t==='email'||s.includes('@')){
  if(/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(s)){
   let v=s.replace(/@.+$/,x=>x.toLowerCase());if(v!==s){kind='email';to=v}
  }else if(t==='email')return ['badEmail',null]
 }else if(t==='bool'&&/^(?:true|false|yes|no|是|否|1|0)$/i.test(s)){
  kind='bool';to=/^(?:true|yes|是|1)$/i.test(s)?'TRUE':'FALSE'
 }else if(!['name','id'].includes(t)&&/[Ａ-Ｚａ-ｚ０-９]/.test(s)){
  kind='width';to=s.replace(/[Ａ-Ｚａ-ｚ０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
 }
 if(from!==to&&!/^[=+@\t\r\n]/.test(to)&&(!to.startsWith('-')||kind==='amount'||/^-\d+(\.\d+)?$/.test(to)))return [kind,to]
}
function analyse(d,options=defaults){
 d.format={...options};
 const h=d.headings.map(x=>x.normalize('NFKC').toLowerCase().replace(/[\s_-]/g,'').replace(/\((?:cad|usd|cny|rmb|元|\$)\)$/,''));
 const types=d.types=h.map(columnType);
 const domains=[['财务流水',/交易|收付|付款|账户|凭证|借方|贷方|余额|流水|transaction|payment|account|balance|debit|credit|invoice|发票|金额|amount/],['销售订单',/订单|销售|客户|order|customer|sales|sku|单价|product/],['库存记录',/库存|仓库|stock|warehouse|inventory|reorder/],['人事记录',/员工|部门|employee|department|salary|薪资/],['联系信息',/联系人|邮箱|手机|email|phone|contact/]];
 const [type,keys]=domains.map(([n,p])=>[n,d.headings.filter((x,i)=>p.test(h[i]))]).sort((a,b)=>b[1].length-a[1].length)[0];
 d.type=keys.length?type:'通用表格';d.keys=keys;
 const issues=[],groups=new Map(),seen=new Set(),names=new Map();
 function group(kind,suffix=''){
  let k=kind+':'+suffix;
  if(!groups.has(k)){
   const [title,desc,icon,mode]=catalog[kind];
   const g={key:k,kind,title,desc,icon,edits:[],state:'pending',manual:mode==='review',alert:mode==='alert'};
   groups.set(k,g);issues.push(g)
  }
  return groups.get(k)
 }
 let id=-1,name=-1;
 for(const entity of [['客户','顾客','customer','client'],['员工','职员','employee','staff'],['供应商','supplier','vendor'],['用户','user'],['会员','member'],['']]){
  id=h.findIndex(x=>entity.some(a=>['id','编号','号','编码','code','number','no'].some(b=>x===a+b)));
  name=h.findIndex(x=>entity.some(a=>['name','fullname','姓名','名字','名称','名'].some(b=>x===a+b)));
  if(name<0)name=h.findIndex(x=>/^(姓名|name|fullname|姓名全称|名字)$/.test(x));
  if(id>=0&&name>=0){types[id]='id';types[name]='name';break}
 }
 const empty=new Set();
 d.rows.forEach((r,i)=>{
  if(!r.some(x=>x.trim())){
   empty.add(i);
   if(!d.sheet)group('blank').edits.push({i,j:-1,from:JSON.stringify(r),to:''});
   return
  }
  if(!d.sheet){
   let key=JSON.stringify(r);
   if(seen.has(key))group('dup').edits.push({i,j:-1,from:key,to:''});
   seen.add(key)
  }
  if(id>=0&&name>=0&&r[id].trim()&&r[name].trim()&&!missingToken(r[id].trim())&&!missingToken(r[name].trim())&&!d.locked.has(i+','+name)){
   let code=r[id].trim();if(!names.has(code))names.set(code,new Map());
   let opts=names.get(code),v=r[name].trim();
   if(!opts.has(v))opts.set(v,[]);
   opts.get(v).push(i)
  }
 });
 let special=new Set();
 for(const [code,opts] of names)if(opts.size>1){
  let g=group('conflict',code);
  g.code=code;g.options=opts;
  for(let ids of opts.values())for(let i of ids){special.add(i);g.edits.push({i,j:name,from:d.rows[i][name],to:null})}
 }
 d.rows.forEach((r,i)=>{
  if(empty.has(i))return;
  r.forEach((from,j)=>{
   if(d.locked.has(i+','+j)||(j===name&&special.has(i)))return;
   let result=scanCell(from,types[j],options);
   if(result)group(result[0]).edits.push({i,j,from,to:result[1]})
  })
 });
 d.issues=issues.sort((a,b)=>Object.keys(catalog).indexOf(a.kind)-Object.keys(catalog).indexOf(b.kind));
 d.issues.forEach((g,i)=>{g.id=i;g.rows=new Set(g.edits.map(e=>e.i))});
 return d;
}
