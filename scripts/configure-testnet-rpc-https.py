#!/usr/bin/env python3
"""Publish an existing read-only testnet RPC through a restricted reverse SSH tunnel.
Only intended for TPA Chain HTTPS web host; no changes to validator services or other vhosts.
Run as root with an explicit tunnel public key and the sender IP. Dry-run is default.
"""
import argparse, base64, ipaddress, json, os, pathlib, pwd, re, shutil, socket, subprocess, tempfile, time, urllib.request
P=pathlib.Path
USER='tpa-rpc-tunnel'
PORT=33218
BASE='/rpc/testnet/'
ROOT=P('/opt/tpa-chain-stage/release-v4/www')
SSH=P('/etc/ssh/sshd_config')
LIM=P('/etc/nginx/conf.d/tpa-testnet-rpc-limits.conf')
SNIP=P('/etc/nginx/snippets/tpa-testnet-rpc-https.conf')
MARK='# TPA TESTNET RPC REVERSE TUNNEL'
VHOST_MARK='# TPA TESTNET RPC HTTPS'
LIMITS="""# TPA Chain testnet RPC only
limit_req_zone $binary_remote_addr zone=tpa_testnet_rpc_ip:10m rate=3r/s;
limit_conn_zone $binary_remote_addr zone=tpa_testnet_rpc_conn:10m;
"""
LOCATION="""# TPA Chain dedicated TESTNET read-only gateway; no signing or broadcast.
location ^~ /rpc/testnet/ {
    if ($request_method != GET) { return 405; }
    limit_req zone=tpa_testnet_rpc_ip burst=6 nodelay;
    limit_req_status 429;
    limit_conn tpa_testnet_rpc_conn 4;
    limit_conn_status 429;
    client_max_body_size 1k;
    proxy_pass_request_body off;
    proxy_set_header Content-Length "";
    proxy_set_header Cookie "";
    proxy_set_header Authorization "";
    proxy_set_header X-Forwarded-For "";
    proxy_set_header X-Real-IP "";
    proxy_set_header Host 127.0.0.1;
    proxy_set_header Connection "";
    proxy_http_version 1.1;
    proxy_connect_timeout 2s;
    proxy_read_timeout 7s;
    proxy_send_timeout 3s;
    proxy_buffering on;
    proxy_pass http://127.0.0.1:33218/;
}
"""
def check(ok,msg):
    if not ok: raise RuntimeError(msg)
def run(*args):
    return subprocess.run(args,check=True,text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE).stdout
def atomic(p,s,mode=None):
    p=P(p); old=p.stat() if p.exists() else None
    fd,t=tempfile.mkstemp(prefix='.'+p.name+'.',dir=p.parent)
    try:
        with os.fdopen(fd,'w',encoding='utf8',newline='\n') as f: f.write(s); f.flush(); os.fsync(f.fileno())
        os.chmod(t,mode if mode is not None else (old.st_mode&0o777 if old else 0o644))
        if old: os.chown(t,old.st_uid,old.st_gid)
        os.replace(t,p)
    finally:
        if os.path.exists(t): os.unlink(t)
def request(route,local=True):
    url=('http://127.0.0.1:'+str(PORT) if local else 'https://tpachain.com/rpc/testnet')+route
    with urllib.request.urlopen(url,timeout=6) as r:
        check(r.status==200,'Unexpected response status')
        data=json.loads(r.read(8*1024*1024+1))
    return data
def health():
    j=request('/status')['result']; check(j['node_info']['network']=='tpa-testnet-1','Wrong chain')
    check(j['sync_info']['catching_up'] is False and int(j['validator_info']['voting_power'])==0,'Not synchronized/read-only full node')
    return j['sync_info']['latest_block_height']
