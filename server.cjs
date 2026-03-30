const http  = require('http')
const https = require('https')

const KEY  = process.env.ANTHROPIC_API_KEY
const PORT = 3001

if (!KEY) {
  console.error('\n❌  Нет API ключа!\n   Запусти: $env:ANTHROPIC_API_KEY="sk-ant-..."\n')
  process.exit(1)
}

// Извлекает первый валидный JSON объект или массив из текста
function extractJSON(text) {
  // Убираем markdown блоки
  text = text.replace(/```json/g, '').replace(/```/g, '').trim()

  // Пробуем найти массив [...] или объект {...}
  const patterns = [
    // Массив
    { start: '[', end: ']' },
    // Объект
    { start: '{', end: '}' }
  ]

  for (const { start, end } of patterns) {
    const startIdx = text.indexOf(start)
    if (startIdx === -1) continue

    // Ищем закрывающий символ с учётом вложенности
    let depth = 0
    let endIdx = -1
    for (let i = startIdx; i < text.length; i++) {
      if (text[i] === start) depth++
      else if (text[i] === end) {
        depth--
        if (depth === 0) { endIdx = i; break }
      }
    }

    if (endIdx !== -1) {
      const candidate = text.slice(startIdx, endIdx + 1)
      try {
        JSON.parse(candidate)
        return candidate
      } catch(e) {
        // Пробуем почистить и распарсить снова
        try {
          // Убираем trailing commas
          const cleaned = candidate.replace(/,(\s*[}\]])/g, '$1')
          JSON.parse(cleaned)
          return cleaned
        } catch(e2) {
          continue
        }
      }
    }
  }
  return null
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }
  if (req.method !== 'POST' || req.url !== '/api/chat') {
    res.writeHead(404); res.end('Not found'); return
  }

  let body = ''
  req.on('data', c => body += c)
  req.on('end', () => {
    let prompt
    try { prompt = JSON.parse(body).prompt } catch(e) {
      res.writeHead(400); res.end('Bad JSON'); return
    }

    const payload = JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 3000,
      system: 'You are a travel planning assistant. Always respond with ONLY valid JSON. No markdown, no backticks, no explanation text before or after. Start your response directly with [ or { and end with ] or }.',
      messages: [{ role: 'user', content: prompt }]
    })

    const options = {
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': KEY,
        'anthropic-version': '2023-06-01',
        'Content-Length': Buffer.byteLength(payload)
      }
    }

    const pr = https.request(options, proxyRes => {
      let data = ''
      proxyRes.on('data', chunk => data += chunk)
      proxyRes.on('end', () => {
        try {
          const parsed = JSON.parse(data)

          if (proxyRes.statusCode !== 200) {
            res.writeHead(proxyRes.statusCode, { 'Content-Type': 'application/json' })
            res.end(data)
            return
          }

          const text = parsed.content.map(b => b.text || '').join('')
          const json = extractJSON(text)

          if (!json) {
            res.writeHead(500)
            res.end(JSON.stringify({ error: 'Could not extract JSON from response', raw: text.slice(0, 300) }))
            return
          }

          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({
            content: [{ type: 'text', text: json }]
          }))
        } catch(e) {
          res.writeHead(500)
          res.end(JSON.stringify({ error: e.message }))
        }
      })
    })

    pr.on('error', e => {
      res.writeHead(502)
      res.end(JSON.stringify({ error: e.message }))
    })
    pr.write(payload)
    pr.end()
  })
})

server.listen(PORT, () => {
  console.log(`\n✅  Прокси запущен: http://localhost:${PORT}`)
  console.log(`    Перенаправляет запросы на api.anthropic.com\n`)
})
