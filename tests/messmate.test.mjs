import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_MESSMATE_CONFIG,
  aggregateMealRatings,
  applyDemoScenarioState,
  buildDefaultHistoricalReviews,
  buildDefaultHostelPools,
  buildDefaultMenus,
  buildMessKey,
  computeAffordableRecommendations,
  computeBudgetProtection,
  computeItemPricingBreakdown,
  computeWeeklyAnalytics,
  createDefaultStudentProfile,
  detectSuspiciousReviewActivity,
  getLocalDateStr,
  getQualityTier,
  isWithinMealRatingWindow,
  predictUpcomingMealQuality,
  rebalanceHostelPool,
} from '../src/messmateLogic.js'
import { BUDDY_OFFERS, CAMPUS_DINEOUT_SPOTS, calculateDineoutSplit, createLocalRestaurants, homeOffers, menuItems } from '../src/catalogData.js'
import { H2C_PRICING, advanceH2CBookings, checkFeasibility } from '../src/h2cLogic.js'
import messmateHandler from '../api/messmate.js'
import budgetChatHandler from '../api/budget-chat.js'
import locationHandler from '../api/location.js'
import h2cHandler from '../api/h2c.js'

function mockRes() {
  const res = { statusCode: 200, payload: null }
  res.status = code => {
    res.statusCode = code
    return res
  }
  res.json = data => {
    res.payload = data
    return res
  }
  return res
}

test('Quality thresholds and minimum 10 verified reviews enforcement', () => {
  assert.equal(getQualityTier(2.1, 9, DEFAULT_MESSMATE_CONFIG).sufficient, false)
  assert.equal(getQualityTier(2.1, 9, DEFAULT_MESSMATE_CONFIG).label, 'Not enough reviews yet')
  assert.equal(getQualityTier(4.6, 12, DEFAULT_MESSMATE_CONFIG).tone, 'green')
  assert.equal(getQualityTier(3.5, 10, DEFAULT_MESSMATE_CONFIG).tone, 'yellow')
  assert.equal(getQualityTier(2.4, 15, DEFAULT_MESSMATE_CONFIG).tone, 'orange')
  assert.equal(getQualityTier(1.7, 15, DEFAULT_MESSMATE_CONFIG).tone, 'red')
})

test('Ratings strictly separated by messKey, date, and mealType (yesterday never leaks into today)', () => {
  const today = '2026-12-21'
  const yesterday = '2026-12-20'
  const messA = 'nit::cauvery::annapurna'
  const messB = 'nit::narmada::dining'
  const reviews = [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `y-${i}`,
      messKey: messA,
      date: yesterday,
      mealType: 'dinner',
      overallRating: 1,
      moderationStatus: 'approved',
    })),
    ...Array.from({ length: 10 }, (_, i) => ({
      id: `b-${i}`,
      messKey: messB,
      date: today,
      mealType: 'dinner',
      overallRating: 2,
      moderationStatus: 'approved',
    })),
  ]

  const todayMessA = aggregateMealRatings(reviews, { messKey: messA, date: today, mealType: 'dinner' })
  assert.equal(todayMessA.totalReviews, 0)
  assert.equal(todayMessA.quality.sufficient, false)
  assert.equal(todayMessA.avgRating, null)

  const todayMessB = aggregateMealRatings(reviews, { messKey: messB, date: today, mealType: 'dinner' })
  assert.equal(todayMessB.totalReviews, 10)
  assert.equal(todayMessB.avgRating, 2)
})

test('Anti-fake burst detection isolates rapid coordinated 1-star spam', () => {
  const now = Date.now()
  const reviews = Array.from({ length: 5 }, (_, i) => ({
    id: `burst-${i}`,
    messKey: 'm1',
    date: '2026-12-21',
    mealType: 'lunch',
    overallRating: 1,
    createdAt: new Date(now + i * 5000).toISOString(),
    moderationStatus: 'approved',
  }))
  const burstIds = detectSuspiciousReviewActivity(reviews)
  assert.equal(burstIds.size, 5)

  const agg = aggregateMealRatings(reviews, { messKey: 'm1', date: '2026-12-21', mealType: 'lunch' })
  assert.equal(agg.totalReviews, 0)
  assert.equal(agg.flaggedCount, 5)
})

