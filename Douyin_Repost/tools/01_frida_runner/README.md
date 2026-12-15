# Frida 执行器
`frida_live.py` 为主执行器：实时落盘、同时 attach 主进程与 sandboxed 进程。
用法：`python frida_live.py <script.js> <seconds> [all|main|sandbox] <outfile>`
其余 frida_*.py 为 attach/spawn/once 等变体。
