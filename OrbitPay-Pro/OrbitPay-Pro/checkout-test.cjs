const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const nodes={},make=()=>({append(){}}),get=id=>nodes[id]??=make()
const calls=[]
let widget,phase='captured'
const ctx=vm.createContext({
 document:{getElementById:get,createElement:make},
 window:{Razorpay:class{constructor(o){widget=o}on(){} open(){}}},
 fetch:async(path,o)=>{
  calls.push([path,o.body])
  return {ok:true,json:async()=>path.endsWith('/orders')?{key:'rzp_test_mock',order:'order_1',paise:50025}:path.endsWith('checkout')?{ready:true,owner:'test',orders:[]}:{phase,order_id:'order_1'}}
 }
})
const tick=()=>new Promise(resolve=>setImmediate(resolve))
vm.runInContext(fs.readFileSync('backend/src/main/resources/static/checkout.js','utf8'),ctx)
;(async()=>{
 await tick()
 get('amount').value='500.25'
 const submit=()=>get('pay').onsubmit({preventDefault(){}})
 await submit();await submit()
 assert.equal(calls.filter(([p])=>p.endsWith('/orders')).length,1)
 assert.equal(JSON.parse(calls.at(-1)[1]).paise,50025)
 widget.handler({razorpay_order_id:'order_1'});await tick()
 assert.match(get('message').textContent,/successful/)
 phase='authorized';await submit();widget.handler({razorpay_order_id:'order_1'});await tick()
 assert.match(get('message').textContent,/pending/)
 phase='failed';await submit();widget.modal.ondismiss();await tick()
 assert.match(get('message').textContent,/failed/)
 await submit();widget.handler({razorpay_order_id:'order_wrong'});await tick()
 assert.match(get('message').textContent,/mismatch/)
 console.log('Mocked checkout flow passed')
})()
