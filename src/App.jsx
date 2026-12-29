import { useEffect, useMemo, useRef, useState } from 'react'
import careersData from './data/careers.json'

// Rate limiter for API calls (ref-based so it stays stable across re-renders)
const useRateLimiter = (interval = 800) => {
  const lastCallRef = useRef(0)
  return () => {
    const now = Date.now()
    if (now - lastCallRef.current < interval) return false
    lastCallRef.current = now
    return true
  }
}

const CLASS_OPTIONS = [
  { value: '10th', label: '10th' },
  { value: '12th', label: '12th' },
  { value: 'Graduation', label: 'Graduation' },
]

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Required fields for AI response validation
const REQUIRED_AI_FIELDS = [
  'overview',
  'qualification',
  'exams',
  'ageLimit',
  'physicalCriteria',
  'roadmap',
  'preparationTips',
  'motivation',
  'officialWebsite'
]

const AI_PLACEHOLDER = 'Official notification check karein'

function validateAiResponse(data) {
  if (!data || typeof data !== 'object') return false
  if (typeof data.answer === 'string' && data.answer.trim()) return true
  return REQUIRED_AI_FIELDS.every(
    (field) => data[field] !== undefined && data[field] !== null && data[field].toString().trim() !== ''
  )
}

function hashString(value) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0
  }
  return Math.abs(hash).toString(36)
}

function getCareerById(id) {
  return careersData.find((c) => c.id === id) || null
}

function findCareer(query) {
  const q = normalize(query)
  if (!q) return null

  // Exact/strong match: id or name inside query
  for (const career of careersData) {
    const name = normalize(career.name)
    const id = normalize(career.id)
    if (q === id || q === name || q.includes(name) || q.includes(id)) {
      return career
    }
  }

  // Keyword scoring
  let best = null
  let bestScore = 0
  for (const career of careersData) {
    let score = 0
    for (const kw of career.keywords) {
      const k = normalize(kw)
      if (!k) continue
      if (q === k) score += 10
      else if (q.includes(k)) score += 5 + Math.min(k.length / 10, 2)
      else {
        // partial token overlap
        const kTokens = k.split(' ').filter(Boolean)
        const qTokens = q.split(' ').filter(Boolean)
        const overlap = kTokens.filter((t) => qTokens.includes(t)).length
        if (overlap >= 2) score += overlap
      }
    }
    // small boost if query mentions a core token from name
    const nameTokens = normalize(career.name).split(' ')
    for (const t of nameTokens) {
      if (t.length > 2 && q.includes(t)) score += 1
    }
    if (score > bestScore) {
      bestScore = score
      best = career
    }
  }

  return bestScore >= 4 ? best : null
}

function useHashRoute() {
  const getRoute = () => {
    const hash = window.location.hash.replace(/^#/, '')
    if (hash.startsWith('/career/')) {
      const id = hash.replace('/career/', '').trim()
      return { name: 'career', id }
    }
    return { name: 'home' }
  }

  const [route, setRoute] = useState(getRoute)

  useEffect(() => {
    const onHash = () => setRoute(getRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (to) => {
    window.location.hash = to
  }

  return { route, navigate }
}

function Header({ navigate, onHomeSearchFocus }) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-blue-100/80 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          onClick={() => {
            navigate('/')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          className="flex items-center gap-2 text-left"
          aria-label="Go to home"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-soft">
            <span className="text-lg font-extrabold">SC</span>
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-slate-900">Student Career Guide</p>
            <p className="text-[11px] text-slate-500">Apna career path, simple Hinglish mein</p>
          </div>
        </button>
        <nav className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              navigate('/')
              setTimeout(() => onHomeSearchFocus(), 100)
            }}
            className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 hover:bg-blue-50 hover:text-brand-700"
          >
            Search
          </button>
          <button
            onClick={() => {
              navigate('/')
              setTimeout(() => {
                document.getElementById('careers')?.scrollIntoView({ behavior: 'smooth' })
              }, 100)
            }}
            className="rounded-full bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100"
          >
            All Careers
          </button>
        </nav>
      </div>
    </header>
  )
}

function SearchBar({ value, onChange, onSearch, inputId = 'career-search' }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSearch()
      }}
      className="mx-auto w-full max-w-2xl"
    >
      <label htmlFor={inputId} className="sr-only">
        Search career goal
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M21 21l-4.3-4.3m1.3-5.2a7 7 0 11-14 0 7 7 0 0114 0z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <input
            id={inputId}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Search career goal"
            placeholder='Try: "IPS", "mujhe doctor banna hai", "bank po kaise bane"'
            className="w-full rounded-2xl border border-blue-100 bg-white py-4 pl-11 pr-4 text-base text-slate-900 shadow-soft outline-none ring-brand-200 placeholder:text-slate-400 focus:border-brand-300 focus:ring-4"
          />
        </div>
        <button
          type="submit"
          className="rounded-2xl bg-brand-600 px-6 py-4 text-base font-semibold text-white shadow-soft transition hover:bg-brand-700 active:translate-y-px"
        >
          Search Career
        </button>
      </div>
      <p className="mt-3 text-sm text-slate-500">
        Tip: aap goal apne words mein likh sakte ho. Hum keyword se match kar lenge.
      </p>
    </form>
  )
}

