export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')

  if (req.method === 'OPTIONS') { res.status(204).end(); return }
  if (req.method !== 'POST') { res.status(404).end('Not found'); return }

  const KEY = process.env.ANTHROPIC_API_KEY
  if (!KEY) { res.status(500).json({ error: 'API key not configured' }); return }

  const { prompt } = req.body

  function extractJSON(text) {
    text = text.replace(/```json/g, '').replace(/```/g, '').trim()
    for (const [start, end] of [['[',']'],['{','}']]) {
      const startIdx = text.indexOf(start)
      if (startIdx === -1) continue
      let depth = 0, endIdx = -1
      for (let i = startIdx; i < text.length; i++) {
        if (text[i] === start) depth++
        else if (text[i] === end) { depth--; if (depth === 0) { endIdx = i; break } }
      }
      if (endIdx !== -1) {
        const candidate = text.slice(startIdx, endIdx + 1)
        try { JSON.parse(candidate); return candidate } catch(e) {
          try { const c = candidate.replace(/,(\s*[}\]])/g, '$1'); JSON.parse(c); return c } catch(e2) {}
        }
      }
    }
    return null
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 3000,
        system: 'You are a travel planning assistant. Always respond with ONLY valid JSON. No markdown, no backticks, no explanation. Start directly with [ or { and end with ] or }.',
        messages: [{ role: 'user', content: prompt }]
      })
    })

    const data = await response.json()

    if (!response.ok) {
      res.status(response.status).json({ error: data.error?.message || 'API error' })
      return
    }

    const text = data.content.map(b => b.text || '').join('')
    const json = extractJSON(text)

    if (!json) {
      res.status(500).json({ error: 'Could not extract JSON', raw: text.slice(0, 300) })
      return
    }

    res.status(200).json({ content: [{ type: 'text', text: json }] })
  } catch(e) {
    res.status(500).json({ error: e.message })
  }
}
