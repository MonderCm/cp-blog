# CP Blog 报名状态检测扩展

这个本地扩展使用浏览器当前登录态读取 Codeforces、AtCoder、牛客比赛页面，只向 `http://127.0.0.1:3000` / `http://localhost:3000` 返回：

- 比赛 ID
- `registered` / `unregistered` / `unknown`
- 检测时间和简短失败原因

扩展不会读取、保存或上传 Cookie，也不会执行报名、退赛或提交表单。

## 安装

1. 在 Chrome 打开 `chrome://extensions`，或在 Edge 打开 `edge://extensions`。
2. 开启“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择本目录：`D:\cp-blog\tools\contest-registration-extension`。
5. 分别在同一浏览器中登录需要检测的 Codeforces、AtCoder、牛客账号。
6. 打开 CP Blog 的比赛日程，点击“确认报名状态”。

## 状态原则

只有页面提供明确证据时才返回“已报名”或“未报名”。未登录、页面超时、平台风控、报名已关闭但无法确认账号、页面结构不认识时，一律返回“无法确认”。

Codeforces 赛前报名页可能触发 Cloudflare；这种情况下扩展不会绕过防护，也不会猜测结果。
