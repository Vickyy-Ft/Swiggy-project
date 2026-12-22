import { BUDDY_OFFERS, CAMPUS_DINEOUT_SPOTS, DELIVERY_FEE, calculateDineoutSplit } from '../src/catalogData.js'

export const MCP_TOOL_DEFINITIONS = [
  {
    name: 'swiggy_search_menu',
    description: 'Search live Swiggy menu items and matching restaurants by query, dietary preference, and maximum item price (INR).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Dish or cuisine keyword' },
        maxPrice: { type: 'number', description: 'Maximum price in rupees' },
        vegOnly: { type: 'boolean', description: 'Filter vegetarian dishes only' },
        limit: { type: 'number', description: 'Max dishes to return' },
      },
    },
  },
  {
    name: 'swiggy_get_coupons',
    description: 'Evaluate live Swiggy coupons and calculate exact discount and next unlock threshold for an order amount.',
    inputSchema: {
      type: 'object',
      properties: {
        orderAmount: { type: 'number', description: 'Order subtotal in INR' },
        deliveryFee: { type: 'number', description: 'Delivery fee in INR (default 49)' },
      },
    },
  },
  {
    name: 'swiggy_stage_cart',
    description: 'Prepare a Swiggy cart preview with final payable and BudgetBuddy daily limit safety check (requires user click to commit).',
    inputSchema: {
      type: 'object',
      properties: {
        itemName: { type: 'string' },
        maxPrice: { type: 'number' },
      },
    },
  },
  {
    name: 'swiggy_dineout_search',
    description: 'Find Swiggy Dineout campus group venues with pre-book discounts, student ID extra off, and per-person split bill calculation.',
    inputSchema: {
      type: 'object',
      properties: {
        occasion: { type: 'string' },
        partySize: { type: 'number' },
        maxPerPerson: { type: 'number' },
        vegOnly: { type: 'boolean' },
      },
    },
  },
  {
    name: 'swiggy_campus_insights',
    description: 'Read live MessMate hostel ratings (enforcing 10-review minimum), active hostel pools, and H2C lunchbox fee comparison.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', enum: ['all', 'messmate', 'h2c'] },
      },
    },
  },
]

function normalizeMenu(context = {}) {
  const menu = Array.isArray(context.menu) ? context.menu : []
  return menu
    .map(item => ({
      name: String(item?.name || ''),
      category: String(item?.category || ''),
      price: Math.round(Number(item?.price) || 0),
      veg: Boolean(item?.veg ?? item?.vegetarian ?? true),
      desc: String(item?.desc || ''),
    }))
    .filter(item => item.name && Number.isFinite(item.price) && item.price > 0)
}

function resolveRestaurantForCategory(category, restaurants = []) {
  const list = Array.isArray(restaurants) ? restaurants : []
  const match = list.find(r => String(r?.category || '').toLowerCase() === String(category || '').toLowerCase()) || list[0]
  if (!match) {
    return { name: 'Swiggy Campus Kitchen', offer: '', deliveryFee: DELIVERY_FEE }
  }
  const freeDelivery = String(match.offer || '').toLowerCase().includes('free delivery')
  return {
    name: String(match.name || 'Swiggy Kitchen'),
    offer: String(match.offer || ''),
    deliveryFee: freeDelivery ? 0 : DELIVERY_FEE,
  }
}