def source_vhost():
    dump=run('nginx','-T')
    sections=re.split(r'^# configuration file (.+?):\s*$',dump,flags=re.M)
    files=[P(sections[i]).resolve() for i in range(1,len(sections),2)]
    target=P("/etc/nginx/sites-enabled/tpachain.com").resolve(strict=True)
    candidates=[]
    # Inspect only configured files; ignore comments and quoted braces. Match the configured TPA Chain site file and exact TLS apex host.
    tok=re.compile(r'#.*?$|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|[{}]|\bserver\s*(?=\{)',re.M)
    for f in dict.fromkeys(files):
        if not f.is_file() or f.suffix in ('.pem','.key'): continue
        text=f.read_text(encoding='utf8')
        depth=0; server_start=None; next_server=False
        for m in tok.finditer(text):
            v=m.group()
            if v.startswith('#') or v.startswith('"') or v.startswith("'"): continue
            if v.startswith('server'): next_server=True; continue
            if v=='{':
                if next_server: server_start=(m.end(),depth)
                depth+=1; next_server=False
            elif v=='}':
                depth-=1
                if server_start and depth==server_start[1]:
                    start,_=server_start; block=text[start:m.start()]
                    plain=re.sub(r'(?m)#.*$','',block)
                    if f == target and re.search(r'\bserver_name\s+tpachain\.com\s*;',plain) and re.search(r'\blisten\s+[^;]*\b443\b[^;]*;',plain):
                        candidates.append((f,text,start,block))
                    server_start=None
    check(len(candidates)==1,'Expected exactly one configured TLS apex vhost from tpachain.com, found '+str(len(candidates)))
    return candidates[0]
def settings(user,ip):
    return dict(line.split(' ',1) for line in run('/usr/sbin/sshd','-T','-C',f'user={user},host=rpc-node,addr={ip}').splitlines() if ' ' in line)
def authorize(ip,key,backup):
    backup.mkdir(mode=0o700,parents=True,exist_ok=False)
    run('/usr/sbin/sshd','-t')
    before=settings('root',ip)
    old=SSH.read_text()
    check(MARK not in old,'Existing tunnel match block; do not overwrite')
    try: pwd.getpwnam(USER); raise RuntimeError('Existing account: refusing overwrite')
    except KeyError: pass
    check(not P('/var/lib/'+USER).exists(),'Existing tunnel home')
    check(not socket_busy(),'Forwarding port already in use')
    shutil.copy2(SSH,backup/'sshd_config')
    run('useradd','--system','--create-home','--home-dir','/var/lib/'+USER,'--shell','/usr/sbin/nologin',USER)
    u=pwd.getpwnam(USER)
    home=P(u.pw_dir); sshdir=home/'.ssh'; sshdir.mkdir(mode=0o700)
    os.chown(sshdir,u.pw_uid,u.pw_gid)
    ak=sshdir/'authorized_keys'
    atomic(ak,f'from="{ip}",restrict,port-forwarding,permitlisten="127.0.0.1:{PORT}",command="/usr/sbin/nologin" {key}\n',0o600)
    os.chown(ak,u.pw_uid,u.pw_gid)
    block=f"""
{MARK}
Match User {USER}
    AuthenticationMethods publickey
    PasswordAuthentication no
    KbdInteractiveAuthentication no
    AllowTcpForwarding remote
    PermitOpen none
    PermitListen 127.0.0.1:{PORT}
    GatewayPorts no
    AllowAgentForwarding no
    X11Forwarding no
    PermitTTY no
    PermitTunnel no
    MaxSessions 0
"""
    try:
        atomic(SSH,old.rstrip()+'\n'+block)
        run('/usr/sbin/sshd','-t')
        check(settings('root',ip)==before,'Root SSH configuration changed unexpectedly')
        eff=settings(USER,ip)
        for k,v in {'authenticationmethods':'publickey','passwordauthentication':'no','kbdinteractiveauthentication':'no','allowtcpforwarding':'remote','permitopen':'none','permitlisten':f'127.0.0.1:{PORT}','gatewayports':'no','maxsessions':'0','permittty':'no'}.items():
            check(eff.get(k)==v,'Unexpected tunnel sshd policy: '+k)
        run('systemctl','reload','ssh')
    except Exception:
        atomic(SSH,old)
        run('/usr/sbin/sshd','-t')
        try: run('systemctl','reload','ssh')
        except Exception: pass
        # Only the new dedicated identity/home created by this invocation.
        run('userdel','-r',USER)
        raise
    print('Restricted SSH receiver installed (no shell, only loopback remote forwarding).',flush=True)
def socket_busy():
    with socket.socket() as s:
        return s.connect_ex(('127.0.0.1',PORT))==0
