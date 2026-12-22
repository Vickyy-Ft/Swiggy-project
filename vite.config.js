import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import locationHandler from './api/location.js'
import budgetChatHandler from './api/budget-chat.js'
import h2cHandler from './api/h2c.js'
import messmateHandler from './api/messmate.js'
import swiggyMcpHandler from './api/swiggy-mcp.js'

const apiHandlers = {
  '/api/location': locationHandler,
  '/api/budget-chat': budgetChatHandler,
  '/api/h2c': h2cHandler,
  '/api/messmate': messmateHandler,
  '/api/swiggy-mcp': swiggyMcpHandler,
}

function localApiPlugin(mode) {
  return {
    name: 'swiggy-local-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '')
      for (const key of ['LOCATION_API_KEY', 'GEMINI_API_KEY', 'GROQ_API_KEY', 'GEMINI_MODEL', 'GROQ_MODEL', 'H2C_TOKEN_SECRET', 'H2C_LINK_TTL_MINUTES']) {
        if (!process.env[key] && env[key]) process.env[key] = env[key]
      }

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost')
        const handler = apiHandlers[url.pathname]
        if (!handler) return next()

        let body
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          try {
            const chunks = []
            for await (const chunk of req) chunks.push(chunk)
            const raw = Buffer.concat(chunks).toString('utf8')
            if (raw) body = JSON.parse(raw)
          } catch {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Invalid JSON body' }))
            return
          }
        }

        const request = {
          method: req.method,
          query: Object.fromEntries(url.searchParams),
          body,
        }
        const response = {
          status(code) {
            res.statusCode = code
            return this
          },
          json(payload) {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(payload))
            return this
          },
        }

        try {
          await handler(request, response)
        } catch (error) {
          console.error('Local API error:', error)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Local API request failed.' }))
          }
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), localApiPlugin(mode)],
}))
