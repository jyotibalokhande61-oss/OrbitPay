import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {motion,MotionConfig} from 'framer-motion'
import {Home,Send,ArrowDownLeft,ScanLine,Activity,ChartColumn,ShieldCheck,Users,LogOut,Sun,Moon,Download,X,Wallet,MessageCircle,ChevronRight,RefreshCw,History,Lock,ArrowUpRight,CheckCircle} from 'lucide-react'
import Card from './Card'
import {money,date,month,sum,monthly,answer,parseId,scan,time,pdf} from './finance'
import './style.css'

async function api(path,body){
 const res=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-Orbit-Request':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 if(res.status===401&&path==='state')return null
 if(!res.ok)throw Error(({400:'Check your details, verification code or available funds.',401:'Sign in again.',403:'Access denied.',409:'ID already used or review already completed. Refresh to check.',423:'One of the accounts is frozen.',503:'Risk service unavailable. Transfer paused.'})[res.status]||'Unable to complete this action. Check activity before retrying.')
 const raw=await res.text()
 return raw?JSON.parse(raw):{}
}
function Brand(){return <div className="brand"><i/>Orbit<span>Pay</span><small>PRO</small></div>}
function Avatar({name}){return <span className={'avatar c'+name.charCodeAt(0)%5}>{name.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase()}</span>}
function Login({reload}){
 const [mode,set]=useState('Sign in'),[error,warn]=useState(''),[busy,working]=useState(false)
 const signup=mode==='Create account',admin=mode==='Admin',otp=mode==='Verification'
 async function submit(e,demo=false){
  e.preventDefault();working(true);warn('')
  try{
   const data=demo?{handle:'jyotiba'}:Object.fromEntries(new FormData(e.currentTarget))
   if(otp&&!demo)await api('otp',data)
   else{
    if(admin&&!demo)data.handle='admin'
    data.handle=parseId(data.handle)
    const r=await api(signup&&!demo?'register':'login',data)
    if((signup&&!demo)||r.otp){set('Verification');return}
   }
   await reload()
  }catch(e){warn(e.message)}finally{working(false)}
 }
 return <main className="welcome"><div className="intro"><Brand/><div><strong>PAYMENTS · RISK · ANALYTICS</strong><h1>Follow every<br/>rupee.</h1><p>Explore a simulated wallet, send payments and see how a fraud review changes the outcome.</p></div><small>Local sandbox · Fictional funds only</small></div>
 <section className="sign"><h2>{mode}</h2>
 {!otp&&<div className="tabs">{['Sign in','Create account','Admin'].map(x=><button key={x} className={x===mode?'active':''} onClick={()=>{set(x);warn('')}}>{x}</button>)}</div>}
 <form key={mode} onSubmit={submit}>
 {otp?<><p>Open the latest message for your ID in the <a target="_blank" rel="noreferrer" href="http://localhost:8025">local test inbox ↗</a>. Codes expire in five minutes.</p><label>Six-digit code<input required name="code" inputMode="numeric" maxLength={6}/></label></>:<>
 {signup&&<label>Display name<input name="name" required maxLength={50}/></label>}
 {!admin&&<label>Orbit ID<input name="handle" required placeholder="asha24" autoCapitalize="none"/>{signup&&<small>3–20 letters or numbers, starting with a letter.</small>}</label>}
 <label>{admin?'Admin password from .env':'Practice password'}<input name="password" type="password" minLength={8} maxLength={64} required/></label></>}
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="primary full">{busy?'Please wait…':otp?'Verify code':mode}<ArrowUpRight/></button></form>
 {otp?<button onClick={()=>set('Sign in')}>Back to sign in</button>:<button className="soft full" disabled={busy} onClick={e=>submit(e,true)}>Explore Jyotiba’s demo</button>}
 <small>Use fictional details. Codes stay in Mailpit on this computer.</small></section></main>
}
function Modal({title,close,children}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}}><div className="between mb-4"><h2>{title}</h2><button aria-label="Close" onClick={close}><X/></button></div>{children}</dialog>
}
function Transfer({state,initial,run,busy,open}){
 const [q,set]=useState(''),[to,pick]=useState(initial),[amount,change]=useState(''),[memo,note]=useState(''),[tx,review]=useState(null)
 const people=state.people.filter(p=>p.handle!==state.me.handle)
 if(!to)return <><input aria-label="Search people" placeholder="Search name or ID" value={q} onChange={e=>set(e.target.value)}/>
 <label className="soft upload"><ScanLine/> Scan or upload Orbit QR<input hidden type="file" accept="image/*" onChange={e=>{const f=e.target.files[0];if(f)run(async()=>{
 const id=await scan(f),p=people.find(p=>p.handle===id)
 if(!p)throw Error('Unknown ID or your own QR code.');pick(p)
 })}}/></label>
 {people.filter(p=>(p.name+' '+p.handle+'@orbit').toLowerCase().includes(q.toLowerCase())).map(p=><button className="entry" key={p.handle} onClick={()=>pick(p)}><Avatar name={p.name}/><div>{p.name}<small>{p.handle}@orbit</small></div><ChevronRight/></button>)}</>
 return <><div className="center"><Avatar name={to.name}/><h3>{to.name}</h3><small>{to.handle}@orbit</small></div>
 {tx?<><h2 className="center my-5">{money(tx.paise)}</h2><p>From {tx.from}@orbit · Fee ₹0</p><p>{memo||'No note'}</p><p>Flagged transactions wait for review. No funds move until approved.</p>
 <button className="primary full" disabled={busy} onClick={()=>run(async()=>open({type:'Receipt',tx:await api('pay',tx)}),true)}>Confirm payment</button><button disabled={busy} onClick={()=>review(null)}>Edit amount</button></>:
 <form onSubmit={e=>{e.preventDefault();run(async()=>{
 const paise=Math.round(Number(amount)*100)
 if(!/^\d+(\.\d{1,2})?$/.test(amount)||paise<100||paise>Math.min(state.me.paise,10000000))throw Error('Check amount and balance. Maximum ₹1,00,000.')
 review({ref:crypto.randomUUID(),from:state.me.handle,recipient:to.handle,paise,memo})
 })}}>
 <label>Amount in rupees<input required className="big" placeholder="₹0" inputMode="decimal" value={amount} onChange={e=>change(e.target.value)}/></label>
 <div className="flex gap-2">{[100,500,1000].map(n=><button key={n} type="button" className="soft" onClick={()=>change(String(n))}>₹{n}</button>)}</div>
 <label>Note<input maxLength={80} value={memo} onChange={e=>note(e.target.value)} placeholder="Lunch, rent, travel…"/></label>
 <button className="primary full">Review payment</button></form>}</>
}
function Receipt({tx:t,admin,manage}){
 const ev=JSON.parse(t.evidence||'{}')
 return <><div className="center"><b className={'pill '+t.decision}>{t.decision}</b><h2 className="my-4">{money(t.paise)}</h2>{t.sender} → {t.recipient}<p>{t.memo}</p></div>
 <div className="soft p-4 my-4 rounded-xl"><div className="between"><b>Risk score</b><b>{t.score} / 100</b></div>
 <small>Random forest · Review threshold 50</small>
 {ev.impact&&<><p>Baseline {ev.base} points</p>{['Amount','Hour ('+ev.hour+':00 IST)','Prior attempts ('+ev.attempts+')'].map((x,i)=><div key={x} className="between"><span>{x}</span><b>{ev.impact[i]>0?'+':''}{ev.impact[i]}</b></div>)}
 <small>SHAP contributions in points · {ev.unusual?'Isolation Forest flagged an outlier':'No separate outlier flag'}</small></>}</div>
 <small>Requested {date(t.created)}</small>{t.reviewed&&<small>Reviewed {date(t.reviewed)}</small>}<small>{t.ref}</small>
 {admin&&t.decision==='pending'&&<div className="flex gap-3 mt-4"><button className="primary" onClick={()=>manage(t.ref,'approve')}>Approve</button><button className="danger" onClick={()=>manage(t.ref,'reject')}>Reject</button></div>}</>
}
function HistoryList({state,open,short=false,queue=false,run}){
 const [q,set]=useState(''),[status,select]=useState(''),[period,choose]=useState('')
 const rows=state.history.filter(t=>(!queue||t.decision==='pending')&&(!period||month(time(t))===period)&&(!status||t.decision===status)&&[t.memo,t.sender,t.recipient,t.ref].join(' ').toLowerCase().includes(q.toLowerCase()))
 return <section><div className="between"><h3>{short?'Recent activity':queue?'Awaiting review':state.admin?'Payment reports':'Transactions'}</h3>
 {!short&&<button className="soft" onClick={()=>run(()=>pdf(state,rows))}><Download/>PDF</button>}</div>
 {!short&&<div className="filters"><input placeholder="ID, note or reference" aria-label="Search records" onChange={e=>set(e.target.value)}/>
 <input type="month" aria-label="Month" onChange={e=>choose(e.target.value)}/>
 {!queue&&<select aria-label="Decision" onChange={e=>select(e.target.value)}><option value="">All decisions</option>{['pending','approved','rejected','sent'].map(s=><option key={s}>{s}</option>)}</select>}</div>}
 {!rows.length&&<p>No matching records.</p>}
 {rows.slice(0,short?5:rows.length).map(t=>{
 const incoming=state.me?.handle===t.recipient,id=incoming?t.sender:t.recipient
 const name=state.people.find(p=>p.handle===id)?.name||id
 return <button key={t.ref} className="entry" onClick={()=>open({type:'Receipt',tx:t})}><Avatar name={name}/><div>{state.admin?t.sender+' → '+t.recipient:name}<small>{date(time(t))}</small></div><b className={'pill '+t.decision}>{t.decision}</b><div className={incoming?'positive':''}>{state.admin||!t.posted?'':incoming?'+ ':'− '}{money(t.paise)}<small>Risk {t.score}</small></div></button>})}</section>
}
function Analytics({state,data}){
 const now=new Date(Date.now()+19800000)
 const months=Array.from({length:6},(_,i)=>month(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1)))
 const records=months.map(m=>monthly(state.history,state.me.handle,m)),max=Math.max(1,...records.map(x=>Math.max(x.sent,x.received)))
 const [index,set]=useState(5)
 return <section><div className="between"><h3>Cash flow</h3><small>Last 6 months</small></div>
 <div className="flex flex-wrap gap-6 mt-4"><div><small>↙ Received</small><b className="positive">{money(records[index].received)}</b></div><div><small>↗ Sent</small><b>{money(records[index].sent)}</b></div></div>
 <div className="bars">{months.map((m,i)=><button key={m} className={i===index?'chosen':''} onClick={()=>set(i)}><div>{['received','sent'].map(k=><motion.i key={k} animate={{height:Math.max(2,records[i][k]/max*86)+'%'}}/>)}</div>{new Date(m+'-15').toLocaleString('en',{month:'short'})}</button>)}</div>
 {data&&<small className="mt-3">{data.estimate!=null?'Next 7 days · XGBoost demo forecast '+money(Math.round(data.estimate*100)):'Forecast unlocks after three active weeks in the last four.'}</small>}</section>
}
function Assistant({state,run}){
 const [log,add]=useState([])
 function ask(q){run(async()=>{const r=await api('ask',{question:q});add(l=>[[q,answer(r.intent,state)],...l])})}
 return <><p>Ask about your wallet. Answers use your activity and a local intent classifier.</p>
 <div className="flex flex-wrap gap-2">{['Balance','Spent this month','Largest payment','Pending'].map(q=><button key={q} className="soft" onClick={()=>ask(q)}>{q}</button>)}</div>
 <form className="flex gap-2 my-3" onSubmit={e=>{e.preventDefault();ask(e.target.elements.question.value);e.target.reset()}}><input name="question" required maxLength={200} placeholder="What did I receive?"/><button aria-label="Ask" className="primary"><Send/></button></form>
 {log.map(([q,a],i)=><article key={i}><b>{q}</b><p>{a}</p></article>)}</>
}
const tabIcons={Overview:Home,Activity:Activity,Insights:ChartColumn,Reviews:ShieldCheck,Customers:Users,Reports:History,Audit:Lock}
function App(){
 const [state,store]=useState(undefined),[data,stats]=useState(null),[tab,go]=useState('Overview'),[popup,open]=useState(null),[error,warn]=useState(''),[hidden,toggle]=useState(false),[dark,theme]=useState(false),[busy,working]=useState(false)
 const request=useRef(0),guard=useRef(false)
 async function reload(){
  const n=++request.current
  const result=await api('state')
  if(n!==request.current)return
  store(result)
  if(!result){stats(null);open(null);go('Overview');return}
  api('analytics').then(x=>{if(n===request.current)stats(x)}).catch(()=>stats(null))
 }
 useEffect(()=>{
  reload().catch(()=>{store(null);warn('Unable to reach the server.')})
  let ws,timer,done=false
  function connect(){
   ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/updates')
   ws.onmessage=()=>reload().catch(()=>{})
   ws.onclose=()=>{if(!done)timer=setTimeout(connect,5000)}
  }
  connect()
  return ()=>{done=true;clearTimeout(timer);ws.close()}
 },[])
 async function run(fn,refresh=false){
  if(guard.current)return
  guard.current=true;working(true);warn('')
  try{await fn();if(refresh)await reload()}catch(e){warn(e.message)}finally{guard.current=false;working(false)}
 }
 function manage(id,action){
  if(!confirm(action.toUpperCase()+' · '+id+'?'))return
  run(async()=>{await api('manage',{id,action});open(null)},true)
 }
 if(state===undefined)return <main className="center p-10">Opening Orbit Pay…</main>
 if(!state)return <>{error&&<p role="alert">{error}</p>}<Login reload={reload}/></>
 const {admin,history,people,me}=state
 const pending=history.filter(t=>t.decision==='pending'),posted=history.filter(t=>t.posted)
 const tabs=admin?['Overview','Reviews','Customers','Reports','Audit']:['Overview','Activity','Insights']
 const props={state,open,run}
 function qr(){run(async()=>{
  const {default:QR}=await import('qrcode')
  open({type:'Receive money',image:await QR.toDataURL('orbit:pay:'+me.handle,{width:340,margin:3})})
 })}
 const actions=[[ArrowUpRight,'Send money',()=>open({type:'Send money'})],[ArrowDownLeft,'Receive',qr],[ScanLine,'Scan QR',()=>open({type:'Scan QR'})],[Wallet,'Test checkout',()=>location.assign('/checkout.html')]]
 const metrics=data?.metrics
 const modelPanel=<section><h3>Model performance</h3>{metrics?<><h2 className="mt-3">{metrics.precision}% <small>Precision</small></h2><h2>{metrics.recall}% <small>Recall</small></h2>
 <p>{metrics.matrix[0][1]} false positives · {metrics.matrix[1][0]} missed flags</p><small>Random forest · {metrics.samples} held-out synthetic examples. Not a measure of real fraud detection.</small></>:<p>Waiting for analytics</p>}</section>
 const overview=admin?<><div className="metrics">{[['Customers',people.length],['All attempts',history.length],['Settled volume',money(sum(posted))],['Pending',pending.length]].map(([k,v])=><section key={k}><small>{k}</small><h2>{v}</h2></section>)}</div><div className="grid2"><HistoryList {...props} short queue/>{modelPanel}</div></>:<>
 {me.frozen&&<p role="alert">Wallet frozen. Transfers are paused until an administrator unfreezes this account.</p>}
 <div className="grid2"><Card me={me} balance={money(me.paise)} hidden={hidden} toggle={()=>toggle(!hidden)}/><Analytics state={state} data={data}/></div>
 <div className="actions">{actions.map(([Icon,label,fn])=><button key={label} onClick={fn}><Icon/>{label}</button>)}</div>
 <section><div className="between"><h3>Pay people</h3><button onClick={actions[0][2]}>Search all <ChevronRight/></button></div><div className="people">{people.filter(p=>p.handle!==me.handle).slice(0,9).map(p=><button key={p.handle} onClick={()=>open({type:'Send money',to:p})}><Avatar name={p.name}/>{p.name.split(' ')[0]}</button>)}</div></section>
 <HistoryList {...props} short/></>
 return <div className={dark?'shell night':'shell'}><aside><Brand/><small>{admin?'ADMIN CONSOLE':'MY WALLET'}</small><nav>{tabs.map(k=>{const Icon=tabIcons[k];return <button key={k} className={tab===k?'selected':''} onClick={()=>{go(k);warn('')}}><Icon/>{k}</button>})}</nav>
 <div className="desktop mt-auto"><small>LOCAL SANDBOX</small><p>Simulated funds · INR</p></div></aside>
 <main className="workspace"><header className="between"><div><small>{admin?'Risk operations':me.handle+'@orbit'}</small><h1>{tab==='Overview'&&!admin?'Hello, '+me.name.split(' ')[0]:tab}</h1></div>
 <div className="tools"><button aria-label="Refresh" onClick={()=>run(reload)}><RefreshCw/></button><button aria-label="Theme" onClick={()=>theme(!dark)}>{dark?<Sun/>:<Moon/>}</button><button title="Sign out" aria-label="Sign out" onClick={()=>run(async()=>{await api('logout',{});warn('')},true)}><LogOut/></button></div></header>
 {!popup&&error&&<p role="alert">{error}</p>}
 <motion.div key={tab} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}}>
 {tab==='Overview'?overview:tab==='Insights'?<div className="grid2"><Analytics state={state} data={data}/><section><h3>Weekly spending</h3>{data?.weeks?.map((v,i)=><div className="between py-3" key={i}><span>{i===3?'Last 7 days':(4-i)*7+'–'+(3-i)*7+' days ago'}</span><b>{money(Math.round(v*100))}</b></div>)}<small>Estimates use synthetic training examples and four rolling weeks of your posted transfers.</small></section></div>:tab==='Customers'?<section><h3>Wallet controls</h3><small>K-means groups use transfer count and total sent.</small>{people.map(p=><div className="entry" key={p.handle}><Avatar name={p.name}/><div>{p.name}<small>{p.handle} · {data?.segments?.[p.handle]||'No segment'}</small></div><b>{money(p.paise)}</b><button className={p.frozen?'primary':'danger'} onClick={()=>manage(p.handle,p.frozen?'unfreeze':'freeze')}>{p.frozen?'Unfreeze':'Freeze'}</button></div>)}</section>:tab==='Audit'?<section><h3>Admin actions</h3>{!state.audit.length&&<p>No decisions yet.</p>}{state.audit.map(a=><article key={a.event_id}><b>{a.action_name}</b> · {a.target_id}<small>{date(a.event_ms)}</small></article>)}</section>:<HistoryList key={tab} {...props} queue={tab==='Reviews'}/>}
 </motion.div>
 <footer>Orbit Pay Pro · Educational sandbox · No real transfers</footer></main>
 {!admin&&<button className="assistant" onClick={()=>open({type:'Wallet assistant'})}><MessageCircle/> Ask Orbit</button>}
 {popup&&<Modal title={popup.type} close={()=>{if(!busy){open(null);warn('')}}}>
 {popup.tx?<Receipt tx={popup.tx} admin={admin} manage={manage}/>:popup.image?<div className="center"><img className="mx-auto" src={popup.image} alt="Demo wallet QR"/><h3>{me.handle}@orbit</h3><p>For use inside this Orbit Pay installation only.</p><a href={popup.image} download="OrbitQR.png">Save QR image</a></div>:popup.type==='Wallet assistant'?<Assistant state={state} run={run}/>:<Transfer {...props} initial={popup.to} busy={busy}/>}
 {error&&<p role="alert">{error}</p>}{busy&&<small>Working…</small>}</Modal>}</div>
}
createRoot(document.getElementById('root')).render(<MotionConfig reducedMotion="user"><App/></MotionConfig>)
