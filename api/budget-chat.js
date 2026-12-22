import { runBudgetBuddyMcpPipeline } from './swiggy-mcp.js'

const GEMINI_MODELS = ['gemini-flash-latest']
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']
const GEMINI_TIMEOUT_MS = 8000
const GROQ_TIMEOUT_MS = 8000
const MAX_CONTEXT_CHARS = 48000

function readEnv(name) {
  const value = (process.env[name] || '').trim()
  if (!value || value === '[SENSITIVE]') return ''
  return value
}

function cleanGeminiText(data) {
  const candidates = Array.isArray(data?.candidates) ? data.candidates : []
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts
    if (Array.isArray(parts)) {
      const text = parts
        .filter(part => part && part.thought !== true && typeof part.text === 'string')
        .map(part => part.text)
        .join('\n')
        .trim()
      if (text) return text
    }
  }
  return ''
}

function cleanGroqText(data) {
  const content = data?.choices?.[0]?.message?.content
  return typeof content === 'string' ? content.trim() : ''
}

function serializeContext(context) {
  const full = JSON.stringify(context ?? {})
  if (full.length <= MAX_CONTEXT_CHARS) return full
  const slim = { ...(context ?? {}) }
  if (Array.isArray(slim.menu)) {
    slim.menu = slim.menu.slice(0, 180).map(item => ({
      ...item,
      desc: typeof item.desc === 'string' ? item.desc.slice(0, 70) : item.desc,
    }))
  }
  if (Array.isArray(slim.restaurants)) slim.restaurants = slim.restaurants.slice(0, 24)
  if (Array.isArray(slim.orders)) slim.orders = slim.orders.slice(0, 8)
  let compact = JSON.stringify(slim)
  const trimList = key => {
    while (compact.length > MAX_CONTEXT_CHARS && Array.isArray(slim[key]) && slim[key].length > 1) {
      slim[key] = slim[key].slice(0, Math.max(1, Math.floor(slim[key].length / 2)))
      compact = JSON.stringify(slim)
    }
  }
  trimList('restaurants')
  trimList('orders')
  trimList('menu')
  return compact
}

function buildSystemPrompt(context, mcpTrace = []) {
  return `You are BudgetBuddy, a smart saving assistant for college students connected to Swiggy Campus MCP tools.
STRICT LIVE-DATA RULES:
- The LIVE CONTEXT JSON and SWIGGY MCP TOOL OUTPUTS below are the only source of truth for this request. They change on every request.
- Never invent or reuse outside or generic restaurant names, dish names, menu prices, offers, coupon codes, minimum amounts, delivery fees, budget figures, dineout spots, orders or addresses.
- Every name and number you mention must come from LIVE CONTEXT or SWIGGY MCP TOOL OUTPUTS. If missing, say it is not available instead of guessing.
- Quote menu prices, delivery fees, coupon rules, Dineout per-person shares and budget numbers exactly as given; never round, average or estimate them.
- All monetary values are Indian rupees (INR). Always use ₹, never $ or another currency symbol.
- Recommend only dishes present in context.menu and include their exact context price.
- For recipes, describe only a dish present in context.menu using its exact context price and description; do not invent ingredient costs or savings.
- Do not claim to change the cart; cart changes need user confirmation. Mention the staged price preview if relevant.
- For H2C (Home 2 Campus) lunchbox questions, use ONLY context.h2c (comparison, options, cheapestGuaranteedH2COption, recommended, poolSuggestion, budget, activeBookings, totals). Compare H2C fees with context.h2c.comparison.restaurant totals from live menu picks; never invent fees, savings, routes or restaurant totals when context.h2c.comparison is null.
- When context.h2c.comparison exists, state the cheapest guaranteed H2C option (Express or Scheduled) with its exact fee, the restaurant baseline total, which option is cheapest overall and why, the Smart Pooled per-student fee and savings vs Express (noting a pool match is not guaranteed), and the remaining daily budget after the recommended option (remainingBudget, budgetAfterRecommended, safePerDay, dailySafeAfterRecommended).
- If context.h2c.budget is present, reflect current budget.remaining/safePerDay; H2C payments and refunds already update the budget history, so do not claim refunds that are not in context.
- If the user asks about pooling for lunchbox/H2C, prioritize the poolSuggestion numbers; if they ask to compare meals, use comparison.recommended.
- If context.messmate is present and the user asks about hostel mess food, mess ratings, hostel pools, or today's mess menu, use ONLY context.messmate (mode, hostelName, messName, currentMeal, menuItems, avgRating, reviewCount, qualityStatus, activePools, dailyAvailable, emergencyReserve). If reviewCount < 10 or sufficient is false, state "Not enough reviews yet" with the exact count instead of treating the rating as confirmed. Never describe ordering outside food as "savings" compared to a prepaid hostel meal.
- If the user asks about Dining out, group treats, birthday/squad hangouts, cite SWIGGY MCP TOOL OUTPUTS (spot name, pre-book %, student ID bonus, per-person split share).
- Be practical and concise. Short markdown lists or tables are fine. Never repeat the same answer twice.

SWIGGY MCP TOOL TRACE:
${JSON.stringify(mcpTrace)}

LIVE CONTEXT (JSON):
${serializeContext(context)}`
}

