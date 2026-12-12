import http from 'node:http'
import {readFileSync} from 'node:fs'
import {base58} from './core.mjs'
const paths=['/index.html','/core.mjs','/app.mjs','/style.css','/sample.json']
const types=['text/html','text/javascript','text/javascript','text/css','application/json']
const key=process.env.COINGECKO_PRO_API_KEY
const prices='/api/v3/simple/price?ids=usd-coin&vs_currencies=usd,ngn,eur,gbp&include_last_updated_at=true'
let cache,waiting,minute,used
async function quote(){
 for(const pro of key?[true,false]:[false]){
 try{
 const r=await fetch('https://'+(pro?'pro-api':'api')+'.coingecko.com'+prices,{headers:pro?{'x-cg-pro-api-key':key}:{},redirect:'error',signal:AbortSignal.timeout(4800)})
 const p=(await r.json())['usd-coin']
 if(p?.last_updated_at&&p.usd>0)return cache={price:p,time:Date.now()}
 }catch{}
 }
 throw Error()
}
http.createServer(async(req,res)=>{
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://api.coingecko.com https://api.mainnet-beta.solana.com https://solana-rpc.publicnode.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
 const path=req.url.split('?')[0],i=paths.indexOf(path==='/'?'/index.html':path)
 if(i>=0){res.setHeader('Content-Type',types[i]+'; charset=utf-8');return res.end(readFileSync(new URL('.'+paths[i],import.meta.url)))}
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store')
 try{
 if(path==='/api/price'){
 if(!cache||Date.now()-cache.time>60000)await(waiting??=quote().finally(()=>waiting=null))
 return res.end(JSON.stringify(cache.price))
 }
 if(path==='/api/check'&&req.method==='POST'){
 const now=Math.floor(Date.now()/60000)
 if(now!==minute){minute=now;used=0}
 if(++used>60){res.writeHead(429);return res.end('{}')}
 let s=''
 for await(const b of req){s+=b;if(s.length>90)break}
 if(!base58(s,64)){res.writeHead(400);return res.end('{}')}
 const r=await fetch(process.env.SOLANA_RPC_URL||'https://api.mainnet-beta.solana.com',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getTransaction',params:[s,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:0}]}),redirect:'error',signal:AbortSignal.timeout(5800)})
 const {result}=await r.json()
 if(!result)throw Error()
 return res.end(JSON.stringify({result}))
 }
 res.writeHead(404);res.end('{}')
 }catch{res.writeHead(503);res.end('{}')}
}).listen(process.env.PORT||3017,process.env.HOST||'127.0.0.1')