export function executeSwiggyMcpTool(name, args = {}, context = {}) {
  const safeArgs = args && typeof args === 'object' ? args : {}
  const menu = normalizeMenu(context)
  const restaurants = Array.isArray(context.restaurants) ? context.restaurants : []
  const offers = (Array.isArray(context.offers) && context.offers.length ? context.offers : BUDDY_OFFERS)
    .filter(o => o && typeof o.code === 'string')

  if (name === 'swiggy_search_menu') {
    const query = String(safeArgs.query || '').trim().toLowerCase()
    const maxPrice = Number(safeArgs.maxPrice)
    const vegOnly = Boolean(safeArgs.vegOnly)
    const limit = Math.max(1, Math.min(8, Number(safeArgs.limit) || 4))

    let matches = menu.filter(item => {
      if (vegOnly && !item.veg) return false
      if (Number.isFinite(maxPrice) && maxPrice > 0 && item.price > maxPrice) return false
      if (!query) return true
      return (
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.desc.toLowerCase().includes(query)
      )
    })
    if (matches.length === 0 && query) {
      matches = menu.filter(item => (!vegOnly || item.veg) && (!Number.isFinite(maxPrice) || maxPrice <= 0 || item.price <= maxPrice))
    }
    matches.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))
    const picks = matches.slice(0, limit).map(item => {
      const rest = resolveRestaurantForCategory(item.category, restaurants)
      return {
        ...item,
        restaurantName: rest.name,
        restaurantOffer: rest.offer,
        deliveryFee: rest.deliveryFee,
      }
    })
    return {
      ok: true,
      count: picks.length,
      picks,
      summary: picks.length
        ? `${picks.length} pick(s): ${picks.slice(0, 3).map(p => `${p.name} ₹${p.price}`).join(', ')}`
        : 'No matching dishes in live menu',
    }
  }

  if (name === 'swiggy_get_coupons') {
    const amount = Math.max(0, Number(safeArgs.orderAmount) || Number(context.cart?.subtotal) || 0)
    const baseDelivery = Number.isFinite(Number(safeArgs.deliveryFee))
      ? Math.max(0, Number(safeArgs.deliveryFee))
      : Number(context.deliveryFee) || DELIVERY_FEE
    const evaluated = offers.map(offer => {
      const minimum = Number(offer.minimum) || 0
      let discount = 0
      if (offer.code === 'FREEDEL') discount = baseDelivery
      else if (offer.code === 'SWIGGY60') discount = Math.min(Math.round(amount * 0.6), 120)
      else if (offer.code === 'SWIGGY40') discount = Math.min(Math.round(amount * 0.4), 80)
      else if (offer.code === 'WELCOME75') discount = 75
      else if (offer.code === 'FLAT125') discount = 125
      else if (offer.code === 'BOGO') discount = Math.min(Math.round(amount * 0.5), 150)
      return {
        code: offer.code,
        title: offer.title,
        minimum,
        eligible: amount >= minimum,
        estimatedDiscount: amount >= minimum ? discount : 0,
      }
    })
    const eligible = evaluated.filter(c => c.eligible).sort((a, b) => b.estimatedDiscount - a.estimatedDiscount)
    const nextUnlock = evaluated.filter(c => !c.eligible).sort((a, b) => a.minimum - b.minimum)[0] || null
    return {
      ok: true,
      orderAmount: amount,
      eligible,
      bestCoupon: eligible[0] || null,
      nextUnlock,
      summary: eligible[0]
        ? `Best: ${eligible[0].code} (-₹${eligible[0].estimatedDiscount})`
        : nextUnlock
          ? `Add ₹${Math.max(0, nextUnlock.minimum - amount)} to unlock ${nextUnlock.code}`
          : `${offers.length} live offers available`,
    }
  }

  if (name === 'swiggy_stage_cart') {
    const safePerDay = Math.max(0, Number(context.budget?.safePerDay) || 0)
    const remaining = Math.max(0, Number(context.budget?.remaining) || 0)
    const cap = Number(safeArgs.maxPrice) > 0 ? Number(safeArgs.maxPrice) : safePerDay
    const searchRes = executeSwiggyMcpTool('swiggy_search_menu', {
      query: safeArgs.itemName || '',
      maxPrice: cap > 0 ? cap : undefined,
      limit: 3,
    }, context)
    const pick = searchRes.picks?.[0]
    if (!pick) {
      return { ok: false, staged: null, summary: 'No live item available to stage' }
    }
    const couponRes = executeSwiggyMcpTool('swiggy_get_coupons', {
      orderAmount: pick.price,
      deliveryFee: pick.deliveryFee,
    }, context)
    const best = couponRes.bestCoupon
    const payable = Math.max(0, pick.price + pick.deliveryFee - (best?.estimatedDiscount || 0))
    return {
      ok: true,
      staged: {
        type: 'add_to_cart',
        itemName: pick.name,
        itemPrice: pick.price,
        restaurantName: pick.restaurantName,
        freeDelivery: pick.deliveryFee === 0,
        couponCode: best?.code || '',
        discount: best?.estimatedDiscount || 0,
        payable,
        withinSafePerDay: safePerDay > 0 ? payable <= safePerDay : payable <= remaining,
        requiresUserConfirmation: true,
      },
      summary: `Preview ${pick.name} at ${pick.restaurantName}: ₹${payable} payable${best?.code ? ` (${best.code})` : ''}`,
    }
  }

  if (name === 'swiggy_dineout_search') {
    const rawSpots = Array.isArray(context.dineoutSpots) && context.dineoutSpots.length
      ? context.dineoutSpots
      : CAMPUS_DINEOUT_SPOTS
    const occasion = String(safeArgs.occasion || '').trim().toLowerCase()
    const partySize = Math.max(2, Math.min(12, Math.round(Number(safeArgs.partySize) || 4)))
    const vegOnly = Boolean(safeArgs.vegOnly)
    const maxPerPerson = Number(safeArgs.maxPerPerson)

    let spots = rawSpots.filter(spot => {
      if (vegOnly && !spot.veg) return false
      if (occasion && !String(spot.occasion || '').toLowerCase().includes(occasion)) return false
      return true
    }).map(spot => {
      const estimatedBill = Math.round((Number(spot.avgBillForTwo) || 600) * (partySize / 2))
      const split = calculateDineoutSplit({
        spot,
        partySize,
        estimatedBill,
        dailyBudget: Number(context.budget?.safePerDay) || 0,
        remainingBudget: Number(context.budget?.remaining) || 0,
      })
      return {
        id: spot.id,
        name: spot.name,
        occasion: spot.occasion,
        cuisine: spot.cuisine,
        discountPercent: spot.discountPercent,
        studentExtraOff: spot.studentExtraOff,
        partySize,
        estimatedBill,
        perPersonShare: split.perPersonShare,
        totalSaved: split.totalSaved,
        fitsDailyBudget: split.fitsDailyBudget,
      }
    })
    if (Number.isFinite(maxPerPerson) && maxPerPerson > 0) {
      const affordable = spots.filter(s => s.perPersonShare <= maxPerPerson)
      if (affordable.length) spots = affordable
    }
    spots.sort((a, b) => a.perPersonShare - b.perPersonShare)
    return {
      ok: true,
      partySize,
      spots: spots.slice(0, 4),
      summary: spots.length
        ? `${spots.length} Dineout spot(s) for ${partySize}: top ${spots[0].name} (~₹${spots[0].perPersonShare}/person, ${spots[0].discountPercent}% OFF)`
        : 'No matching campus Dineout venues found',
    }
  }

  if (name === 'swiggy_campus_insights') {
    const topic = String(safeArgs.topic || 'all')
    const mess = context.messmate || null
    const h2c = context.h2c || null
    const parts = []
    if ((topic === 'all' || topic === 'messmate') && mess) {
      parts.push(
        mess.sufficient
          ? `Mess ${mess.avgRating}/5 (${mess.reviewCount} reviews, ${mess.activePoolCount || 0} open pool(s))`
          : `Mess insufficient reviews (${mess.reviewCount || 0}/10 required)`,
      )
    }
    if ((topic === 'all' || topic === 'h2c') && h2c) {
      parts.push(
        h2c.comparison
          ? `H2C ${h2c.comparison.distanceKm} km: recommended ${h2c.comparison.recommended?.label} ₹${h2c.comparison.recommended?.fee}`
          : 'No saved H2C route configured yet',
      )
    }
    return {
      ok: true,
      messmate: mess,
      h2c,
      summary: parts.length ? parts.join(' · ') : 'Campus telemetry synced',
    }
  }

  return { ok: false, error: `Unknown Swiggy MCP tool: ${name}`, summary: `Unknown tool ${name}` }
}

