'use strict';
// TPA Chain public progress update. Static public files only; no services or keys.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const DATE='2026-12-26', repo='https://github.com/tomi-bot-ai/tpa-chain',branch=repo+'/blob/main/';
const entries=[
 ['Private devnet','Verified locally','Four-node native-transfer, signing and recovery rehearsal completed.','done'],
 ['Hosted testnet','Live','Two consensus validators on one VPS; public Explorer, Network and seven read-only HTTPS endpoints.','done'],
 ['Wallet & ecosystem','Verified on testnet','Wallet balances, transaction history, staking and native transfer verification; live Kraken spot quote estimates. No real swap execution.','done'],
 ['RPC & operations','Synchronized / local gateway live','Dedicated non-voting testnet full node synchronized; all three processes agreed on a finalized block. Loopback RPC/REST/gRPC, read gateway and 30-second monitoring active. Public dedicated endpoint not routed.','current'],
 ['Exchange integration','Pre-review ready','18 deposit verifier checks, 15 unsigned withdrawal rehearsal checks and an observed historical native testnet transfer. Technical package and GitHub documentation published; no real custody or listing.','done'],
 ['Production genesis & independent validators','In progress','100 million TPA allocation approved; production genesis, separate hosts, operator independence and voting-power distribution still require verification.','current'],
 ['Mainnet, independent audit & legal review','Pending','Independent security review, applicable legal review, redundant public production RPC, liquidity and exchange onboarding remain release gates.','pending']
];
const progress=(mode)=>'<div class="'+(mode==='road'?'road':'tpa-progress-list')+'">'+entries.map((e,i)=> mode==='road'?
 '<article><span class="step '+(e[3]==='done'?'done':e[3]==='current'?'current':'')+'">'+(e[3]==='done'?'&#10003;':String(i+1).padStart(2,'0'))+'</span><div><h3>'+e[0]+'</h3><p>'+e[2]+'</p></div><span class="state '+(e[3]==='current'?'current':'')+'">'+e[1]+'</span></article>':
 '<article><h3>'+e[0]+'</h3><p><strong>'+e[1]+'</strong> &mdash; '+e[2]+'</p></article>').join('')+'</div>';
