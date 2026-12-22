import { createHmac } from 'node:crypto'
import {
  DEFAULT_MESSMATE_CONFIG,
  RATING_CATEGORIES,
  buildLocalSentimentSummary,
  detectSuspiciousReviewActivity,
  getQualityTier,
  isWithinMealRatingWindow,
} from '../src/messmateLogic.js'

const GEMINI_MODELS = ['gemini-flash-latest']
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.3-70b-versatile']
const GEMINI_TIMEOUT_MS = 7000
const GROQ_TIMEOUT_MS = 7500

function readEnv(name) {
  const value = (process.env[name] || '').trim()
  if (!value || value === '[SENSITIVE]') return ''
  return value
}

function readSecret() {
  return readEnv('H2C_TOKEN_SECRET') || readEnv('GEMINI_API_KEY') || readEnv('GROQ_API_KEY') || 'swiggy-messmate-prototype-demo-secret'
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

async function callGeminiText(apiKey, model, systemPrompt, userPrompt) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.35, maxOutputTokens: 450 },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    }
  )
  const data = await response.json().catch(() => null)
  if (!response.ok) return ''
  return cleanGeminiText(data)
}

async function callLlmWithFallback(systemPrompt, userPrompt) {
  const geminiKey = readEnv('GEMINI_API_KEY')
  const geminiModels = [...new Set([readEnv('GEMINI_MODEL'), ...GEMINI_MODELS].filter(Boolean))]
  if (geminiKey) {
    for (const model of geminiModels) {
      try {
        const text = await callGeminiText(geminiKey, model, systemPrompt, userPrompt)
        if (text) return { text, provider: 'gemini' }
      } catch {
        // Fall through to next model or Groq
      }
    }
  }

  const groqKey = readEnv('GROQ_API_KEY')
  const groqModels = [...new Set([readEnv('GROQ_MODEL'), ...GROQ_MODELS].filter(Boolean))]
  if (groqKey) {
    for (const model of groqModels) {
      try {
        const text = await callGroqJson(groqKey, model, systemPrompt, userPrompt)
        if (text) return { text, provider: 'groq' }
      } catch {
        // Try next model or local fallback
      }
    }
  }
  return null
}

function stripPII(text) {
  return String(text || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(?:\+?\d[\d\s-]{8,}\d)\b/g, '[contact]')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 280)
}

function sanitizeReviewsForAI(reviews) {
  return (Array.isArray(reviews) ? reviews : [])
    .filter(item => item && item.moderationStatus !== 'hidden' && !item.suspiciousBurst)
    .slice(0, 45)
    .map(item => ({
      overallRating: Number(item.overallRating) || 0,
      quickTags: Array.isArray(item.quickTags) ? item.quickTags.slice(0, 6).map(String) : [],
      comment: stripPII(item.comment || ''),
    }))
}

async function callGroqJson(apiKey, model, systemPrompt, userPrompt) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.35,
      max_completion_tokens: 450,
    }),
    signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) return ''
  const content = data?.choices?.[0]?.message?.content
  return typeof content === 'string' ? content.trim() : ''
}

function extractJsonObject(rawText) {
  const text = String(rawText || '').trim()
  if (!text) return null
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) return null
  try {
    return JSON.parse(match[0])
  } catch {
    return null
  }
}

function buildDeterministicRecommendation({ mealLabel, avgRating, reviewCount, sufficient, dailyAvailable, remaining, emergencyReserve, topPicks, activePoolCount, favouriteDishMatched }) {
  const rupee = v => `₹${Math.round(Number(v) || 0)}`
  if (!sufficient) {
    return `Not enough verified reviews yet for today's ${mealLabel.toLowerCase()} (${reviewCount}/10 reviews). MessMate AI is holding community recommendations until at least 10 verified hostel students review this meal.`
  }
  if (favouriteDishMatched && avgRating < 3.0) {
    return `Overall ${mealLabel.toLowerCase()} rating is ${avgRating}/5 (${reviewCount} reviews), but one of your Favourite dishes (${favouriteDishMatched}) is on today's mess menu. Check individual dish ratings before spending from your ${rupee(dailyAvailable)} daily budget.`
  }
  if (avgRating >= 4.0) {
    return `Today's ${mealLabel.toLowerCase()} is rated ${avgRating}/5 by ${reviewCount} hostel students! Eat at the mess for ₹0 additional cost and keep ${rupee(dailyAvailable)}/day intact (${rupee(remaining)} left this month, including your ${rupee(emergencyReserve)} emergency reserve).`
  }
  if (avgRating < 3.0) {
    const pickLine = Array.isArray(topPicks) && topPicks.length
      ? ` Lowest live payable picks: ${topPicks.slice(0, 3).map(p => `${p.name} (${rupee(p.finalPayable)} at ${p.restaurantName})`).join(', ')}.`
      : ''
    const poolLine = activePoolCount > 0
      ? ` ${activePoolCount} hostel delivery pool(s) are open to split delivery charges.`
      : ''
    return `Today's hostel ${mealLabel.toLowerCase()} has ${avgRating}/5 from ${reviewCount} verified students. You have ${rupee(dailyAvailable)} available in today's budget (preserving your ${rupee(emergencyReserve)} reserve).${pickLine}${poolLine}`
  }
  return `Today's hostel ${mealLabel.toLowerCase()} is rated ${avgRating}/5 (${reviewCount} reviews — Average). You can eat your prepaid mess meal for ₹0 extra or check live dishes within your ${rupee(dailyAvailable)} daily budget.`
}