def publish(backup):
    f,old,at,body=source_vhost()
    if VHOST_MARK in body:
        check(LIM.read_text()==LIMITS and SNIP.read_text()==LOCATION,'Existing RPC configuration mismatch')
        print('HTTPS route already configured.',flush=True);return
    check(BASE not in body,'Existing RPC path; refusing overwrite')
    check(not LIM.exists() and not SNIP.exists(),'Existing RPC config files')
    check(SNIP.parent.is_dir() and LIM.parent.is_dir(),'Unexpected nginx layout')
    shutil.copy2(f,backup/'nginx-vhost')
    (backup/'nginx-vhost-path').write_text(str(f)+'\n')
    try:
        atomic(LIM,LIMITS,0o644);atomic(SNIP,LOCATION,0o644)
        atomic(f,old[:at]+'\n    '+VHOST_MARK+'\n    include '+str(SNIP)+';\n'+old[at:])
        run('nginx','-t')
        loaded=run('nginx','-T')
        check(str(LIM) in loaded and str(SNIP) in loaded,'RPC limits or location configuration not included')
        run('systemctl','reload','nginx')
        # Nginx reload is asynchronous; allow new TLS workers to accept connections.
        # No state-changing action attempted. Verify the actual HTTPS route, not only loopback.
        deadline=time.monotonic()+30
        time.sleep(2)
        while True:
            try:
                j=request('/status',local=False)['result']
                check(j['node_info']['network']=='tpa-testnet-1' and j['sync_info']['catching_up'] is False and int(j['validator_info']['voting_power'])==0,'Public route verification failed')
                break
            except Exception as e:
                if time.monotonic()>deadline:
                    try:
                        local=run('curl','-sS','--max-time','6','--resolve','tpachain.com:443:127.0.0.1','-o','/dev/null','-w','%{http_code}','https://tpachain.com/rpc/testnet/status')
                    except Exception: local='unavailable'
                    raise RuntimeError('HTTPS route not verified after reload; last error: '+str(e)+'; direct local TLS response: '+local) from e
                print('Waiting for HTTPS workers: '+str(e),flush=True)
                time.sleep(2)
    except Exception:
        atomic(f,old)
        for p in [LIM,SNIP]:
            if p.exists():p.unlink()
        run('nginx','-t');run('systemctl','reload','nginx')
        raise
    print('HTTPS RPC route published and verified: https://tpachain.com/rpc/testnet/status',flush=True)

