import { handleCareerQuery } from './lib/answer.js'

export default async function handler(req) {
  let query = ''
  let context = ''

  if (req.query && typeof req.query === 'object') {
    query = String(req.query.q || '')
    context = String(req.query.context || '')
  } else if (req.url) {
    const url = new URL(req.url, 'http://localhost')
    query = url.searchParams.get('q') || ''
    context = url.searchParams.get('context') || ''
  }

  const method = String(req.method || (req.headers && req.headers.method) || 'GET')
  if (method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return handleCareerQuery({
    query,
    context: context || undefined,
    apiKey: process.env.GROQ_API_KEY,
  })
}