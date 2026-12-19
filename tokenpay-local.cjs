'use strict'

const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const { createTokenPayHandler } = require('./tokenpay-service.cjs')

const host = '127.0.0.1'
const port = Number(process.env.TOKENDANCE_LOCAL_PORT || 8787)
const origin = 'http://' + host + ':' + port
const appUrl = process.env.TOKENDANCE_APP_URL?.trim() || 'app://rise-again-askex'
const handleTokenPay = createTokenPayHandler({ origin, appUrl })
const pages = new Map([
  ['/', '问前任.html'],
  ['/desktop', '问前任.html'],
  ['/mobile', '问前任-手机端.html']
])

const server = http.createServer(async (req, res) => {
  if (req.headers.host !== host + ':' + port) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' })
    return res.end(JSON.stringify({ error: '仅限本机访问。' }))
  }
  if (req.method === 'GET' && pages.has(req.url)) {
    try {
      const page = await fs.readFile(path.join(__dirname, pages.get(req.url)))
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY'
      })
      return res.end(page)
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
      return res.end(JSON.stringify({ error: '本机服务暂时不可用。' }))
    }
  }
  return handleTokenPay(req, res)
})

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? '端口已占用，可设置 TOKENDANCE_LOCAL_PORT 后重试。' : '无法启动本机服务。')
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log('电脑版  ' + origin + '/desktop')
  console.log('手机端预览  ' + origin + '/mobile')
  console.log('请在页面内连接自己的 TokenPay 钱包。')
  console.log('TokenPay App URL  ' + appUrl)
})