function normalizeConversation(messages) {
  const safeMessages = Array.isArray(messages)
    ? messages.filter(item => item && typeof item.content === 'string' && item.content.trim()).slice(-12)
    : []

  const conversation = []
  for (const item of safeMessages) {
    const role = item.role === 'assistant' ? 'model' : 'user'
    const content = item.content.trim()
    const previous = conversation[conversation.length - 1]
    if (previous && previous.role === role) {
      previous.content = `${previous.content}\n${content}`
    } else {
      conversation.push({ role, content })
    }
  }

  // Gemini conversations must start with a user turn and alternate roles.
  while (conversation.length && conversation[0].role !== 'user') {
    conversation.shift()
  }
  return conversation
}

function buildH2CReply(question, context, { rupee }) {
  const h2c = context?.h2c
  const comparison = h2c?.comparison
  const asksH2C = /h2c|lunchbox|lunch box|homemade lunch|home food|packed lunch|tiffin|dabba|bring my lunch|home 2 campus/.test(question)
  const asksCompare = /\bcompare\b/.test(question) && Boolean(comparison)
  if (!asksH2C && !asksCompare) return null
  const remaining = Number(h2c?.budget?.remaining ?? context?.budget?.remaining)
  const safePerDay = Number(h2c?.budget?.safePerDay ?? context?.budget?.safePerDay) || 0
  const remainingLine = Number.isFinite(remaining) ? ` Budget remaining: ${rupee(remaining)} (${rupee(safePerDay)}/day safe).` : ''

  if (!comparison) {
    const activeCount = Array.isArray(h2c?.activeBookings) ? h2c.activeBookings.length : 0
    return `No saved H2C home pickup and college drop is available yet, so lunchbox charges cannot be compared with restaurant meal totals.${activeCount ? ` You have ${activeCount} active H2C booking(s).` : ''} Use Bring My Lunch to add your route and see exact fees.${remainingLine}`
  }

  const c = comparison
  const cheapest = c.cheapestGuaranteedH2COption
  const restaurant = c.restaurant
  const pool = c.poolSuggestion
  const recommended = c.recommended
  const parts = [
    `H2C route: ${c.pickupArea} → ${c.collegeName} (${c.distanceKm} km, about ${c.travelMinutes} min).`,
    `H2C fees: Express ${rupee(c.expressFee)}${c.expressFeasibleNow ? '' : ' (not feasible before today\'s lunch break)'}, Scheduled ${rupee(c.scheduledFee)}, Smart Pooled ${rupee(c.pooledFeeWithBuddy)} per student with 1 nearby student or ${rupee(c.pooledFeeWithTwoBuddies)} with 2.`,
    `Cheapest guaranteed H2C option: ${cheapest.label} at ${rupee(cheapest.fee)}.`,
  ]
  if (restaurant) {
    parts.push(`Cheapest live restaurant meal: ${restaurant.dishName} ${rupee(restaurant.dishPrice)} + ${rupee(restaurant.deliveryFee)} delivery = ${rupee(restaurant.total)}.`)
  } else {
    parts.push('No live restaurant dish price is available right now for comparison.')
  }
  parts.push(`Recommended for you: ${recommended.label} at ${rupee(recommended.fee)}${recommended.note ? ` (${recommended.note})` : ''}.`)
  if (recommended.option === 'restaurant') {
    parts.push(`Ordering the live restaurant meal is cheaper than the guaranteed H2C options by ${rupee(Math.max(0, cheapest.fee - recommended.fee))}.`)
  } else if (restaurant) {
    parts.push(restaurant.total >= recommended.fee
      ? `It saves ${rupee(restaurant.total - recommended.fee)} vs the live restaurant meal.`
      : `The live restaurant meal is ${rupee(recommended.fee - restaurant.total)} cheaper than it.`)
  }
  if (pool) {
    parts.push(`Smart Pooled with 1 nearby student: ${rupee(pool.feePerStudentWithOneBuddy)} per student, saving ${rupee(pool.savingsVsExpressWithOneBuddy)} vs Express; with 2 students ${rupee(pool.feePerStudentWithTwoBuddies)}, saving ${rupee(pool.savingsVsExpressWithTwoBuddies)}. Pool match is not guaranteed, and switching back to Express is allowed while the pool is incomplete.`)
  } else {
    parts.push('Smart Pooled is not feasible before today\'s lunch break.')
  }
  if (Number.isFinite(Number(c.budgetAfterRecommended))) {
    parts.push(`After paying ${rupee(recommended.fee)}: ${rupee(c.budgetAfterRecommended)} budget remaining, ${rupee(c.dailySafeAfterRecommended)}/day safe to spend.`)
  } else {
    parts.push(remainingLine.trim())
  }
  if (c.withinBudgetAfterRecommended === false) {
    parts.push(`Note: ${rupee(recommended.fee)} is more than your remaining budget of ${rupee(c.remainingBudget)}.`)
  }
  return parts.filter(Boolean).map(part => `- ${part}`).join('\n')
}

