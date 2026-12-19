import { DurableObject } from 'cloudflare:workers'
import { Readable } from 'node:stream'
import { createTokenPayHandler } from '../tokenpay-service.cjs'

const publicCookie = '__Host-askex_wallet'
const innerCookie = 'askex_wallet'
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const pagePaths = new Map([['/', '/desktop'], ['/desktop', '/desktop'], ['/mobile', '/mobile']])
const credentialsPath = '/api/tokenpay/'

function cookieValue(headers, name) {
  return headers.get('Cookie')?.split(';').map(value => value.trim())
    .find(value => value.startsWith(name + '='))?.slice(name.length + 1)
}

function randomId() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
}

async function cookieKey(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

async function verifiedSession(headers, key) {
  const cookie = cookieValue(headers, publicCookie)
  const match = cookie?.match(/^([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/)
  if (!match) return null
  const [, id, signature] = match
  return await crypto.subtle.verify('HMAC', key, Buffer.from(signature, 'base64url'), encoder.encode(id)) ? id : null
}

function emptySession(url, env) {
  if (url.pathname === credentialsPath + 'status') {
    return Response.json({ connected: false, models: [], appUrl: env.TOKENDANCE_APP_URL || url.origin },
      { headers: { 'Cache-Control': 'no-store' } })
  }
  return Response.json({ error: '请先连接 TokenPay 钱包。', action: 'reauthorize_api_key' }, { status: 401 })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'GET' && pagePaths.has(url.pathname)) {
      const page = await env.ASSETS.fetch(new URL(pagePaths.get(url.pathname), url))
      const headers = new Headers(page.headers)
      headers.set('Cache-Control', 'no-store')
      headers.set('X-Frame-Options', 'DENY')
      headers.set('Referrer-Policy', 'no-referrer')
      return new Response(page.body, { status: page.status, headers })
    }
    if (!url.pathname.startsWith(credentialsPath)) return new Response('Not found', { status: 404 })
    if (env.TOKENDANCE_APP_URL && url.origin !== env.TOKENDANCE_APP_URL) {
      return new Response('Not found', { status: 404 })
    }
    if (!env.ASKEX_SESSION_SECRET) {
      return Response.json({ error: '钱包服务正在配置。' }, { status: 503 })
    }

    const key = await cookieKey(env.ASKEX_SESSION_SECRET)
    const sessionId = await verifiedSession(request.headers, key)
    const isStart = request.method === 'POST' && url.pathname === credentialsPath + 'start'
    if (!sessionId && !isStart) return emptySession(url, env)
    const id = sessionId || randomId()
    const headers = new Headers(request.headers)
    headers.set('Cookie', innerCookie + '=' + id)
    headers.set('X-AskEx-Session', id)
    const response = await env.WALLET.getByName(id).fetch(new Request(request, { headers }))
    const inner = response.headers.get('Set-Cookie')
    if (!inner) return response

    const outputHeaders = new Headers(response.headers)
    if (inner.includes('Max-Age=0')) {
      outputHeaders.set('Set-Cookie', publicCookie + '=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0')
    } else {
      const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(id))
      outputHeaders.set('Set-Cookie', publicCookie + '=' + id + '.' + Buffer.from(signature).toString('base64url') +
        '; Path=/; Secure; HttpOnly; SameSite=Lax')
    }
    return new Response(response.body, { status: response.status, headers: outputHeaders })
  }
}

export class Wallet extends DurableObject {
  constructor(state, env) {
    super(state, env)
    this.wallets = new Map()
    this.queue = Promise.resolve()
    state.blockConcurrencyWhile(async () => {
      this.key = await this.storageKey(env.ASKEX_SESSION_SECRET)
      const saved = await state.storage.get('wallet')
      if (!saved) return
      const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: saved.iv }, this.key, saved.data)
      const { id, wallet } = JSON.parse(decoder.decode(bytes))
      wallet.recoveries = new Map(wallet.recoveries)
      for (const recovery of wallet.recoveries.values()) {
        if (recovery.order?.status === 'retrying') {
          recovery.order.status = 'paid'
          recovery.order.result = { status: 502, body: { error: '充值已到账，上一条回复的执行结果暂时无法确认。' } }
        }
      }
      this.wallets.set(id, wallet)
    })
  }

  async storageKey(secret) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode('askex-wallet-storage:' + secret))
    return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt'])
  }

  async persist(id) {
    const wallet = this.wallets.get(id)
    if (!wallet) {
      await this.ctx.storage.deleteAll()
      return
    }
    const data = JSON.stringify({ id, wallet }, (key, value) => {
      if (['checking', 'starting', 'exchange'].includes(key)) return undefined
      return value instanceof Map ? [...value.entries()] : value
    })
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, encoder.encode(data))
    await this.ctx.storage.put('wallet', { iv, data: encrypted })
    await this.ctx.storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000)
  }

  async alarm() {
    this.wallets.clear()
    await this.ctx.storage.deleteAll()
  }

  fetch(request) {
    const next = this.queue.then(() => this.handle(request))
    this.queue = next.catch(() => {})
    return next
  }

  async handle(request) {
    const url = new URL(request.url)
    const id = request.headers.get('X-AskEx-Session')
    const handler = createTokenPayHandler({
      origin: url.origin,
      appUrl: this.env.TOKENDANCE_APP_URL || url.origin,
      sessions: this.wallets,
      sessionIdForStart: id,
      secure: true,
      durable: true,
      persist: () => this.persist(id)
    })
    const req = request.body ? Readable.fromWeb(request.body) : Readable.from([])
    req.url = url.pathname + url.search
    req.method = request.method
    req.headers = Object.fromEntries(request.headers)
    const headers = new Headers()
    let status = 200
    let body = null
    const res = {
      headersSent: false,
      setHeader: (key, value) => headers.set(key, value),
      writeHead: (code, values = {}) => {
        status = code
        res.headersSent = true
        for (const [key, value] of Object.entries(values)) headers.set(key, value)
      },
      end: value => { body = value ?? null }
    }
    await handler(req, res)
    return new Response(body, { status, headers })
  }
}
