import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {check,combine,signature,due,token,base58,mint} from './core.mjs'
const tx=JSON.parse(readFileSync(new URL('sample.json',import.meta.url),'utf8')),sig=tx.transaction.signatures[0],wallet=tx.meta.postTokenBalances[2].owner
assert.ok(base58(mint,32))
assert.equal(signature('https://solscan.io/tx/'+sig),sig)
assert.throws(()=>signature('https://solscan.io/tx/'+sig+'?cluster=devnet'))
assert.throws(()=>signature('x'))
const rec=check(tx,sig,wallet)
assert.equal(rec.gain,'6660000')
assert.throws(()=>check(tx,sig,mint))
assert.throws(()=>check(tx,sig,tx.meta.preTokenBalances[0].owner))
for(const change of [x=>x.meta.err={},x=>x.meta.postTokenBalances=null,x=>x.meta.postTokenBalances[2].owner=mint,x=>[...x.meta.postTokenBalances,...x.meta.preTokenBalances].forEach(t=>t.mint='fake')]){
 let y=structuredClone(tx);change(y);assert.throws(()=>check(y,sig,wallet))
}
assert.throws(()=>combine([rec,rec],{target:1}))
assert.throws(()=>combine([rec],{target:1,start:rec.at+1}))
assert.equal(combine([rec,{...rec,sig:'another'}],{target:13320000}).gap,0n)
assert.equal(due('2','USD',3),666667n)
assert.equal(due('0.01','USDC'),10000n)
assert.equal(token(6660000n),'6.66')
assert.throws(()=>due('-1','USDC'))
assert.throws(()=>due('0.0000001','USDC'))
console.log('Passed. Example shortfall',token(due('10000','NGN',1368.23)-6660000n))
