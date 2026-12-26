#!/usr/bin/env python3
"""Loopback-only TPA testnet read gateway; no transaction execution."""
import datetime, http.client, http.server, json, re, threading, time, urllib.parse
CHAIN='tpa-testnet-1'
RPC={'status':{},'health':{},'abci_info':{},'genesis':{},'block':{'height':'height'},'block_results':{'height':'height'},'commit':{'height':'height'},'consensus_params':{'height':'height'},'validators':{'height':'height','page':'page','per_page':'page'},'tx':{'hash':'hash','prove':'bool'}}
MAX=8*1024*1024
def upstream(port,path):
    c=http.client.HTTPConnection('127.0.0.1',port,timeout=4)
    try:
        c.request('GET',path,headers={'Accept':'application/json','Accept-Encoding':'identity','Connection':'close'})
        r=c.getresponse()
        if r.status!=200: raise ValueError('upstream refused')
        b=r.read(MAX+1)
        if len(b)>MAX: raise ValueError('response too large')
        data=json.loads(b)
        if not isinstance(data,dict) or data.get('error'): raise ValueError('upstream error')
        return data
    finally:c.close()
def status():
    j=upstream(28657,'/status'); r=j['result'];s=r['sync_info'];h=int(s['latest_block_height'])
    t=datetime.datetime.fromisoformat(s['latest_block_time'].replace('Z','+00:00'))
    age=(datetime.datetime.now(datetime.timezone.utc)-t).total_seconds()
    if r['node_info']['network']!=CHAIN or s['catching_up'] is not False or h<=0 or not -30<=age<=120 or int(r['validator_info']['voting_power'])!=0:raise ValueError('dedicated node not ready')
    return j,h
def route(url,height):
    if len(url)>512 or not url.startswith('/') or url.startswith('//'):raise ValueError('bad path')
    u=urllib.parse.urlsplit(url)
    if u.fragment or u.netloc or u.scheme:raise ValueError('bad path')
    if u.path.startswith('/rest/'):
        p=u.path[5:]
        if u.query or not (p in ('/cosmos/base/tendermint/v1beta1/node_info','/cosmos/staking/v1beta1/validators') or re.fullmatch('/cosmos/bank/v1beta1/balances/tpa1[a-z0-9]{38}',p)):raise LookupError('REST route not exposed')
        return 28317,p
    n=u.path[1:]
    if n not in RPC:raise LookupError('RPC route not exposed')
    pairs=urllib.parse.parse_qsl(u.query,keep_blank_values=True,strict_parsing=True,max_num_fields=3) if u.query else []
    out={}
    for k,v in pairs:
        t=RPC[n].get(k)
        if k in out or t is None:raise ValueError('unsupported parameter')
        if t in ('height','page') and (not re.fullmatch('[1-9][0-9]{0,15}',v) or int(v)>(height if t=='height' else 100)):raise ValueError('range')
        if t=='hash':
            if not re.fullmatch('(?:0x)?[a-fA-F0-9]{64}',v):raise ValueError('invalid hash')
            v='0x'+v.removeprefix('0x').upper()
        if t=='bool' and v not in ('true','false'):raise ValueError('invalid boolean')
        out[k]=v
    if n=='tx' and 'hash' not in out:raise ValueError('hash required')
    return 28657,'/'+n+('?' + urllib.parse.urlencode(out) if out else '')
class Server(http.server.ThreadingHTTPServer):
    daemon_threads=True;request_queue_size=24;allow_reuse_address=True
    gate=threading.BoundedSemaphore(12)
    def get_request(self):
        s,a=super().get_request();s.settimeout(5);return s,a
    def process_request(self,r,a):
        if not self.gate.acquire(False):
            r.close();return
        try:super().process_request(r,a)
        except Exception:self.gate.release();raise
    def process_request_thread(self,r,a):
        try:super().process_request_thread(r,a)
        finally:self.gate.release()
class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.0'
    rate_lock=threading.Lock(); tokens=12.0;last=time.monotonic()
    def log_message(self,*a):pass
    def reply(self,code,data):
        b=json.dumps(data,separators=(',',':')).encode(); self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('X-TPA-Chain-ID',CHAIN);self.end_headers();self.wfile.write(b)
    def do_GET(self):
        with self.rate_lock:
            cls=type(self);n=time.monotonic();cls.tokens=min(12,cls.tokens+(n-cls.last)*5);cls.last=n
            if cls.tokens<1: self.reply(429,{'error':'rate limit'});return
            cls.tokens-=1
        try:
            port,p=route(self.path,10**15)
        except LookupError:self.reply(404,{'error':'route unavailable'});return
        except ValueError:self.reply(400,{'error':'invalid query'});return
        try:
            st,h=status()
            try:port,p=route(self.path,h)
            except ValueError:self.reply(400,{'error':'invalid query'});return
            j=st if p=='/status' else upstream(port,p)
            if port==28657 and ('result' not in j or (p=='/genesis' and j['result']['genesis']['chain_id']!=CHAIN)):raise ValueError('chain mismatch')
            self.reply(200,j)
        except (OSError,ValueError,KeyError,TypeError):self.reply(503,{'error':'node syncing, stale or unavailable'})
    def deny(self):self.reply(405,{'error':'read-only GET interface'})
    do_POST=do_PUT=do_DELETE=do_PATCH=do_OPTIONS=do_HEAD=deny
if __name__=='__main__':Server(('127.0.0.1',3218),Handler).serve_forever()