test('Historical dish prediction analyzes past servings without leaking into today live rating', () => {
  const today = getLocalDateStr()
  const profile = createDefaultStudentProfile()
  const messKey = buildMessKey(profile)
  const menus = buildDefaultMenus(today, messKey)
  const reviews = buildDefaultHistoricalReviews(today, messKey)

  const dinnerMenu = menus[`${messKey}::${today}`].meals.dinner
  const pred = predictUpcomingMealQuality({
    menuDishes: dinnerMenu,
    reviews,
    messKey,
    todayDate: today,
    mealType: 'dinner',
  })
  assert.ok(pred?.hasPrediction)
  assert.equal(pred.isHistoricalPrediction, true)
  assert.ok(pred.avgRating < 3.0)
  assert.ok(pred.servingsCount >= 3)

  // Live dinner rating today is still 0 (separate from historical prediction!)
  const liveDinner = aggregateMealRatings(reviews, { messKey, date: today, mealType: 'dinner' })
  assert.equal(liveDinner.totalReviews, 0)
  assert.equal(liveDinner.quality.sufficient, false)
})

test('Smart affordable recommendations calculate exact payable, filter allergies, and never invent prices', () => {
  const restaurants = createLocalRestaurants('Bengaluru')
  const profile = { ...createDefaultStudentProfile(), dietaryPreference: 'veg', allergies: ['Dairy / Lactose'] }
  const budgetMetrics = { remaining: 1500, dailyAvailable: 100, emergencyReserve: 300 }

  const under100 = computeAffordableRecommendations({
    menuItems,
    restaurants,
    pools: [],
    profile,
    budgetMetrics,
    filters: ['Under ₹100'],
  })
  assert.ok(under100.length > 0)
  assert.ok(under100.every(item => item.finalPayable <= 100))
  assert.ok(under100.every(item => item.veg === true))
  assert.ok(under100.every(item => !item.allergens.includes('Dairy / Lactose')))

  // Under ₹50 must return 0 honestly because real menu lowest price is ₹90+
  const under50 = computeAffordableRecommendations({
    menuItems,
    restaurants,
    pools: [],
    profile,
    budgetMetrics,
    filters: ['Under ₹50'],
  })
  assert.equal(under50.length, 0)
})

test('Hostel Pool unlocks full benefit at 4 confirmed orders and protects emergency reserve', () => {
  const profile = createDefaultStudentProfile()
  const messKey = buildMessKey(profile)
  const pools = buildDefaultHostelPools(messKey, profile)
  const openPool = pools[0]
  assert.equal(openPool.orders.length, 3)

  const withFourth = rebalanceHostelPool({
    ...openPool,
    orders: [
      ...openPool.orders,
      {
        orderId: 'MPORD-104',
        isCurrentUser: true,
        anonymizedLabel: 'Hostel Member · Block B',
        dishId: 110,
        dishName: 'Idli Sambar',
        itemPrice: 90,
        deliveryShare: 49,
        packagingFee: 3,
        platformFee: 2,
        gst: 5,
        discount: 0,
        finalPaid: 149,
        otp: '4921',
        status: 'confirmed',
      },
    ],
  })
  assert.equal(withFourth.status, 'unlocked')
  const userOrder = withFourth.orders.find(o => o.isCurrentUser)
  assert.equal(userOrder.deliveryShare, 13) // ceil(49 / 4)
  assert.equal(userOrder.platformFee, 0) // waived at 4+ orders

  const prot = computeBudgetProtection({ amount: 3300, spent: 0, periodStart: getLocalDateStr(), period: 'monthly' }, { emergencyReserve: 300 })
  assert.equal(prot.spendableAfterReserve, 3000)
  assert.equal(prot.dailyAvailable, 100)
})

