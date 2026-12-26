'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const B='https://tpachain.com';
async function fetchj(p,method='GET'){const r=await fetch(B+p,{method,signal:AbortSignal.timeout(15000),redirect:'error',headers:{accept:'application/json'}});let j;try{j=await r.json()}catch{j={}}return {status:r.status,j}}
async function main(){
 const start=new Date().toISOString(), checks=[];
 const s=await fetchj('/api/testnet/status');assert.equal(s.status,200);assert(s.j.ok);assert.equal(s.j.data.chainId,'tpa-testnet-1');assert.equal(s.j.data.mainnetLive,false);assert(s.j.data.freshRpcCount>=1);checks.push('testnet identity and freshness');
 const addresses=['/wallet/','/explorer/','/network/','/developers/'];
 for(const p of addresses){const r=await fetch(B+p,{signal:AbortSignal.timeout(15000)});assert.equal(r.status,200);const h=await r.text();assert(h.length>500);if(p==='/wallet/'){assert(h.includes('id="view-staking"'));assert(h.includes('id="live-quote"'))}}checks.push('wallet, explorer, network, developers and staking tab');
 const a=await fetchj('/api/testnet/staking');assert.equal(a.status,200);assert(a.j.ok&&a.j.data.validators.length>=2);checks.push('live staking testnet read');
 const samples=[];
 for(const to of ['usdc-eth','ethereum','bitcoin']){
  const r=await fetchj('/api/swap-quote?'+new URLSearchParams({from:'solana',to,amount:'1'}));assert.equal(r.status,200);const j=r.j;assert(j.mode==='MARKET_ESTIMATE'&&j.from==='solana'&&j.to===to&&Number(j.estimatedOutput)>0&&j.executionEnabled===false&&Date.now()<j.expiresAt&&['Kraken spot','Coinbase Exchange spot'].includes(j.provider));samples.push({to,output:j.estimatedOutput,source:j.provider,fetchedAt:j.fetchedAt,executionEnabled:false})}
 checks.push('three verified real spot estimates without execution');
 const unavailable=await fetchj('/api/swap-quote?from=tpa&to=solana&amount=1');assert(unavailable.status>=400);checks.push('unlisted TPA price rejected');
 const write=await fetchj('/api/swap-quote?from=solana&to=usdc-eth&amount=1','POST');assert(write.status>=400);checks.push('write method rejected');
 const report={status:'PASS',utc:start,chain_id:'tpa-testnet-1',height:s.j.data.height,validator_count:s.j.data.validatorCount,fresh_rpc_count:s.j.data.freshRpcCount,checks,market_samples:samples,mainnet_live:false,production_deposit_credit:false};
 console.log(JSON.stringify(report,null,2));if(process.argv.includes('--evidence'))fs.writeFileSync(process.argv[process.argv.indexOf('--evidence')+1],JSON.stringify(report,null,2)+'\n',{flag:'w'});
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
