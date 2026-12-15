# -*- coding: utf-8 -*-
"""attach 到指定抖音进程（含子进程），注入脚本，收集输出
用法: py frida_attach.py <script.js> [seconds] [proc_keyword]
  proc_keyword = sandboxed | main | all
"""
import sys, time, subprocess, frida

script_path = sys.argv[1] if len(sys.argv) > 1 else 'force_arm_v300.js'
seconds = int(sys.argv[2]) if len(sys.argv) > 2 else 40
proc_kw = sys.argv[3] if len(sys.argv) > 3 else 'sandboxed'

def adb(args, timeout=10):
    try:
        return subprocess.run(['adb'] + args, capture_output=True, timeout=timeout)
    except Exception:
        return None

adb(['forward', '--remove-all'])
adb(['forward', 'tcp:27042', 'tcp:27042'])
d = frida.get_usb_device(timeout=5)
print('[attach] device:', d.name)

procs = d.enumerate_processes()
cands = []
for p in procs:
    if 'ugc.aweme' in p.name or p.name == '抖音':
        cands.append(p)
print('[attach] candidates:', [(p.name, p.pid) for p in cands])

targets = []
for p in cands:
    # Frida 中进程名映射：沙箱进程显示为"抖音"，主进程显示为完整包名
    is_sandbox = (p.name == '抖音') or ('sandboxed' in p.name)
    is_main = ('ugc.aweme' in p.name) and (':' not in p.name) and (p.name != '抖音')
    if proc_kw == 'all':
        targets.append(p)
    elif proc_kw == 'sandboxed' and is_sandbox:
        targets.append(p)
    elif proc_kw == 'main' and is_main:
        targets.append(p)
if not targets:
    print('[attach] no target for keyword', proc_kw)
    sys.exit(1)

sessions = []
msgs = []
def on_message(m, p):
    t = m['type']
    tag = m.get('payload') if t == 'log' else str(m.get('payload')) if t == 'send' else str(m)
    msgs.append('[' + p.name + '] ' + str(tag))

code = open(script_path, encoding='utf-8').read()
for p in targets:
    try:
        s = d.attach(p.pid)
        sc = s.create_script(code)
        sc.on('message', lambda m, p=p: on_message(m, p))
        sc.load()
        sessions.append((s, sc))
        print('[attach] attached', p.name, p.pid)
    except Exception as e:
        print('[attach] fail', p.name, str(e)[:80])

time.sleep(seconds)
for s, sc in sessions:
    try: s.detach()
    except Exception: pass
print('=== MESSAGES (%d) ===' % len(msgs))
for m in msgs[:500]:
    print(m)