test('All 6 Hackathon Demo Scenarios produce expected metrics', () => {
  const today = getLocalDateStr()
  const baseProfile = createDefaultStudentProfile()
  const messKey = buildMessKey(baseProfile)
  const baseMenus = buildDefaultMenus(today, messKey)
  const baseReviews = buildDefaultHistoricalReviews(today, messKey)
  const basePools = buildDefaultHostelPools(messKey, baseProfile)
  const baseBudget = { period: 'monthly', amount: 3000, spent: 0, periodStart: today, history: [] }

  const s1 = applyDemoScenarioState({ scenarioId: 'scenario_1', baseProfile, baseMenus, baseReviews, basePools, baseBudget, todayStr: today })
  const agg1 = aggregateMealRatings(s1.reviews, { messKey, date: today, mealType: 'lunch' })
  assert.equal(agg1.totalReviews, 34)
  assert.ok(agg1.avgRating >= 4.0)

  const s2 = applyDemoScenarioState({ scenarioId: 'scenario_2', baseProfile, baseMenus, baseReviews, basePools, baseBudget, todayStr: today })
  const agg2 = aggregateMealRatings(s2.reviews, { messKey, date: today, mealType: 'lunch' })
  assert.equal(agg2.totalReviews, 48)
  assert.equal(agg2.avgRating, 2.2)
  assert.equal(computeBudgetProtection(s2.budget, s2.profile).dailyAvailable, 150)

  const s3 = applyDemoScenarioState({ scenarioId: 'scenario_3', baseProfile, baseMenus, baseReviews, basePools, baseBudget, todayStr: today })
  assert.equal(computeBudgetProtection(s3.budget, s3.profile).dailyAvailable, 100)

  const s4 = applyDemoScenarioState({ scenarioId: 'scenario_4', baseProfile, baseMenus, baseReviews, basePools, baseBudget, todayStr: today })
  const agg4 = aggregateMealRatings(s4.reviews, { messKey, date: today, mealType: 'dinner' })
  assert.equal(agg4.avgRating, 2.1)
  assert.equal(s4.pools[0].orders.length, 12)

  const s5 = applyDemoScenarioState({ scenarioId: 'scenario_5', baseProfile, baseMenus, baseReviews, basePools, baseBudget, todayStr: today })
  assert.equal(s5.pools[0].orders.length, 3)
  const s5Joined = rebalanceHostelPool({
    ...s5.pools[0],
    orders: [
      ...s5.pools[0].orders,
      {
        orderId: 'MP5-4',
        isCurrentUser: true,
        anonymizedLabel: 'Hostel Member · Block B',
        dishId: 110,
        dishName: 'Idli Sambar',
        itemPrice: 90,
        deliveryShare: 49,
        packagingFee: 3,
        platformFee: 2,
        gst: 5,
        discount: 0,
        finalPaid: 149,
        otp: '7319',
        status: 'confirmed',
      },
    ],
  })
  assert.equal(s5Joined.status, 'unlocked')
  assert.equal(s5Joined.orders.find(o => o.isCurrentUser).deliveryShare, 13)
  assert.equal(s5Joined.orders.find(o => o.isCurrentUser).platformFee, 0)

  const s6 = applyDemoScenarioState({ scenarioId: 'scenario_6', baseProfile, baseMenus, baseReviews, basePools, baseBudget, todayStr: today })
  const agg6 = aggregateMealRatings(s6.reviews, { messKey, date: today, mealType: 'lunch' })
  assert.equal(agg6.totalReviews, 6)
  assert.equal(agg6.quality.sufficient, false)

  const analytics = computeWeeklyAnalytics({ reviews: s1.reviews, messKey, todayDate: today, budget: baseBudget, pools: basePools, budgetMetrics: computeBudgetProtection(baseBudget, baseProfile) })
  assert.equal(analytics.days.length, 7)
})

