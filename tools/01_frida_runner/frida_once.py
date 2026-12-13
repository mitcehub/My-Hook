# -*- coding: utf-8 -*-
"""一次性 attach 执行器：attach->load->等待N秒->detach退出（收完立即返回）
用法: py frida_once.py <script.js> <wait_sec> [all|main|sandbox] <outfile>
"""
import sys, time, subprocess, frida

script_path = sys.argv[1] if len(sys.argv) > 1 else 'self_inject_heap_probe.js'
wait = int(sys.argv[2]) if len(sys.argv) > 2 else 8
proc_kw = sys.argv[3] if len(sys.argv) > 3 else 'all'
outfile = sys.argv[4] if len(sys.argv) > 4 else 'frida_once_out.txt'

_f = open(outfile, 'w', encoding='utf-8', buffering=1)
def P(*a):
    s = ' '.join(str(x) for x in a)
    _f.write(s + '\n'); _f.flush()

def adb(args, timeout=10):
    try: return subprocess.run(['adb'] + args, capture_output=True, timeout=timeout)
    except Exception: return None
adb(['forward', '--remove-all']); adb(['forward', 'tcp:27042', 'tcp:27042'])

d = frida.get_usb_device(timeout=5)
P('[once] device', d.name)
procs = d.enumerate_processes()
cands = [p for p in procs if 'ugc.aweme' in p.name or p.name == '抖音']
P('[once] candidates', [(p.name, p.pid) for p in cands])

targets = []
for p in cands:
    is_sandbox = (p.name == '抖音') or ('sandboxed' in p.name)
    is_main = ('ugc.aweme' in p.name) and (':' not in p.name) and (p.name != '抖音')
    if proc_kw == 'all': targets.append(p)
    elif proc_kw == 'sandbox' and is_sandbox: targets.append(p)
    elif proc_kw == 'main' and is_main: targets.append(p)
if not targets:
    P('[once] no target'); sys.exit(1)

def make_handler(pname):
    def h(m, data):
        t = m['type']
        if t == 'error':
            P('[' + pname + '] ERROR ' + str(m.get('description', m))); return
        payload = m.get('payload') if t in ('log','send') else str(m)
        P('[' + pname + '] ' + str(payload))
    return h

code = open(script_path, encoding='utf-8').read()
sessions = []
for p in targets:
    try:
        s = d.attach(p.pid)
        sc = s.create_script(code)
        sc.on('message', make_handler(p.name))
        sc.load()
        sessions.append((s, sc))
        P('[once] attached', p.name, p.pid)
    except Exception as e:
        P('[once] fail', p.name, str(e)[:100])

time.sleep(wait)
for s, sc in sessions:
    try: s.detach()
    except Exception: pass
P('[once] DONE')
_f.close()
