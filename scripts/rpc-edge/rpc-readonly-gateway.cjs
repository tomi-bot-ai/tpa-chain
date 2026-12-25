'use strict';
const http=require('node:http');
const { URL }=require('node:url');
const routes={
 status:{},health:{},abci_info:{},genesis:{},
 block:{height:'height'},block_results:{height:'height'},commit:{height:'height'},
 consensus_params:{height:'height'},validators:{height:'height',page:'page',per_page:'perpage'},
 tx:{hash:'hash',prove:'bool'}
};
const int=(s,max)=>/^[1-9]\d{0,15}$/.test(s)&&BigInt(s)<=BigInt(max);
function query(route,url,height){
 const allowed=routes[route], out=new URLSearchParams(), seen=new Set();
 for(const [k,v] of url.searchParams){
  if(seen.has(k)||!Object.hasOwn(allowed,k))throw Error('unsupported query');
  seen.add(k); const typ=allowed[k];
  if(typ==='height'&&!int(v,height))throw Error('invalid block height');
  if(typ==='page'&&!int(v,100))throw Error('invalid page');
  if(typ==='perpage'&&!int(v,100))throw Error('invalid per_page');
  if(typ==='hash'&&!/^(?:0x)?[0-9a-fA-F]{64}$/.test(v))throw Error('invalid tx hash');
  if(typ==='bool'&&!/^(true|false)$/.test(v))throw Error('invalid prove');
  out.set(k,typ==='hash'?'0x'+v.replace(/^0x/i,'').toUpperCase():v);
 }
 if(route==='tx'&&!seen.has('hash'))throw Error('hash required');
 if(route==='validators'&&!seen.has('per_page'))out.set('per_page','100');
 return out.toString();
}
function createGateway(opts={}){
 const upstream=new URL(opts.upstream||'http://127.0.0.1:28657');
 if(upstream.protocol!=='http:'||upstream.hostname!=='127.0.0.1'||!upstream.port||upstream.pathname!=='/'||upstream.search||upstream.username||upstream.password||upstream.hash)throw Error('upstream must be fixed loopback HTTP port');
 const chain=opts.chain||'tpa-testnet-1';
 if(!/^tpa-(testnet|mainnet)-[1-9][0-9]*$/.test(chain))throw Error('invalid chain');
 const maxAge=opts.maxAgeMs||120000, timeout=opts.timeoutMs||5000, cap=opts.maxBytes||8*1024*1024, maxActive=opts.maxActive||8;
 let cached=null,pending=null,active=0;
 function get(route,qs=''){
  return new Promise((resolve,reject)=>{
   const req=http.get(new URL('/'+route+(qs?'?'+qs:''),upstream),{headers:{accept:'application/json','accept-encoding':'identity'},timeout,agent:false},res=>{
    if(res.statusCode!==200){res.resume();reject(Error('upstream status'));return;}
    let n=0,chunks=[];
    res.on('data',b=>{n+=b.length;if(n>cap){reject(Error('response limit'));res.destroy();req.destroy();return;}chunks.push(b);});
    res.on('error',reject);res.on('end',()=>{try{const b=Buffer.concat(chunks), j=JSON.parse(b.toString('utf8'));if(j.error||!Object.hasOwn(j,'result'))throw Error('RPC error');resolve({b,j});}catch(e){reject(e);}});
   });
   const timer=setTimeout(()=>{reject(Error('upstream deadline'));req.destroy();},timeout);
   req.on('error',reject);req.on('close',()=>clearTimeout(timer));
  });
 }
 async function status(){
  if(cached&&Date.now()-cached.at<1000)return cached;
  if(pending)return pending;
  pending=(async()=>{
   const p=await get('status'),r=p.j.result,si=r.sync_info;
   const h=si?.latest_block_height,t=Date.parse(si?.latest_block_time||'');
   if(r.node_info?.network!==chain||si?.catching_up!==false||typeof h!=='string'||!int(h,9999999999999999n)||!Number.isFinite(t)||Date.now()-t>maxAge||t>Date.now()+30000)throw Error('node not ready');
   cached={...p,height:h,at:Date.now()};return cached;
  })();
  try{return await pending;}finally{pending=null;}
 }
 function respond(res,status,body){
  const data=Buffer.isBuffer(body)?body:Buffer.from(JSON.stringify(body));
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','content-length':data.length,'cache-control':'no-store','x-content-type-options':'nosniff','x-tpa-chain-id':chain,...(status===503||status===429?{'retry-after':'5'}:{})});res.end(data);
 }
 const server=http.createServer({requestTimeout:6500,headersTimeout:4000,keepAliveTimeout:2000,maxHeaderSize:4096},async(req,res)=>{
  if(req.method!=='GET'){respond(res,405,{error:'read-only GET RPC'});return;}
  if(req.url.length>512||!/^\/[a-z_]+(?:\?|$)/.test(req.url)){respond(res,400,{error:'invalid request'});return;}
  let u;try{u=new URL(req.url,'http://localhost');}catch{respond(res,400,{error:'invalid request'});return;}
  const route=u.pathname.slice(1);
  if(!Object.hasOwn(routes,route)){respond(res,404,{error:'RPC method not exposed'});return;}
  if(active>=maxActive){respond(res,429,{error:'RPC capacity exceeded'});return;}
  active++;
  try{
   let qs;try{query(route,u,'9999999999999999');}catch{respond(res,400,{error:'invalid query parameters'});return;}
   const st=await status();
   try{qs=query(route,u,st.height);}catch{respond(res,400,{error:'invalid query parameters'});return;}
   const result=route==='status'?st:await get(route,qs);
   if(route==='genesis'&&result.j.result?.genesis?.chain_id!==chain)throw Error('genesis mismatch');
   respond(res,200,result.b);
  }catch{respond(res,503,{error:'RPC unavailable, syncing, stale, or wrong chain'});}
  finally{active--;}
 });
 server.maxConnections=64;return server;
}
module.exports={createGateway};
if(require.main===module){
 const port=Number(process.env.TPA_EDGE_PORT||3218);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('invalid port');
 const server=createGateway({upstream:process.env.TPA_RPC_UPSTREAM,chain:process.env.TPA_RPC_CHAIN_ID});
 server.listen(port,'127.0.0.1',()=>console.log('TPA read-only RPC edge listening on loopback; upstream readiness checked per request'));
}