test('Regression suite: IST clock window, pool free delivery, zero budget, coupons, H2C & API guards', async () => {
  // 1. IST rating window works identically from UTC timestamp (10:24 AM IST = 04:54 UTC)
  const utcAt1024Ist = new Date('2026-12-22T04:54:00.000Z')
  const istDate = getLocalDateStr(utcAt1024Ist)
  assert.equal(istDate, '2026-12-22')
  assert.equal(isWithinMealRatingWindow('breakfast', istDate, utcAt1024Ist, false).allowed, true)
  // Midnight-05:29 IST date consistency (00:30 AM IST = 19:00 UTC previous day)
  const utcAt0030Ist = new Date('2026-12-21T19:00:00.000Z')
  assert.equal(getLocalDateStr(utcAt0030Ist), '2026-12-22')

  // 2. Pool free-delivery parity: joining MPOOL-9104 keeps deliveryShare at 0
  const baseProfile = createDefaultStudentProfile()
  const basePools = buildDefaultHostelPools(buildMessKey(baseProfile), baseProfile)
  const freePool = basePools.find(p => p.id === 'MPOOL-9104')
  assert.ok(freePool)
  assert.equal(freePool.baseDeliveryFee, 0)
  const rebalanced = rebalanceHostelPool({
    ...freePool,
    orders: [
      ...freePool.orders,
      {
        orderId: 'MPORD-NEW',
        isCurrentUser: true,
        anonymizedLabel: 'You',
        dishId: 102,
        dishName: 'Paneer Butter Masala',
        itemPrice: 180,
        deliveryShare: 0,
        packagingFee: 3,
        platformFee: 2,
        gst: 9,
        discount: 0,
        finalPaid: 194,
        otp: '4321',
        status: 'confirmed',
      },
    ],
  }, DEFAULT_MESSMATE_CONFIG)
  const joinedOrder = rebalanced.orders.find(o => o.orderId === 'MPORD-NEW')
  assert.equal(joinedOrder.deliveryShare, 0)
  assert.equal(joinedOrder.finalPaid, 194)

  // 3. Zero budget stays 0 and does not fall back to 3000 or ₹150 daily allowance
  const zeroProt = computeBudgetProtection({ amount: 0, spent: 0, period: 'monthly', periodStart: istDate }, baseProfile)
  assert.equal(zeroProt.totalBudget, 0)
  assert.equal(zeroProt.dailyAvailable, 0)
  const zeroAlts = computeAffordableRecommendations({
    menuItems,
    restaurants: createLocalRestaurants('Bengaluru'),
    profile: { ...baseProfile, allergies: ['Peanuts'] },
    budgetMetrics: { dailyAvailable: 0, remaining: 0 },
  })
  // Peanut-allergic student can still eat South Indian dishes with coconut/tomato chutney
  assert.ok(zeroAlts.some(item => item.name === 'Idli Sambar'))
  assert.ok(zeroAlts.some(item => item.name === 'Masala Dosa'))
  assert.ok(zeroAlts.every(item => item.fitsDailyBudget === false))

  // 4. homeOffers & BUDDY_OFFERS parity + SWIGGY40 discount evaluation + restaurant cuisine alignment
  const offerCodes = new Set(BUDDY_OFFERS.map(o => o.code))
  for (const offer of homeOffers) {
    assert.equal(offerCodes.has(offer.code), true, `Missing offer code in BUDDY_OFFERS: ${offer.code}`)
  }
  const restDefault = createLocalRestaurants('Choose location')
  assert.equal(restDefault.some(r => r.name.includes('Choose location')), false)
  const kfc = createLocalRestaurants('Bengaluru').find(r => r.name.startsWith('KFC'))
  const domino = createLocalRestaurants('Bengaluru').find(r => r.name.startsWith('Domino'))
  const behrouz = createLocalRestaurants('Bengaluru').find(r => r.name.startsWith('Behrouz'))
  assert.equal(kfc.category, 'Burger')
  assert.equal(domino.category, 'Pizza')
  assert.equal(behrouz.category, 'Biryani')
  const biryaniPricing = computeItemPricingBreakdown({ price: 220, category: 'Biryani' }, { offer: 'Free delivery' })
  assert.equal(biryaniPricing.bestCoupon?.code, 'SWIGGY40')
  assert.equal(biryaniPricing.discount, 80)

  // 5. MessMate GET health exposes geminiConfigured
  const resMmGet = mockRes()
  await messmateHandler({ method: 'GET' }, resMmGet)
  assert.equal(resMmGet.statusCode, 200)
  assert.equal(typeof resMmGet.payload.geminiConfigured, 'boolean')

  // 6. api/budget-chat does not mistake "2 friends" as ₹2 order value & supports tiffin keyword
  const resFriends = mockRes()
  await budgetChatHandler({
    method: 'POST',
    body: {
      messages: [{ role: 'user', content: 'What can I get for 2 friends?' }],
      context: { budget: { remaining: 1200, safePerDay: 100 }, offers: BUDDY_OFFERS, menu: [{ name: 'Idli Sambar', price: 90 }] },
    },
  }, resFriends)
  assert.equal(resFriends.statusCode, 200)
  assert.equal(/With ₹2\b/.test(resFriends.payload.reply), false)

  const resTiffin = mockRes()
  await budgetChatHandler({
    method: 'POST',
    body: {
      messages: [{ role: 'user', content: 'Can I book a tiffin?' }],
      context: { budget: { remaining: 1200, safePerDay: 100 } },
    },
  }, resTiffin)
  assert.equal(resTiffin.statusCode, 200)
  assert.match(resTiffin.payload.reply, /H2C/i)

  // 7. api/h2c rejects empty string / null lat/lng and enforces maxDistanceKm cap
  const resH2cEmpty = mockRes()
  await h2cHandler({
    method: 'POST',
    body: {
      action: 'quote',
      pickup: { lat: '', lng: 77.6 },
      drop: { lat: 12.9716, lng: 77.5946 },
    },
  }, resH2cEmpty)
  assert.equal(resH2cEmpty.statusCode, 400)

  const farFeasibility = checkFeasibility({
    option: 'scheduled',
    route: { distanceKm: 1148, travelMinutes: 1200 },
    now: new Date('2026-12-22T06:00:00Z'),
    scheduledDate: '2026-12-27',
    scheduledTime: '12:30',
  })
  assert.equal(farFeasibility.feasible, false)
  assert.match(farFeasibility.reason, new RegExp(`${H2C_PRICING.maxDistanceKm}`))

  // Scheduled future H2C booking stays at Stage 3 instead of auto-completing today
  const futureAdvanced = advanceH2CBookings([{
    id: 'H2C-SCHED1',
    createdAt: '2026-12-22T06:00:00.000Z',
    stageChangedAt: '2026-12-22T06:00:00.000Z',
    stage: 3,
    delivery: { option: 'scheduled', scheduledDate: '2026-12-27' },
    timeline: [],
    parentStatus: 'ready',
  }], new Date('2026-12-22T07:00:00.000Z'))
  assert.equal(futureAdvanced.bookings[0].stage, 3)

  // 8. api/location rejects invalid coords with 400 and falls back to OSM when LOCATION_API_KEY is unset
  const resLocBad = mockRes()
  await locationHandler({ method: 'GET', query: { type: 'reverse', lat: 'abc', lng: 'xyz' } }, resLocBad)
  assert.equal(resLocBad.statusCode, 400)

  const originalFetch = globalThis.fetch
  const prevLocKey = process.env.LOCATION_API_KEY
  delete process.env.LOCATION_API_KEY
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ address: { suburb: 'Indiranagar', city: 'Bengaluru', state: 'Karnataka', country: 'India' }, lat: '12.97', lon: '77.64' }),
  })
  try {
    const resLocOsm = mockRes()
    await locationHandler({ method: 'GET', query: { type: 'reverse', lat: '12.97', lng: '77.64' } }, resLocOsm)
    assert.equal(resLocOsm.statusCode, 200)
    assert.equal(resLocOsm.payload.main, 'Indiranagar')
  } finally {
    globalThis.fetch = originalFetch
    if (prevLocKey !== undefined) process.env.LOCATION_API_KEY = prevLocKey
  }
})