function extractFriendCount(text) {
  const m = String(text || '').match(/(\d+)\s*(?:friends?|people|students?|persons?|squad)/i)
  if (!m) return 4
  return Math.max(2, Math.min(12, Number(m[1])))
}

export function runBudgetBuddyMcpPipeline(questionRaw, context = {}) {
  const q = String(questionRaw || '').toLowerCase()
  const trace = []
  let stagedAction = null

  const callAndRecord = (tool, args) => {
    const t0 = Date.now()
    const result = executeSwiggyMcpTool(tool, args, context)
    trace.push({
      tool,
      server: 'swiggy-mcp',
      status: result.ok ? 'ok' : 'error',
      durationMs: Math.max(1, Date.now() - t0),
      argsSummary: Object.keys(args || {}).length ? JSON.stringify(args) : '{}',
      resultSummary: result.summary || '',
    })
    return result
  }

  const asksDineout = /dineout|table|treat|party|squad|hangout|birthday|friends|celebrate/.test(q)
  const asksH2C = /h2c|lunchbox|lunch box|tiffin|dabba|home food|packed lunch|bring my lunch/.test(q)
  const asksMess = /mess|messmate|hostel food|canteen|breakfast|lunch|snacks|dinner/.test(q)
  const asksCoupon = /coupon|offer|discount|save|freedel|swiggy|bogo|welcome75/.test(q)
  const asksStageOrMeal = /cheap|affordable|alternative|suggest|meal|eat|stage|cart|order|under|budget|biryani|dosa|pizza|burger/.test(q)

  if (asksMess || asksH2C) {
    callAndRecord('swiggy_campus_insights', { topic: asksH2C && !asksMess ? 'h2c' : 'all' })
  }

  if (asksDineout) {
    const partySize = extractFriendCount(q)
    const dineoutRes = callAndRecord('swiggy_dineout_search', {
      partySize,
      maxPerPerson: Number(context.budget?.safePerDay) || undefined,
    })
    if (dineoutRes.spots?.length) {
      stagedAction = {
        type: 'open_dineout',
        count: dineoutRes.spots.length,
        topSpotName: dineoutRes.spots[0].name,
        perPersonShare: dineoutRes.spots[0].perPersonShare,
      }
    }
  }

  if (asksStageOrMeal || !trace.length) {
    const safePerDay = Number(context.budget?.safePerDay) || 0
    const vegOnly = /\bveg\b|vegetarian/.test(q) && !/non-veg|nonveg/.test(q)
    const dishHint = ['biryani', 'dosa', 'pizza', 'burger', 'idli', 'paneer', 'roll', 'salad', 'coffee']
      .find(word => q.includes(word)) || ''
    callAndRecord('swiggy_search_menu', {
      query: dishHint,
      vegOnly,
      maxPrice: safePerDay > 0 ? safePerDay : undefined,
      limit: 4,
    })
    const stageRes = callAndRecord('swiggy_stage_cart', {
      itemName: dishHint,
      maxPrice: safePerDay > 0 ? safePerDay : undefined,
    })
    if (stageRes.staged && !stagedAction) {
      stagedAction = stageRes.staged
    }
  } else if (asksCoupon) {
    const subtotal = Number(context.cart?.subtotal) || Number(context.budget?.safePerDay) || 199
    callAndRecord('swiggy_get_coupons', {
      orderAmount: subtotal,
      deliveryFee: Number(context.cart?.deliveryFee ?? DELIVERY_FEE),
    })
  }

  return { trace, stagedAction }
}

