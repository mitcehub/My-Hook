# -*- coding: utf-8 -*-
"""Frida 脚本执行器：自动恢复 adb/frida 连接，attach 抖音，运行脚本，收集输出
用法: python frida_run.py <script.js> [seconds] [trigger]
  trigger = swipe | tap | none
"""
import sys, time, subprocess, frida

script_path = sys.argv[1] if len(sys.argv) > 1 else 'hook_net_plain.js'
seconds = int(sys.argv[2]) if len(sys.argv) > 2 else 12
trigger = sys.argv[3] if len(sys.argv) > 3 else 'swipe'

def run_adb(args, timeout=10):
    try:
        return subprocess.run(['adb'] + args, capture_output=True, timeout=timeout)
    except Exception:
        return None

def ensure_connection():
    """最多重试 3 次恢复 adb + frida 连接"""
    for attempt in range(3):
        try:
            d = frida.get_usb_device(timeout=3)
            return d
        except Exception as e:
            print('[recovery] frida connect failed, fixing adb... (%s)' % str(e)[:80])
            run_adb(['kill-server'])
            run_adb(['start-server'])
            run_adb(['forward', '--remove-all'])
            run_adb(['forward', 'tcp:27042', 'tcp:27042'])
            time.sleep(1)
    raise RuntimeError('cannot recover frida connection')

d = ensure_connection()
procs = [p for p in d.enumerate_processes() if p.name == '抖音']
if not procs:
    print('[info] 抖音未运行，启动...')
    run_adb(['shell', 'monkey', '-p', 'com.ss.android.ugc.aweme',
             '-c', 'android.intent.category.LAUNCHER', '1'])
    time.sleep(8)
    procs = [p for p in d.enumerate_processes() if p.name == '抖音']

pid = procs[0].pid
print('[info] attaching pid=%d' % pid)
session = d.attach(pid)
code = open(script_path, encoding='utf-8').read()
script = session.create_script(code)
msgs = []

def on_message(m, p):
    if m['type'] == 'log':
        msgs.append(m.get('payload', ''))
    elif m['type'] == 'send':
        msgs.append('[SEND] ' + str(m.get('payload')))
    else:
        msgs.append('[' + m['type'] + '] ' + str(m))

script.on('message', on_message)
script.load()

# 触发网络活动
if trigger == 'swipe':
    for _ in range(3):
        run_adb(['shell', 'input', 'swipe', '540', '1600', '540', '400', '200'])
        time.sleep(0.5)
elif trigger == 'tap':
    run_adb(['shell', 'input', 'tap', '540', '1200'])

time.sleep(seconds)
session.detach()
print('=== MESSAGES (%d) ===' % len(msgs))
for m in msgs[:400]:
    print(m)
