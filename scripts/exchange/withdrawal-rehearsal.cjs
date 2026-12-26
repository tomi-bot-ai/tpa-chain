'use strict';
// Testnet-only unsigned reference; no signer, broadcast or custody.
const a=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
let encoding;try{encoding=require('@cosmjs/encoding')}catch{encoding=require(path.resolve(__dirname,'../../../wallet/node_modules/@cosmjs/encoding'))}
function addr(v){a.equal(typeof v,'string');const d=encoding.fromBech32(v,90);a.equal(d.prefix,'tpa');a.equal(d.data.length,20);a.equal(v,v.toLowerCase());return v}
function int(v){a.equal(typeof v,'string');a.match(v,/^[1-9]\d{0,29}$/);return BigInt(v)}
function prepare(req,policy,approved,spentIds=new Set()){
 a.equal(req.chainId,'tpa-testnet-1');a.equal(policy.chainId,req.chainId);
 a.match(req.id,/^[A-Za-z0-9_-]{12,64}$/);a.ok(!spentIds.has(req.id),'duplicate request');
 a.equal(approved?.requestId,req.id);a.equal(approved?.approved,true);
 const from=addr(req.from),to=addr(req.to);a.equal(from,addr(policy.testSource));a.notEqual(from,to);
 const amt=int(req.amountUtp),fee=int(req.feeUtp);a.ok(amt<=int(policy.maxAmountUtp));a.ok(fee<=int(policy.maxFeeUtp));
 a.equal(typeof req.memo,'string');a.ok(Buffer.byteLength(req.memo)<=256);
 const out={chainId:req.chainId,id:req.id,from,to,amountUtp:amt.toString(),feeUtp:fee.toString(),memo:req.memo,denom:'utpa'};
 const digest=crypto.createHash('sha256').update(JSON.stringify(out)).digest('hex');
 return {...out,digest,broadcast_allowed:false,status:'UNSIGNED_TESTNET_REHEARSAL',message:{typeUrl:'/cosmos.bank.v1beta1.MsgSend',value:{fromAddress:from,toAddress:to,amount:[{denom:'utpa',amount:out.amountUtp}]}}};
}
function reconcile(plan,proof,seen=new Set()){
 a.equal(plan.status,'UNSIGNED_TESTNET_REHEARSAL');a.equal(plan.broadcast_allowed,false);a.equal(proof.chainId,plan.chainId);
 a.equal(proof.status,'VERIFIED_CANDIDATE');a.equal(proof.creditEligible,false);a.equal(proof.sender,plan.from);a.equal(proof.recipient,plan.to);
 a.equal(proof.amountUtp,plan.amountUtp);a.equal(proof.denom,'utpa');a.equal(proof.memo,plan.memo);
 a.match(proof.txHash,/^[A-F0-9]{64}$/);a.equal(proof.ledgerIdempotencyKey,plan.chainId+':'+proof.txHash+':0');a.ok(!seen.has(proof.ledgerIdempotencyKey),'duplicate transaction');
 return {status:'MATCHED_TESTNET_EVIDENCE_ONLY',requestId:plan.id,key:proof.ledgerIdempotencyKey,creditEligible:false,broadcastAllowed:false};
}
module.exports={prepare,reconcile};