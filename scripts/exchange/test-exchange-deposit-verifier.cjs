'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{verify,hash}=require('./exchange-deposit-verifier.cjs');
const dep=n=>require(path.resolve(__dirname,'../../../wallet/node_modules',n));
const {TxRaw,TxBody}=dep('cosmjs-types/cosmos/tx/v1beta1/tx.js'),{MsgSend}=dep('cosmjs-types/cosmos/bank/v1beta1/tx.js'),{toBech32}=dep('@cosmjs/encoding');
const a=toBech32('tpa',Buffer.alloc(20,1)),b=toBech32('tpa',Buffer.alloc(20,2)),chain='tpa-testnet-1',anchor='A'.repeat(64),block='B'.repeat(64);
const cfg={chainId:chain,allowLoopback:false,confirmations:2,checkpoint:{height:1,blockHash:anchor},rpcs:['https://rpc-a.example.test/','https://rpc-b.example.test/']};
function rawFor({denom='utpa',memo='exchange-test-1',count=1,to=b,minor='1234567'}={}){
 const msg={typeUrl:'/cosmos.bank.v1beta1.MsgSend',value:MsgSend.encode({fromAddress:a,toAddress:to,amount:[{denom,amount:minor}]}).finish()};
 return Buffer.from(TxRaw.encode({bodyBytes:TxBody.encode(TxBody.fromPartial({messages:Array(count).fill(msg),memo})).finish(),authInfoBytes:new Uint8Array(),signatures:[Buffer.alloc(64,3)]}).finish());
}
const expected={hash:hash(rawFor()),to:b,amountUtp:'1234567',memo:'exchange-test-1'};
function mock(opts={}){
 const raw=opts.raw||rawFor(),tx=raw.toString('base64'),id=hash(raw);
 return async(origin,route)=>{
  const isB=origin.includes('rpc-b');
  if(route==='status')return {node_info:{network:opts.wrongChain&&isB?'wrong-chain':chain},sync_info:{latest_block_height:opts.stale&&isB?'6':'8',catching_up:!!(opts.catching&&isB)}};
  if(route.startsWith('tx?'))return {hash:id,height:'5',index:0,tx,tx_result:{code:opts.txFailed?5:0}};
  if(route==='block?height=1')return {block_id:{hash:opts.badCheckpoint&&isB?'C'.repeat(64):anchor},block:{header:{chain_id:chain,height:'1'}}};
  if(route==='block?height=5')return {block_id:{hash:opts.disagree&&isB?'C'.repeat(64):block},block:{header:{chain_id:chain,height:'5',app_hash:'D'.repeat(64)},data:{txs:[opts.badInclusion?'AQID':tx]}}};
  if(route==='block_results?height=5')return {height:'5',txs_results:[{code:opts.blockFailed?2:0}]};
  if(route==='commit?height=5')return {canonical:!opts.noncanonical,signed_header:{header:{chain_id:chain,height:'5'},commit:{height:'5',block_id:{hash:opts.disagree&&isB?'C'.repeat(64):block},signatures:[{block_id_flag:2}]}}};
  throw Error('Unexpected route '+route);
 }
}
(async()=>{
 const results=[];let good=await verify(cfg,expected,mock());assert.equal(good.creditEligible,false);assert.equal(good.amountUtp,'1234567');assert.equal(good.rpcCount,2);results.push('Two RPC candidate matches and no credit permission');
 async function denied(name,c,e,m){await assert.rejects(()=>verify(c,e,m));results.push(name)}
 await denied('Wrong chain',cfg,expected,mock({wrongChain:true}));
 await denied('RPC catching up',cfg,expected,mock({catching:true}));
 await denied('Too few later blocks',cfg,expected,mock({stale:true}));
 await denied('Wrong checkpoint',cfg,expected,mock({badCheckpoint:true}));
 await denied('RPC block disagreement',cfg,expected,mock({disagree:true}));
 await denied('Failed transaction',cfg,expected,mock({txFailed:true}));
 await denied('Failed block result',cfg,expected,mock({blockFailed:true}));
 await denied('Invalid inclusion bytes',cfg,expected,mock({badInclusion:true}));
 await denied('Noncanonical commit',cfg,expected,mock({noncanonical:true}));
 await denied('Wrong memo',cfg,{...expected,memo:'bad'},mock());
 await denied('Wrong amount',cfg,{...expected,amountUtp:'1234568'},mock());
 await denied('Wrong recipient',cfg,{...expected,to:a},mock());
 await denied('Wrong denom',cfg,{...expected,hash:hash(rawFor({denom:'ufake'}))},mock({raw:rawFor({denom:'ufake'})}));
 await denied('Multiple messages',cfg,{...expected,hash:hash(rawFor({count:2}))},mock({raw:rawFor({count:2})}));
 await denied('Duplicate endpoints',{...cfg,rpcs:[cfg.rpcs[0],cfg.rpcs[0]]},expected,mock());
 await denied('Non-HTTPS external RPC',{...cfg,rpcs:['http://rpc-a.example.test/','https://rpc-b.example.test/']},expected,mock());
 await denied('Wrong bytes hash',cfg,{...expected,hash:'0'.repeat(64)},mock());
 const result={status:'PASS',checks:results,scope:'Synthetic RPC/protobuf verification and fail-closed logic. No real signing or crediting. Linux smoke separately records actual native test transfers.',utc:new Date().toISOString()};
 fs.writeFileSync(path.resolve(__dirname,'../../evidence/exchange-deposit-tests-20261226.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1});
