function cleanGeminiText(data) {
  const candidates = Array.isArray(data?.candidates) ? data.candidates : []
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts
    if (Array.isArray(parts)) {
      const text = parts.map(part => typeof part?.text === 'string' ? part.text : '').filter(Boolean).join('\n').trim()
      if (text) return text
    }
  }
  return ''
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return response.status(503).json({ error: 'Gemini is not configured on the server.' })
  }

  try {
    const { messages = [], context = {} } = request.body || {}
    const safeMessages = Array.isArray(messages)
      ? messages.filter(item => item && typeof item.content === 'string').slice(-12)
      : []

    const systemPrompt = `You are BudgetBuddy AI for college students.
Use only the live app context below. Never invent restaurants, dish names, prices, offers or orders.
Include delivery fees and discounts exactly from context. Be practical and concise.
Give affordable meal recommendations and swap suggestions when relevant.
For recipes, provide only when requested: ingredients, estimated cost, preparation steps and budget savings.
Do not claim to change the cart. Cart changes require user confirmation.

LIVE CONTEXT:
${JSON.stringify(context).slice(0, 18000)}`

    const contents = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      ...safeMessages.map(item => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.content }],
      })),
    ]

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.55,
            maxOutputTokens: 700,
          },
        }),
      }
    )

    const data = await geminiResponse.json().catch(() => null)
    if (!geminiResponse.ok) {
      console.error('Gemini API error:', geminiResponse.status, JSON.stringify(data))
      return response.status(502).json({ error: 'The AI service is temporarily unavailable.' })
    }

    return response.status(200).json({
      reply: cleanGeminiText(data) || 'I could not generate a recommendation right now.',
    })
  } catch (error) {
    console.error('BudgetBuddy Gemini server error:', error)
    return response.status(500).json({ error: 'BudgetBuddy could not process that request.' })
  }
}
