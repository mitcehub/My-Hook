# Hook 实现原理

> 本文是整套逆向研究的技术核心：记录了"如何 hook 到抖音发布请求、如何改写 body、如何验证服务端结算结果"。
> 全部基于 Frida + Java 层反射，不依赖重打包 / Xposed root 环境。

---

## 一、总体架构

```
Frida attach 抖音进程
   └─ hook 网络请求构造入口 (Request.$init / Retrofit 动态代理)
        └─ 识别发布接口 /aweme/v1/create/aweme/
             ├─ 读取原始 body (TypedOutput.writeTo → ByteArrayOutputStream)
             ├─ setField 改写字段 / dropFields 删除字段
             ├─ 反射替换 Request.body + okhttp3.RequestBody
             └─ 放行 → 服务端按改写后的 body 结算
   └─ hook Aweme.getAwemeType() 验证服务端结算值
```

## 二、关键 hook 锚点选择（踩坑结论）

| 锚点 | 可用性 | 说明 |
|---|---|---|
| `com.bytedance.retrofit2.client.Request.$init` | ✅ **最终采用** | 后置 attach 也能命中，实测抓到 631 条请求。发布请求在此构造 |
| `Retrofit.create` + `Proxy.newProxyInstance` 动态代理 | ⚠️ 仅 APK(Xposed) 方案 | 后置 attach 拿不到启动期已创建的 Retrofit 代理，故 Frida 后置方案放弃此路 |
| `Gson.fromJson` / ResponseBody | ❌ 不可靠 | 作品列表 / 详情常走缓存，抓不到新请求，不作准 |
| `Aweme.getAwemeType()` / `setAwemeType()` | ✅ 验证专用 | 直接读作品对象实际字段值，是唯一可信的服务端结算验证方式 |

**核心教训**：后置 attach 场景下，必须选"每次请求都会重新构造"的类作锚点（`Request.$init`），而不是"启动时创建一次"的对象（Retrofit 代理）。

## 三、Body 替换机制（inject_forward12.js 核心）

### 3.1 识别发布请求
```js
var url = String(this.getUrl());
if (url.indexOf('create/aweme') < 0) return r;  // 只处理发布接口
```

### 3.2 读取原始 body
抖音用 `com.bytedance.retrofit2.mime.TypedOutput` 承载请求体：
```js
var bos = BAOS.$new();
body.writeTo(bos);                                  // 序列化出原始 form 字符串
var bodyStr = JStr.$new(bos.toByteArray(), 'UTF-8').toString();
var origMime = String(body.mimeType());
```

### 3.3 字段改写（保留视频字段，只动转发特征字段）
```js
function setField(body, key, val) {
    var re = new RegExp('(^|&)' + key + '=[^&]*');
    if (re.test(body)) return body.replace(re, '$1' + key + '=' + val);
    return body + '&' + key + '=' + val;
}
function dropFields(body, keys) { /* 删除日常标记字段 */ }
```

### 3.4 反射替换（关键——同时替换两个字段）
```js
// 1) 替换 Retrofit 的 TypedOutput body
var bodyField = R.class.getDeclaredField('body');
bodyField.setAccessible(true);
bodyField.set(this, new ReplacementTO());   // 自定义 TypedOutput.writeTo 输出改写后的 body

// 2) 替换 okhttp3 层的 RequestBody（否则发送的还是旧 body）
var rbField = R.class.getDeclaredField('requestBody');
var newRB = RequestBody.create(MediaType.parse(mime), bytesArr);
rbField.set(this, newRB);
```
**坑**：只替换一处不生效——抖音请求体在 Retrofit 的 `TypedOutput` 和 okhttp 的 `RequestBody` 里各有一份，必须同时替换。

### 3.5 自定义 TypedOutput（Frida registerClass）
```js
var ReplacementTO = Java.registerClass({
    name: 'com.wb.inject.ReplacementTypedOutput12',
    implements: [Java.use('com.bytedance.retrofit2.mime.TypedOutput')],
    methods: {
        fileName: function(){ return null; },
        length: function(){ return PAYLOAD.len; },
        md5Stub: function(){ return null; },
        mimeType: function(){ return PAYLOAD.mime; },
        writeTo: function(os){ os.write(JStr.$new(PAYLOAD.body).getBytes('UTF-8')); }
    }
});
```

## 四、Frida 执行器（frida_live.py）

难点：**抖音有两个进程**（主进程 + `sandboxed_process0`），脚本必须同时 attach。
```python
cands = [p for p in procs if 'ugc.aweme' in p.name or p.name == '抖音']
for p in targets:
    s = d.attach(p.pid)
    sc = s.create_script(code)   # 同一份 JS 注入所有进程
    sc.on('message', handler)
    sc.load()
```
用法：`python frida_live.py <script.js> <seconds> [all|main|sandbox] <outfile>`

## 五、双开关安全设计（GO / BLOCK）

所有注入脚本内置两个开关：
```js
var GO = true;       // 是否注入改写
var BLOCK = false;   // true=预检阻断(不真发)；false=放行
```
- **预检版** `*_preflight.js`：`BLOCK=true`，命中即抛异常阻断请求 → 零发布风险验证字段命中。
- **真发版**：`BLOCK=false`，改写后放行。
- 交付默认均为 `GO=false` 安全态。

## 六、验证方法

1. **字段命中验证**：脚本内 `VERIFY` 用 `getBody().writeTo()` 重读改写后的 body，检查关键字段字符串（`aweme_type=12` / `is_share_post=1` 等）。
2. **服务端结算验证**：`probe_aweme_object2.js` hook `Aweme.set/getAwemeType()`，记录 `aid + awemeType` 配对 → 确认作品实际结算为 12。
3. **对象hook 优于网络hook**：作品详情/列表走缓存时 Gson hook 抓不到，对象字段是唯一可信来源。

## 七、发布参数入口的更优锚点（后续发现）

- `X.0HTf.LIZ(LinkedHashMap)`：发布参数 Map 构造/提交入口，实测 4 方法命中（LIZ/LIZIZ/LIZJ/LIZLLL），可在参数层直接读写。
- `PublishModel.$init`：正常构造捕获 20 字段。
- `CreationDataOld (X.0HJx).LJIIIIZZ`：V300 篡改的真实落点（story/aigc/scene/text/charge 字段载体）。
- 进程内反射实证：`VideoPublishEditModel` 324 字段可见、无参可实例化——改参数不依赖真实发布动作。

## 八、环境时序（重要坑）

- root frida-server 常驻时，抖音冷启动会反调试 SIGSEGV 崩溃。**正确时序**：先确认抖音在跑 → 再 `su -c` 起 frida-server → attach。
- Appium instrumentation 会冲掉 Frida hook；hook 发布期间必须用纯 adb 操作 UI，不要混用 Appium。
- Frida 改脚本后必须重启 hook 会话（旧代码已 load 进内存）。Windows 残留进程用 `taskkill /PID /F`。
- Python frida 环境：`/c/Users/Ming/AppData/Local/Programs/Python/Python312/python.exe`
