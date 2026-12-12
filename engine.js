const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2})
const rate=(a,b)=>b?(a*100/b).toFixed(2)+'%':'—'
const round=(n,p)=>Number((BigInt(n)*BigInt(p)+5000n)/10000n)
function totals(q){
 let net=q.base-round(q.base,q.off||0), tax=round(net,q.tax||0),profit=net-q.cost
 return {net,tax,profit,total:net+tax,balance:net+tax-(q.paid||0)}
}
function answer(state,input){
 const original=input.trim().replace(/(\d),(?=\d)/g,'$1').replace(/₹\s*|\b(?:inr|rs\.?|rupees)\s*/gi,'').replace(/\s+/g,' ')
 let s=original.toLowerCase().replace(/(\d+(?:\.\d+)?)\s*(lakhs?|crores?|k)\b/g,(_,n,u)=>String(+n*(u.startsWith('l')?1e5:u==='k'?1000:1e7))).replace(/\s*(?:per ?cent|%)/g,'%').replace(/[,?!;:]/g,' ').replace(/\s+/g,' ').trim()
 let q={...state}
 const out=(reply,doc)=>({state:q,reply,doc}),fail=reply=>({state,reply})
 const num=x=>x==null?undefined:Math.round(Number(x)*100)
 const get=r=>num(s.match(r)?.[1])
 const bare=s.match(/^(\d+(?:\.\d+)?)\s*(%|each|total|per unit)?\.?$/)
 const ask=(field,msg)=>{q.wait=field;return out(msg)}
 const title=()=>q.invoice?'Invoice draft':'Quotation'
 if(/^(reset|start over|new deal|clear)$/.test(s)){q={};return out('Ready for a new deal. What are you selling?')}
 if(/^(hi|hello|hey|start|help|hi there|good morning)\b[ .]*$/.test(s))return out('I can price an order, check your profit or make a PDF. Tell me your product, quantity and cost, or describe the quote you need.')
 if(/[$€£]|\b(usd|eur|aed|gbp)\b/.test(s))return fail('This version calculates in INR. Please enter rupee amounts.')
 if(/-\s*\d|\d+\.\d{3,}|\d{10}/.test(s))return fail('Use positive amounts under one billion with up to two decimal places.')
 let order=s.match(/\b(\d{1,5})\s+(?:units? of |pieces? of )?([a-z][a-z0-9 -]{0,45}?)\s+(?:at|for|@|costing|priced at|worth|x|of)\s*(\d+(?:\.\d+)?)(?!\d|%)/)
 if(order&&/^(and|each|with|plus|per|total)\b/.test(order[2]))order=null
 if([...s.matchAll(/\b\d{1,5} [a-z][a-z -]{0,28}? (?:at|@) \d+/g)].length>1)return fail('I can price one product per deal right now. Please send the first product separately.')
 const buying=/\b(buy|buying|bought|purchase[d]?|procured|ordered|paid for)\b/.test(s)
 const quoting=/\b(quote|quotation|estimate|invoice)\b/.test(s)
 const name=original.match(/\b(?:quot(?:e|ation)|estimate|invoice|client|customer)\s+(?:(?:for|to|is|named)\s+)?([a-z][a-z0-9 .&'-]{0,45}?)(?=\s+(?:at|using|for|with|including|add|valid|on|of|worth|to|and|plus|\d)|[,?!;]|$)/i)
 const explicitName=name&&!/^(and|at|using|with|from|including|based|for|to|of|please)\b/i.test(name[1])&&!/^(it|me|this|that|the|please|draft|pdf|for|to|again|now|original|my|my customer|my client)$/i.test(name[1])?name[1].trim():null
 if(order||buying&&!state.base||/^new (?:quote|order|deal) /.test(s))q={}
 if(q.invoice&&!order&&/paid|received|payment|advance/.test(s)&&!s.includes('remind')){
   let v=totals(q),paid=get(/(?:received|paid|payment|advance)(?: of| is)?\s+(\d+(?:\.\d+)?)/)??get(/(\d+(?:\.\d+)?)\s*(?:paid|received|advance)/)
   if(/remaining amount|paid in full/.test(s))paid=v.balance
   if(!paid||paid>v.balance)return fail('Enter a payment above zero and no more than '+money(v.balance)+'.')
   q.paid+=paid
   let days=s.match(/(?:in|after) (\d{1,3}) days/)
   if(days)q.due=new Date(Date.now()+days[1]*86400000).toISOString().slice(0,10)
   return out('Recorded '+money(paid)+' in this tab. Balance '+money(v.balance-paid)+(q.due?' due '+q.due:'')+'.','Payment acknowledgement')
 }
 if(/remind/.test(s)){
   if(!q.due)return fail('Include the number of days until the balance is due when recording payment.')
   let d=+(s.match(/(\d+) days? before/)||[])[1]||2
   q.reminder=new Date(Date.parse(q.due)-d*86400000).toISOString().slice(0,10)
   return out('Outstanding '+money(totals(q).balance)+'. Reminder date '+q.reminder+'. Saved in this session only. No notification will be sent.')
 }
 if(q.invoice)return out('Outstanding '+money(totals(q).balance)+'. Record a payment or start a new deal.',title())
 const wait=q.wait;delete q.wait
 const discount=/discount|% off/.test(s)||wait==='discount'||q.proposed&&/^(yes|apply it|confirm|go ahead)$/.test(s)
 let disc=get(/(\d+(?:\.\d+)?)%\s*(?:discount|off)/)??get(/discount(?: of| is| by)? (\d+(?:\.\d+)?)%/)??(wait==='discount'&&bare?num(bare[1]):undefined)
 let floor=get(/(?:min(?:imum)?|protect|keep|below|at least|floor)(?: my| a)?(?: profit)?(?: margin)?(?: of| at| is)? (\d+(?:\.\d+)?)%/)
 let target=get(/(?:target |gross |profit )?margin(?: of| at| is| should be)? (\d+(?:\.\d+)?)%?/)??get(/(\d+(?:\.\d+)?)% (?:gross |profit )?margin/)??get(/(?:want|need|maintain|target|make) (?:a )?(\d+(?:\.\d+)?)%(?! gst| tax| discount| off| profit(?! margin))/)
 let markup=get(/(?:profit|markup) of (\d+(?:\.\d+)?)%/)??get(/(\d+(?:\.\d+)?)% (?:markup|profit\b(?! margin))/)??get(/markup(?: of)? (\d+(?:\.\d+)?)%/)
 let tax=get(/(\d+(?:\.\d+)?)% (?:gst|tax)/)??get(/(?:gst|tax)(?: of| is| at)? (\d+(?:\.\d+)?)%?/)
 if(/no gst|remove tax|remove gst/.test(s))tax=0
 if(wait==='target'&&bare)target=num(bare[1])
 if(Math.max(floor||0,disc||0,target||0)>=10000||tax>10000)return fail('Use a discount and margin below 100%, and a tax rate up to 100%.')
 let count=order||s.match(/(?:bought|buy|purchased|have|sell|selling|quote for|need|^)\s*(\d{1,5}) ([a-z][a-z -]{0,34}?)(?= at | for | each| cost| with |\.|$)/)
 if(count&&!order&&/^(each|total|days?|percent|per unit|received|paid|profit|margin|gst|discount)$/.test(count[2]))count=null
 if(count){q.qty=+count[1];q.item=count[2].trim();if(!q.qty)return fail('How many units? Please enter a positive quantity.')}
 if(!count&&!q.item&&/^(?:i (?:bought|sell|make|have) )?[a-z -]{2,28}$/.test(s)&&wait==='item')q.item=s
 let quantity=s.match(/(?:qty|quantity|make it|change (?:it|quantity) to)(?: is| of)? (\d+)/)
 if(quantity&&+quantity[1])q.qty=+quantity[1]
 if(explicitName)q.name=explicitName
 else if(wait==='name'&&/^[a-z][a-z .&'-]{0,45}$/i.test(original)&&!quoting)q.name=original
 if(quoting)q.wantsQuote=true
 if(/\binvoice\b/.test(s))q.wantInvoice=true
 if(tax!==undefined)q.tax=tax
 const valid=s.match(/(?:valid(?:ity)?(?: for)?|for) (\d{1,3}) days/)
 if(valid)q.days=+valid[1]
 let cost=get(/(?:unit cost|cost price|purchase price|costs?|bought (?:it )?for|purchased (?:it )?for|cp)(?: of| is| was| me| per unit)?\s+(\d+(?:\.\d+)?)/)
 let sell=get(/(?:selling price|sell(?:ing)?(?: it| them)? (?:at|for)|sold(?: it| them)? (?:at|for)|unit price|sale price|sp|charge)(?: of| is| was)?\s+(\d+(?:\.\d+)?)/)
 if(order){
    if(buying||!quoting&&!/^(?:i )?(?:want to )?sell/.test(s)&&cost===undefined)cost=num(order[3])
    else sell=num(order[3])
 }
 if(!order&&buying){
   let single=s.match(/(?:purchased|bought|buy) (?:a |an )?([a-z -]+?) (?:for|at) \d/)
   if(single){q.item=single[1];q.qty=1}
 }
 if(!order&&buying&&cost===undefined)cost=get(/(?:at|for) (\d+(?:\.\d+)?)/)
 if(!order&&wait==='price'&&!q.wantsQuote&&cost===undefined&&sell===undefined)cost=get(/^(\d+(?:\.\d+)?) (?:and|with|at) /)
 if(!order&&cost===undefined&&sell===undefined&&!discount){
    let val=get(/(\d+(?:\.\d+)?) (?:each|per (?:unit|piece))/)??(bare?num(bare[1]):undefined)
    if(wait==='cost'||wait==='price'&&!q.wantsQuote)cost=val
    if(wait==='price'&&q.wantsQuote)sell=val
    if(wait==='target'&&bare&&bare[2]!=='%'&&+bare[1]>=100)return fail('Is that your selling price? Please include “selling price” before the amount.')
 }
 if(!order&&wait==='target'&&bare&&+bare[1]>=100)return fail('Please specify a margin below 100% or state the selling price.')
 if(quoting&&!sell&&!order)sell=get(/(?:worth|amount|for|at) (\d+(?:\.\d+)?)(?:$| plus| with| add)/)
 if(order&&+order[1]>1&&/^\s*(?:total|in total|altogether)\b/.test(s.slice(s.indexOf(order[0])+order[0].length))){
   if(cost!==undefined)q.bundleCost=cost
   else q.bundleSale=sell
 }
 if(cost===0||sell===0)return fail('Please enter a unit price above zero.')
 if(cost!==undefined)q.unitCost=cost
 if(sell!==undefined){q.unitSell=sell;delete q.target;delete q.markup}
 if(!discount&&floor===undefined&&target!==undefined){q.target=target;delete q.markup;delete q.unitSell}
 else if(!discount&&markup!==undefined){q.markup=markup;delete q.target;delete q.unitSell}
 for(let key of ['transport','shipping','delivery','installation','freight','packing','labour']){
  let m=s.match(new RegExp(key+'(?:ation)?(?: cost| charges?)?(?: of| is)? (\\d+(?:\\.\\d+)?)'))
  if(m)q[key]=num(m[1])
 }
 q.extra=['transport','shipping','delivery','installation','freight','packing','labour'].reduce((a,k)=>a+(q[k]||0),0)
 if(q.base&&!order&&!count&&!quantity&&!explicitName&&!quoting&&!discount&&tax===undefined&&target===undefined&&markup===undefined&&cost===undefined&&sell===undefined&&!valid&&!/\b(pdf|profit|margin|balance|summary|total|markup|break.?even|transport|shipping|delivery|installation|price|freight|packing|labour)\b/.test(s)&&wait!=='name')return fail('I couldn’t identify a change to your deal. You can ask about a discount, change the quantity or request a quote.')
 if(!q.item&&!q.unitCost&&!q.unitSell&&!q.wantsQuote&&!q.target&&!q.markup&&!buying&&!/price|pricing|profit|margin|cost/.test(s))return fail('I can help with pricing, discounts, quotes and payments. What are you selling, and what does it cost?')
 q.qty=q.qty||1;q.item=q.item||'order'
 q.cost=(q.bundleCost??((q.unitCost||0)*q.qty))+(q.unitCost?q.extra:0)
 if(q.unitSell)q.base=(q.bundleSale??q.unitSell*q.qty)+(q.unitCost?0:q.extra)
 else if(q.cost&&q.target!==undefined)q.base=Number((BigInt(q.cost)*10000n+BigInt(9999-q.target))/BigInt(10000-q.target))
 else if(q.cost&&q.markup!==undefined)q.base=q.cost+round(q.cost,q.markup)
 else if(!q.cost)return ask('price',q.wantsQuote?'What selling price per unit should I quote?':'What is the purchase cost per unit in INR?')
 else return ask('target','Total cost for '+q.qty+' × '+q.item+' is '+money(q.cost)+'. What gross margin do you want, or what selling price are you considering?')
 if(!Number.isSafeInteger(q.base)||q.base>1e13)return fail('Please check the amounts and quantity.')
 q.version=q.version||1;q.paid=0;q.off=q.off||0;q.tax=q.tax||0;q.days=q.days||15;q.date=q.date||new Date().toISOString().slice(0,10)
 if(floor!==undefined)q.floor=floor
 if(discount){
   disc=disc??q.proposed
   if(!disc)return ask('discount','What percentage discount should I check?')
   let proposed=totals({...q,off:disc})
   if(!q.cost&&q.floor)return ask('cost','What is the purchase cost per unit? I need it to check that margin.')
   let min=Math.ceil(q.cost*10000/(10000-(q.floor||0)))
   let max=Math.floor((q.base-min)*10000/q.base)/100
   let msg='At '+disc/100+'% off, the price before tax is '+money(proposed.net)+'.'+(q.cost?' Gross profit '+money(proposed.profit)+' · Margin '+rate(proposed.profit,proposed.net)+'.':'')
   if(proposed.net<min){delete q.proposed;return out(msg+'\nBelow your '+(q.floor||0)/100+'% floor. '+(max>=0?'Maximum discount '+max+'%.':'Raise your price first.')+' Quote unchanged.')}
   if(!/apply|give|revise|confirm|^yes|go ahead|reduce/.test(s)){q.proposed=disc;return out(msg+' Apply this discount?')}
   delete q.proposed;q.off=disc;q.version++
   return out(msg+'\nRevised total '+money(proposed.total)+'.',q.name?title():undefined)
 }
 delete q.proposed
 if(q.wantsQuote&&!q.name)return ask('name','Who should I address the document to?')
 if(q.wantInvoice){if(/original/.test(s)){q.off=0;q.version=1}q.invoice=true}
 const v=totals(q)
 if(q.name&&/profit|margin|markup/.test(s)&&!quoting&&q.cost)return out('Gross profit '+money(v.profit)+' · Margin '+rate(v.profit,v.net)+' · Markup '+rate(v.profit,q.cost))
 if(q.name)return out(title()+' for '+q.name+' · '+money(v.total)+'\n'+money(v.net)+' before tax + '+money(v.tax)+' GST.'+(q.invoice?' No funds have moved.':' Valid for '+q.days+' days.'),title())
 if(!q.cost)return ask('cost','Selling price '+money(v.net)+'. What is the purchase cost per unit so I can calculate profit?')
 return out(q.qty+' × '+q.item+' · Cost '+money(q.cost)+'\nSelling price '+money(v.net)+' before tax'+(q.qty>1?' ('+money(Math.ceil(v.net/q.qty))+' each, rounded up)':'')+'.'+(q.cost?'\nGross profit '+money(v.profit)+' · Margin '+rate(v.profit,v.net)+' · Markup '+rate(v.profit,q.cost):'')+(q.tax?'\nIncluding GST '+money(v.total):'')+'\nYou can check a discount or tell me who to quote.')
}
if(typeof module!=='undefined')module.exports={answer,totals}

function pdfData(q,title){
 let t=totals(q),data='0.04 0.17 0.22 rg 0 700 595 142 re f\n'
 function line(x,y,z,s,c='0.04 0.17 0.22'){data+=c+' rg BT /F1 '+z+' Tf '+x+' '+y+' Td ('+String(s).replace(/[^ -~]/g,'?').replace(/[()\\]/g,'\\$&')+') Tj ET\n'}
 line(45,790,16,'AGRAM AI    /    DEMO','0.5 1 0.8');line(45,730,30,title,'1 1 1')
 line(45,650,17,q.name);line(45,615,12,'Date '+q.date+'     /     Revision '+q.version+'     /     INR')
 line(45,560,14,q.qty+' x '+q.item+' including applicable services')
 let rows=[['Order price',q.base],['Discount '+q.off/100+'%',q.base-t.net],['Net',t.net],['GST '+q.tax/100+'%',t.tax],['Total',t.total]]
 if(q.invoice)rows.push(['Payment recorded',q.paid],['Outstanding',t.balance])
 rows.forEach(([k,v],i)=>{line(45,503-42*i,15,k);line(345,503-42*i,15,money(v).slice(1))})
 line(45,145,12,q.invoice?'Payment due '+(q.due||'by arrangement'):'Valid for '+q.days+' days')
 line(45,74,11,'Illustrative document only. No bank verification. Not a tax invoice.')
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+data.length+' >>\nstream\n'+data+'endstream']
 let a='%PDF-1.4\n',x='xref\n0 6\n0000000000 65535 f \n';objs.forEach((o,i)=>{x+=String(a.length).padStart(10,'0')+' 00000 n \n';a+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
 a+=x+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+a.length+'\n%%EOF'
 return a
}
if(typeof module!=="undefined")module.exports.pdfData=pdfData