function buildLocalReply(conversation, context) {
  const question = [...conversation].reverse().find(item => item.role === 'user')?.content.toLowerCase() || ''
  const budget = context?.budget || {}
  const cart = context?.cart || {}
  const offers = (Array.isArray(context?.offers) ? context.offers : [])
    .filter(item => item && typeof item.code === 'string')
  const menu = (Array.isArray(context?.menu) ? context.menu : [])
    .map(item => ({ ...item, price: Number(item.price) }))
    .filter(item => typeof item.name === 'string' && Number.isFinite(item.price))
  const remaining = Number(budget.remaining)
  const safePerDay = Number(budget.safePerDay) || 0
  const rupee = value => `₹${Math.round(Number(value) || 0)}`
  const sortedMenu = [...menu].sort((a, b) => a.price - b.price)
  const affordable = safePerDay > 0 ? sortedMenu.filter(item => item.price <= safePerDay) : []
  const picks = (affordable.length ? affordable : sortedMenu).slice(0, 4)
  const allWithinDailyBudget = safePerDay > 0 && picks.length > 0 && picks.every(item => item.price <= safePerDay)
  const dishList = picks.map(item => `${item.name} ${rupee(item.price)}`).join(', ')
  const deliveryFee = Number(cart.deliveryFee)
  const hasDeliveryFee = Number.isFinite(deliveryFee)
  const items = Array.isArray(cart.items) ? cart.items : []
  const offerSummary = item => {
    const minimum = Number(item.minimum) || 0
    return `${item.code} (${item.title}${minimum > 0 ? `, min ${rupee(minimum)}` : ''})`
  }

  const h2cReply = buildH2CReply(question, context, { rupee })
  if (h2cReply) return h2cReply

  const mess = context?.messmate
  if (mess && /mess|messmate|hostel food|canteen|dining hall|breakfast|lunch|snacks|dinner/.test(question)) {
    const ratingText = mess.sufficient
      ? `${mess.avgRating}/5 from ${mess.reviewCount} verified reviews (${mess.qualityLabel})`
      : `Not enough reviews yet (${mess.reviewCount || 0}/10 verified reviews)`
    const menuList = Array.isArray(mess.menuDishes) && mess.menuDishes.length ? mess.menuDishes.join(', ') : 'menu pending'
    return `${mess.messName} (${mess.hostelName}) ${mess.currentMealLabel}: ${menuList}. Status: ${ratingText}. Daily budget after reserve: ${rupee(mess.dailyAvailable)}${mess.activePoolCount ? ` · ${mess.activePoolCount} hostel pool(s) open` : ''}.${picks.length ? ` Live affordable picks: ${dishList}.` : ''}`
  }

  if (/dineout|table|treat|party|squad|hangout|birthday|celebrate/.test(question)) {
    const dineoutStep = context?._mcpDineoutSummary
    if (dineoutStep) {
      return `Swiggy Dineout (via Swiggy MCP): ${dineoutStep}. Reserve a spot in Dineout to split the net bill evenly and track only your share in BudgetBuddy.`
    }
  }

  const formatOffersTable = (list, heading = '### Live Offers') => {
    if (!list.length) return ''
    const rows = list.map(item => {
      const code = item.code || 'OFFER'
      const detail = item.detail || item.label || 'Live offer'
      const minVal = Number(item.minimum) || 0
      return `| **${code}** | ${detail} | ${minVal > 0 ? rupee(minVal) : 'None'} |`
    })
    return [heading, '| Code | Offer | Min |', '| --- | --- | --- |', ...rows].join('\n')
  }

  if (question.includes('recipe') || question.includes('cook') || question.includes('ingredients')) {
    const pick = picks[0]
    if (!pick) return 'No live menu items are available to suggest a dish right now.'
    return [
      `### ${pick.name}`,
      `- **Price:** ${rupee(pick.price)}`,
      ...(pick.desc ? [`- **Details:** ${pick.desc}`] : []),
    ].join('\n')
  }
  if (question.includes('pool') || question.includes('hostel') || question.includes('share')) {
    const feeLine = hasDeliveryFee ? `the **${rupee(deliveryFee)}** delivery fee` : 'the live delivery fee'
    const pickLines = picks.map(item => `- **${item.name}** — ${rupee(item.price)}`)
    return [
      '### Pool & Save',
      `Share a hostel or campus order to split ${feeLine} across everyone.`,
      ...(pickLines.length ? ['', '#### Value Menu Picks', ...pickLines] : []),
    ].join('\n')
  }
  if (question.includes('coupon') || question.includes('offer')) {
    if (!offers.length) return 'No offers are listed in the live app data.'
    return [
      formatOffersTable(offers, '### Available Live Coupons'),
      '',
      'Pick the offer with the lowest minimum your cart qualifies for.',
    ].join('\n')
  }
  if (question.includes('plan') || question.includes('week')) {
    if (!picks.length) return 'No live menu items are available to plan meals right now.'
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    const rows = picks.map((item, index) => `- **${days[index] || `Day ${index + 1}`}:** ${item.name} — **${rupee(item.price)}**`)
    const targetLine = safePerDay > 0 ? `Target: close to **${rupee(safePerDay)}/day**.` : 'Based on the lowest live menu prices.'
    return ['### Budget Meal Plan', ...rows, '', targetLine].join('\n')
  }
  if (question.includes('cheap') || question.includes('alternative') || question.includes('meal') || question.includes('affordable') || question.includes('suggest')) {
    if (!picks.length) return 'No live menu items are available right now.'
    const rows = picks.map(item => `- **${item.name}** — ${rupee(item.price)}`)
    const limitLine = allWithinDailyBudget
      ? `Each pick is within your **${rupee(safePerDay)}** safe daily spend.`
      : safePerDay > 0
        ? `Your safe daily spend is **${rupee(safePerDay)}/day** — these are the lowest live menu prices.`
        : ''
    return ['### Affordable Live Picks', ...rows, ...(limitLine ? ['', limitLine] : [])].join('\n')
  }
  if (question.includes('cart') || question.includes('order')) {
    if (!items.length) {
      const parts = ['### Your Cart', 'Your cart is currently empty.']
      if (Number.isFinite(remaining)) parts.push(`- **Budget remaining:** ${rupee(remaining)}`)
      if (picks.length) parts.push('', '#### Quick Picks', ...picks.map(item => `- **${item.name}** — ${rupee(item.price)}`))
      return parts.join('\n')
    }
    const parts = [
      '### Your Cart Summary',
      `- **Subtotal:** ${rupee(cart.subtotal)}`,
      ...(hasDeliveryFee ? [`- **Delivery fee:** ${rupee(deliveryFee)}`] : []),
      ...(Number.isFinite(Number(cart.estimatedTotal)) ? [`- **Estimated total:** ${rupee(cart.estimatedTotal)}`] : []),
      ...(Number.isFinite(remaining) ? [`- **Budget remaining:** ${rupee(remaining)}`] : []),
    ]
    if (offers[0]?.code) parts.push('', `Check whether **${offers[0].code}** is eligible at checkout.`)
    return parts.join('\n')
  }
  const extractOrderAmount = text => {
    const trimmed = String(text || '').trim()
    if (/^\d{2,5}$/.test(trimmed)) return Number(trimmed)
    const prefixed = trimmed.match(/(?:₹|rs\.?|inr)\s*(\d+)/i)
    if (prefixed) return Number(prefixed[1])
    const suffixed = trimmed.match(/\b(\d+)\s*(?:₹|rs\.?|inr|rupees?|budget|spend|worth|order|cart|bill)\b/i)
    return suffixed ? Number(suffixed[1]) : NaN
  }
  const amount = extractOrderAmount(question)
  if (Number.isFinite(amount) && amount > 0) {
    const eligible = offers.filter(item => amount >= (Number(item.minimum) || 0))
    const nextOffer = offers
      .filter(item => amount < (Number(item.minimum) || 0))
      .sort((a, b) => (Number(a.minimum) || 0) - (Number(b.minimum) || 0))[0]
    if (eligible.length) return formatOffersTable(eligible, `### Offers for ${rupee(amount)}`)
    if (nextOffer) {
      return [
        `### Almost Unlocked (${rupee(amount)})`,
        `Add **${rupee((Number(nextOffer.minimum) || 0) - amount)}** more to unlock **${nextOffer.code}** (${nextOffer.detail || nextOffer.label}).`,
      ].join('\n')
    }
  }
  const sections = []
  if (Number.isFinite(remaining) && budget.amount) {
    sections.push([
      '### Budget Snapshot',
      `- **Remaining:** ${rupee(remaining)}`,
      `- **Safe daily spend:** ${rupee(safePerDay)}/day`,
    ].join('\n'))
  }
  if (picks.length) {
    sections.push([
      '### Affordable Picks',
      ...picks.map(item => `- **${item.name}** — ${rupee(item.price)}`),
    ].join('\n'))
  } else {
    sections.push('No live menu items are available right now.')
  }
  if (offers.length) {
    sections.push(formatOffersTable(offers, '### Live Offers'))
  }
  return sections.join('\n\n')
}

