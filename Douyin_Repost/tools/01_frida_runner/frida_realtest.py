# -*- coding: utf-8 -*-
"""
真号发布参数抓取执行器：
- attach 抖音所有相关进程，加载 X.0HTf 抓取脚本
- 收到 HTF_HIT 信号 -> 立即切飞行模式断网（第二道保险；脚本内 BLOCK=true 已先抛异常阻断）
- 全部 message 实时落盘
用法: py frida_realtest.py <script.js> <wait_sec> <outfile>
"""
import sys, time, subprocess, frida

script_path = sys.argv[1] if len(sys.argv) > 1 else 'self_realtest_capture.js'
wait = int(sys.argv[2]) if len(sys.argv) > 2 else 180
outfile = sys.argv[3] if len(sys.argv) > 3 else 'realtest_out.txt'

_f = open(outfile, 'w', encoding='utf-8', buffering=1)
def P(*a):
    s = ' '.join(str(x) for x in a)
    _f.write(s + '\n'); _f.flush()

def adb(args, timeout=10):
    try:
        r = subprocess.run(['adb'] + args, capture_output=True, timeout=timeout)
        return r.stdout.decode('utf-8', 'replace').strip()
    except Exception as e:
        return 'ERR ' + str(e)

def airplane_on():
    P('[NET] >>> TURNING AIRPLANE MODE ON (断网阻断上传) <<<')
    P('[NET] settings=' + adb(['shell', 'settings', 'put', 'global', 'airplane_mode_on', '1']))
    P('[NET] broadcast=' + adb(['shell', 'am', 'broadcast', '-a', 'android.intent.action.AIRPLANE_MODE', '--ez', 'state', 'true']))
    P('[NET] verify airplane_mode_on=' + adb(['shell', 'settings', 'get', 'global', 'airplane_mode_on']))

blocked = [False]

adb(['forward', '--remove-all'])
adb(['forward', 'tcp:27042', 'tcp:27042'])

d = frida.get_usb_device(timeout=8)
P('[rt] device', d.name)
procs = d.enumerate_processes()
cands = [p for p in procs if 'ugc.aweme' in p.name or p.name == '抖音']
P('[rt] candidates', [(p.name, p.pid) for p in cands])

targets = cands  # 主+沙箱都挂，避免命中在沙箱进程
if not targets:
    P('[rt] no target'); sys.exit(1)

def make_handler(pname):
    def h(m, data):
        t = m['type']
        if t == 'error':
            P('[' + pname + '] ERROR ' + str(m.get('description', m))); return
        if t in ('send', 'log'):
            payload = m.get('payload')
            if isinstance(payload, dict):
                kind = payload.get('type', '?')
                tag = payload.get('tag', '')
                if kind == 'HTF_HIT':
                    P('[' + pname + '] *** HTF_HIT ' + tag + ' ***')
                    if not blocked[0]:
                        blocked[0] = True
                        airplane_on()
                elif kind == 'HTF_DUMP':
                    P('[' + pname + '] === HTF_DUMP ' + tag + ' ===')
                    P(payload.get('text', ''))
                    P('[' + pname + '] === END DUMP ===')
                elif kind == 'PM_DUMP':
                    P('[' + pname + '] --- PM_DUMP ' + tag + ' ---')
                    P(payload.get('text', ''))
                elif kind == 'READY':
                    P('[' + pname + '] READY block=' + str(payload.get('block')) + ' inject=' + str(payload.get('inject')))
                else:
                    P('[' + pname + '] ' + kind + ' ' + tag + ' ' + str(payload.get('msg', '')))
            else:
                P('[' + pname + '] ' + str(payload))
        else:
            P('[' + pname + '] ' + str(m))
    return h

code = open(script_path, encoding='utf-8').read()
sessions = []
for p in targets:
    try:
        s = d.attach(p.pid)
        sc = s.create_script(code)
        sc.on('message', make_handler(p.name))
        sc.load()
        sessions.append((s, sc, p.name))
        P('[rt] attached', p.name, p.pid)
    except Exception as e:
        P('[rt] fail', p.name, str(e)[:150])

P('[rt] HOOK INSTALLED, waiting ' + str(wait) + 's. blocked[0]=' + str(blocked[0]))
t0 = time.time()
while time.time() - t0 < wait:
    time.sleep(1)

P('[rt] === FINAL: blocked=' + str(blocked[0]) + ' airplane=' + adb(['shell', 'settings', 'get', 'global', 'airplane_mode_on']))
for s, sc, nm in sessions:
    try: s.detach()
    except Exception: pass
P('[rt] DONE')
_f.close()
