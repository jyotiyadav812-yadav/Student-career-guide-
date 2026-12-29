import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { handleCareerQuery } from './api/lib/answer.js'

const BASE = '/Student-career-guide-/'

function careerApiPlugin(apiKey, model) {
  const handler = async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const response = await handleCareerQuery({
        query: url.searchParams.get('q') || '',
        context: url.searchParams.get('context') || undefined,
        apiKey,
        model,
      })
      const body = await response.text()
      res.statusCode = response.status
      res.setHeader('Content-Type', 'application/json')
      res.end(body)
    } catch (err) {
      console.error('career-api middleware error:', err)
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'Unexpected error' }))
    }
  }

  const useApi = (req, res, next) => {
    if (/\/api\/career(\?|$)/.test(req.url || '')) return handler(req, res)
    next()
  }

  return {
    name: 'career-api',
    configureServer(server) {
      server.middlewares.use(useApi)
    },
    configurePreviewServer(server) {
      server.middlewares.use(useApi)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), careerApiPlugin(env.GROQ_API_KEY || process.env.GROQ_API_KEY, env.GROQ_MODEL)],
    base: BASE,
    server: {
      host: true,
      port: 5173,
    },
    preview: {
      host: true,
      port: 4173,
    },
  }
})