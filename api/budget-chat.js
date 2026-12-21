export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    return response.status(503).json({ error: 'Groq is not configured on the server.' })
  }

  try {
    const { messages = [], context = {} } = request.body || {}
    const safeMessages = Array.isArray(messages)
      ? messages
        .filter(item => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
        .slice(-12)
      : []

    const systemPrompt = `You are BudgetBuddy AI, a proactive personal food-budget assistant for college students.
Use only the live app context below. Never invent restaurants, dish names, prices, offers, orders or menus.
Use accurate application data for totals and calculations. Delivery is ₹49 unless the context says otherwise. Discounts are already supplied in the context.
Give practical, concise answers. If data is missing, say that clearly and ask for it.
When recommending food, prefer real dishes and restaurants from the context and explain the estimated savings.
For hostel pooled orders, divide the delivery fee and suggest the total saving for 2-5 students.
Warn when cart or suggested spending may exceed the remaining budget.
Do not claim you placed an order or changed the cart. Cart changes require explicit user confirmation.

LIVE APP CONTEXT:
${JSON.stringify(context).slice(0, 18000)}`

    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.55,
        max_tokens: 700,
        messages: [
          { role: 'system', content: systemPrompt },
          ...safeMessages,
        ],
      }),
    })

    if (!groqResponse.ok) {
      const detail = await groqResponse.text()
      console.error('Groq API error:', groqResponse.status, detail)
      return response.status(502).json({ error: 'The AI service is temporarily unavailable.' })
    }

    const data = await groqResponse.json()
    return response.status(200).json({
      reply: data.choices?.[0]?.message?.content || 'I could not generate a recommendation right now.',
    })
  } catch (error) {
    console.error('BudgetBuddy server error:', error)
    return response.status(500).json({ error: 'BudgetBuddy could not process that request.' })
  }
}
