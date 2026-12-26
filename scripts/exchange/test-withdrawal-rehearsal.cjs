'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{prepare,reconcile}=require('./withdrawal-rehearsal.cjs');
const proof=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../evidence/live-exchange-verification-20261226.json'),'utf8').replace(/^\uFEFF/,''));
const req={chainId:proof.chainId,id:'tpa-rehearsal-001',from:proof.sender,to:proof.recipient,amountUtp:proof.amountUtp,feeUtp:'500',memo:proof.memo};
const p={chainId:req.chainId,testSource:req.from,maxAmountUtp:'1000000',maxFeeUtp:'10000'};
const approval={requestId:req.id,approved:true};const plan=prepare(req,p,approval);a.equal(plan.broadcast_allowed,false);
a.equal(reconcile(plan,proof).status,'MATCHED_TESTNET_EVIDENCE_ONLY');
const bad=[
()=>prepare({...req,chainId:'tpa-mainnet-1'},p,approval),
()=>prepare({...req,amountUtp:'0'},p,approval),
()=>prepare({...req,amountUtp:'1.2'},p,approval),
()=>prepare({...req,amountUtp:'1000001'},p,approval),
()=>prepare({...req,feeUtp:'10001'},p,approval),
()=>prepare({...req,to:'tpa1bad'},p,approval),
()=>prepare({...req,to:req.from},p,approval),
()=>prepare(req,p,{...approval,approved:false}),
()=>prepare(req,p,approval,new Set([req.id])),
()=>reconcile(plan,{...proof,amountUtp:'1'}),
()=>reconcile(plan,{...proof,chainId:'tpa-mainnet-1'}),
()=>reconcile(plan,proof,new Set([proof.ledgerIdempotencyKey])),
()=>reconcile(plan,{...proof,creditEligible:true})
];for(const f of bad)a.throws(f);
console.log(JSON.stringify({status:'PASS',checks:2+bad.length,scope:'Unsigned testnet withdrawal rehearsal and reconciliation against historical live transfer; no new broadcast, no custody or production funds.'},null,2));