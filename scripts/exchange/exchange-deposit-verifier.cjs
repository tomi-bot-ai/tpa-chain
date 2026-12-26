'use strict';
// Integration reference: verification only; no custody, signing, broadcast or ledger credit.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const dep=(name)=>{try{return require(name)}catch(e){return require(path.resolve(__dirname,'../../../wallet/node_modules',name))}};
const {TxRaw,TxBody}=dep('cosmjs-types/cosmos/tx/v1beta1/tx.js'),{MsgSend}=dep('cosmjs-types/cosmos/bank/v1beta1/tx.js'),{fromBech32}=dep('@cosmjs/encoding');
const MAX=32*1024*1024;
function hash(x){return crypto.createHash('sha256').update(x).digest('hex').toUpperCase()}
function hex(x){assert.match(x,/^[A-Fa-f0-9]{64}$/);return x.toUpperCase()}
function number(x){assert.ok((typeof x==='string'&&/^(0|[1-9]\d{0,15})$/.test(x))||(typeof x==='number'&&Number.isSafeInteger(x)&&x>=0));const n=Number(x);assert.ok(Number.isSafeInteger(n)&&n>=0);return n}
function amount(x){assert.match(x,/^[1-9]\d{0,29}$/);return BigInt(x).toString()}
function address(x){assert.equal(typeof x,'string');const a=fromBech32(x,90);assert.equal(a.prefix,'tpa');assert.equal(a.data.length,20);return x}
function b64(x){assert.equal(typeof x,'string');assert.ok(x.length>0&&x.length<=MAX&&/^[A-Za-z0-9+/]*={0,2}$/.test(x));const b=Buffer.from(x,'base64');assert.equal(b.toString('base64'),x);return b}
function input(cfg,expected){
 assert.match(cfg.chainId,/^tpa-(?:mainnet|testnet|local)-[1-9]\d*$/);assert.equal(typeof cfg.allowLoopback,'boolean');
 assert.ok(Number.isInteger(cfg.confirmations)&&cfg.confirmations>=2&&cfg.confirmations<=100);
 assert.ok(cfg.checkpoint&&number(cfg.checkpoint.height)>=1);hex(cfg.checkpoint.blockHash);
 assert.ok(Array.isArray(cfg.rpcs)&&cfg.rpcs.length>=2&&cfg.rpcs.length<=5);
 const parsed=cfg.rpcs.map(s=>{const u=new URL(s);assert.ok(!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/');assert.ok(u.protocol==='https:'||(cfg.allowLoopback&&cfg.chainId!=='tpa-mainnet-1'&&u.protocol==='http:'&&u.hostname==='127.0.0.1'));return u});
 assert.equal(new Set(parsed.map(x=>x.origin)).size,parsed.length,'RPC endpoints must be distinct');
 if(!cfg.allowLoopback||cfg.chainId==='tpa-mainnet-1')assert.equal(new Set(parsed.map(x=>x.hostname)).size,parsed.length,'Distinct RPC hostnames required; operator independence must be checked separately');
 hex(expected.hash);address(expected.to);amount(expected.amountUtp);assert.equal(typeof expected.memo,'string');assert.ok(Buffer.byteLength(expected.memo,'utf8')<=256);
 return parsed.map(x=>x.origin);
}
function message(raw,expected){
 assert.equal(hash(raw),hex(expected.hash),'Exact signed bytes digest mismatch');
 const tx=TxRaw.decode(raw);assert.ok(tx.signatures.length>0,'Signature bytes absent');
 const body=TxBody.decode(tx.bodyBytes);assert.equal(body.memo,expected.memo,'Memo mismatch');assert.equal(body.messages.length,1,'Only one transfer supported');
 const m=body.messages[0];assert.equal(m.typeUrl,'/cosmos.bank.v1beta1.MsgSend','Not a native transfer');
 const z=MsgSend.decode(m.value);address(z.fromAddress);assert.equal(address(z.toAddress),expected.to,'Recipient mismatch');assert.equal(z.amount.length,1);assert.equal(z.amount[0].denom,'utpa','Denomination mismatch');assert.equal(amount(z.amount[0].amount),amount(expected.amountUtp),'Amount mismatch');
 return {sender:z.fromAddress,recipient:z.toAddress,amountUtp:z.amount[0].amount,memo:body.memo,denom:'utpa'};
}
async function httpRpc(origin,route){
 const r=await fetch(origin+'/'+route,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
 assert.ok(r.ok,'RPC HTTP '+r.status);const reader=r.body.getReader(),chunks=[];let bytes=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;assert.ok(bytes<=MAX,'RPC response exceeded bound');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 const j=JSON.parse(Buffer.concat(chunks).toString('utf8'));assert.ok(j.result&&!j.error,'RPC error or missing result');return j.result;
}
async function verify(cfg,expected,rpc=httpRpc){
 const origins=input(cfg,expected),txhash=hex(expected.hash),checkpoint=number(cfg.checkpoint.height);
 const nodes=await Promise.all(origins.map(async origin=>{
   const [status,tx,anchor]=await Promise.all([rpc(origin,'status'),rpc(origin,'tx?hash=0x'+txhash+'&prove=false'),rpc(origin,'block?height='+checkpoint)]);
   assert.equal(status.node_info.network,cfg.chainId,'Network mismatch');assert.equal(status.sync_info.catching_up,false,'RPC catching up');
   assert.equal(anchor.block.header.chain_id,cfg.chainId);assert.equal(number(anchor.block.header.height),checkpoint);assert.equal(hex(anchor.block_id.hash),hex(cfg.checkpoint.blockHash),'Trusted checkpoint mismatch');
   assert.equal(hex(tx.hash),txhash);assert.equal(number(tx.tx_result.code),0,'Transaction failed');
   const h=number(tx.height),idx=number(tx.index),latest=number(status.sync_info.latest_block_height);
   assert.ok(h>=checkpoint&&latest>=h+cfg.confirmations,'Insufficient confirmations or transaction predates trusted checkpoint');
   const [b,br,c]=await Promise.all([rpc(origin,'block?height='+h),rpc(origin,'block_results?height='+h),rpc(origin,'commit?height='+h)]);
   assert.equal(b.block.header.chain_id,cfg.chainId);assert.equal(number(b.block.header.height),h);assert.equal(number(br.height),h);
   const blockHash=hex(b.block_id.hash);assert.equal(c.canonical,true,'Non-canonical commit');
   assert.equal(c.signed_header.header.chain_id,cfg.chainId);assert.equal(number(c.signed_header.header.height),h);
   assert.equal(number(c.signed_header.commit.height),h);assert.equal(hex(c.signed_header.commit.block_id.hash),blockHash,'Commit block mismatch');
   assert.ok(Array.isArray(c.signed_header.commit.signatures)&&c.signed_header.commit.signatures.length>0,'Commit signatures absent');
   assert.ok(Array.isArray(b.block.data.txs)&&idx<b.block.data.txs.length);assert.ok(Array.isArray(br.txs_results)&&idx<br.txs_results.length);
   assert.equal(number(br.txs_results[idx].code),0,'Block result failed');
   const raw=b64(tx.tx);assert.ok(raw.equals(b64(b.block.data.txs[idx])),'Inclusion bytes mismatch');
   const m=message(raw,expected);
   assert.equal(typeof b.block.header.app_hash,'string','No application hash');assert.ok(b.block.header.app_hash.length>0);
   return {origin,latest,height:h,index:idx,blockHash,appHash:b.block.header.app_hash,transactionHash:txhash,msg:m};
 }));
 const n=nodes[0];assert.ok(nodes.every(x=>x.height===n.height&&x.index===n.index&&x.blockHash===n.blockHash&&x.appHash===n.appHash&&JSON.stringify(x.msg)===JSON.stringify(n.msg)),'Independent RPC evidence disagrees');
 return {status:'VERIFIED_CANDIDATE',creditEligible:false,chainId:cfg.chainId,txHash:txhash,height:n.height,msgIndex:0,transactionIndex:n.index,blockHash:n.blockHash,appHash:n.appHash,...n.msg,minimumObservedConfirmations:Math.min(...nodes.map(x=>x.latest-x.height)),rpcCount:nodes.length,ledgerIdempotencyKey:cfg.chainId+':'+txhash+':0',scope:'Read-only verification; RPC trust/checkpoint and canonical commit agreement are not an independently verified light client or authorization to credit. Custodian must verify validator signatures, operational independence, finality policy, and durable accounting before accepting funds.'}
}
module.exports={verify,message,hash};
if(require.main===module)(async()=>{
 assert.equal(process.argv.length,4,'Usage: node exchange-deposit-verifier.cjs trusted-rpc-config.json expected-deposit.json');
 const cfg=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')),expected=JSON.parse(fs.readFileSync(process.argv[3],'utf8').replace(/^\uFEFF/,''));
 console.log(JSON.stringify(await verify(cfg,expected),null,2))
})().catch(e=>{console.error('HOLD: '+e.message);process.exitCode=1});
