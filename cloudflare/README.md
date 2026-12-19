# AskEx 的 Cloudflare 部署

正式入口为 [电脑版](https://askex.pages.dev/desktop) 和 [手机端](https://askex.pages.dev/mobile)。Pages 项目名为 `askex`，正式分支为 `main`。

在项目根目录生成静态页面。需要更新钱包后端时，从项目根目录部署专用 Worker。

```powershell
node cloudflare/build.cjs
npx wrangler deploy --config cloudflare/wrangler.jsonc
```

页面发布在 `cloudflare/pages` 目录执行。Pages 通过服务绑定访问钱包后端，后端的 `workers.dev` 公开入口保持关闭。

```powershell
npx wrangler pages deploy public --project-name askex --branch main --profile askex-pages
```

首次部署时，在 Worker 的 Secrets 里设置 `ASKEX_SESSION_SECRET`。使用至少 32 字节的随机值。这个值用于签名浏览器会话和加密钱包会话数据。已部署的实例继续使用原有值即可。

TokenDance 后台已绑定 `https://askex.pages.dev`。Worker 的 `TOKENDANCE_APP_URL`、钱包授权和模型请求均使用这个地址。部署后可以用 [钱包状态接口](https://askex.pages.dev/api/tokenpay/status) 核对。

上传的静态资源只有两端页面。调解和阿澈的模拟同意流程沿用浏览器原有设置。钱包授权和充值状态在 Worker 的 Durable Object 中处理；会话在停止操作 24 小时后清理。
