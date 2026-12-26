#!/usr/bin/env python3
"""Local read-only monitor; state and alert transitions written to journal."""
import datetime,json,os,pathlib,shutil,sys,urllib.request
CHAIN='tpa-testnet-1'; STATE=pathlib.Path('/var/lib/tpa-rpc-ops/health.json')
def get(port,path):
    with urllib.request.urlopen(f'http://127.0.0.1:{port}/{path}',timeout=4) as r:
        b=r.read(2**20);return json.loads(b)['result']
def main():
    now=datetime.datetime.now(datetime.timezone.utc); report={'utc':now.isoformat(),'chain_id':CHAIN,'nodes':{},'alerts':[],'public_mainnet_live':False}
    for role,port,power in [('validator1',26657,100000),('validator2',27657,1000),('rpc',28657,0)]:
        try:
            r=get(port,'status');s=r['sync_info'];t=datetime.datetime.fromisoformat(s['latest_block_time'].replace('Z','+00:00'))
            h=int(s['latest_block_height']);ok=r['node_info']['network']==CHAIN and s['catching_up'] is False and h>0 and -30<(now-t).total_seconds()<120 and int(r['validator_info']['voting_power'])==power
            report['nodes'][role]={'height':h,'fresh':ok,'catching_up':s['catching_up'],'power':int(r['validator_info']['voting_power'])}
            if not ok:report['alerts'].append(role+'_not_ready')
        except Exception:report['nodes'][role]={'fresh':False};report['alerts'].append(role+'_unreachable')
    if all(report['nodes'][k]['fresh'] for k in ['validator1','validator2','rpc']):
        try:
            h=min(v['height'] for v in report['nodes'].values())-1
            hashes=[get(p,f'block?height={h}')['block_id']['hash'] for p in [26657,27657,28657]]
            report['matching_block']=len(set(hashes))==1
            if not report['matching_block']:report['alerts'].append('block_hash_disagreement')
        except Exception:report['alerts'].append('block_agreement_unavailable')
    mem=int(next(x.split()[1] for x in open('/proc/meminfo') if x.startswith('MemAvailable:')))//1024
    disk=shutil.disk_usage('/').free//2**30;report['resources']={'available_ram_mib':mem,'free_disk_gib':disk}
    if mem<1024:report['alerts'].append('low_ram')
    if disk<15:report['alerts'].append('low_disk')
    prior={}
    try:prior=json.loads(STATE.read_text())
    except (OSError,ValueError):pass
    report['healthy']=not report['alerts']
    if report['alerts']!=prior.get('alerts'):print('TPA_ALERT_TRANSITION '+json.dumps({'alerts':report['alerts'],'utc':report['utc']}),flush=True)
    temp=STATE.with_suffix('.tmp');temp.write_text(json.dumps(report,indent=2)+'\n');os.replace(temp,STATE)
    print('TPA_MONITOR '+json.dumps(report,separators=(',',':')),flush=True)
if __name__=='__main__':main()