export default async function handler(request, response) {
  if (request.method === 'GET') {
    return response.status(200).json({
      ok: true,
      protocol: 'mcp-jsonrpc-2.0',
      server: { name: 'swiggy-campus-mcp', version: '1.0.0' },
      tools: MCP_TOOL_DEFINITIONS,
    })
  }

  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const body = request.body && typeof request.body === 'object' ? request.body : {}
  const rpcId = body.id ?? 1
  const method = String(body.method || '')

  if (method === 'initialize') {
    return response.status(200).json({
      jsonrpc: '2.0',
      id: rpcId,
      result: {
        protocolVersion: '2025-03-26',
        serverInfo: { name: 'swiggy-campus-mcp', version: '1.0.0' },
        capabilities: { tools: {} },
      },
    })
  }

  if (method === 'tools/list') {
    return response.status(200).json({
      jsonrpc: '2.0',
      id: rpcId,
      result: { tools: MCP_TOOL_DEFINITIONS },
    })
  }

  if (method === 'tools/call') {
    const params = body.params && typeof body.params === 'object' ? body.params : {}
    const toolName = String(params.name || '')
    const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {}
    const context = body.context && typeof body.context === 'object' ? body.context : {}
    const result = executeSwiggyMcpTool(toolName, args, context)
    if (!result.ok && result.error?.startsWith('Unknown Swiggy MCP tool')) {
      return response.status(404).json({
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32601, message: result.error },
      })
    }
    return response.status(200).json({
      jsonrpc: '2.0',
      id: rpcId,
      result: {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      },
    })
  }

  return response.status(400).json({
    jsonrpc: '2.0',
    id: rpcId,
    error: { code: -32600, message: 'Unsupported MCP method. Use initialize, tools/list, or tools/call.' },
  })
}
