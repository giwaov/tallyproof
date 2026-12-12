export const mint='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const tokenProgram='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export function base58(s,n){
 if(typeof s!=='string'||s.length>90||!s.length)return false
 let v=0n
 for(const c of s){const digit='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(c);if(digit<0)return false;v=v*58n+BigInt(digit)}
 return s.match(/^1*/)[0].length+(v?Math.ceil(v.toString(16).length/2):0)===n
}
export function signature(input){
 let s=input.trim()
 if(/^https:\/\//.test(s)){
 const u=new URL(s)
 if(!['solscan.io','explorer.solana.com','solana.fm'].includes(u.hostname)||!u.pathname.startsWith('/tx/')||u.searchParams.has('cluster')&&u.searchParams.get('cluster')!=='mainnet-beta')throw Error('Use a mainnet Solscan or Solana Explorer transaction link.')
 s=u.pathname.split('/')[2]
 }
 if(!base58(s,64))throw Error('Paste a complete Solana signature or transaction link.')
 return s
}
export function check(tx,sig,wallet){
 if(!base58(wallet,32))throw Error('Enter a valid receiving wallet address.')
 if(!tx||tx.transaction?.signatures?.[0]!==sig||!Number.isSafeInteger(tx.blockTime))throw Error('Could not verify this transaction. Check the link or wait for finality.')
 if(tx.meta?.err!==null)throw Error('Transaction failed or missing its execution result. No payment confirmed.')
 const pre=tx.meta.preTokenBalances,post=tx.meta.postTokenBalances
 if(!Array.isArray(pre)||!Array.isArray(post))throw Error('Token balance history unavailable.')
 const all=[...pre,...post]
 const usdc=all.filter(x=>x.mint===mint)
 if(!usdc.length)throw Error('No official Solana USDC found. Check the token mint.')
 if(usdc.some(x=>!x.owner||x.programId!==tokenProgram||x.uiTokenAmount?.decimals!==6||!/^\d+$/.test(x.uiTokenAmount.amount)))throw Error('Incomplete USDC records. Review the explorer.')
 for(const a of pre){
  const b=post.find(x=>x.accountIndex===a.accountIndex)
  if(b&&(a.owner===wallet||b.owner===wallet)&&(a.owner!==b.owner||a.mint!==b.mint))throw Error('Token account changed ownership or mint. Review manually.')
 }
 const owned=x=>x.mint===mint&&x.owner===wallet
 if(!usdc.some(owned))throw Error('This wallet does not appear as a USDC owner. Check the recipient.')
 const sum=xs=>xs.filter(owned).reduce((s,x)=>s+BigInt(x.uiTokenAmount.amount),0n)
 const before=sum(pre),after=sum(post),gain=after-before
 if(gain<=0n)throw Error('No net USDC increase for this wallet. Check the direction of payment.')
 return {sig,at:tx.blockTime,before:String(before),after:String(after),gain:String(gain)}
}
export function units(amount,places=6){
 const s=String(amount)
 if(!/^\d{1,11}(\.\d+)?$/.test(s)||(s.split('.')[1]||'').length>places)throw Error('Use a positive amount with up to '+places+' decimal places.')
 const [a,b='']=s.split('.')
 const v=BigInt(a+b.padEnd(places,'0'))
 if(!v)throw Error('Enter an amount greater than zero.')
 return v
}
export function due(amount,code,price){
 if(code==='USDC')return units(amount)
 const rate=units(price,12)
 return (units(amount,2)*10n**16n+rate-1n)/rate
}
export function combine(records,invoice){
 const unique=new Set()
 let received=0n
 for(const r of records){
 if(unique.has(r.sig))throw Error('Duplicate transaction. A transfer can only count once.')
 unique.add(r.sig)
 if(r.at<invoice.start)throw Error('This transfer predates the invoice. It has not been counted.')
 received+=BigInt(r.gain)
 }
 return {received,gap:BigInt(invoice.target)-received}
}
export const token=v=>(v/1000000n).toLocaleString('en-US')+'.'+String(v%1000000n).padStart(6,'0').replace(/0{1,4}$/,'')
