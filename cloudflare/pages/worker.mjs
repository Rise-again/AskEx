const publicOrigin = 'https://askex.pages.dev'
const pages = new Map([['/', '/desktop'], ['/desktop', '/desktop'], ['/mobile', '/mobile']])

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.origin !== publicOrigin) return new Response('Not found', { status: 404 })
    if (url.pathname.startsWith('/api/tokenpay/')) return env.ASKEX_BACKEND.fetch(request)
    const page = pages.get(url.pathname)
    if (!page || !['GET', 'HEAD'].includes(request.method)) return new Response('Not found', { status: 404 })
    const response = await env.ASSETS.fetch(new Request(new URL(page, url), request))
    const headers = new Headers(response.headers)
    headers.set('Cache-Control', 'no-store')
    headers.set('X-Frame-Options', 'DENY')
    headers.set('Referrer-Policy', 'no-referrer')
    return new Response(response.body, { status: response.status, headers })
  }
}