def update_site(backup):
    """Update the four progress pages and testnet metadata only after HTTPS succeeds."""
    # Read from the actual endpoint and authenticate chain identity before claiming availability.
    j=request('/status',local=False)['result']
    check(j['node_info']['network']=='tpa-testnet-1' and j['sync_info']['catching_up'] is False and int(j['validator_info']['voting_power'])==0,'Cannot claim public RPC: live verification failed')
    names=['index.html','launch/index.html','network/index.html','developers/index.html','chain-metadata.json']
    original={n:(ROOT/n).read_text(encoding='utf8') for n in names}
    address='https://tpachain.com/rpc/testnet/status'
    md=json.loads(original['chain-metadata.json'])
    if md.get('protocol',{}).get('testnet',{}).get('publicRpc')=='https://tpachain.com/rpc/testnet/':
        print('Public progress metadata already updated.',flush=True);return
    def replace(s,a,b):
        check(s.count(a)==1,'Unexpected public progress text: '+a)
        return s.replace(a,b,1)
    out={}
    for n in names[:2]:
        s=original[n]
        s=replace(s,'Synchronized / local gateway live','Operational / public HTTPS')
        s=replace(s,'Public dedicated endpoint not routed.','Dedicated read-only RPC is public over HTTPS: <a href="/rpc/testnet/status">live RPC status</a>.')
        out[n]=s
    out['network/index.html']=replace(original['network/index.html'],'Public routing remains disabled.','Dedicated read-only RPC is accessible via rate-limited HTTPS: <a href="/rpc/testnet/status">live RPC status</a>.')
    out['developers/index.html']=replace(original['developers/index.html'],'Read-only, rate-limited endpoints. Raw RPC, gRPC, public P2P, broadcasting and signing are not exposed.','Read-only, rate-limited endpoints. Dedicated CometBFT RPC over HTTPS: <a href="/rpc/testnet/status">GET /rpc/testnet/status</a>; selected REST reads are available under /rpc/testnet/rest/. Raw ports, gRPC, public P2P, broadcasting and signing remain disabled.')
    check(md['project']=='TPA Chain' and md['protocol']['mainnetLive'] is False and md['protocol']['testnet']['chainId']=='tpa-testnet-1','Unexpected metadata')
    testnet=md['protocol']['testnet']
    testnet['publicRpc']='https://tpachain.com/rpc/testnet/'
    testnet['publicRpcStatusUrl']=address
    testnet['scope']='Hosted testnet; restricted HTTPS read-only API and dedicated RPC/selected REST reads; mainnet, raw node ports, gRPC and P2P not public'
    testnet['lastVerifiedAtUtc']=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
    md['status']['dedicatedTestnetRpc']='synchronized; public HTTPS read-only gateway verified'
    md['progress']['dedicatedNonVotingRpc']='synchronized; public HTTPS read-only gateway verified; raw ports and broadcast disabled'
    md['progress']['publicTestnetRpc']=testnet['publicRpc']
    out['chain-metadata.json']=json.dumps(md,indent=2,ensure_ascii=False)+'\n'
    folder=backup/'site-progress'
    folder.mkdir(mode=0o700)
    for n in names:
        dest=folder/n;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/n,dest)
    changed=[]
    try:
        for n,s in out.items(): atomic(ROOT/n,s);changed.append(n)
        for n in names[:4]:
            url='https://tpachain.com/'+('' if n=='index.html' else n.removesuffix('index.html'))
            with urllib.request.urlopen(url,timeout=10) as r:
                check(b'/rpc/testnet/status' in r.read(2*1024*1024),'Public site link verification failed: '+n)
        with urllib.request.urlopen('https://tpachain.com/chain-metadata.json',timeout=10) as r:
            check(json.load(r)['protocol']['testnet']['publicRpc']==testnet['publicRpc'],'Public metadata verification failed')
    except Exception:
        for n in changed: atomic(ROOT/n,original[n])
        raise
    print('Public roadmap, Network, Developers and chain metadata updated.',flush=True)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--source-ip',required=True);p.add_argument('--pubkey',required=True);p.add_argument('--ready-token',required=True);p.add_argument('--apply',action='store_true')
    args=p.parse_args();ip=str(ipaddress.IPv4Address(args.source_ip))
    key=args.pubkey.strip()
    check(re.fullmatch(r'ssh-ed25519 [A-Za-z0-9+/=]{68} tpa-testnet-rpc-tunnel',key) is not None,'Expected dedicated public Ed25519 key')
    blob=base64.b64decode(key.split()[1],validate=True);check(len(blob)==51 and blob[4:15]==b'ssh-ed25519','Invalid key')
    check(os.geteuid()==0,'Run in authorized root console')
    check(ROOT.is_dir() and 'TPA Chain' in (ROOT/'index.html').read_text(),'Wrong web root')
    f,_,_,_=source_vhost();print('TLS vhost: '+str(f),flush=True)
    check(P('/etc/ssh/sshd_config').is_file() and shutil.which('nginx') and shutil.which('systemctl'),'Required tools missing')
    if not args.apply:print('Dry run, no changes made.');return
    backup=P('/opt/tpa-chain-stage/rpc-https-backups')/time.strftime('%Y%m%d-%H%M%S',time.gmtime())
    if MARK in SSH.read_text():
        u=pwd.getpwnam(USER)
        expected=f'from="{ip}",restrict,port-forwarding,permitlisten="127.0.0.1:{PORT}",command="/usr/sbin/nologin" {key}\n'
        check((P(u.pw_dir)/'.ssh/authorized_keys').read_text()==expected,'Existing key differs')
        backup.mkdir(mode=0o700,parents=True,exist_ok=False)
    else: authorize(ip,key,backup)
    # The exact sender was blocked after earlier pre-authorization attempts.
    # Remove only its SSH-jail ban, if present, and only after the restricted key is installed.
    if shutil.which('fail2ban-client'):
        try: jail=run('fail2ban-client','status','sshd')
        except subprocess.CalledProcessError: jail=''
        for line in jail.splitlines():
            if 'Banned IP list:' in line and ip in line.split('Banned IP list:',1)[1].split():
                run('fail2ban-client','set','sshd','unbanip',ip)
                print('Cleared prior SSH jail ban for the authorized sender only.',flush=True)
                break
    check(re.fullmatch(r'[a-f0-9]{32}',args.ready_token) is not None,'Invalid readiness token')
    marker=ROOT/('rpc-stage-ready-'+args.ready_token+'.json')
    check(not marker.exists(),'Readiness marker already exists')
    atomic(marker,json.dumps({'ready':True,'token':args.ready_token})+'\n',0o644)
    print('Receiver authorized. Waiting for the sender tunnel; existing website stays unchanged until healthy.',flush=True)
    try:
        deadline=time.monotonic()+110
        while True:
            try: height=health();break
            except Exception:
                if time.monotonic()>deadline:raise RuntimeError('Tunnel not healthy; HTTPS configuration not changed. Retry after sender is online.')
                time.sleep(5)
    finally:
        if marker.exists(): marker.unlink()
    print('Dedicated testnet full node height '+str(height),flush=True)
    publish(backup)
    update_site(backup)
    print('Backup: '+str(backup))
if __name__=='__main__':main()
