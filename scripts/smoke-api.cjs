'use strict';
const assert=require('node:assert/strict');
const base='https://tpachain.com/api/testnet/';
const address='tpa1dl8wk6kdtpmsxeq8l8rt5stpueh8dh8u03l477';
const hash='726DCE1F302DBDAD5E5ED25B13E432EFE1BA24F33D33F1A7A96D3C09378DED8A';
async function get(path){const r=await fetch(base+path,{signal:AbortSignal.timeout(20000)});const j=await r.json();assert.ok(r.ok&&j.ok,JSON.stringify(j));return j.data}
(async()=>{
 const s=await get('status');assert.equal(s.chainId,'tpa-testnet-1');assert.ok(Number(s.height)>=381);assert.ok(s.freshRpcCount>=1);assert.ok(s.commitVerification.signerCount>=1);
 const tx=await get('tx?hash='+hash);assert.equal(tx.code,0);assert.ok(tx.transfers.some(t=>t.to===address&&t.amount==='123456utpa'));assert.equal(tx.fee,'5000utpa');
 const block=await get('block?height='+tx.height);assert.ok(block.txHashes.includes(hash));
 const account=await get('account?address='+address);assert.equal(account.address,address);
 const history=await get('history?address='+address);assert.ok(history.transactions.some(t=>t.hash===hash));
 const staking=await get('staking');assert.ok(staking.validators.length>=2);
 const d=await get('delegations?address=tpa1zr0szrq3g8q3hq3wxla20prtnnhesvmxn22p68');assert.ok(Array.isArray(d.delegations));
 console.log('PASS: seven public testnet read endpoints; height',s.height);
})().catch(e=>{console.error(e.message);process.exitCode=1});
