const STUDY_KEYWORDS = [
  'engineer', 'engineering', 'doctor', 'medical', 'teacher', 'lawyer', 'law', 'ips', 'ias',
  'bank', 'chartered accountant', 'ca', 'web', 'developer', 'computer', 'coding', 'maths',
  'mathematics', 'science', 'police', 'army', 'management', 'mba', 'bba', 'btech', 'mbbs',
  'neet', 'jee', 'clat', 'ctet', 'upsc', 'nursing', 'pharma', 'dental', 'architect',
  'designer', 'chef', 'pilot', 'data scientist', 'analyst', 'journalist', 'artist',
]

const PLACEHOLDER = 'Official notification check karein'
const POLITE = 'Kya aap kisi career ya course baare mein pooch rahe hain? Seedhe career ka naam ya goal likh kar bataayein (jaise "doctor", "IPS", "data scientist").'

const str = (value) => (typeof value === 'string' && value.trim() ? value.trim() : PLACEHOLDER)
const firstNonEmpty = (...values) => values.find((v) => typeof v === 'string' && v.trim()) || ''

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function parseContext(context) {
  if (!context) return null
  try {
    const parsed = typeof context === 'string' ? JSON.parse(context) : context
    if (parsed && typeof parsed === 'object' && parsed.career) return parsed
  } catch {
    // ignore malformed context
  }
  return null
}

export async function handleCareerQuery({ query, context, apiKey, model }) {
  const limited = String(query || '').slice(0, 200).trim()
  if (!limited) return json({ error: 'Query required' }, 400)
  if (!apiKey) return json({ error: 'Server configuration error: GROQ_API_KEY not set' }, 500)

  const ctx = parseContext(context)
  const isFollowUp = Boolean(ctx)
  const lower = limited.toLowerCase()
  const hasStudyKeyword = STUDY_KEYWORDS.some((keyword) => lower.includes(keyword))

  if (!isFollowUp && !hasStudyKeyword) {
    return json({ ai: true, answer: POLITE, followUp: false, source: 'politely_redirect' })
  }

  const system = `You are a career guidance assistant for Indian students. Reply in simple Hinglish (Hindi written in Latin letters), clear and honest. Never invent facts, dates, fees or links; if something is uncertain, write "${PLACEHOLDER}".`

  const user = isFollowUp
    ? `Context: The user was asking about "${ctx.career}".\nPrevious question: ${ctx.question || ''}\nPrevious answer: ${String(ctx.answer || '').slice(0, 1500)}\nNew question: "${limited}"\nAnswer this specific follow-up in 3-6 short, practical sentences. Do not repeat the previous answer verbatim. If the new question is clearly about a different career, ignore this context and give a full new career guide instead. Return the result as a JSON object with a single key "answer".`
    : `Career/goal: "${limited}"\nCreate a concise career guide. Return a JSON object with exactly these keys:\n- answer: 2-4 short sentences summarizing the path\n- overview: 2-4 short sentences\n- qualification: required qualification\n- exams: entrance/exam names\n- ageLimit: age criteria\n- physicalCriteria: physical/medical criteria or "Not applicable"\n- roadmap: array of 3-6 step-by-step steps\n- preparationTips: array of 3-5 short tips\n- motivation: one short motivational line\n- officialWebsite: official URL or "${PLACEHOLDER}"\n- career: the career name\nIf any detail is unknown, use "${PLACEHOLDER}".`

  let groqRes
  try {
    groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || process.env.GROQ_MODEL || 'qwen/qwen3.8-27b',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.5,
        response_format: { type: 'json_object' },
      }),
    })
  } catch (err) {
    console.error('Groq request failed:', err)
    return json({ error: 'AI service unreachable' }, 502)
  }

  if (!groqRes.ok) {
    let detail = ''
    try {
      detail = (await groqRes.json())?.error?.message || ''
    } catch {
      // ignore non-JSON error body
    }
    console.error('Groq error:', groqRes.status, detail)
    return json({ error: 'AI service error' }, 502)
  }

  let data
  try {
    data = await groqRes.json()
  } catch {
    return json({ error: 'AI service returned invalid data' }, 502)
  }

  const text = data?.choices?.[0]?.message?.content || ''
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = {}
  }
  if (!parsed || typeof parsed !== 'object') parsed = {}

  if (isFollowUp) {
    const answer = firstNonEmpty(parsed.answer, parsed.overview)
    if (!answer) {
      return json({
        ai: true,
        answer: 'Is baare mein abhi jawab nahi mil saka. Kripya thora sa clear karke poochhein (jaise "kitna time lagega").',
        followUp: true,
        career: ctx.career,
        source: 'fallback',
      })
    }
    return json({ ai: true, answer, followUp: true, career: ctx.career, source: 'ai' })
  }

  const roadmap = Array.isArray(parsed.roadmap) && parsed.roadmap.length
    ? parsed.roadmap.map((step) => String(step)).filter(Boolean)
    : [PLACEHOLDER]
  const tips = Array.isArray(parsed.preparationTips) && parsed.preparationTips.length
    ? parsed.preparationTips.map((tip) => String(tip)).filter(Boolean)
    : [PLACEHOLDER]

  const overview = firstNonEmpty(parsed.overview, parsed.answer)
  const answer = firstNonEmpty(parsed.answer, parsed.overview, 'Iska koi detail nahi mil rahi.')

  return json({
    ai: true,
    answer,
    overview: overview || answer,
    qualification: str(parsed.qualification),
    exams: str(parsed.exams),
    ageLimit: str(parsed.ageLimit),
    physicalCriteria: str(parsed.physicalCriteria),
    roadmap,
    preparationTips: tips,
    motivation: str(parsed.motivation),
    officialWebsite: str(parsed.officialWebsite) === PLACEHOLDER ? '#' : str(parsed.officialWebsite),
    career: str(parsed.career) === PLACEHOLDER ? limited : str(parsed.career),
    followUp: false,
    source: 'ai',
  })
}