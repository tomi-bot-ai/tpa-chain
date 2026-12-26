'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const base='https://tpachain.com', prefix='/rpc/testnet', checks=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function http(path,method='GET'){
 const r=await fetch(base+path,{method,signal:AbortSignal.timeout(10000),redirect:'error',headers:{accept:'application/json','cache-control':'no-cache'}});
 const raw=await r.text();let json;try{json=JSON.parse(raw)}catch{json=null}
 return {status:r.status,json,chainHeader:r.headers.get('x-tpa-chain-id')};
}
async function read(path,cb){await pause(450);const x=await http(prefix+path);assert.equal(x.status,200,path);assert.equal(x.chainHeader,'tpa-testnet-1');cb(x.json);checks.push({route:path,status:x.status});console.log('PASS',path);return x.json}
async function denied(path,code,method='GET'){await pause(450);const x=await http(prefix+path,method);assert.equal(x.status,code,path);checks.push({route:path,method,status:x.status});console.log('PASS rejected',method,path,code)}
(async()=>{
 const status=await read('/status',j=>{const r=j.result;assert.equal(r.node_info.network,'tpa-testnet-1');assert.equal(r.sync_info.catching_up,false);assert.equal(Number(r.validator_info.voting_power),0);assert.ok(Math.abs(Date.now()-Date.parse(r.sync_info.latest_block_time))<120000)});
 const height=Number(status.result.sync_info.latest_block_height);
 const b=await read('/block?height=381',j=>{assert.equal(j.result.block.header.chain_id,'tpa-testnet-1');assert.equal(Number(j.result.block.header.height),381);assert.equal(j.result.block_id.hash,'332DF1C47C3A3A46FF69DFD231607DAF283D6C992BA9EDB56B99BCCA8A79E87C')});
 await read('/commit?height=381',j=>{assert.equal(j.result.canonical,true);assert.equal(j.result.signed_header.commit.block_id.hash,b.result.block_id.hash)});
 await read('/tx?hash=0x726DCE1F302DBDAD5E5ED25B13E432EFE1BA24F33D33F1A7A96D3C09378DED8A&prove=false',j=>{assert.equal(Number(j.result.tx_result.code),0);assert.equal(Number(j.result.height),381)});
 await read('/rest/cosmos/base/tendermint/v1beta1/node_info',j=>assert.equal(j.default_node_info.network,'tpa-testnet-1'));
 await read('/rest/cosmos/bank/v1beta1/balances/tpa1dl8wk6kdtpmsxeq8l8rt5stpueh8dh8u03l477',j=>assert.ok(Array.isArray(j.balances)));
 await denied('/broadcast_tx_sync',404);await denied('/block?height=abc',400);await denied('/status',405,'POST');await denied('/unsafe_flush_mempool',404);
 await pause(1000);
 const burst=await Promise.all(Array.from({length:10},()=>http(prefix+'/status')));assert.ok(burst.some(x=>x.status===429),'No rate limit observed');assert.ok(burst.every(x=>[200,429].includes(x.status)),'Unexpected burst response');checks.push({check:'bounded rate-limit test',statuses:burst.map(x=>x.status)});console.log('PASS rate limit',burst.map(x=>x.status));
 await pause(2500);
 const m=await http('/chain-metadata.json');assert.equal(m.status,200);assert.equal(m.json.protocol.mainnetLive,false);assert.equal(m.json.protocol.testnet.publicRpc,'https://tpachain.com/rpc/testnet/');assert.equal(m.json.protocol.publicRpc,null);
 for(const p of ['/','/launch/','/network/','/developers/']){const r=await fetch(base+p,{signal:AbortSignal.timeout(10000)});assert.equal(r.status,200);const h=await r.text();assert.ok(h.includes('/rpc/testnet/status'),p);checks.push({page:p,status:200});}
 const api=await http('/api/testnet/status');assert.equal(api.status,200);assert.equal(api.json.data.chainId,'tpa-testnet-1');assert.equal(api.json.data.mainnetLive,false);
 const result={status:'PASS_PUBLIC_TESTNET_READONLY_RPC',utc:new Date().toISOString(),chainId:'tpa-testnet-1',publicRpc:'https://tpachain.com/rpc/testnet/',height,votingPower:0,sharedValidatorHost:true,independentOperatorsVerified:false,mainnetLive:false,publicBroadcast:false,rawPortsPublic:false,checks};
 fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
