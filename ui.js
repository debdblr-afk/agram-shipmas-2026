const $=s=>document.querySelector(s),box=$('textarea'),chat=$('#chat'),form=$('form')
let state={}
function say(text,user=false){
 let a=document.createElement('article');a.className=user?'user':'';a.textContent=text;chat.append(a);chat.scrollTop=chat.scrollHeight;return a
}
function update(){
 if(!state.base){
   $('#tag').textContent=state.item||'Your deal'
   $('#amount').textContent='—'
   $('#margin').textContent='—'
   $('#subtitle').textContent='Waiting for pricing details'
   $('#items').replaceChildren()
   $('#hint').textContent='Your costs and margins will appear here. They stay off customer PDFs.'
   return
 }
 let q=state,t=totals(q)
 $('#tag').textContent=q.invoice?'Payment balance':q.name?'Quote · revision '+q.version:q.qty+' × '+q.item
 $('#amount').textContent=money(q.invoice?t.balance:t.total)
 $('#subtitle').textContent=q.invoice?'Outstanding balance':q.tax?'Total including GST':'Selling price before GST'
 $('#margin').textContent=q.cost?rate(t.profit,t.net):'Cost unknown'
 $('#items').replaceChildren()
 for(const [key,n] of [['Total cost',q.cost||null],['Selling price',t.net],['Gross profit',q.cost?t.profit:null],['GST',t.tax],['Recorded payments',q.paid]]){let el=document.createElement('div');el.className='line';el.textContent=key;let b=document.createElement('b');b.textContent=n===null?'—':money(n);el.append(b);$('#items').append(el)}
 $('#hint').textContent=q.invoice?(q.reminder?'Reminder date '+q.reminder+' · simulation only':'No bank connection. Payments are self-reported.'):(q.floor?'Minimum margin '+q.floor/100+'% · ':'')+'Your cost and margin stay off customer PDFs.'
}
function reset(){
 state={};chat.replaceChildren();box.value=''
 say('Tell me what you’re selling and what it costs. I can calculate a price, check a discount or prepare a quote. What would you like to do?')
 update()
}
$('#reset').onclick=reset;reset()
$('#start').onclick=()=>box.focus()
$('#privacy').onclick=()=>alert('The simulator keeps deal details in this tab until reset or reload. Hosted mode sends text and deal details to the calculation endpoint. Downloaded PDFs remain on your device. No user tracking is enabled.')
box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit()}}
form.onsubmit=async e=>{
 e.preventDefault();let m=box.value.trim();if(!m||form.inert)return
 say(m,true);form.inert=true;$('#reset').disabled=true
 let r
 try{
 if(location.protocol==='file:')throw Error()
 let res=await fetch('/api/brain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state,message:m}),signal:AbortSignal.timeout(4000)})
 if(!res.ok)throw Error()
 r=await res.json()
 }catch{r=answer(state,m)}
 state=r.state;let a=say(r.reply)
 if(r.doc){let b=document.createElement('button');b.className='pdf';b.textContent='↓ '+r.doc+' PDF';let snap={...state};b.onclick=()=>pdf(snap,r.doc);a.append(b)}
 chat.scrollTop=chat.scrollHeight;update();box.value='';form.inert=false;$('#reset').disabled=false;box.focus({preventScroll:true})
}
function pdf(q,title){
 let a=pdfData(q,title)
 let b=document.createElement('a');b.href=URL.createObjectURL(new Blob([a],{type:'application/pdf'}));b.download='AGRAM-'+title+'.pdf';b.click();setTimeout(()=>URL.revokeObjectURL(b.href),5000)
}

if(location.protocol!=='file:')fetch('/api/health').then(r=>r.json()).then(h=>{
 if(h.number){const a=$('#start');a.href='sms:'+h.number+'&body=START';a.textContent='Open Messages ↗';a.onclick=null}
}).catch(()=>{})
