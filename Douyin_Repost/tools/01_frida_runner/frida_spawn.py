# -*- coding: utf-8 -*-
"""spawn 抖音，在模块 bootstrap 前注入 hook 脚本，收集输出
用法: py frida_spawn.py <script.js> [seconds]
"""
import sys, time, subprocess, frida

script_path = sys.argv[1] if len(sys.argv) > 1 else 'force_arm_v300.js'
seconds = int(sys.argv[2]) if len(sys.argv) > 2 else 25
PKG = 'com.ss.android.ugc.aweme'

def adb(args, timeout=10):
    try:
        return subprocess.run(['adb'] + args, capture_output=True, timeout=timeout)
    except Exception:
        return None

# 确保连接
adb(['forward', '--remove-all'])
adb(['forward', 'tcp:27042', 'tcp:27042'])
d = frida.get_usb_device(timeout=5)
print('[spawn] device:', d.name)

# 强制停止
adb(['shell', 'am', 'force-stop', PKG])
time.sleep(1)

# spawn (抖音启动慢，spawn 内部等待可能超时；超时后回退到冷启动竞速)
try:
    pid = d.spawn([PKG])
    print('[spawn] pid=', pid)
except Exception as e:
    print('[spawn] spawn timeout, fallback to cold-start race:', str(e)[:80])
    adb(['shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1'])
    # 竞速：轮询进程出现后立即 attach
    pid = None
    for _ in range(40):
        time.sleep(0.15)
        for p in d.enumerate_processes():
            if p.name == '抖音':
                pid = p.pid
                break
        if pid:
            break
    if not pid:
        print('[spawn] cannot get pid, abort')
        sys.exit(1)
    print('[spawn] raced pid=', pid)
session = d.attach(pid)
code = open(script_path, encoding='utf-8').read()
script = session.create_script(code)
msgs = []

def on_message(m, p):
    t = m['type']
    if t == 'log':
        msgs.append(m.get('payload', ''))
    elif t == 'send':
        msgs.append('[SEND] ' + str(m.get('payload')))
    else:
        msgs.append('[' + t + '] ' + str(m))

script.on('message', on_message)
script.load()
# 关键：resume 让进程继续启动
d.resume(pid)
print('[spawn] resumed, waiting %ds...' % seconds)

# 期间做一次轻触发（滑动），不发布
time.sleep(min(8, seconds))
for _ in range(2):
    adb(['shell', 'input', 'swipe', '540', '1600', '540', '700', '250'])
    time.sleep(0.5)
time.sleep(max(0, seconds - 9))

try:
    session.detach()
except Exception:
    pass
print('=== MESSAGES (%d) ===' % len(msgs))
for m in msgs[:500]:
    print(m)
