import {check,combine,signature,base58,due,token,mint} from './core.mjs'
const $=id=>document.getElementById(id),set=(id,v)=>$(id).textContent=v
const sample=await (await fetch('./sample.json')).json()
const samplePrice={usd:0.999898,ngn:1368.23,eur:0.927377,gbp:0.773137,last_updated_at:1797102918}
const sampleWallet=sample.meta.postTokenBalances.find(x=>x.accountIndex===7).owner
const sampleSig=sample.transaction.signatures[0]
const explorer=sig=>'https://solscan.io/tx/'+sig
const date=n=>new Date(n*1000).toISOString().slice(0,16).replace('T',' ')+' UTC'
const short=s=>s.slice(0,5)+'…'+s.slice(-5)
const fmt=(s,c)=>c==='USDC'?s+' USDC':new Intl.NumberFormat('en-NG',{style:'currency',currency:c}).format(Number(s))
const now=()=>Date.now()/1000
let saved=[]
try{saved=JSON.parse(localStorage.getItem('tp1')||'[]')}catch{}
set('count',saved.length)
let demo=false,price=null,locked=null,current=null,version=0,busy=false
const field=id=>$(id).value.trim()
const el=(tag,text,cls='')=>{let a=document.createElement(tag);a.textContent=text;a.className=cls;return a}
function line(label,value){let n=el('div','','line');n.append(el('span',label),el('b',value));return n}
function link(text,href){let a=el('a',text);a.href=href;a.target='_blank';a.rel='noopener';return a}
function button(text,fn){let b=el('button',text);b.onclick=fn;return b}
function show(title){set('title',title);$('content').replaceChildren();$('dialog').showModal();return $('content')}
$('close').onclick=()=>$('dialog').close()
$('help').onclick=()=>show('How to check a payment').append(...[
'1. Enter the amount and your public Solana wallet. Choose USDC for an exact token amount or a currency for a CoinGecko quote.',
'2. Before billing, save the invoice and share the copied request. The USDC amount is fixed at that quote. Open the saved invoice to check a later transfer. If you skip this step, fiat checks use today’s rate, even for old transfers.',
'3. Paste up to five public transaction links. We look for finalized, successful transactions and calculate the net change in official USDC in accounts owned by your wallet.',
'4. Confirm who sent the money and what it was for. A balance increase may also come from a swap. Matching amounts cannot establish intent or prevent someone else using the same proof.',
'Your wallet, amounts and notes stay in this browser unless you share them. Signature lookups go to this service and public Solana RPCs. Saved records are local, unencrypted and limited to this browser. Clearing site data removes them. Never enter a seed phrase.',
'The CoinGecko quote is an indicative market conversion. Bank and cash-out rates can differ. The striped motif is decorative.'
].map(x=>el('p',x)),link('Official USDC mint ↗','https://solscan.io/token/'+mint))
async function latest(){
 for(const endpoint of ['./api/price','https://api.coingecko.com/api/v3/simple/price?ids=usd-coin&vs_currencies=usd,ngn,eur,gbp&include_last_updated_at=true']){
 try{let j=await (await fetch(endpoint,{signal:AbortSignal.timeout(8500),cache:'no-store'})).json();let p=j['usd-coin']||j;if(Math.abs(now()-p.last_updated_at)<600){price=p;return}}catch{}
 }
}
async function lookup(sig){
 for(const endpoint of ['./api/check','https://api.mainnet-beta.solana.com','https://solana-rpc.publicnode.com']){
 try{
 const local=endpoint.startsWith('.')
 const response=await fetch(endpoint,{method:'POST',signal:AbortSignal.timeout(7500),headers:{'Content-Type':local?'text/plain':'application/json'},body:local?sig:JSON.stringify({id:1,jsonrpc:'2.0',method:'getTransaction',params:[sig,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:0}]})})
 const j=await response.json();if(j.result)return j.result
 }catch{}
 }
 throw Error('No finalized record available. Check the signature or try again shortly. No credit was counted.')
}
function invoice(){
 if(locked)return locked
 const code=field('currency'),amount=field('amount'),wallet=field('wallet'),p=demo?samplePrice:price
 if(code!=='USDC'&&(!p||!p[code.toLowerCase()]||(!demo&&Math.abs(now()-p.last_updated_at)>=600)))throw Error('Live price unavailable. Retry shortly or use an agreed USDC amount.')
 const rate=code==='USDC'?1:p[code.toLowerCase()]
 const start=field('start')?new Date(field('start')).getTime()/1000:0
 return {code,amount,wallet,start,ref:field('ref'),rate,quoted:code==='USDC'?0:p.last_updated_at,target:String(due(amount,code,rate)),demo}
}
function render(inv,records=[],preview=false){
 const {code,amount,wallet,rate,quoted,target,ref}=inv
 const {received,gap}=combine(records,inv)
 const r=$('receipt'),empty=!records.length
 const label=empty?'Request amount':gap>0n?'Still due':gap<0n?'Above target':'Amount matched'
 const value=token(empty?BigInt(target):gap===0n?received:gap<0n?-gap:gap)
 set('tag',preview?'REAL DATA · SAMPLE':inv.demo?'SAMPLE INVOICE':empty?'REQUEST':'FINALIZED')
 r.replaceChildren(el('div',label.toUpperCase()+'  /  USDC','eyebrow'),el('div',value,'big'),el('div',empty?'Awaiting proof':gap>0n?'Short payment':gap<0n?'Over target':'Exact match','stamp '+(empty?'blue':gap>0n?'':'ok')))
 if(ref)r.append(line('Reference',ref))
 r.append(line('Invoice',fmt(amount,code)),line('Due in USDC',token(BigInt(target))))
 if(!empty)r.append(line('Net USDC in','+'+token(received)))
 r.append(el('div','','rule'),line('Recipient',short(wallet)),line('Network','Solana mainnet'))
 if(quoted)r.append(line('1 USDC',rate+' '+code),el('p','CoinGecko · '+date(quoted)+(inv.fixed?' · Saved quote':inv.demo?' · Recorded rate':' · Current quote, not a historical rate')))
 if(inv.start)r.append(el('p','Accept from '+date(inv.start)))
 const details=el('details','');details.append(el('summary','View evidence & addresses'),el('p','Receiving wallet · '+wallet),link('USDC mint ↗','https://solscan.io/token/'+mint))
 for(let t of records)details.append(el('p',date(t.at)+' · +'+token(BigInt(t.gain))+' USDC'),link('View '+short(t.sig)+' ↗',explorer(t.sig)))
 r.append(details)
 set('caption',inv.demo?'Real public transaction · Illustrative invoice. No purchase or payer identity is implied.':empty?'The requested amount is fixed in USDC. Reopen this invoice to check payment.':'Balance change only. Confirm the payer and purpose separately. Check saved records on other devices.')
 $('tools').hidden=preview||empty
 set('save','Save check');$('save').hidden=inv.demo
 current=preview?null:{inv,records}
}
function preview(){
 const inv={demo:true,amount:'10000',wallet:sampleWallet,code:'NGN',rate:samplePrice.ngn,quoted:samplePrice.last_updated_at,target:String(due('10000','NGN',samplePrice.ngn)),start:0}
 render(inv,[check(sample,sampleSig,sampleWallet)],true)
}
function update(){
 version++;set('issue','');set('note','')
 let info='CoinGecko market rate · Updated when you check'
 try{const i=invoice();info='Target '+token(BigInt(i.target))+' USDC'+(i.quoted?' · '+date(i.quoted):'')+(locked?' · Fixed':'')}catch{if(field('currency')==='USDC')info='Exact token amount. No conversion.'}
 set('quote',info)
 if(locked)render(locked)
 else if(!demo&&field('amount')){try{const i=invoice();if(base58(i.wallet,32)){render(i);set('tag','UNVERIFIED');set('caption','Preview only. Save this invoice to fix the USDC amount.')}else preview()}catch{preview()}}
 else if(demo){try{const i=invoice();render(i,[check(sample,sampleSig,i.wallet)])}catch{preview()}}
}
function mode(isDemo,record){
 demo=isDemo;locked=record?.inv||null
 $('form').reset()
 for(const id of ['amount','currency','wallet','start','ref'])$(id).disabled=!!locked
 $('wallet').disabled=demo||!!locked;$('tx').disabled=demo
 $('sampleNote').hidden=!demo;$('lock').hidden=demo||!!locked
 $('live').classList.toggle('active',!demo);$('demo').classList.toggle('active',demo)
 $('advanced').hidden=demo;$('advanced').open=false
 $('run').hidden=false
 if(demo||locked){
 $('amount').value=demo?'10000':locked.amount;$('wallet').value=demo?sampleWallet:locked.wallet
 $('currency').value=demo?'NGN':locked.code
 $('ref').value=demo?'':locked.ref
 $('tx').value=demo?explorer(sampleSig):record.records.map(x=>explorer(x.sig)).join('\n')
 }
 preview();update();if(record)render(locked,record.records)
}
$('live').onclick=()=>mode(false);$('demo').onclick=()=>{mode(true);focusReceipt()}
$('form').oninput=update
function focusReceipt(){if(innerWidth<=850)document.querySelector('aside').scrollIntoView({behavior:'smooth'})}
function persist(list){
 localStorage.setItem('tp1',JSON.stringify(list));saved=list;set('count',saved.length)
}
function reused(records,inv){
 return saved.some(s=>s.inv.id!==inv.id&&s.records.some(t=>records.some(x=>x.sig===t.sig)))
}
async function clip(text){
 try{await navigator.clipboard.writeText(text);set('note','Copied.')}catch{show('Copy this text').append(el('p',text))}
}
$('lock').onclick=()=>process(true)
$('form').onsubmit=e=>{e.preventDefault();process(false)}
async function process(freeze){
 if(busy)return
 const ticket=version
 busy=true;$('run').disabled=$('lock').disabled=true;set('issue','');set('note','Checking…')
 try{
 if(!demo&&!locked&&field('currency')!=='USDC'&&(!price||now()-price.last_updated_at>120))await latest()
 if(ticket!==version)return
 const inv=invoice()
 if(!base58(inv.wallet,32))throw Error('Check the public Solana wallet address.')
 if(!inv.id)inv.id=String(Date.now())
 if(freeze){
 inv.fixed=true;inv.start=inv.start||Math.floor(now())
 persist([{inv,records:[]},...saved]);mode(false,saved[0])
 await clip([inv.ref||'Payment request',fmt(inv.amount,inv.code),'Please send '+token(BigInt(inv.target))+' USDC on Solana to',inv.wallet,'Please send the transaction link after payment.'].join('\n'))
 set('note','Invoice saved on this device. '+$('note').textContent);return
 }
 const sigs=field('tx').split(/\s+/).map(signature)
 if(new Set(sigs).size!==sigs.length)throw Error('Duplicate transaction. Paste each link once.')
 if(sigs.length>5)throw Error('Check up to five transfers at once.')
 const records=await Promise.all(sigs.map(async s=>check(demo?sample:await lookup(s),s,inv.wallet)))
 if(ticket!==version)return
 if(locked&&saved.find(x=>x.inv.id===inv.id)?.records.some(t=>!sigs.includes(t.sig)))throw Error('Keep the previously saved links and add new transfers on separate lines.')
 if(!demo&&reused(records,inv))throw Error('Already used in a saved check on this device. Open Saved checks to review.')
 render(inv,records);set('note','Check complete. Review the evidence before crediting an invoice.');focusReceipt()
 }catch(e){if(ticket===version){current=null;$('tools').hidden=true;set('tag','REVIEW');$('receipt').replaceChildren(el('h2','Unable to match'),el('p',e.message));set('caption','No new payment confirmed.');set('issue',e.message);set('note','')}}
 finally{busy=false;$('run').disabled=$('lock').disabled=false}
}
$('save').onclick=()=>{try{
 if(reused(current.records,current.inv))throw Error('Already saved.')
 persist([current,...saved.filter(x=>x.inv.id!==current.inv.id)])
 set('note','Saved on this device.');$('save').textContent='Saved ✓'
 }catch(e){set('note',e.message)}}
$('history').onclick=()=>{
 const c=show('Saved checks')
 c.append(el('p',saved.length?'Only on this device. Pick a record to reopen it.':'No saved records yet. Save an invoice before you send a payment request.'))
 for(let x of saved){
 const a=el('article','')
 a.append(button((x.inv.ref||short(x.inv.wallet))+' · '+fmt(x.inv.amount,x.inv.code)+' · '+(x.records.length?'Checked':'Awaiting proof'),()=>{$('dialog').close();mode(false,x)}),button('Remove',()=>{if(confirm('Remove this local record and its duplicate warning?')){persist(saved.filter(y=>y!==x));a.remove()}}));c.append(a)
 }
}
$('copy').onclick=()=>clip(['Tallyproof · '+$('tag').textContent,$('receipt').innerText,current.inv.wallet,...current.records.map(t=>explorer(t.sig)),$('caption').textContent].join('\n'))
$('print').onclick=()=>window.print()
mode(false)
latest().then(()=>{if(!demo&&!locked&&!current&&!busy&&price&&!field('amount')&&field('currency')==='NGN')set('quote','1 USDC ≈ '+price.ngn+' NGN · CoinGecko · '+date(price.last_updated_at))})