export default async function handler(request, response) {
  if (request.method === 'GET') {
    return response.status(200).json({
      ok: true,
      service: 'messmate',
      geminiConfigured: Boolean(readEnv('GEMINI_API_KEY')),
      groqConfigured: Boolean(readEnv('GROQ_API_KEY')),
      thresholds: DEFAULT_MESSMATE_CONFIG.thresholds,
      minReviewsForRecommendation: DEFAULT_MESSMATE_CONFIG.minReviewsForRecommendation,
    })
  }

  if (request.method !== 'POST') {
    return response.status(405).json({ ok: false, error: 'Method not allowed' })
  }

  const body = request.body && typeof request.body === 'object' ? request.body : {}
  const action = String(body.action || '')

  try {
    if (action === 'analyze-reviews') {
      const mealLabel = String(body.mealLabel || 'Lunch').slice(0, 30)
      const sanitized = sanitizeReviewsForAI(body.reviews)
      const reviewCount = sanitized.length
      const avgRating = reviewCount
        ? Math.round((sanitized.reduce((s, r) => s + r.overallRating, 0) / reviewCount) * 10) / 10
        : null
      const quality = getQualityTier(avgRating, reviewCount, DEFAULT_MESSMATE_CONFIG)
      const localFallback = buildLocalSentimentSummary({ reviews: sanitized, mealLabel, quality })
      const hasAiKey = Boolean(readEnv('GEMINI_API_KEY') || readEnv('GROQ_API_KEY'))

      if (!hasAiKey || reviewCount === 0) {
        return response.status(200).json({ ok: true, ...localFallback, provider: 'local' })
      }

      const systemPrompt = `You analyze anonymous hostel mess food reviews.
Return ONLY valid JSON with keys: "summary" (1-2 concise sentences), "commonComplaints" (array of up to 3 short strings), "positiveFeedback" (array of up to 3 short strings).
NEVER include student names, IDs, or unsafe-food medical diagnoses. Be objective and strictly grounded in the provided anonymous reviews.`

      const userPrompt = JSON.stringify({
        meal: mealLabel,
        reviewCount,
        avgRating,
        sufficientForRecommendation: quality.sufficient,
        reviews: sanitized,
      })

      const aiResult = await callLlmWithFallback(systemPrompt, userPrompt)
      const parsed = aiResult ? extractJsonObject(aiResult.text) : null
      if (parsed && typeof parsed.summary === 'string' && parsed.summary.trim()) {
        return response.status(200).json({
          ok: true,
          summary: parsed.summary.trim().slice(0, 360),
          commonComplaints: Array.isArray(parsed.commonComplaints) ? parsed.commonComplaints.slice(0, 3).map(String) : localFallback.commonComplaints,
          positiveFeedback: Array.isArray(parsed.positiveFeedback) ? parsed.positiveFeedback.slice(0, 3).map(String) : localFallback.positiveFeedback,
          sentimentBreakdown: localFallback.sentimentBreakdown,
          provider: aiResult.provider,
          fallback: false,
        })
      }

      return response.status(200).json({ ok: true, ...localFallback, provider: 'local' })
    }

    if (action === 'recommend-insight') {
      const safeContext = {
        mealLabel: String(body.mealLabel || 'Lunch').slice(0, 30),
        avgRating: Number.isFinite(Number(body.avgRating)) ? Number(body.avgRating) : null,
        reviewCount: Math.max(0, Math.floor(Number(body.reviewCount) || 0)),
        sufficient: Boolean(body.sufficient),
        dailyAvailable: Math.max(0, Math.round(Number(body.dailyAvailable) || 0)),
        remaining: Math.max(0, Math.round(Number(body.remaining) || 0)),
        emergencyReserve: Math.max(0, Math.round(Number(body.emergencyReserve) || 0)),
        activePoolCount: Math.max(0, Math.floor(Number(body.activePoolCount) || 0)),
        favouriteDishMatched: body.favouriteDishMatched ? String(body.favouriteDishMatched).slice(0, 60) : '',
        topPicks: (Array.isArray(body.topPicks) ? body.topPicks : []).slice(0, 4).map(item => ({
          name: String(item.name || '').slice(0, 60),
          restaurantName: String(item.restaurantName || '').slice(0, 60),
          finalPayable: Math.round(Number(item.finalPayable) || 0),
          veg: Boolean(item.veg),
        })),
      }
      const fallbackText = buildDeterministicRecommendation(safeContext)
      const hasAiKey = Boolean(readEnv('GEMINI_API_KEY') || readEnv('GROQ_API_KEY'))
      if (!hasAiKey || !safeContext.sufficient) {
        return response.status(200).json({ ok: true, insight: fallbackText, provider: 'local', fallback: true })
      }

      const systemPrompt = `You are BudgetBuddy integrated with MessMate AI for hostel students.
STRICT RULES:
- Use ONLY the JSON context provided. Never invent restaurants, dishes, prices, or discounts.
- All currency is ₹ (INR).
- NEVER describe ordering outside food as "savings" compared to a prepaid hostel mess meal. Only mention delivery fee savings when comparing hostel pooling against a solo Swiggy order, or ₹0 extra spend when eating the hostel meal.
- Do not recommend outside purchases if rating >= 4.0 or if reviewCount < 10 or if favouriteDishMatched is present without user request.
- Reply in 2 crisp, practical sentences.`

      const aiResult = await callLlmWithFallback(systemPrompt, JSON.stringify(safeContext))
      if (aiResult?.text) {
        return response.status(200).json({ ok: true, insight: aiResult.text.slice(0, 420), provider: aiResult.provider, fallback: false })
      }

      return response.status(200).json({ ok: true, insight: fallbackText, provider: 'local', fallback: true })
    }

    if (action === 'verify-hostel') {
      const collegeName = String(body.collegeName || '').trim()
      const hostelName = String(body.hostelName || '').trim()
      const messName = String(body.messName || '').trim()
      const rollNumber = String(body.rollNumber || '').trim().toUpperCase()
      const roomNumber = String(body.roomNumber || '').trim().toUpperCase()
      const mode = body.demoQuick ? 'demo' : 'college_id'

      if (collegeName.length < 3 || hostelName.length < 2 || messName.length < 2) {
        return response.status(400).json({ ok: false, error: 'College, hostel and mess names are required for verification.' })
      }
      if (!body.demoQuick && rollNumber.length < 4) {
        return response.status(400).json({ ok: false, error: 'Enter a valid college roll / hostel ID (at least 4 characters) or use Demo Verification.' })
      }

      const issuedAt = new Date().toISOString()
      const payload = `${collegeName}|${hostelName}|${messName}|${rollNumber || 'DEMO'}|${issuedAt}`
      const signature = createHmac('sha256', readSecret()).update(payload).digest('hex').slice(0, 16)

      return response.status(200).json({
        ok: true,
        verification: {
          verified: true,
          method: mode,
          rollNumber: rollNumber || '24CS1084',
          roomNumber: roomNumber || 'B-214',
          label: mode === 'demo' ? 'Demo Hostel Verification' : `Verified · ${rollNumber}`,
          token: `MMV-${signature.toUpperCase()}`,
          verifiedAt: issuedAt,
        },
      })
    }

    if (action === 'validate-review') {
      const { review = {}, existingSlotReviews = [], isVerifiedMember = false, bypassWindow = false, mealTimings = null } = body
      if (!isVerifiedMember) {
        return response.status(403).json({ ok: false, error: 'Only verified hostel members of this mess can submit ratings.' })
      }
      const overallRating = Number(review.overallRating)
      if (!Number.isInteger(overallRating) || overallRating < 1 || overallRating > 5) {
        return response.status(400).json({ ok: false, error: 'Overall rating must be between 1 and 5 stars.' })
      }
      for (const cat of RATING_CATEGORIES) {
        const val = Number(review.categories?.[cat.key])
        if (!Number.isInteger(val) || val < 1 || val > 5) {
          return response.status(400).json({ ok: false, error: `${cat.label} rating must be between 1 and 5 stars.` })
        }
      }
      const windowCheck = isWithinMealRatingWindow(review.mealType, review.date, new Date(), mealTimings, Boolean(bypassWindow))
      if (!windowCheck.allowed) {
        return response.status(400).json({ ok: false, error: windowCheck.reason })
      }

      const duplicate = (Array.isArray(existingSlotReviews) ? existingSlotReviews : []).find(
        item =>
          item &&
          item.id !== review.id &&
          item.studentAccountId === review.studentAccountId &&
          item.messKey === review.messKey &&
          item.date === review.date &&
          item.mealType === review.mealType
      )
      if (duplicate) {
        return response.status(409).json({ ok: false, error: 'You already submitted a rating for this meal today. Use Edit while the review edit window is open.' })
      }

      const simulatedList = [
        ...(Array.isArray(existingSlotReviews) ? existingSlotReviews : []),
        { ...review, createdAt: review.createdAt || new Date().toISOString() },
      ]
      const burstIds = detectSuspiciousReviewActivity(simulatedList)
      const suspiciousBurst = burstIds.has(review.id)

      return response.status(200).json({
        ok: true,
        suspiciousBurst,
        moderationStatus: suspiciousBurst ? 'flagged' : 'approved',
      })
    }

    return response.status(400).json({ ok: false, error: 'Unknown MessMate action.' })
  } catch (error) {
    console.error('MessMate API error:', error?.message || error)
    return response.status(500).json({ ok: false, error: 'MessMate request could not be processed.' })
  }
}
