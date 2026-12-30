export const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2})
export const date=n=>new Date(n).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})
export const month=n=>new Date(n+19800000).toISOString().slice(0,7)
export const time=t=>t.posted??t.created
export const sum=rows=>rows.reduce((s,t)=>s+t.paise,0)
export function monthly(history,id,period){
 const rows=history.filter(t=>t.posted&&month(t.posted)===period)
 return {sent:sum(rows.filter(t=>t.sender===id)),received:sum(rows.filter(t=>t.recipient===id))}
}
export function answer(intent,state){
 const {history,me}=state, totals=monthly(history,me.handle,month(Date.now()))
 const outgoing=history.filter(t=>t.posted&&t.sender===me.handle)
 const latest=history[0]
 return ({balance:'Your available demo balance is '+money(me.paise)+'.',
 spent:'You sent '+money(totals.sent)+' this calendar month.',
 received:'You received '+money(totals.received)+' this calendar month.',
 pending:'Payments awaiting review · '+history.filter(t=>t.decision==='pending').length+'. These funds have not moved.',
 largest:outgoing.length?'Your largest completed outgoing transfer was '+money(Math.max(...outgoing.map(t=>t.paise)))+'.':'No completed outgoing payments.',
 last:latest?money(latest.paise)+' from '+latest.sender+' to '+latest.recipient+' · '+latest.decision:'No transactions yet.'})[intent]||'Try asking about your balance, spending, income, reviews, largest payment or latest transfer.'
}
export async function pdf(state,rows){
 const [{jsPDF},{autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')])
 const doc=new jsPDF()
 doc.setFillColor(16,32,49);doc.rect(0,0,210,35,'F');doc.setTextColor(255)
 doc.setFontSize(18);doc.text(state.admin?'Orbit Pay Pro  /  Risk report':'Orbit Pay Pro  /  Account statement',14,15)
 doc.setFontSize(10);doc.text((state.me?.handle||'Admin')+'   |   DEMO ONLY   |   INR   |   '+date(Date.now()),14,26)
 doc.setTextColor(25,47,57)
 doc.text('Filtered records: '+rows.length+'   |   Pending and rejected amounts do not affect balances.',14,44)
 autoTable(doc,{startY:50,head:[['Date (IST)','From / To','INR','Decision','Risk','Reference']],
 body:rows.map(t=>[date(time(t)),t.sender+' / '+t.recipient,(t.paise/100).toFixed(2),t.decision,String(t.score),t.ref]),
 styles:{fontSize:8,cellPadding:2},headStyles:{fillColor:[14,107,94]},columnStyles:{5:{cellWidth:45}}})
 doc.save(state.admin?'Orbit-Risk-Report.pdf':'Orbit-Statement.pdf')
}
export function parseId(s){
 const id=s.trim().toLowerCase().replace(/^orbit:pay:/,'').replace(/@orbit$/,'')
 if(!/^[a-z][a-z0-9]{2,19}$/.test(id))throw Error('Use an Orbit Pay demo QR or Orbit ID.')
 return id
}
export async function scan(file){
 const {default:jsQR}=await import('jsqr')
 const bitmap=await createImageBitmap(file)
 const c=document.createElement('canvas'),scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height))
 c.width=bitmap.width*scale;c.height=bitmap.height*scale
 const ctx=c.getContext('2d')
 ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
 const result=jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)
 if(!result?.data.startsWith('orbit:pay:'))throw Error('Choose a clear Orbit Pay QR image.')
 return parseId(result.data)
}