const links='<p><a href="'+branch+'docs/listing-review-pack.md">Technical listing pre-review</a> &middot; <a href="'+branch+'docs/rpc-operations.md">RPC operations</a> &middot; <a href="'+branch+'evidence/live-integration-20261226.json">Live integration evidence</a> &middot; <a href="'+branch+'evidence/live-exchange-verification-20261226.json">Testnet transfer evidence</a></p>';
const stamp='<p class="chain-muted">Verified progress snapshot: <time datetime="'+DATE+'">26 December 2026</time>. Live block and validator figures elsewhere on the page update from the public testnet API. Mainnet is not launched.</p>';
function one(s,a,b){assert.equal(s.split(a).length,2,'Expected exactly one marker: '+a.slice(0,120));return s.replace(a,b)}
function section(s,id,newHtml){const start='<section class="wrap section" id="'+id+'">';const i=s.indexOf(start);assert.ok(i>=0&&s.indexOf(start,i+start.length)===-1,'section marker');const end=s.indexOf('</section>',i);assert.ok(end>i);return s.slice(0,i)+newHtml+s.slice(end+10)}
function mark(s){assert.equal(s.split('</head>').length,2);return one(s,'</head>','<link rel="stylesheet" href="/progress-20261226.css"></head>')}
function home(s){
 s=one(s,'PUBLIC INFORMATION PREVIEW','HOSTED TESTNET / DEVELOPMENT');
 s=one(s,'Public information preview. No public mainnet, deposit, wallet signing, token sale or live fiat settlement.','Hosted testnet is live. Mainnet, real TPA trading, wallet signing, live deposits, withdrawals and fiat settlement are not enabled.');
 s=one(s,'Multi-chain wallet interface, searchable directory, swap selection and self-custody workflow. Network activation pending.','Hosted testnet wallet with balance, history and staking reads, plus real spot price estimates. Transaction signing and swaps are not enabled.');
 s=one(s,'Native TPA payment verification is a separate local gateway workflow.','Native testnet transfer verification is available. Real fiat settlement remains disabled.');
 return mark(section(s,'roadmap','<section class="wrap section" id="roadmap"><div class="section-head"><div><div class="eyebrow">DEVELOPMENT PROGRESS</div><h2>From verified testnet<br>to mainnet readiness.</h2></div><p>Verified deployment milestones and outstanding release gates. No promised launch date or listing.</p></div>'+progress('road')+stamp+links+'</section>'));
}
function launch(s){
 const start=s.indexOf('<div class="eyebrow">PRIVATE DEVELOPMENT / LAUNCH LAB</div>'),end=s.indexOf('<p class="note">No personal information',start);
 assert.ok(start>=0&&end>start,'launch content markers');
 const replacement='<div class="eyebrow">TPA CHAIN / DEVELOPMENT PROGRESS</div><h1>Launch readiness.<br><em>Verified step by step.</em></h1><p class="lead">Hosted testnet is online. Track completed work, commissioning and remaining release gates.</p><section class="launch-panel gates"><h2>Development milestones</h2>'+progress('list')+stamp+links+'</section><div class="launch-grid"><section class="launch-panel"><span class="mini">OWNER-APPROVED / NOT ISSUED</span><h2>Genesis allocation</h2><p>100,000,000 TPA proposed: community 40%, founder 20%, treasury and development 20%, validator reserve 15%, liquidity 5%. Founder: 12-month cliff and 36-month linear vesting.</p><p>Production genesis and supply controls are not finalized. No circulating production supply or market price is claimed.</p></section><section class="launch-panel"><span class="mini">TESTNET ONLY</span><h2>No token offering</h2><p>No purchase, allocation, reservation, real deposit or withdrawal is available. Exchange technical pre-review materials are prepared; no applications or listings are confirmed.</p><a class="button outline" href="/network/">View live testnet</a></section></div>';
 return mark(s.slice(0,start)+replacement+s.slice(end));
}
function network(s){
 const marker='<section class="chain-panel"><h2>Network details</h2>';
 const panel='<section class="chain-panel chain-wide tpa-progress-panel"><h2>Infrastructure deployment progress</h2><div class="tpa-progress-list"><article><h3>Hosted consensus</h3><p>Two voting validators, one VPS. Independent operators and fault domains not verified.</p></article><article><h3>Dedicated read node</h3><p>Non-voting testnet full node deployed with local RPC, REST and gRPC. Synchronization completed; all three processes agreed on the same block, local read gateway returned HTTP 200 and monitoring reported healthy. Public routing remains disabled.</p></article><article><h3>Monitoring and protection</h3><p>30-second local monitoring, fail-closed read gateway, request limits and verified non-signing configuration backup. External notifications and volumetric DDoS protection remain pending.</p></article><article><h3>Additional validators</h3><p>Two further deployments planned; production genesis and independent validator quorum not yet active.</p></article></div>'+stamp+links+'</section>';
 return mark(one(s,marker,panel+marker));
}
function dev(s){
 const marker='<div class="chain-doclinks"><a class="chain-doclink" href="'+repo+'">';
 const a='<a class="chain-doclink" href="'+branch+'docs/rpc-operations.md">RPC operations<small>Dedicated non-voting testnet node, local read edge, monitoring and recovery</small></a><a class="chain-doclink" href="'+branch+'docs/listing-review-pack.md">Exchange technical pre-review<small>Asset profile, integration requirements and remaining release gates</small></a><a class="chain-doclink" href="'+branch+'docs/market-integration.md">Live market quote integration<small>Indicative spot estimates; execution disabled</small></a><a class="chain-doclink" href="'+branch+'evidence/live-exchange-verification-20261226.json">Testnet transaction verification<small>Actual historical native testnet transfer checked against two RPC processes on one host</small></a><a class="chain-doclink" href="'+branch+'evidence/withdrawal-rehearsal-20261226.json">Withdrawal rehearsal<small>15 unsigned test scenarios; no broadcast or custody</small></a>';
 return mark(one(s,marker,'<div class="chain-doclinks">'+a+'<a class="chain-doclink" href="'+repo+'">'));
}
const css='.tpa-progress-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0}.tpa-progress-list article{padding:15px 16px;border:1px solid rgba(140,185,220,.2);border-radius:12px;background:rgba(18,40,59,.35)}.tpa-progress-list h3{margin:0 0 5px;font-size:1rem}.tpa-progress-list p{margin:0;color:inherit;font-size:.92rem}.tpa-progress-list strong{color:#75dfff}.tpa-progress-panel a,#roadmap p a,.launch-panel p a{color:#75dfff;text-decoration:underline;text-underline-offset:3px}.tpa-progress-panel .chain-muted{margin-top:16px}@media(max-width:700px){.tpa-progress-list{grid-template-columns:1fr}#roadmap .road article .state{white-space:normal}}';
const args=process.argv.slice(2);
const get=(name)=>{const i=args.indexOf(name);return i<0?null:args[i+1]};
const root=path.resolve(get('--root')||'.');const doApply=args.includes('--apply');
const names=['index.html','launch/index.html','network/index.html','developers/index.html','chain-metadata.json'];
const input=new Map(names.map(n=>[n,fs.readFileSync(path.join(root,n),'utf8')]));
assert.ok(input.get('index.html').includes('Independent settlement infrastructure'),'wrong website');
const md=JSON.parse(input.get('chain-metadata.json'));
assert.equal(md.project,'TPA Chain');assert.equal(md.protocol.testnet.chainId,'tpa-testnet-1');assert.equal(md.protocol.mainnetLive,false);
const already=input.get('index.html').includes('/progress-20261226.css');
if(already){assert.ok(names.slice(0,4).every(n=>input.get(n).includes('/progress-20261226.css')));assert.equal(md.progress?.asOf,DATE);assert.ok(fs.existsSync(path.join(root,'progress-20261226.css')));console.log('Already applied; no changes made.');process.exit(0)}
const output=new Map([['index.html',home(input.get('index.html'))],['launch/index.html',launch(input.get('launch/index.html'))],['network/index.html',network(input.get('network/index.html'))],['developers/index.html',dev(input.get('developers/index.html'))]]);
md.progress={asOf:DATE,scope:'Hosted testnet; not mainnet',votingValidatorsLastVerified:2,sharedValidatorHost:true,dedicatedNonVotingRpc:'synchronized; local read gateway healthy at verification snapshot; dedicated public route not enabled',localMonitoringSeconds:30,externalAlertDelivery:false,withdrawalRehearsalChecks:15,depositVerifierChecks:18,liveMarketQuotes:'verified indicative Kraken spot estimates; no execution',productionGenesisFinal:false,listingPackage:'technical pre-review, no application or acceptance',evidence:branch+'docs/listing-review-pack.md'};
md.protocol.testnet.additionalValidatorDeployments='Two further deployments planned; independent hosting and operators not verified';
md.status.exchangePreReview='prepared';md.status.dedicatedTestnetRpc='synchronized and healthy locally; not publicly routed';md.status.localMonitoring='active at verification snapshot';md.asOf=DATE;
md.links.developmentProgress='https://tpachain.com/launch/';md.links.listingPreReview=branch+'docs/listing-review-pack.md';
output.set('chain-metadata.json',JSON.stringify(md,null,2)+'\n');output.set('progress-20261226.css',css+'\n');
for(const n of names.slice(0,4)){const html=output.get(n);assert.ok(html.includes('/progress-20261226.css'));assert.ok(html.includes('https://github.com/tomi-bot-ai/tpa-chain'));assert.ok(html.includes('</html>'));assert.ok(!html.includes('PRIVATE DEVELOPMENT / LAUNCH LAB'));}
console.log('Validated '+output.size+' static outputs for '+root);
if(!doApply){console.log('Dry run only.');process.exit(0)}
const bk=get('--backup');assert.ok(bk,'--backup required outside web root');const backup=path.resolve(bk);
assert.ok(backup!==root&&!backup.startsWith(root+path.sep),'Backup must be outside web root');
assert.ok(!fs.existsSync(backup),'Backup path already exists');assert.ok(!fs.existsSync(path.join(root,'progress-20261226.css')),'Unexpected existing progress CSS');
fs.mkdirSync(backup,{recursive:true,mode:0o700});
for(const n of names){const dest=path.join(backup,n);fs.mkdirSync(path.dirname(dest),{recursive:true,mode:0o700});fs.copyFileSync(path.join(root,n),dest);}
const changed=[];
function write(n,data){const target=path.join(root,n);const mode=fs.existsSync(target)?fs.statSync(target).mode&0o777:0o644;const tmp=target+'.tmp-'+process.pid;fs.writeFileSync(tmp,data,{flag:'wx',mode});try{fs.renameSync(tmp,target)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}}
try{
 for(const [n,data] of output){write(n,data);changed.push(n);assert.equal(fs.readFileSync(path.join(root,n),'utf8'),data);}
}catch(e){for(const n of changed.reverse()){if(input.has(n))write(n,input.get(n));else fs.unlinkSync(path.join(root,n));}throw e}
console.log('APPLIED '+changed.length+' static files; backup '+backup+'; services unchanged.');
