'use strict'
const el=id=>document.getElementById(id), say=s=>el('message').textContent=s
const statusLabel={created:'Awaiting payment',authorized:'Authorized · capture pending',failed:'Payment failed',captured:'Test payment successful',refunded:'Refunded'}
let active=false, ready=false
function lock(value){active=value;el('go').disabled=active||!ready}
async function call(path='',body){
 const r=await fetch('/api/checkout'+path,{method:body?'POST':'GET',headers:{'X-Orbit-Request':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 if(!r.ok)throw Error(({401:'Sign in to Orbit Pay first. Use the back link above.',403:'Payment could not be verified. Check status below.',502:'Razorpay request failed. Check the test keys, network and IP settings.',503:'Set test keys and restart Orbit Pay.'})[r.status]||'Unable to verify. Check the order status below.')
 return r.json()
}
async function load(){
 const s=await call()
 ready=s.ready
 el('who').textContent='Signed in as '+s.owner+'@orbit'
 lock(active)
 if(!ready)say('Set test keys in .env and run Start.cmd again.')
 const list=el('orders')
 list.textContent=s.orders.length?'':'No orders yet.'
 for(const item of s.orders){
  const row=document.createElement('article'),box=document.createElement('div'),details=document.createElement('small'),btn=document.createElement('button')
  box.textContent='₹'+(item.paise/100).toFixed(2)+' · '+statusLabel[item.phase]
  details.textContent=new Date(item.created_ms).toLocaleString('en-IN')+' · '+item.order_id+(item.payment_id?' · '+item.payment_id:'')
  box.append(details);btn.textContent='Check status';btn.disabled=!ready
  btn.onclick=()=>{if(!active)finish('/refresh/'+item.order_id,{})}
  row.append(box,btn);list.append(row)
 }
}
async function finish(path,data){
 lock(true);say('Checking payment with Razorpay…')
 try{
  const order=await call(path,data)
  say(statusLabel[order.phase]+' · '+order.order_id)
 }catch(e){say(e.message)}
 finally{lock(false);load().catch(e=>say(e.message))}
}
function checkoutScript(){
 if(window.Razorpay)return Promise.resolve()
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://checkout.razorpay.com/v1/checkout.js'
  script.onload=resolve
  script.onerror=()=>reject(Error('Checkout could not load. Check your internet connection.'))
  document.head.append(script)
 })
}
el('pay').onsubmit=async e=>{
 e.preventDefault()
 if(active||!ready)return
 lock(true);say('Preparing test checkout…')
 try{
  await checkoutScript()
  const o=await call('/orders',{paise:Math.round(Number(el('amount').value)*100)})
  if(!o.key.startsWith('rzp_test_'))throw Error('Test keys required.')
  let done=false
  const widget=new window.Razorpay({key:o.key,amount:o.paise,currency:'INR',order_id:o.order,name:'Orbit Pay',description:'Demo merchant purchase',theme:{color:'#254ee8'},
   handler:response=>{
    if(done)return
    done=true
    if(response.razorpay_order_id!==o.order){say('Order mismatch. Check status below.');lock(false);return}
    finish('/verify',response)
   },
   modal:{ondismiss:()=>{if(!done){done=true;finish('/refresh/'+o.order,{})}}}
  })
  widget.on('payment.failed',()=>say('Attempt failed. Retry in Checkout or close it to check the order.'))
  widget.open()
 }catch(e){say(e.message);lock(false)}
}
load().catch(e=>say(e.message))
