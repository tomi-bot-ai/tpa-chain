'use strict';
const http=require('node:http'),assert=require('node:assert/strict'),{createGateway}=require('./rpc-readonly-gateway.cjs');
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const close=s=>new Promise(r=>s.close(r));
(async()=>{
 let mode='ok',hits=0;
 const mock=http.createServer((req,res)=>{
  hits++;const route=new URL(req.url,'http://localhost').pathname;
  let result={ok:true};
  if(route==='/status')result={node_info:{network:mode==='wrong'?'other-1':'tpa-testnet-1'},sync_info:{latest_block_height:'14999',latest_block_time:new Date(Date.now()-(mode==='stale'?300000:0)).toISOString(),catching_up:mode==='sync'}};
  if(route==='/genesis')result={genesis:{chain_id:mode==='badgenesis'?'other-1':'tpa-testnet-1'}};
  res.setHeader('Content-Type','application/json');
  if(mode==='bad'&&route!=='/status'){res.end(JSON.stringify({error:{code:-1}}));return;}
  if(mode==='oversized'&&route==='/block'){res.end(JSON.stringify({result:{data:'x'.repeat(10000)}}));return;}
  res.end(JSON.stringify({jsonrpc:'2.0',id:-1,result}));
 });
 const port=await listen(mock);
 const edge=createGateway({upstream:'http://127.0.0.1:'+port,chain:'tpa-testnet-1',maxBytes:4096,timeoutMs:1000});
 const p=await listen(edge); const base='http://127.0.0.1:'+p;
 let n=0;async function check(path,expected,opt){const r=await fetch(base+path,opt);assert.equal(r.status,expected,path);await r.arrayBuffer();n++;}
 const wait=()=>new Promise(r=>setTimeout(r,1100));
 try{
  await check('/status',200); await check('/block?height=1',200); await check('/commit?height=14999',200);
  await check('/validators?page=1&per_page=100',200);await check('/tx?hash='+'A'.repeat(64)+'&prove=true',200);await check('/genesis',200);
  const before=hits; await check('/broadcast_tx_sync?tx=00',404); await check('/status',405,{method:'POST',body:'{}'});
  await check('/unsafe_flush_mempool',404);await check('/net_info',404);
  await check('/tx?hash=bad',400);await check('/status?x=1',400);await check('/block?height=1&height=2',400);assert.equal(hits,before);
  await check('/block?height=15000',400);await check('/validators?per_page=101',400);
  mode='bad';await check('/block',503);
  mode='oversized';await check('/block',503);
  mode='badgenesis';await check('/genesis',503);
  mode='wrong';await wait();await check('/status',503);
  mode='stale';await wait();await check('/status',503);
  mode='sync';await wait();await check('/status',503);
  mode='ok';await check('/status',200);
  console.log('PASS '+n+' RPC gateway integration checks: allowlist, read-only, bounds, chain identity, genesis identity, stale/sync, response cap and fail closed.');
 }finally{await close(edge);await close(mock);}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