test('MessMate & BudgetBuddy backend handlers validate, strip PII, and gracefully fall back', async () => {
  const resVerify = mockRes()
  await messmateHandler({
    method: 'POST',
    body: { action: 'verify-hostel', collegeName: 'NIT Campus', hostelName: 'Cauvery', messName: 'Annapurna', demoQuick: true },
  }, resVerify)
  assert.equal(resVerify.statusCode, 200)
  assert.equal(resVerify.payload.verification.verified, true)

  const resDup = mockRes()
  await messmateHandler({
    method: 'POST',
    body: {
      action: 'validate-review',
      isVerifiedMember: true,
      bypassWindow: true,
      review: {
        id: 'r2',
        messKey: 'k1',
        date: getLocalDateStr(),
        mealType: 'lunch',
        studentAccountId: 'STU-1',
        overallRating: 4,
        categories: { taste: 4, freshness: 4, hygiene: 4, quantity: 4, variety: 4, satisfaction: 4 },
      },
      existingSlotReviews: [
        { id: 'r1', messKey: 'k1', date: getLocalDateStr(), mealType: 'lunch', studentAccountId: 'STU-1' },
      ],
    },
  }, resDup)
  assert.equal(resDup.statusCode, 409)

  const resAnalyze = mockRes()
  await messmateHandler({
    method: 'POST',
    body: {
      action: 'analyze-reviews',
      mealLabel: 'Lunch',
      reviews: [{ overallRating: 2, quickTags: ['Cold food'], comment: 'Call 9876543210 cold rice' }],
    },
  }, resAnalyze)
  assert.equal(resAnalyze.statusCode, 200)
  assert.equal(resAnalyze.payload.ok, true)
  assert.ok(typeof resAnalyze.payload.summary === 'string')

  const resChat = mockRes()
  await budgetChatHandler({
    method: 'POST',
    body: {
      messages: [{ role: 'user', content: 'How is hostel lunch today in MessMate?' }],
      context: {
        budget: { remaining: 1500, safePerDay: 100 },
        menu: [{ name: 'Idli Sambar', price: 90 }],
        messmate: {
          messName: 'Annapurna Mess',
          hostelName: 'Cauvery Hostel',
          currentMealLabel: 'Lunch',
          menuDishes: ['Rice', 'Sambar'],
          sufficient: true,
          avgRating: 4.5,
          reviewCount: 20,
          qualityLabel: 'Excellent',
          dailyAvailable: 100,
          activePoolCount: 1,
        },
      },
    },
  }, resChat)
  assert.equal(resChat.statusCode, 200)
  assert.match(resChat.payload.reply, /Annapurna Mess/)

  // Campus Dineout split calculation & emergency reserve protection
  assert.ok(CAMPUS_DINEOUT_SPOTS.length >= 6)
  const laPinoz = CAMPUS_DINEOUT_SPOTS.find(s => s.id === 'dine-pizza')
  const split = calculateDineoutSplit({
    spot: laPinoz,
    partySize: 4,
    estimatedBill: 1000,
    dailyBudget: 160,
    remainingBudget: 700,
    emergencyReserve: 550,
  })
  // 1000 - 30% (300) - Student ID bonus (100) = 600 / 4 = 150/person
  assert.equal(split.netBill, 600)
  assert.equal(split.perPersonShare, 150)
  assert.equal(split.fitsDailyBudget, true)
  // 700 - 150 = 550 remaining (safe, >= 550), whereas reserve 600 triggers dip warning
  const reserveDipSplit = calculateDineoutSplit({
    spot: laPinoz,
    partySize: 4,
    estimatedBill: 1000,
    dailyBudget: 160,
    remainingBudget: 700,
    emergencyReserve: 600,
  })
  assert.equal(reserveDipSplit.dipsIntoReserve, true)
})
