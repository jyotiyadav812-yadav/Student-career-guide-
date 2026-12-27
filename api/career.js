export default async function handler(req) {
  // Only accept GET with query param `q`
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { 'Content-Type': 'application/json' } });
  }

  const query = req.query.q || '';
  // Limit input to 100 characters
  const limitedQuery = query.slice(0, 100).trim();

  // If query is empty, return error
  if (!limitedQuery) {
    return new Response(JSON.stringify({ error: 'Query required' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }

  // Simple check: if query contains no study/career keywords, politely say so
  const studyKeywords = ['engineer', 'doctor', 'teacher', 'lawyer', 'ips', 'ias', 'bank', 'ca', 'web', 'developer', 'computer', 'maths', 'science', 'medical', 'engineering', 'police', 'army', 'law', 'management', 'mba', 'bba', 'btech', 'mbbs', 'neet', 'jeet', 'clat', 'ctet', 'upsc'];
  const lower = limitedQuery.toLowerCase();
  const hasStudyKeyword = studyKeywords.some(k => lower.includes(k));
  if (!hasStudyKeyword) {
    return new Response(JSON.stringify({
      ai: true,
      overview: 'Kya aap kisi career ya course baare mein pooch rahe hain? Seedhe career name ya goal likh kar dikhayein.',
      qualification: '',
      exams: '',
      ageLimit: '',
      physicalCriteria: '',
      roadmap: [],
      preparationTips: [],
      motivation: '',
      officialWebsite: '',
      source: 'politely_redirect'
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // Read API key from server environment (Vercel sets process.env.GROQ_API_KEY)
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error('GROQ_API_KEY not set');
    return new Response(JSON.stringify({ error: 'Server configuration error' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }

  const systemPrompt = `You are a helpful assistant for Indian students. Provide career information in simple Hinglish. If you are unsure about any fact or link, exactly write: "Official notification check karein". Do not make up details. Structure the response as JSON with these exact keys: overview, qualification, exams, ageLimit, physicalCriteria, roadmap (array of steps), preparationTips (array of short tips), motivation (short motivational message), officialWebsite (URL). If any field is unknown, put "Official notification check karein". Language: simple Hinglish, Hinglish-friendly terms.`;

  const userPrompt = `Student goal: "${limitedQuery}". Provide career info in JSON as described above.`;

  try {
    const groqResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768', // or another model; ensure it supports chat
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
      }),
    });

    if (!groqResp.ok) {
      const errTxt = await groqResp.text();
      console.error('Groq error:', errTxt);
      return new Response(JSON.stringify({ error: 'AI service error' }), { status: 502, headers: { 'Content-Type': 'application/json' } });
    }

    const groqData = await groqResp.json();
    const aiText = groqData.choices?.[0]?.message?.content || '';

    // Try to parse AI output as JSON; if fails, fallback
    let parsed;
    try {
      parsed = JSON.parse(aiText);
    } catch (e) {
      // fallback: create minimal response
      parsed = {
        overview: 'AI se info mili, lekin format galat hai. Official notification check karein.',
        qualification: 'Official notification check karein',
        exams: 'Official notification check karein',
        ageLimit: 'Official notification check karein',
        physicalCriteria: 'Official notification check karein',
        roadmap: ['Official notification check karein'],
        preparationTips: ['Official notification check karein'],
        motivation: 'Official notification check karein',
        officialWebsite: 'Official notification check karein',
      };
    }

    // Ensure all required keys exist
    const defaultKeys = {
      overview: parsed.overview || 'Official notification check karein',
      qualification: parsed.qualification || 'Official notification check karein',
      exams: parsed.exams || 'Official notification check karein',
      ageLimit: parsed.ageLimit || 'Official notification check karein',
      physicalCriteria: parsed.physicalCriteria || 'Official notification check karein',
      roadmap: Array.isArray(parsed.roadmap) ? parsed.roadmap : ['Official notification check karein'],
      preparationTips: Array.isArray(parsed.preparationTips) ? parsed.preparationTips : ['Official notification check karein'],
      motivation: parsed.motivation || 'Official notification check karein',
      officialWebsite: parsed.officialWebsite || '#',
    };

    return new Response(JSON.stringify({ ai: true, ...defaultKeys }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Exception in /api/career:', err);
    return new Response(JSON.stringify({ error: 'Unexpected error' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}