async function callGemini(apiKey, model, systemPrompt, conversation) {
  const geminiResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: conversation.map(item => ({
          role: item.role,
          parts: [{ text: item.content }],
        })),
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 700,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    }
  )

  const data = await geminiResponse.json().catch(() => null)
  if (!geminiResponse.ok) {
    console.error(`Gemini API error (${model}):`, geminiResponse.status, JSON.stringify(data))
    return ''
  }
  return cleanGeminiText(data)
}

async function callGroq(apiKey, model, systemPrompt, conversation) {
  const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...conversation.map(item => ({
          role: item.role === 'model' ? 'assistant' : 'user',
          content: item.content,
        })),
      ],
      temperature: 0.55,
      max_completion_tokens: 700,
    }),
    signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
  })

  const data = await groqResponse.json().catch(() => null)
  if (!groqResponse.ok) {
    console.error(`Groq API error (${model}):`, groqResponse.status, JSON.stringify(data))
    return ''
  }
  return cleanGroqText(data)
}

async function generateAiReply({ geminiKey, groqKey, systemPrompt, conversation }) {
  const geminiModels = [...new Set([readEnv('GEMINI_MODEL'), ...GEMINI_MODELS].filter(Boolean))]
  if (geminiKey) {
    for (const model of geminiModels) {
      try {
        const reply = await callGemini(geminiKey, model, systemPrompt, conversation)
        if (reply) return { reply, provider: 'gemini' }
      } catch (error) {
        console.error(`Gemini request failed (${model}):`, error?.message || error)
        if (error?.name === 'TimeoutError' || error?.name === 'AbortError') break
      }
    }
  }

  const groqModels = [...new Set([readEnv('GROQ_MODEL'), ...GROQ_MODELS].filter(Boolean))]
  if (groqKey) {
    for (const model of groqModels) {
      try {
        const reply = await callGroq(groqKey, model, systemPrompt, conversation)
        if (reply) return { reply, provider: 'groq' }
      } catch (error) {
        console.error(`Groq request failed (${model}):`, error?.message || error)
        if (error?.name === 'TimeoutError' || error?.name === 'AbortError') break
      }
    }
  }

  return null
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { messages = [], context = {} } = request.body || {}
    const conversation = normalizeConversation(messages)
    const latestQuestion = [...conversation].reverse().find(item => item.role === 'user')?.content || ''
    const mcpRun = latestQuestion ? runBudgetBuddyMcpPipeline(latestQuestion, context) : { trace: [], stagedAction: null }
    const dineoutStep = mcpRun.trace.find(t => t.tool === 'swiggy_dineout_search')
    const enrichedContext = dineoutStep ? { ...context, _mcpDineoutSummary: dineoutStep.resultSummary } : context
    const systemPrompt = buildSystemPrompt(enrichedContext, mcpRun.trace)
    const geminiKey = readEnv('GEMINI_API_KEY')
    const groqKey = readEnv('GROQ_API_KEY')

    if (!conversation.length || (!geminiKey && !groqKey)) {
      return response.status(200).json({
        reply: buildLocalReply(conversation, enrichedContext),
        fallback: true,
        mcpTrace: mcpRun.trace,
        stagedAction: mcpRun.stagedAction,
      })
    }

    const result = await generateAiReply({ geminiKey, groqKey, systemPrompt, conversation })
    if (result?.reply) {
      return response.status(200).json({
        reply: result.reply,
        provider: result.provider,
        mcpTrace: mcpRun.trace,
        stagedAction: mcpRun.stagedAction,
      })
    }

    console.error('BudgetBuddy providers unavailable; using budget-safe local reply.')
    return response.status(200).json({
      reply: buildLocalReply(conversation, enrichedContext),
      fallback: true,
      mcpTrace: mcpRun.trace,
      stagedAction: mcpRun.stagedAction,
    })
  } catch (error) {
    console.error('BudgetBuddy server error:', error)
    return response.status(500).json({ error: 'BudgetBuddy could not process that request.' })
  }
}
