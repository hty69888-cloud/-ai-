/**
 * 生产环境静态服务器（无第三方依赖）
 *
 * 用途：把 `npm run build` 产出的 dist 目录对外提供，替代 `vite preview`。
 *  - SPA 路由回退：找不到文件时返回 index.html（刷新 /user/home 不会 404）
 *  - /api、/files 反向代理到后端（默认 http://localhost:3000）
 *  - 静态资源带缓存头，index.html 不缓存
 *
 * 用法：
 *   npm run build
 *   node serve-dist.mjs            # 默认 4173 端口
 *   PORT=8080 API_TARGET=http://127.0.0.1:3000 node serve-dist.mjs
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(ROOT, 'dist')
const PORT = Number(process.env.PORT) || 4173
const API_TARGET = new URL(process.env.API_TARGET || 'http://localhost:3000')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
}

const PROXY_PREFIXES = ['/api', '/files']

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error(`[serve-dist] 找不到 ${DIST}/index.html，请先执行 npm run build`)
  process.exit(1)
}

/** 把请求转发给后端，后端没起来时返回 502 而不是让进程崩掉 */
function proxy(req, res) {
  const upstream = http.request(
    {
      hostname: API_TARGET.hostname,
      port: API_TARGET.port || 80,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: API_TARGET.host },
    },
    (upRes) => {
      res.writeHead(upRes.statusCode || 502, upRes.headers)
      upRes.pipe(res)
    }
  )
  upstream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
    }
    res.end(JSON.stringify({ code: 502, message: '后端服务未启动' }))
  })
  req.pipe(upstream)
}

function sendFile(res, filePath, stat) {
  const ext = path.extname(filePath).toLowerCase()
  const immutable = filePath.includes(`${path.sep}assets${path.sep}`)
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'content-length': stat.size,
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  fs.createReadStream(filePath).on('error', () => res.destroy()).pipe(res)
}

const server = http.createServer((req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0])

    if (PROXY_PREFIXES.some((p) => urlPath === p || urlPath.startsWith(`${p}/`))) {
      return proxy(req, res)
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' })
      return res.end('Method Not Allowed')
    }

    // 防目录穿越：解析后必须仍在 dist 内
    const target = path.join(DIST, path.normalize(urlPath))
    if (!target.startsWith(DIST)) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
      return res.end('Forbidden')
    }

    fs.stat(target, (err, stat) => {
      if (!err && stat.isFile()) return sendFile(res, target, stat)
      // SPA 回退
      fs.stat(path.join(DIST, 'index.html'), (e2, s2) => {
        if (e2) {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
          return res.end('Not Found')
        }
        sendFile(res, path.join(DIST, 'index.html'), s2)
      })
    })
  } catch {
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('Internal Server Error')
  }
})

// 穿透客户端或浏览器中途断开时不要炸进程
server.on('clientError', (_err, socket) => {
  try {
    socket.destroy()
  } catch {
    /* ignore */
  }
})
server.on('error', (err) => {
  console.error('[serve-dist]', err.message)
  process.exit(1)
})

server.listen(PORT, () => {
  console.log(`[serve-dist] dist 已托管: http://localhost:${PORT}/`)
  console.log(`[serve-dist] /api、/files -> ${API_TARGET.origin}`)
})
