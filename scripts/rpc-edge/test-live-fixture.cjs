'use strict';
// Disposable real binary integration; isolated random ports and new fixture keys only.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net'),assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {createGateway}=require('./rpc-readonly-gateway.cjs');
const exe=process.env.TPA_CHAIN_BINARY||path.resolve(__dirname,'../../../bin/tpachaind.exe'),chain='tpa-testnet-9999';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tpa-rpc-fixture-'));
let child,edge;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function port(){const s=net.createServer();await new Promise((r,j)=>{s.once('error',j);s.listen(0,'127.0.0.1',r)});const p=s.address().port;await new Promise(r=>s.close(r));return p;}
function cli(args){const r=spawnSync(exe,[...args,'--home',temp],{encoding:'utf8',windowsHide:true,timeout:30000,maxBuffer:4*1024*1024});if(r.status!==0)throw Error('Fixture CLI failure: '+args.slice(0,2).join(' '));return r.stdout.trim();}
function update(file,section,key,value){
 const s=fs.readFileSync(file,'utf8'), pat=section?new RegExp('(^\\['+section+'\\]\\r?\\n)([\\s\\S]*?)(?=^\\[|$)','m'):null;
 const lines=s.split(/\r?\n/);let current='',n=0;
 for(let i=0;i<lines.length;i++){const m=lines[i].match(/^\[([^\]]+)\]$/);if(m){current=m[1];continue;}if(current===section&&new RegExp('^'+key+'\\s*=').test(lines[i])){lines[i]=key+' = '+value;n++;}}
 assert.equal(n,1,section+'.'+key);fs.writeFileSync(file,lines.join('\n'));
}
(async()=>{
 const ports=new Set();while(ports.size<4)ports.add(await port());const [rpc,p2p,proxy,api]=ports;
 cli(['init','rpc-fixture','--chain-id',chain,'--default-denom','utpa']);
 cli(['keys','add','fixture','--keyring-backend','test','--output','json']);
 const addr=cli(['keys','show','fixture','-a','--keyring-backend','test']);assert.match(addr,/^tpa1/);
 cli(['genesis','add-genesis-account',addr,'1000000000000utpa']);
 cli(['genesis','gentx','fixture','100000000000utpa','--chain-id',chain,'--keyring-backend','test','--ip','127.0.0.1','--p2p-port',String(p2p)]);
 cli(['genesis','collect-gentxs']);cli(['genesis','validate']);
 const c=path.join(temp,'config','config.toml'),a=path.join(temp,'config','app.toml');
 for(const [sec,k,v] of [['','proxy_app','"tcp://127.0.0.1:'+proxy+'"'],['rpc','laddr','"tcp://127.0.0.1:'+rpc+'"'],['rpc','unsafe','false'],['rpc','pprof_laddr','""'],['p2p','laddr','"tcp://127.0.0.1:'+p2p+'"'],['p2p','pex','false'],['p2p','seeds','""'],['consensus','timeout_commit','"1s"']]) update(c,sec,k,v);
 for(const [sec,k,v] of [['','minimum-gas-prices','"0.025utpa"'],['api','enable','false'],['grpc','enable','false']])update(a,sec,k,v);
 child=spawn(exe,['start','--home',temp],{stdio:'ignore',windowsHide:true});
 child.on('error',()=>{});
 let st;
 for(let i=0;i<45;i++){if(child.exitCode!==null)throw Error('Fixture node exited');try{const r=await fetch('http://127.0.0.1:'+rpc+'/status',{signal:AbortSignal.timeout(1000)});st=(await r.json()).result;if(st?.node_info?.network===chain&&Number(st.sync_info.latest_block_height)>=2&&!st.sync_info.catching_up)break;}catch{}await delay(1000);}
 assert(st?.node_info?.network===chain&&Number(st.sync_info.latest_block_height)>=2,'Fixture live consensus');
 edge=createGateway({upstream:'http://127.0.0.1:'+rpc,chain});
 await new Promise((r,j)=>{edge.once('error',j);edge.listen(0,'127.0.0.1',r)});
 const base='http://127.0.0.1:'+edge.address().port;
 for(const route of ['/status','/health','/block?height=1','/block_results?height=1','/commit?height=1','/validators?height=1&per_page=10','/genesis','/abci_info','/consensus_params?height=1']){
  const res=await fetch(base+route);assert.equal(res.status,200,route);const j=await res.json();assert(j.result,route);
 }
 assert.equal((await fetch(base+'/broadcast_tx_sync?tx=00')).status,404);
 assert.equal((await fetch(base+'/status',{method:'POST',body:'{}'})).status,405);
 console.log('PASS actual pinned tpachaind disposable testnet: '+chain+', height '+st.sync_info.latest_block_height+', nine real CometBFT RPC reads, two rejected write paths.');
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{
 if(edge)await new Promise(r=>edge.close(r));
 if(child&&child.exitCode===null&&child.signalCode===null){child.kill();for(let i=0;i<25&&child.exitCode===null&&child.signalCode===null;i++)await delay(200); }
 if(!child||child.exitCode!==null||child.signalCode!==null)fs.rmSync(temp,{recursive:true,force:true,maxRetries:3,retryDelay:250});
 else{console.error('Fixture process not yet stopped; cleanup needs operator');process.exitCode=1;}
});
