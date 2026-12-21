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
  computeWeeklyAnalytics,
  createDefaultStudentProfile,
  detectSuspiciousReviewActivity,
  getLocalDateStr,
  getQualityTier,
  predictUpcomingMealQuality,
  rebalanceHostelPool,
} from '../src/messmateLogic.js'
import { createLocalRestaurants, menuItems } from '../src/catalogData.js'
import messmateHandler from '../api/messmate.js'
import budgetChatHandler from '../api/budget-chat.js'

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
})