function CareerCard({ career, onOpen }) {
  return (
    <button
      onClick={() => onOpen(career.id)}
      className="group flex h-full flex-col rounded-2xl border border-blue-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
          <span aria-hidden="true">{career.icon}</span>
        </div>
        <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-500 group-hover:bg-brand-50 group-hover:text-brand-700">
          View roadmap
        </span>
      </div>
      <h3 className="mt-4 text-lg font-bold text-slate-900">{career.name}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{career.tagline}</p>
      <div className="mt-4 flex items-center text-sm font-semibold text-brand-700">
        Dekho kaise bane
        <svg className="ml-1 transition group-hover:translate-x-1" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 12h14m-6-5l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </button>
  )
}

function NotFound({ query, onPick }) {
  return (
    <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <span aria-hidden="true">!</span>
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold text-amber-900">Yeh career abhi hamare list mein nahi mila</h3>
          <p className="mt-1 text-sm text-amber-800">
            Aapne search kiya: <span className="font-semibold">"{query}"</span>. Hum galat information guess nahi karte.
            Neeche available careers mein se choose karo, ya search ko thoda simple likho (jaise "doctor", "bank po").
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {careersData.map((c) => (
              <button
                key={c.id}
                onClick={() => onPick(c.id)}
                className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100"
              >
                {c.icon} {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function HomePage({ navigate, searchValue, setSearchValue, onSearch, notFoundQuery, onPickCareer, searchInputId, aiResult, aiError, aiLoading }) {
  return (
    <main>
      {/* Hero */}
      <section className="bg-grid relative overflow-hidden border-b border-blue-100">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-200/40 blur-3xl" />
          <div className="absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
              Indian students ke liye simple career roadmaps
            </p>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Apna career goal likho,
              <span className="text-brand-700"> next step dekho.</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Confused ho? "Mujhe IPS banna hai" ya "doctor kaise bane" jaisa likho. Hum aapko clear, step-by-step roadmap denge - Hinglish mein.
            </p>
          </div>

          <div className="mt-8">
            <SearchBar
              value={searchValue}
              onChange={setSearchValue}
              onSearch={onSearch}
              inputId={searchInputId}
            />
          </div>

          {aiError && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 animate-fade-in">
              <p className="font-medium">
                {aiError.includes('GROQ_API_KEY')
                  ? 'AI service configured nahi hai. Dev server ke environment mein GROQ_API_KEY check karein.'
                  : aiError}
              </p>
            </div>
          )}

          {notFoundQuery && <NotFound query={notFoundQuery} onPick={onPickCareer} />}

          {notFoundQuery && aiLoading && !aiResult && (
            <div className="mt-6 text-sm text-slate-500" aria-live="polite">
              AI se jaankari la rahe hain...
            </div>
          )}

          {notFoundQuery && aiResult && (
            <div
              className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
              aria-live="polite"
              aria-label="AI generated career information"
            >
              <p className="font-semibold mb-2">
                {aiResult.followUp ? 'Iske baare ka jawab' : 'AI se bani jaankari, verify zaroor karein'}
              </p>
              <p className="leading-6 whitespace-pre-line">{aiResult.answer || aiResult.overview}</p>

              {!aiResult.followUp && aiResult.source === 'ai' && (
                <details className="mt-3 rounded-xl bg-white/70 p-3">
                  <summary className="cursor-pointer font-semibold">
                    Complete details (eligibility, roadmap, tips)
                  </summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <InfoRow label="Required qualification" value={aiResult.qualification} />
                    <InfoRow label="Age limit" value={aiResult.ageLimit} />
                    <InfoRow label="Exams" value={aiResult.exams} />
                    <InfoRow label="Physical / medical" value={aiResult.physicalCriteria} />
                    <div className="rounded-xl border border-amber-200 p-3 sm:col-span-2">
                      <p className="font-semibold">Roadmap</p>
                      <ol className="mt-2 space-y-2">
                        {(aiResult.roadmap || []).map((step, idx) => (
                          <li key={idx} className="flex gap-2 leading-6">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    <div className="rounded-xl border border-amber-200 p-3 sm:col-span-2">
                      <p className="font-semibold">Preparation tips</p>
                      <ul className="mt-2 space-y-2">
                        {(aiResult.preparationTips || []).map((tip, idx) => (
                          <li key={idx} className="flex gap-2 leading-6">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {aiResult.officialWebsite && aiResult.officialWebsite !== '#' && (
                    <a
                      href={aiResult.officialWebsite}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex text-sm font-semibold text-brand-700 underline"
                    >
                      Official link
                    </a>
                  )}
                </details>
              )}
            </div>
          )}

          <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-blue-100 bg-white/80 p-4">
              <p className="text-sm font-semibold text-slate-900">Simple language</p>
              <p className="mt-1 text-sm text-slate-600">Hinglish mein, bina heavy jargon ke.</p>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-white/80 p-4">
              <p className="text-sm font-semibold text-slate-900">Step-by-step roadmap</p>
              <p className="mt-1 text-sm text-slate-600">10th, 12th, Graduation - har stage ka plan.</p>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-white/80 p-4">
              <p className="text-sm font-semibold text-slate-900">Honest info</p>
              <p className="mt-1 text-sm text-slate-600">Jo sure nahi, usme guess nahi karte.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Career cards */}
      <section id="careers" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-brand-700">Popular careers</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Choose a career</h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Kisi bhi career card par click karo aur full roadmap dekho - exam, eligibility, tips aur daily plan ke saath.
            </p>
          </div>
          <p className="text-sm text-slate-500">{careersData.length} careers available</p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {careersData.map((career) => (
            <CareerCard key={career.id} career={career} onOpen={(id) => navigate(`/career/${id}`)} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-blue-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl bg-blue-50 p-6">
              <p className="text-sm font-semibold text-brand-700">Kaise use karein?</p>
              <h3 className="mt-2 text-xl font-bold text-slate-900">3 simple steps</h3>
              <p className="mt-2 text-sm text-slate-600">Ye website aapko confuse karne ke liye nahi, clear karne ke liye bani hai.</p>
            </div>
            <div className="lg:col-span-2 grid gap-4 sm:grid-cols-3">
              {[
                { n: '1', t: 'Goal likho', d: 'Search box mein apna career goal type karo.' },
                { n: '2', t: 'Apni class choose karo', d: '10th/12th/Graduation filter se next steps dekho.' },
                { n: '3', t: 'Roadmap follow karo', d: 'Exam, eligibility, tips aur daily plan ek jagah.' },
              ].map((s) => (
                <div key={s.n} className="rounded-2xl border border-blue-100 p-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{s.n}</div>
                  <p className="mt-3 font-semibold text-slate-900">{s.t}</p>
                  <p className="mt-1 text-sm text-slate-600">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

function InfoRow({ label, value }) {
  return (
    <div className="flex flex-col gap-2 border-b border-slate-100 py-3 last:border-b-0 sm:grid sm:grid-cols-[120px_1fr] sm:gap-4 sm:py-2">
      <p className="shrink-0 text-sm font-medium text-slate-500">{label}</p>
      <p className="min-w-0 break-words text-sm leading-relaxed text-slate-800">{value}</p>
    </div>
  )
}

function SectionCard({ title, subtitle, children, icon }) {
  return (
    <section className="print-break rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-700">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function CareerPage({ career, navigate, selectedClass, setSelectedClass }) {
  const stageSteps = career.roadmap[selectedClass] || []
  const otherStages = CLASS_OPTIONS.filter((c) => c.value !== selectedClass)

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="no-print mb-5 flex items-center justify-between gap-3">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19 12H5m6-5l-5 5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to careers
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          aria-label="Print roadmap"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 8V3h10v5M7 17h10v4H7v-4zM6 17H4a1 1 0 01-1-1v-5a2 2 0 012-2h14a2 2 0 012 2v5a1 1 0 01-1 1h-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Download / Print Roadmap
        </button>
      </div>

      <div className="print-area">
        {/* Hero card */}
        <div className="print-break overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-soft">
          <div className="bg-gradient-to-r from-brand-700 via-brand-600 to-blue-500 px-6 py-7 text-white sm:px-8 sm:py-9">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-3xl backdrop-blur">
                  <span aria-hidden="true">{career.icon}</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-blue-100">Career Roadmap</p>
                  <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{career.name}</h1>
                  <p className="mt-2 max-w-2xl text-sm text-blue-50 sm:text-base">{career.tagline}</p>
                </div>
              </div>
              <div className="no-print rounded-2xl bg-white/10 px-4 py-3 text-sm text-blue-50 backdrop-blur">
                <p className="font-medium text-white">Last verified</p>
                <p className="mt-0.5">{career.lastVerified}</p>
              </div>
            </div>
          </div>

          <div className="border-t border-blue-100 bg-blue-50/50 px-6 py-4 sm:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">Aap abhi kis stage par ho?</p>
                <p className="text-sm text-slate-600">Stage choose karo - roadmap uske hisaab se highlight hoga.</p>
              </div>
              <div className="no-print inline-flex w-full rounded-xl border border-blue-200 bg-white p-1 sm:w-auto">
                {CLASS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setSelectedClass(opt.value)}
                    className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none ${
                      selectedClass === opt.value
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-blue-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="hidden print:block text-sm text-slate-700">
                <span className="font-semibold">Selected stage:</span> {selectedClass}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <SectionCard
              title="Is career mein kya karte hain?"
              subtitle="Simple overview"
              icon={<span className="text-base">💡</span>}
            >
              <p className="text-sm leading-7 text-slate-700">{career.whatIs}</p>
            </SectionCard>

            <SectionCard
              title="Step-by-step roadmap"
              subtitle={`Aapke selected stage (${selectedClass}) ke liye next steps.`}
              icon={<span className="text-base">🧭</span>}
            >
              <div className="mb-4 rounded-xl bg-brand-50 p-4">
                <p className="text-sm font-semibold text-brand-800">{selectedClass} ke baad kya karein?</p>
                <ul className="mt-3 space-y-3">
                  {stageSteps.map((step, idx) => (
                    <li key={idx} className="flex gap-3 text-sm text-slate-700">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-brand-700 ring-1 ring-brand-200">
                        {idx + 1}
                      </span>
                      <span className="leading-6">{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {otherStages.map((stage) => (
                  <div key={stage.value} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                    <p className="text-sm font-semibold text-slate-800">{stage.value} stage</p>
                    <ul className="mt-2 space-y-2">
                      {career.roadmap[stage.value].slice(0, 3).map((step, idx) => (
                        <li key={idx} className="flex gap-2 text-xs leading-5 text-slate-600">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                          <span>{step}</span>
                        </li>
                      ))}
                      {career.roadmap[stage.value].length > 3 && (
                        <li className="text-xs text-slate-500">+ {career.roadmap[stage.value].length - 3} aur steps</li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="Entrance exam aur stages"
              subtitle="Exam ka basic structure (details notification mein confirm karein)."
              icon={<span className="text-base">📝</span>}
            >
              <div className="rounded-xl border border-slate-100 p-4">
                <p className="text-sm font-semibold text-slate-900">{career.exam.name}</p>
                <ol className="mt-3 space-y-3">
                  {career.exam.stages.map((s, idx) => (
                    <li key={idx} className="flex gap-3 text-sm text-slate-700">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-brand-700">
                        {idx + 1}
                      </span>
                      <span className="leading-6">{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </SectionCard>

            <SectionCard
              title="Preparation tips aur daily study plan"
              subtitle="Realistic plan - aap apne schedule ke hisaab se adjust kar sakte ho."
              icon={<span className="text-base">🎯</span>}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-900">Tips</p>
                  <ul className="mt-3 space-y-2">
                    {career.tips.map((tip, idx) => (
                      <li key={idx} className="flex gap-2 text-sm text-slate-700">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                        <span className="leading-6">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-sm font-semibold text-slate-900">Sample daily plan</p>
                  <p className="mt-3 text-sm leading-7 text-slate-700">{career.dailyPlan}</p>
                  <p className="mt-3 text-xs text-slate-500">Note: School/college ke time ke hisaab se hours kam-zyada kar lo.</p>
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="space-y-6 min-w-[320px]">
            <SectionCard
              title="Eligibility snapshot"
              subtitle="Quick details ek nazar mein."
              icon={<span className="text-base">✅</span>}
            >
              <div className="rounded-xl border border-slate-100 px-4 overflow-hidden">
                <InfoRow label="Required qualification" value={career.qualification} />
                <InfoRow label="Age limit" value={career.ageLimit} />
                <InfoRow label="Attempts" value={career.attempts} />
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                *Rules category/year ke hisaab se change ho sakte hain. Final info ke liye official notification dekhein.
              </p>
            </SectionCard>

            <SectionCard
              title="Physical / medical criteria"
              subtitle="Agar applicable ho to yeh check karein."
              icon={<span className="text-base">🩺</span>}
            >
              <ul className="space-y-2">
                {career.physical.map((p, idx) => (
                  <li key={idx} className="flex gap-2 text-sm text-slate-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    <span className="leading-6">{p}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard
              title="Official link"
              subtitle="Latest aur sahi information ke liye."
              icon={<span className="text-base">🔗</span>}
            >
              <a
                href={career.officialLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 underline decoration-blue-200 underline-offset-4 hover:text-brand-800"
              >
                {career.officialLink}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M14 5h5m0 0v5m0-5L10 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M20 14v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </a>
              <p className="mt-3 text-xs text-slate-500">Last verified: {career.lastVerified}</p>
            </SectionCard>

            <div className="print-break rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5">
              <p className="text-sm font-semibold text-brand-700">Chhota sa motivation</p>
              <p className="mt-2 text-sm leading-7 text-slate-700">"{career.motivation}"</p>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <span className="font-semibold">Important:</span> Ye guide general information ke liye hai. Age limit, attempts, physical standards aur dates change ho sakte hain. Final decision se pehle official notification zaroor check karein.
        </div>
      </div>
    </main>
  )
}

function Footer() {
  return (
    <footer className="no-print border-t border-blue-100 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-sm font-semibold text-slate-900">Student Career Guide</p>
          <p className="mt-1 text-sm text-slate-500">Made for students. Simple info, clear next steps.</p>
        </div>
        <div className="text-sm text-slate-500">
          <p>Data ek hi file mein hai: <span className="font-medium text-slate-700">src/data/careers.json</span></p>
          <p className="mt-1">Hamesha official website se latest details confirm karein.</p>
        </div>
      </div>
    </footer>
  )
}

export default function App() {
  const { route, navigate } = useHashRoute()
  const [searchValue, setSearchValue] = useState('')
  const [notFoundQuery, setNotFoundQuery] = useState('')
  const [aiResult, setAiResult] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState(null)
  const [aiContext, setAiContext] = useState(null)
  const [selectedClass, setSelectedClass] = useState('10th')
  const tryAcquireSearch = useRateLimiter(800)
  const activeRequest = useRef(null)

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [route.name, route.id])

  const selectedCareer = useMemo(() => {
    if (route.name === 'career') return getCareerById(route.id)
    return null
  }, [route])

  const handleSearch = async () => {
    const q = searchValue.trim()
    if (!q) {
      setNotFoundQuery('')
      document.getElementById('careers')?.scrollIntoView({ behavior: 'smooth' })
      return
    }

    const match = findCareer(q)
    if (match) {
      setNotFoundQuery('')
      setAiResult(null)
      setAiError(null)
      setAiContext({ career: match.name, id: match.id, question: q, answer: '' })
      navigate(`/career/${match.id}`)
      return
    }

    // Rate limit AI calls - max 1 request per 800ms
    if (!tryAcquireSearch()) {
      setAiError('Wait a moment before searching again.')
      setAiLoading(false)
      return
    }

    setNotFoundQuery(q)
    setAiLoading(true)
    setAiError(null)
    setAiResult(null)

    // Har nayi AI query ko pichle context ke saath bheje taaki follow-up jawab change ho sake
    const context = aiContext || null
    const contextParam = context
      ? encodeURIComponent(JSON.stringify({
          career: context.career || q,
          question: context.question || '',
          answer: context.answer || '',
        }))
      : ''

    // Purani request abort karein taaki race condition na ho
    if (activeRequest.current) {
      activeRequest.current.abort()
    }
    const abortController = new AbortController()
    activeRequest.current = abortController

    try {
      const cacheKey = `career-ai:${hashString(`${q.toLowerCase().trim()}::${contextParam || 'none'}`)}`
      const cachedAi = localStorage.getItem(cacheKey)
      if (cachedAi) {
        const cachedData = JSON.parse(cachedAi)
        if (validateAiResponse(cachedData)) {
          setAiResult(cachedData)
          setAiLoading(false)
          activeRequest.current = null
          return
        }
      }

      const res = await fetch(
        `${import.meta.env.BASE_URL}api/career?q=${encodeURIComponent(q)}${contextParam ? `&context=${contextParam}` : ''}`,
        { cache: 'no-store', signal: abortController.signal }
      )
      if (!res.ok) {
        let message = 'AI service error'
        try {
          const errData = await res.json()
          message = errData.error || message
        } catch {
          // non-JSON response (e.g. static host without the API)
        }
        throw new Error(message)
      }

      const data = await res.json()
      if (!data || !data.ai) throw new Error('AI service returned an unexpected response')

      const answer = (data.answer || data.overview || '').toString()
      if (!answer.trim()) throw new Error('AI service returned an empty answer')

      const result = { ...data, answer, overview: data.overview || answer }

      try {
        localStorage.setItem(cacheKey, JSON.stringify(result))
      } catch {
        // Ignore localStorage errors
      }

      setAiResult(result)
      setAiContext({ career: result.career || context?.career || q, id: context?.id || null, question: q, answer })
    } catch (err) {
      if (err.name === 'AbortError') {
        // Request aborted by a newer search; ignore silently
        setAiLoading(false)
        return
      }
      console.error(err)
      setAiError(err.message || 'AI service unavailable')
      setAiResult(null)
    } finally {
      setAiLoading(false)
      activeRequest.current = null
    }

    if (route.name !== 'home') navigate('/')
    setTimeout(() => {
      document.getElementById('career-search')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 50)
  }

  const focusSearch = () => {
    const el = document.getElementById('career-search')
    if (el) {
      el.focus()
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const openCareer = (id) => {
    const career = getCareerById(id)
    setNotFoundQuery('')
    if (career) setAiContext({ career: career.name, id })
    navigate(`/career/${id}`)
  }

  // Unknown career id
  if (route.name === 'career' && !selectedCareer) {
    return (
      <div className="min-h-screen bg-[#f8fbff] text-slate-900">
        <Header navigate={navigate} onHomeSearchFocus={focusSearch} />
        <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h1 className="text-xl font-bold text-amber-900">Career not found</h1>
            <p className="mt-2 text-sm text-amber-800">
              Yeh career page available nahi hai. Ho sakta hai link galat ho. Neeche available careers mein se choose karo.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {careersData.map((c) => (
                <button
                  key={c.id}
                  onClick={() => openCareer(c.id)}
                  className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100"
                >
                  {c.icon} {c.name}
                </button>
              ))}
            </div>
            <button
              onClick={() => navigate('/')}
              className="mt-6 inline-flex rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Go to Home
            </button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8fbff] text-slate-900">
      <Header navigate={navigate} onHomeSearchFocus={focusSearch} />

      {route.name === 'home' && (
        <HomePage
          navigate={navigate}
          searchValue={searchValue}
          setSearchValue={setSearchValue}
          onSearch={handleSearch}
          notFoundQuery={notFoundQuery}
          aiResult={aiResult}
          aiError={aiError}
          aiLoading={aiLoading}
          onPickCareer={openCareer}
          searchInputId="career-search"
        />
      )}

      {route.name === 'career' && selectedCareer && (
        <CareerPage
          career={selectedCareer}
          navigate={navigate}
          selectedClass={selectedClass}
          setSelectedClass={setSelectedClass}
        />
      )}

      <Footer />
    </div>
  )
}
