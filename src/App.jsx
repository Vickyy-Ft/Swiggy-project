import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BadgePercent, ChevronDown, CircleUserRound, Heart, Home,
  MapPin, Menu, Monitor, Search, ShoppingBag, ShieldCheck, Smartphone, Star, User, Utensils,
  UtensilsCrossed, X, Plus, Minus, ArrowLeft, SlidersHorizontal, Clock3, Navigation
} from 'lucide-react'
import BuddyMarkdown from './BuddyMarkdown.jsx'
import FeatureTour from './FeatureTour.jsx'
import { DineoutHomeBanner, DineoutPage } from './Dineout.jsx'
import { H2CBanner, H2CPage, H2CParentPage, H2CProfilePanel, LunchboxIcon } from './H2C.jsx'
import {
  H2C_STORAGE_KEYS, advanceH2CBookings, applyH2CBudgetEntry, applyParentActionToBooking,
  isActiveBooking, loadH2CBookings, loadH2CProfile, normalizeH2CProfile, summarizeH2CForAssistant,
} from './h2cLogic.js'
import {
  BUDDY_OFFERS,
  CAMPUS_DINEOUT_SPOTS,
  DELIVERY_FEE,
  categories,
  createLocalRestaurants,
  getOfferMinimum,
  homeOffers,
  locationOptions,
  menuItems,
  planDays,
  snackCategories,
} from './catalogData.js'
import { MessMateHomeCard, MessMatePage } from './MessMate.jsx'
import { FoodTrayIcon } from './MessMateIcons.jsx'
import { MessMateProfilePanel } from './MessMateManagement.jsx'
import {
  DEFAULT_MESSMATE_CONFIG,
  MEAL_SLOTS,
  MESSMATE_STORAGE_KEYS,
  aggregateMealRatings,
  buildDefaultHistoricalReviews,
  buildDefaultHostelPools,
  buildDefaultMenus,
  buildMessKey,
  computeBudgetProtection,
  detectCurrentMealSlot,
  getLocalDateStr,
  loadStorageJson,
  normalizeStudentProfile,
  rebalanceHostelPool,
  saveStorageJson,
} from './messmateLogic.js'
import './App.css'

const demoOrders = [
  { id: 'SWG10482', date: 'Today, 12:45 PM', restaurant: 'The Biryani House', items: ['Classic Chicken Biryani', 'Gulab Jamun'], total: 348, status: 'Delivered', payment: 'UPI' },
  { id: 'SWG10361', date: 'Yesterday, 8:20 PM', restaurant: 'Pizza Paradise', items: ['Farmhouse Pizza', 'Garlic Bread'], total: 612, status: 'Delivered', payment: 'Card' },
  { id: 'SWG10244', date: '18 Dec, 1:10 PM', restaurant: 'Dosa Adda', items: ['Masala Dosa', 'Filter Coffee'], total: 228, status: 'Delivered', payment: 'Cash' },
]

const defaultBudget = {
  period: 'monthly',
  amount: 3000,
  periodStart: new Date().toISOString().slice(0, 10),
  spent: 0,
  history: [],
}

const demoOrderIds = new Set(demoOrders.map(order => order.id))

function isRealMenuPrice(item) {
  return item && typeof item.name === 'string' && Number.isFinite(Number(item.price))
}

function sortMenuByPrice(menuItems) {
  return (Array.isArray(menuItems) ? menuItems : [])
    .filter(isRealMenuPrice)
    .map(item => ({ ...item, price: Math.round(Number(item.price)) }))
    .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))
}

function uniqueByName(items) {
  return [...new Map(items.map(item => [item.name, item])).values()]
}

function getLiveMenuPicks(menuItems, dailyLimit, count = 4) {
  const sorted = sortMenuByPrice(menuItems)
  const mains = sorted.filter(item => !snackCategories.includes(item.category))
  const pool = uniqueByName(mains.length ? mains : sorted)
  const affordable = pool.filter(item => item.price <= dailyLimit)
  return (affordable.length ? affordable : pool).slice(0, count)
}

function buildMealPlan(menuItems, metrics) {
  const sorted = sortMenuByPrice(menuItems)
  const mains = sorted.filter(item => !snackCategories.includes(item.category))
  const pool = uniqueByName(mains.length ? mains : sorted)
  if (!pool.length) return []
  const dailyBudget = Math.max(Number(metrics?.safePerDay) || 0, 0)
  const affordable = pool.filter(item => item.price <= dailyBudget)
  const choices = affordable.length ? affordable : pool
  const seed = new Date().getDate()
  const used = new Set()
  return planDays.map((day, index) => {
    const start = (seed + index * 3) % choices.length
    let item = null
    for (let offset = 0; offset < choices.length; offset++) {
      const candidate = choices[(start + offset) % choices.length]
      if (!used.has(candidate.name)) { item = candidate; break }
    }
    if (!item) {
      used.clear()
      item = choices[start]
    }
    used.add(item.name)
    return {
      day,
      meal: item.name,
      category: item.category,
      cost: item.price,
      withinDailyBudget: item.price <= dailyBudget,
    }
  })
}

const STUDENT_RECIPES = [
  { id: 'rec-masala-oats', name: '10-Min Masala Oats', category: 'Homemade', price: 35, veg: true, desc: 'Simmer oats with chopped onion, tomato, peas, turmeric, and salt for 5 mins.' },
  { id: 'rec-egg-bhurji', name: 'Egg Bhurji Toast', category: 'Homemade', price: 45, veg: false, desc: 'Scramble 2 eggs with onion, green chilli, and masala. Serve with toasted bread.' },
  { id: 'rec-curd-rice', name: 'Curd Rice Tadka', category: 'South Indian', price: 30, veg: true, desc: 'Mash warm rice with curd and salt. Top with mustard seeds, curry leaves, and ginger.' },
  { id: 'rec-paneer-wrap', name: 'Paneer Bhurji Wrap', category: 'Rolls', price: 65, veg: true, desc: 'Saute crumbled paneer with capsicum and chilli powder. Roll tightly in a chapati.' },
  { id: 'rec-pb-banana', name: 'Peanut Butter Banana Toast', category: 'Healthy', price: 40, veg: true, desc: 'Spread peanut butter on whole-wheat toast and top with sliced banana and cinnamon.' },
  { id: 'rec-lemon-rice', name: 'Quick Lemon Rice', category: 'South Indian', price: 35, veg: true, desc: 'Temper mustard, peanuts, and turmeric in oil. Toss cooked rice with fresh lemon juice.' },
  { id: 'rec-veg-maggi', name: 'Loaded Veggie Maggi', category: 'Chinese', price: 30, veg: true, desc: 'Cook Maggi with carrots, peas, corn, extra chilli flakes, and a dash of soy sauce.' },
  { id: 'rec-sprouts-chaat', name: 'Protein Sprouts Chaat', category: 'Healthy', price: 35, veg: true, desc: 'Mix steamed moong sprouts with onion, tomato, chaat masala, coriander, and lemon.' },
  { id: 'rec-dal-khichdi', name: 'One-Pot Dal Khichdi', category: 'North Indian', price: 40, veg: true, desc: 'Pressure cook rice, moong dal, turmeric, and jeera. Finish with a spoon of ghee.' },
  { id: 'rec-besan-chilla', name: 'Besan Chilla (2 pcs)', category: 'Homemade', price: 35, veg: true, desc: 'Whisk gram flour, water, onion, and ajwain. Pan-cook crisp on both sides.' },
  { id: 'rec-bread-upma', name: 'Masala Bread Upma', category: 'South Indian', price: 30, veg: true, desc: 'Cube leftover bread and toss with tempered onion, tomato, curry leaves, and chilli.' },
  { id: 'rec-aloo-poha', name: 'Aloo Poha', category: 'Homemade', price: 30, veg: true, desc: 'Rinse flattened rice, saute diced potato and peanuts with mustard seeds, mix and steam.' },
  { id: 'rec-chana-salad', name: 'Chickpea Salad Bowl', category: 'Healthy', price: 45, veg: true, desc: 'Toss boiled chana with cucumber, onion, tomato, roasted cumin, and lime juice.' },
  { id: 'rec-tomato-pasta', name: 'Desi Tomato Pasta', category: 'Chinese', price: 55, veg: true, desc: 'Boil pasta and toss in garlic, tomato puree, oregano, chilli flakes, and cheese.' },
  { id: 'rec-veg-sandwich', name: 'Grilled Veg Sandwich', category: 'Homemade', price: 40, veg: true, desc: 'Layer cucumber, tomato, potato, and mint chutney between buttered bread slices.' },
  { id: 'rec-cold-coffee', name: 'Hostel Cold Coffee', category: 'Coffee', price: 25, veg: true, desc: 'Shake instant coffee, cold milk, sugar, and ice in a bottle for 30 seconds until frothy.' },
]

function buildRecipePicks(menuItems, metrics) {
  const sorted = sortMenuByPrice(menuItems)
  const baseItems = sorted.filter(item => Number(item.id) < 300)
  const pool = baseItems.length >= 4 ? baseItems : sorted
  const dailyBudget = Math.max(Number(metrics?.safePerDay) || 0, 0)
  const affordable = pool.filter(item => item.price <= Math.max(dailyBudget, 100))
  const source = affordable.length >= 4 ? affordable : pool
  const seenCategories = new Set()
  const picks = []
  for (const item of source) {
    if (seenCategories.has(item.category)) continue
    seenCategories.add(item.category)
    picks.push(item)
    if (picks.length === 10) break
  }
  return [...STUDENT_RECIPES, ...picks]
}

const H2C_OPTION_LABELS = { express: 'Express', scheduled: 'Scheduled', pooled: 'Smart Pooled' }

function readAppRoute() {
  try {
    const path = window.location.pathname.replace(/\/+$/, '') || '/'
    const search = window.location.search || ''
    if (path === '/h2c/parent') return { name: 'h2c-parent', search }
    if (path === '/h2c') {
      const params = new URLSearchParams(search)
      return {
        name: 'h2c',
        search,
        mode: params.get('mode') || '',
        booking: params.get('booking') || '',
        rebook: params.get('rebook') || '',
      }
    }
    if (path === '/messmate') {
      const params = new URLSearchParams(search)
      return {
        name: 'messmate',
        search,
        tab: params.get('tab') || 'today',
        action: params.get('action') || '',
      }
    }
    if (path === '/dineout') return { name: 'dineout', search }
    return { name: 'home', search: '' }
  } catch {
    return { name: 'home', search: '' }
  }
}

function buildBuddyLocalReply(rawQuestion, { menuItems, metrics, cart, cartTotal, mealPlan, h2cSummary, messmateSummary }) {
  const question = String(rawQuestion || '').toLowerCase()
  const menu = sortMenuByPrice(menuItems)
  const remaining = Number(metrics.remaining) || 0
  const safePerDay = Number(metrics.safePerDay) || 0
  const picks = getLiveMenuPicks(menu, safePerDay > 0 ? safePerDay : 0, 4)
  const allWithinDailyBudget = safePerDay > 0 && picks.length > 0 && picks.every(item => item.price <= safePerDay)
  const dishList = picks.map(item => `${item.name} ₹${item.price}`).join(', ')
  const cartItems = Array.isArray(cart) ? cart : []
  const cartSubtotal = Number(cartTotal) || 0
  const deliveryFee = cartItems.length ? DELIVERY_FEE : 0
  const offers = BUDDY_OFFERS
  const rupee = value => `₹${Math.round(Number(value) || 0)}`
  const h2c = h2cSummary || {}
  const comparison = h2c.comparison
  const asksH2C = /h2c|lunchbox|lunch box|bring my lunch|homemade lunch|home 2 campus|tiffin|dabba|home food|packed lunch/.test(question)
  const asksCompare = question.includes('compare') && Boolean(comparison)

  if (comparison && (asksH2C || asksCompare)) {
    const c = comparison
    const parts = []
    parts.push(`Cheapest guaranteed H2C option: ${c.cheapestGuaranteedH2COption.label} at ${rupee(c.cheapestGuaranteedH2COption.fee)} (${c.distanceKm} km, about ${c.travelMinutes} min).`)
    if (c.restaurant) {
      parts.push(`Cheapest live restaurant meal: ${c.restaurant.dishName} ${rupee(c.restaurant.dishPrice)} + ${rupee(c.restaurant.deliveryFee)} delivery = ${rupee(c.restaurant.total)}.`)
    }
    parts.push(`Recommended for your budget: ${c.recommended.label} at ${rupee(c.recommended.fee)}. Budget remaining after it: ${rupee(c.budgetAfterRecommended)} (${rupee(c.dailySafeAfterRecommended)}/day safe).`)
    if (c.poolSuggestion) {
      parts.push(`Smart Pooled: ${rupee(c.poolSuggestion.feePerStudentWithOneBuddy)} per student with 1 nearby student and ${rupee(c.poolSuggestion.feePerStudentWithTwoBuddies)} with 2, saving up to ${rupee(c.poolSuggestion.savingsVsExpressWithOneBuddy)} vs Express (pool match is not guaranteed).`)
    }
    parts.push(`Express ${rupee(c.expressFee)} · Scheduled ${rupee(c.scheduledFee)}.`)
    return parts.map(part => `- ${part}`).join('\n')
  }
  if (asksH2C) {
    const activeCount = Array.isArray(h2c.activeBookings) ? h2c.activeBookings.length : 0
    return `No saved H2C route is available yet to compare lunchbox charges with restaurant meal totals.${activeCount ? ` You have ${activeCount} active H2C booking(s).` : ''} Add your home pickup and college drop in H2C, or use Bring My Lunch to start. Budget remaining: ${rupee(remaining)} (${rupee(safePerDay)}/day).`
  }

  if (messmateSummary && /mess|messmate|hostel food|canteen|breakfast|lunch|snacks|dinner/.test(question)) {
    const ratingLine = messmateSummary.sufficient
      ? `${messmateSummary.avgRating}/5 from ${messmateSummary.reviewCount} verified reviews (${messmateSummary.qualityLabel})`
      : `Not enough reviews yet (${messmateSummary.reviewCount || 0}/10 verified reviews)`
    const dishes = messmateSummary.menuDishes?.length ? messmateSummary.menuDishes.join(', ') : 'menu pending'
    return `${messmateSummary.messName} (${messmateSummary.hostelName}) ${messmateSummary.currentMealLabel}: ${dishes}. Status: ${ratingLine}. Daily safe spend after reserve: ${rupee(messmateSummary.dailyAvailable)}.${picks.length ? ` Live affordable picks: ${dishList}.` : ''}`
  }

  if (question.includes('recipe') || question.includes('cook') || question.includes('ingredients')) {
    const pick = picks[0]
    return pick
      ? `${pick.name} is on the live menu for ${rupee(pick.price)} — ${pick.desc}`
      : 'No live menu items are available right now.'
  }
  if (question.includes('pool') || question.includes('hostel') || question.includes('share')) {
    if (!cartItems.length) {
      return `Add items to your cart to see the live delivery fee split. Live picks within your budget: ${dishList || 'none available'}.`
    }
    return `Your cart has ${cartItems.reduce((sum, item) => sum + Number(item.qty), 0)} item(s) with a ${rupee(deliveryFee)} delivery fee. Splitting it across your hostel or group lowers the per-person share. Live value picks: ${dishList}.`
  }
  if (question.includes('coupon') || question.includes('offer')) {
    return `Live offers: ${offers.map(item => `${item.code} — ${item.title} (min ${rupee(item.minimum)})`).join('; ')}.`
  }
  if (question.includes('plan') || question.includes('week')) {
    if (!mealPlan?.length) return 'No live menu items are available to plan meals right now.'
    const planTotal = mealPlan.reduce((sum, item) => sum + item.cost, 0)
    return `Live 7-day plan from the current menu (total ${rupee(planTotal)}): ${mealPlan.map(item => `${item.day.slice(0, 3)} ${item.meal} ${rupee(item.cost)}`).join(', ')}. Safe/day: ${rupee(safePerDay)}.`
  }
  if (question.includes('cheap') || question.includes('alternative') || question.includes('meal') || question.includes('affordable') || question.includes('suggest')) {
    return picks.length
      ? allWithinDailyBudget
        ? `Live affordable picks: ${dishList}. Each pick is within your ${rupee(safePerDay)}/day safe-to-spend (${rupee(remaining)} total remaining).`
        : `Lowest live menu picks: ${dishList}. Your safe-to-spend is ${rupee(safePerDay)}/day and ${rupee(remaining)} total remaining.`
      : 'No live menu items are available right now.'
  }
  if (question.includes('cart') || question.includes('order')) {
    if (!cartItems.length) {
      return `Your cart is empty. Budget remaining: ${rupee(remaining)} (${rupee(safePerDay)}/day). Live picks: ${dishList || 'none available'}.`
    }
    return `Your cart: ${cartItems.map(item => `${item.qty} × ${item.name} at ${rupee(item.price)} each`).join(', ')}. Subtotal ${rupee(cartSubtotal)}, delivery ${rupee(deliveryFee)}, estimated total ${rupee(cartSubtotal + deliveryFee)}. Budget remaining: ${rupee(remaining)}.`
  }
  const amount = extractOrderAmount(question)
  if (Number.isFinite(amount) && amount > 0) {
    const eligible = offers.filter(item => amount >= item.minimum)
    const nextOffer = offers.filter(item => amount < item.minimum).sort((a, b) => a.minimum - b.minimum)[0]
    if (eligible.length) {
      return `With ${rupee(amount)}, live offers you qualify for: ${eligible.map(item => `${item.code} (${item.title})`).join('; ')}.`
    }
    if (nextOffer) {
      return `With ${rupee(amount)}, add ${rupee(nextOffer.minimum - amount)} more to unlock ${nextOffer.code} (${nextOffer.title}).`
    }
  }
  return `You have ${rupee(remaining)} remaining (${rupee(safePerDay)}/day). Live menu picks: ${dishList || 'none available'}.`
}

function extractOrderAmount(rawQuestion) {
  const text = String(rawQuestion || '').trim()
  const currencyMatch = text.match(/(?:₹|rs\.?|inr)\s*(\d+)/i) || text.match(/(\d+)\s*(?:₹|rs\.?|inr|rupees?)/i)
  if (currencyMatch) return Number(currencyMatch[1])
  const standaloneMatch = text.match(/^\s*(\d+)\s*$/)
  if (standaloneMatch) return Number(standaloneMatch[1])
  const orderPhraseMatch = text.match(/(?:order|cart|bill|spend|worth|of|under|above|for)\s*₹?\s*(\d{2,5})(?!\s*(?:friends?|people|students?|persons?|days?|weeks?|months?|mins?|minutes?|hours?|km))/i)
  return orderPhraseMatch ? Number(orderPhraseMatch[1]) : NaN
}

function getIstMinutesOfDay(date) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)
    const hour = Number(parts.find(p => p.type === 'hour')?.value || 0)
    const minute = Number(parts.find(p => p.type === 'minute')?.value || 0)
    return hour * 60 + minute
  } catch {
    return date.getHours() * 60 + date.getMinutes()
  }
}

function parseClockMinutes(hhmm, fallbackMinutes) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim())
  if (!match) return fallbackMinutes
  return Math.min(23, Number(match[1])) * 60 + Math.min(59, Number(match[2]))
}

function isWithinQuietHours(settings, nowDate = new Date()) {
  if (!settings?.quietHoursEnabled) return false
  const startMin = parseClockMinutes(settings.quietStart, 22 * 60 + 30)
  const endMin = parseClockMinutes(settings.quietEnd, 7 * 60)
  const nowMin = getIstMinutesOfDay(nowDate)
  if (startMin === endMin) return false
  return startMin > endMin ? (nowMin >= startMin || nowMin < endMin) : (nowMin >= startMin && nowMin < endMin)
}

function isFreeDeliveryRestaurant(restaurantName, restaurants = []) {
  const normalized = String(restaurantName || '').trim().toLowerCase()
  if (!normalized) return false
  const baseName = normalized.split(' · ')[0]
  const match = restaurants.find(r => {
    const name = String(r.name || '').trim().toLowerCase()
    return name === normalized || name.split(' · ')[0] === baseName
  })
  return String(match?.offer || '').toLowerCase().includes('free delivery')
}

function computeCartBill(cart = [], restaurants = []) {
  const itemTotal = cart.reduce((sum, i) => sum + Number(i.price || 0) * Number(i.qty || 1), 0)
  if (!cart.length) {
    return { itemTotal: 0, deliveryFee: 0, packagingFee: 0, platformFee: 0, gst: 0, hasMessMateItems: false, autoCoupon: '', autoDiscount: 0, preCouponTotal: 0 }
  }
  const hasMessMateItems = cart.some(i => i.source === 'messmate')
  const allFreeDelivery = cart.every(i => Boolean(i.freeDelivery) || isFreeDeliveryRestaurant(i.restaurant, restaurants))
  const deliveryFee = allFreeDelivery ? 0 : DELIVERY_FEE
  const packagingFee = hasMessMateItems
    ? cart.reduce((sum, i) => sum + (i.source === 'messmate' ? Number(i.packagingFee || 0) * Number(i.qty || 1) : 0), 0)
    : 0
  const platformFee = hasMessMateItems
    ? cart.reduce((max, i) => Math.max(max, i.source === 'messmate' ? Number(i.platformFee || 0) : 0), 0)
    : 0
  const gst = hasMessMateItems
    ? cart.reduce((sum, i) => sum + (i.source === 'messmate' ? Math.round((Number(i.gst || 0) || Math.round(Number(i.price || 0) * 0.05)) * Number(i.qty || 1)) : 0), 0)
    : 0
  const messmateAutoCoupons = [...new Set(cart.map(i => i.autoCoupon).filter(Boolean))]
  const autoCoupon = hasMessMateItems && messmateAutoCoupons.length === 1 ? messmateAutoCoupons[0] : ''
  const autoDiscount = computeCouponDiscount(autoCoupon, itemTotal, deliveryFee)
  const preCouponTotal = itemTotal + deliveryFee + packagingFee + platformFee + gst
  return { itemTotal, deliveryFee, packagingFee, platformFee, gst, hasMessMateItems, autoCoupon, autoDiscount, preCouponTotal }
}

function getCheckoutCoupons(itemTotal, deliveryFee) {
  return [
    { code: 'SWIGGY60', title: '60% OFF up to ₹120', detail: 'On orders above ₹249', min: 249, discount: Math.min(Math.round(itemTotal * 0.6), 120) },
    { code: 'FLAT125', title: 'Flat ₹125 OFF', detail: 'On orders above ₹499', min: 499, discount: 125 },
    { code: 'FREEDEL', title: 'Free delivery', detail: deliveryFee > 0 ? `Save ₹${deliveryFee} on delivery` : 'Delivery already free on your cart', min: 0, discount: deliveryFee },
    { code: 'BOGO', title: 'Buy 1 Get 1', detail: 'On orders above ₹299', min: 299, discount: Math.min(Math.round(itemTotal * 0.5), 150) },
    { code: 'SWIGGY40', title: '40% OFF up to ₹80', detail: 'On orders above ₹199', min: 199, discount: Math.min(Math.round(itemTotal * 0.4), 80) },
    { code: 'WELCOME75', title: '₹75 OFF', detail: 'On orders above ₹299', min: 299, discount: 75 },
  ]
}

function computeCouponDiscount(code, itemTotal, deliveryFee) {
  const normalized = String(code || '').trim().toUpperCase()
  if (!normalized) return 0
  const match = getCheckoutCoupons(itemTotal, deliveryFee).find(c => c.code === normalized)
  if (!match || itemTotal < match.min) return 0
  return match.discount
}

function loadBudget() {
  try {
    const saved = window.localStorage.getItem('swiggy-budget')
    if (!saved) return defaultBudget
    const parsed = JSON.parse(saved)
    delete parsed.mealPlan
    return { ...defaultBudget, ...parsed, history: Array.isArray(parsed.history) ? parsed.history : [] }
  } catch {
    return defaultBudget
  }
}

function getBudgetMetrics(budget) {
  const now = new Date()
  const start = new Date(`${budget.periodStart}T00:00:00`)
  const periodDays = budget.period === 'weekly' ? 7 : 30
  const elapsed = Math.max(0, Math.floor((now - start) / 86400000))
  const daysRemaining = Math.max(1, periodDays - elapsed)
  const amount = Math.max(0, Number(budget.amount) || 0)
  const spent = Math.max(0, Number(budget.spent) || 0)
  const remaining = Math.max(amount - spent, 0)
  const safePerDay = Math.max(Math.floor(remaining / daysRemaining), 0)
  const percentage = amount > 0 ? Math.min((spent / amount) * 100, 100) : (spent > 0 ? 100 : 0)
  const indicator = percentage >= 90 ? 'red' : percentage >= 70 ? 'yellow' : 'green'
  return { daysRemaining, remaining, safePerDay, percentage, indicator, spent }
}

function App() {
  const [page, setPage] = useState('home')
  const [cart, setCart] = useState(() => {
    const saved = loadStorageJson('swiggy-cart', [])
    return Array.isArray(saved) ? saved : []
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [selectedRestaurant, setSelectedRestaurant] = useState(null)
  const [search, setSearch] = useState('')
  const [liked, setLiked] = useState(() => {
    const saved = loadStorageJson('swiggy-liked', [])
    return Array.isArray(saved) ? saved : []
  })
  const [filter, setFilter] = useState('All')
  const [homeFilter, setHomeFilter] = useState('All')
  const [locationOpen, setLocationOpen] = useState(false)
  const [location, setLocation] = useState(() => {
    const saved = loadStorageJson('swiggy-location', null)
    if (saved && typeof saved === 'object' && saved.main) return saved
    return { main: 'Choose location', detail: 'Set your delivery location', lat: null, lng: null }
  })
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [orderPlaced, setOrderPlaced] = useState(false)
  const [budgetBuddyOpen, setBudgetBuddyOpen] = useState(false)
  const [budget, setBudget] = useState(loadBudget)
  const [accountSection, setAccountSection] = useState('')
  const [trackedOrderId, setTrackedOrderId] = useState('')
  const [demoUser, setDemoUser] = useState(() => window.localStorage.getItem('swiggy-demo-user'))
  const [addressEditOpen, setAddressEditOpen] = useState(false)
  const [returnToAddressEditor, setReturnToAddressEditor] = useState(false)
  const [returnToCart, setReturnToCart] = useState(false)
  const [returnToCheckout, setReturnToCheckout] = useState(false)
  const [savedAddress, setSavedAddress] = useState(() => {
    try {
      const saved = window.localStorage.getItem('swiggy-saved-address')
      if (!saved) return null
      const parsed = JSON.parse(saved)
      if (parsed?.main === 'Koramangala' && parsed?.detail === 'Bengaluru, Karnataka') return null
      return parsed
    } catch {
      return null
    }
  })
  const [orders, setOrders] = useState(() => {
    try {
      const saved = window.localStorage.getItem('swiggy-order-history')
      return saved ? JSON.parse(saved) : demoOrders
    } catch {
      return demoOrders
    }
  })
  const [route, setRoute] = useState(readAppRoute)
  const [navMenuOpen, setNavMenuOpen] = useState(false)
  const [mobilePreview, setMobilePreview] = useState(false)
  const navMenuRef = useRef(null)
  const [h2cBookings, setH2cBookings] = useState(loadH2CBookings)
  const [h2cProfile, setH2cProfile] = useState(loadH2CProfile)
  const h2cBookingsRef = useRef(h2cBookings)
  const locationRestaurants = useMemo(() => createLocalRestaurants(location.main), [location.main])

  // MessMate AI state (persisted cleanly in localStorage)
  const [messmateProfile, setMessmateProfile] = useState(() =>
    normalizeStudentProfile(loadStorageJson(MESSMATE_STORAGE_KEYS.profile, null), h2cProfile, budget)
  )
  const [messmateConfig, setMessmateConfig] = useState(() => ({
    ...DEFAULT_MESSMATE_CONFIG,
    ...loadStorageJson(MESSMATE_STORAGE_KEYS.config, {}),
  }))
  const [messmateMenus, setMessmateMenus] = useState(() => {
    const today = getLocalDateStr()
    const key = buildMessKey(messmateProfile)
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.menus, null)
    const defaults = buildDefaultMenus(today, key)
    if (!saved || typeof saved !== 'object') return defaults
    return { ...defaults, ...saved }
  })
  const [messmateReviews, setMessmateReviews] = useState(() => {
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.reviews, null)
    if (Array.isArray(saved) && saved.length > 0) return saved
    return buildDefaultHistoricalReviews(getLocalDateStr(), buildMessKey(messmateProfile))
  })
  const [messmatePools, setMessmatePools] = useState(() => {
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.pools, null)
    if (Array.isArray(saved) && saved.length > 0) return saved
    return buildDefaultHostelPools(buildMessKey(messmateProfile), messmateProfile)
  })
  const [messmateHygiene, setMessmateHygiene] = useState(() => {
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.hygieneReports, [])
    return Array.isArray(saved) ? saved : []
  })
  const [messmateAnnouncements, setMessmateAnnouncements] = useState(() => {
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.announcements, [])
    return Array.isArray(saved) ? saved : []
  })
  const [messmateDishPrefs, setMessmateDishPrefs] = useState(() => {
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.preferences, {})
    return saved && typeof saved === 'object' ? saved : {}
  })
  const [messmateDemoScenario, setMessmateDemoScenario] = useState(() =>
    loadStorageJson(MESSMATE_STORAGE_KEYS.demoScenario, 'live')
  )
  const [messmateNotifSettings, setMessmateNotifSettings] = useState(() => ({
    quietHoursEnabled: true,
    quietStart: '22:30',
    quietEnd: '07:00',
    categories: {
      todaysMenu: true,
      ratingReminders: true,
      lowRatedAlerts: true,
      alternatives: true,
      hostelPools: true,
      budgetWarnings: true,
      favouriteFood: true,
      mealPredictions: true,
    },
    ...loadStorageJson(MESSMATE_STORAGE_KEYS.notifSettings, {}),
  }))
  const [messmateReadNotifs, setMessmateReadNotifs] = useState(() => {
    const saved = loadStorageJson(MESSMATE_STORAGE_KEYS.notifications, [])
    return Array.isArray(saved) ? saved : []
  })
  const [dineoutBookings, setDineoutBookings] = useState(() => {
    const saved = loadStorageJson('swiggy-dineout-bookings', [])
    return Array.isArray(saved) ? saved : []
  })

  useEffect(() => { saveStorageJson('swiggy-cart', cart) }, [cart])
  useEffect(() => { saveStorageJson('swiggy-liked', liked) }, [liked])
  useEffect(() => { saveStorageJson('swiggy-location', location) }, [location])
  useEffect(() => { saveStorageJson('swiggy-dineout-bookings', dineoutBookings) }, [dineoutBookings])

  useEffect(() => {
    if (savedAddress) {
      window.localStorage.setItem('swiggy-saved-address', JSON.stringify(savedAddress))
    } else {
      window.localStorage.removeItem('swiggy-saved-address')
    }
  }, [savedAddress])

  useEffect(() => {
    const now = new Date()
    const start = new Date(`${budget.periodStart}T00:00:00`)
    const periodDays = budget.period === 'weekly' ? 7 : 30
    const elapsed = Math.floor((now - start) / 86400000)
    if (elapsed >= periodDays) {
      setBudget(previous => ({
        ...previous,
        periodStart: now.toISOString().slice(0, 10),
        spent: 0,
        history: [],
      }))
    } else {
      window.localStorage.setItem('swiggy-budget', JSON.stringify(budget))
    }
  }, [budget])

  useEffect(() => {
    const onPop = () => {
      setRoute(readAppRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const titles = {
      h2c: 'H2C · Home 2 Campus — Swiggy',
      'h2c-parent': 'Parent Confirmation · H2C — Swiggy',
      messmate: 'MessMate · Hostel Food & Budget — Swiggy',
      dineout: 'Campus Dineout & Squad Split — Swiggy',
    }
    document.title = titles[route.name] || 'Swiggy — Good food is just a few clicks away'
  }, [route.name])

  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.profile, messmateProfile) }, [messmateProfile])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.config, messmateConfig) }, [messmateConfig])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.menus, messmateMenus) }, [messmateMenus])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.reviews, messmateReviews) }, [messmateReviews])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.pools, messmatePools) }, [messmatePools])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.hygieneReports, messmateHygiene) }, [messmateHygiene])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.announcements, messmateAnnouncements) }, [messmateAnnouncements])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.preferences, messmateDishPrefs) }, [messmateDishPrefs])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.demoScenario, messmateDemoScenario) }, [messmateDemoScenario])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.notifSettings, messmateNotifSettings) }, [messmateNotifSettings])
  useEffect(() => { saveStorageJson(MESSMATE_STORAGE_KEYS.notifications, messmateReadNotifs) }, [messmateReadNotifs])

  useEffect(() => {
    h2cBookingsRef.current = h2cBookings
    try {
      window.localStorage.setItem(H2C_STORAGE_KEYS.bookings, JSON.stringify(h2cBookings))
    } catch {
      // localStorage can be unavailable in private browsing; H2C still works in memory.
    }
  }, [h2cBookings])

  useEffect(() => {
    try {
      window.localStorage.setItem(H2C_STORAGE_KEYS.profile, JSON.stringify(h2cProfile))
    } catch {
      // ignore storage failures
    }
  }, [h2cProfile])

  useEffect(() => {
    const onStorage = event => {
      if (event.key === H2C_STORAGE_KEYS.bookings) {
        const next = loadH2CBookings()
        h2cBookingsRef.current = next
        setH2cBookings(next)
      } else if (event.key === H2C_STORAGE_KEYS.profile) {
        setH2cProfile(loadH2CProfile())
      } else if (event.key === 'swiggy-budget' && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue)
          if (parsed && typeof parsed === 'object') setBudget(previous => ({ ...previous, ...parsed }))
        } catch {
          // ignore malformed cross-tab budget payloads
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    const tick = () => {
      const current = h2cBookingsRef.current || []
      if (!current.length) return
      const result = advanceH2CBookings(current, new Date())
      if (!result || result.bookings === current) return
      h2cBookingsRef.current = result.bookings
      setH2cBookings(result.bookings)
      for (const credit of result.credits || []) {
        setBudget(previous => applyH2CBudgetEntry(previous, credit))
      }
    }
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const h2cAssistantSummary = useMemo(
    () => summarizeH2CForAssistant({
      profile: h2cProfile,
      bookings: h2cBookings,
      menuItems,
      metrics: getBudgetMetrics(budget),
      budget,
    }),
    [h2cProfile, h2cBookings, budget, menuItems]
  )

  const [appNowMs, setAppNowMs] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setAppNowMs(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [])

  const messmateTodayStr = getLocalDateStr(new Date(appNowMs))
  const messmateMessKey = buildMessKey(messmateProfile)
  const messmateCurrentSlot = detectCurrentMealSlot(new Date(appNowMs), messmateProfile.mealTimings)
  const messmateTodayMenu = messmateMenus[`${messmateMessKey}::${messmateTodayStr}`] || null
  const messmateCurrentSlotSummary = useMemo(
    () => aggregateMealRatings(messmateReviews, {
      messKey: messmateMessKey,
      date: messmateTodayStr,
      mealType: messmateCurrentSlot,
      config: messmateConfig,
    }),
    [messmateReviews, messmateMessKey, messmateTodayStr, messmateCurrentSlot, messmateConfig]
  )
  const messmateBudgetProtection = useMemo(
    () => computeBudgetProtection(budget, messmateProfile),
    [budget, messmateProfile]
  )
  const messmateActivePools = useMemo(
    () => messmatePools.filter(p => p && p.messKey === messmateMessKey && p.status !== 'cancelled' && new Date(p.expiresAt).getTime() > appNowMs),
    [messmatePools, messmateMessKey, appNowMs]
  )
  const messmateNotifications = useMemo(() => {
    const items = []
    const cats = messmateNotifSettings.categories || {}
    const slotLabel = MEAL_SLOTS.find(s => s.key === messmateCurrentSlot)?.label || 'Lunch'
    const menuDishes = (messmateTodayMenu?.meals?.[messmateCurrentSlot] || []).map(d => (typeof d === 'string' ? d : d.name))
    const readSet = new Set(messmateReadNotifs)
    const inQuietHours = isWithinQuietHours(messmateNotifSettings, new Date(appNowMs))
    if (inQuietHours) {
      items.push({
        id: 'quiet-hours-active',
        categoryLabel: 'Quiet Hours',
        title: `Quiet hours active (${messmateNotifSettings.quietStart || '22:30'}–${messmateNotifSettings.quietEnd || '07:00'} IST)`,
        body: 'Routine meal & pool alerts are muted during quiet hours.',
        timeLabel: 'Muted',
        actionTab: 'today',
        actionSlot: messmateCurrentSlot,
        actionLabel: 'View Menu',
        tone: 'neutral',
        read: true,
      })
    }
    if (!inQuietHours && cats.todaysMenu && menuDishes.length) {
      items.push({
        id: `menu-${messmateTodayStr}-${messmateCurrentSlot}`,
        categoryLabel: "Today's Hostel Menu",
        title: `${slotLabel} menu at ${messmateProfile.messName}`,
        body: menuDishes.join(', '),
        timeLabel: 'Today',
        actionTab: 'today',
        actionSlot: messmateCurrentSlot,
        actionLabel: 'View Menu',
        tone: 'orange',
        read: readSet.has(`menu-${messmateTodayStr}-${messmateCurrentSlot}`),
      })
    }
    if (!inQuietHours && cats.lowRatedAlerts && messmateCurrentSlotSummary.quality.sufficient && messmateCurrentSlotSummary.avgRating < 3.0) {
      items.push({
        id: `low-${messmateTodayStr}-${messmateCurrentSlot}`,
        categoryLabel: 'Low-Rated Meal Alert',
        title: `${slotLabel} rated ${messmateCurrentSlotSummary.avgRating}/5 (${messmateCurrentSlotSummary.totalReviews} reviews)`,
        body: `Explore affordable alternatives within ₹${messmateBudgetProtection.dailyAvailable}/day.`,
        timeLabel: 'Live',
        actionTab: 'alternatives',
        actionLabel: 'Show Alternatives',
        tone: 'orange',
        read: readSet.has(`low-${messmateTodayStr}-${messmateCurrentSlot}`),
      })
    }
    if (!inQuietHours && cats.hostelPools && messmateActivePools.length) {
      items.push({
        id: `pools-${messmateTodayStr}-${messmateActivePools.length}`,
        categoryLabel: 'Available Hostel Pools',
        title: `${messmateActivePools.length} shared delivery pool(s) open for ${messmateProfile.hostelName}`,
        body: 'Split delivery fees with hostelmates and collect with your private OTP.',
        timeLabel: 'Active',
        actionTab: 'pools',
        actionLabel: 'View Pools',
        tone: 'green',
        read: readSet.has(`pools-${messmateTodayStr}-${messmateActivePools.length}`),
      })
    }
    if (cats.budgetWarnings && messmateBudgetProtection.inEmergencyZone) {
      items.push({
        id: `reserve-${messmateTodayStr}`,
        categoryLabel: 'Budget Warning',
        title: 'Month-end emergency reserve warning',
        body: `Remaining budget (₹${messmateBudgetProtection.remaining}) is near your protected ₹${messmateBudgetProtection.emergencyReserve} reserve.`,
        timeLabel: 'BudgetBuddy',
        actionTab: 'alternatives',
        actionLabel: 'Check Budget',
        tone: 'red',
        read: readSet.has(`reserve-${messmateTodayStr}`),
      })
    }
    return items
  }, [
    messmateNotifSettings,
    messmateCurrentSlot,
    messmateTodayMenu,
    messmateReadNotifs,
    messmateTodayStr,
    messmateProfile,
    messmateCurrentSlotSummary,
    messmateBudgetProtection,
    messmateActivePools.length,
  ])
  const messmateAssistantSummary = useMemo(() => {
    const slotObj = MEAL_SLOTS.find(s => s.key === messmateCurrentSlot) || MEAL_SLOTS[1]
    return {
      mode: messmateProfile.mode,
      collegeName: messmateProfile.collegeName,
      hostelName: messmateProfile.hostelName,
      messName: messmateProfile.messName,
      currentMeal: messmateCurrentSlot,
      currentMealLabel: slotObj.label,
      menuDishes: (messmateTodayMenu?.meals?.[messmateCurrentSlot] || []).map(d => (typeof d === 'string' ? d : d.name)),
      avgRating: messmateCurrentSlotSummary.avgRating,
      reviewCount: messmateCurrentSlotSummary.totalReviews,
      sufficient: messmateCurrentSlotSummary.quality.sufficient,
      qualityLabel: messmateCurrentSlotSummary.quality.label,
      activePoolCount: messmateActivePools.length,
      dailyAvailable: messmateBudgetProtection.dailyAvailable,
      emergencyReserve: messmateBudgetProtection.emergencyReserve,
    }
  }, [messmateProfile, messmateCurrentSlot, messmateTodayMenu, messmateCurrentSlotSummary, messmateActivePools.length, messmateBudgetProtection])

  const updateSelectedLocation = (next) => {
    setLocation(next)
    setSelectedRestaurant(null)
    setLocationOpen(false)
    if (returnToAddressEditor) {
      setSavedAddress(previous => ({
        label: previous?.label || 'Home',
        line: next.main === 'Current location' ? 'Current location' : (previous?.line || ''),
        main: next.main,
        detail: next.detail,
        lat: next.lat,
        lng: next.lng,
      }))
      setAddressEditOpen(true)
      setReturnToAddressEditor(false)
    } else if (returnToCheckout) {
      setCheckoutOpen(true)
      setReturnToCheckout(false)
    } else if (returnToCart) {
      setCartOpen(true)
      setReturnToCart(false)
    }
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0)
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const cartBill = useMemo(() => computeCartBill(cart, locationRestaurants), [cart, locationRestaurants])

  const filteredRestaurants = useMemo(() => {
    return locationRestaurants.filter(r => {
      const query = search.toLowerCase()
      const restaurantMatches = r.name.toLowerCase().includes(query) ||
        r.cuisine.toLowerCase().includes(query) ||
        r.category.toLowerCase().includes(query)
      const dishMatches = menuItems.some(item =>
        item.category === r.category &&
        (item.name.toLowerCase().includes(query) || item.category.toLowerCase().includes(query))
      )
      const matchesSearch = restaurantMatches || dishMatches
      const matchesFilter = filter === 'All' || (filter === 'Pure Veg' ? r.veg : true)
      return matchesSearch && matchesFilter
    })
  }, [search, filter, locationRestaurants])

  const addToCart = (item, restaurantName, meta = {}) => setCart(prev => {
    const resolvedFreeDelivery = Boolean(meta.freeDelivery) || isFreeDeliveryRestaurant(restaurantName, locationRestaurants)
    const found = prev.find(i => i.id === item.id)
    return found
      ? prev.map(i => i.id === item.id ? { ...i, qty: i.qty + 1, ...(meta.source ? meta : {}), freeDelivery: i.freeDelivery ?? resolvedFreeDelivery } : i)
      : [...prev, { ...item, ...meta, freeDelivery: resolvedFreeDelivery, qty: 1, restaurant: restaurantName || '' }]
  })
  const changeQty = (id, delta) => setCart(prev => prev.map(i => i.id === id ? { ...i, qty: i.qty + delta } : i).filter(i => i.qty > 0))
  const toggleLike = id => setLiked(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const navigate = (next) => {
    setNavMenuOpen(false)
    if (window.location.pathname !== '/' || window.location.search) {
      window.history.pushState({}, '', '/')
      setRoute(readAppRoute())
    }
    setPage(next)
    setSelectedRestaurant(null)
    window.scrollTo(0, 0)
  }

  const applyBudgetEntry = (entry) => {
    if (!entry) return
    setBudget(previous => applyH2CBudgetEntry(previous, entry))
  }

  const commitH2CBookings = (nextBookings) => {
    h2cBookingsRef.current = nextBookings
    setH2cBookings(nextBookings)
  }

  const goRoute = (path, options = {}) => {
    setNavMenuOpen(false)
    if (options.replace) window.history.replaceState({}, '', path)
    else window.history.pushState({}, '', path)
    setRoute(readAppRoute())
    window.scrollTo(0, 0)
  }

  const openH2C = (options = {}) => {
    const params = new URLSearchParams()
    if (options.mode) params.set('mode', options.mode)
    if (options.booking) params.set('booking', options.booking)
    if (options.rebook) params.set('rebook', options.rebook)
    const query = params.toString()
    setBudgetBuddyOpen(false)
    goRoute(`/h2c${query ? `?${query}` : ''}`)
  }

  const openMessMate = (options = {}) => {
    const params = new URLSearchParams()
    if (options.tab) params.set('tab', options.tab)
    if (options.action) params.set('action', options.action)
    const query = params.toString()
    setBudgetBuddyOpen(false)
    goRoute(`/messmate${query ? `?${query}` : ''}`)
  }

  const openDineout = () => {
    setBudgetBuddyOpen(false)
    goRoute('/dineout')
  }

  const handleDineoutCreateBooking = (record) => {
    if (!record) return
    setDineoutBookings(prev => [record, ...prev])
    applyBudgetEntry({
      ref: `dineout:${record.id}:share`,
      bookingId: record.id,
      type: 'charge',
      amount: record.perPersonShare,
      restaurant: `Dineout · ${record.spotName} (${record.partySize} friends)`,
      at: record.createdAt,
    })
  }

  const handleDineoutCancelBooking = (bookingId) => {
    const target = dineoutBookings.find(b => b.id === bookingId)
    if (!target || target.status === 'cancelled') return
    setDineoutBookings(prev => prev.map(b => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)))
    applyBudgetEntry({
      ref: `dineout:${bookingId}:refund`,
      bookingId,
      type: 'refund',
      amount: target.perPersonShare,
      restaurant: `Dineout Refund · ${target.spotName}`,
      at: new Date().toISOString(),
    })
  }

  const exitH2C = () => {
    goRoute('/')
  }

  const handleBudgetChange = (updater) => {
    const next = typeof updater === 'function' ? updater(budget) : updater
    setBudget(next)
    if (next && Number.isFinite(Number(next.amount)) && Number(next.amount) !== Number(messmateProfile.monthlyFoodBudget)) {
      setMessmateProfile(prev => ({ ...prev, monthlyFoodBudget: Number(next.amount) }))
    }
  }

  const handleSaveMessMateProfile = (nextProfile) => {
    const normalized = normalizeStudentProfile(nextProfile, h2cProfile, budget)
    setMessmateProfile(normalized)
    if (Number.isFinite(Number(normalized.monthlyFoodBudget)) && Number(normalized.monthlyFoodBudget) !== Number(budget.amount)) {
      setBudget(prev => ({ ...prev, amount: Number(normalized.monthlyFoodBudget) }))
    }
    const nextKey = buildMessKey(normalized)
    const today = getLocalDateStr()
    setMessmateMenus(prev => {
      if (prev[`${nextKey}::${today}`]) return prev
      return { ...buildDefaultMenus(today, nextKey), ...prev }
    })
    setMessmatePools(prev => {
      if (prev.some(p => p.messKey === nextKey)) return prev
      return [...buildDefaultHostelPools(nextKey, normalized), ...prev]
    })
  }

  const handleMessMateUpdateMenu = (messKey, dateStr, mealSlot, dishes) => {
    const mapKey = `${messKey}::${dateStr}`
    setMessmateMenus(prev => {
      const existing = prev[mapKey] || { messKey, date: dateStr, meals: {} }
      return {
        ...prev,
        [mapKey]: {
          ...existing,
          updatedBy: 'Hostel Management',
          updatedAt: new Date().toISOString(),
          meals: { ...existing.meals, [mealSlot]: dishes },
        },
      }
    })
  }

  const handleMessMateSubmitReview = async (payload) => {
    const nowIso = new Date().toISOString()
    const id = `REV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const studentId = payload.studentAccountId || messmateProfile.studentAccountId
    const slotReviews = messmateReviews.filter(
      r => r.messKey === payload.messKey && r.date === payload.date && r.mealType === payload.mealType
    )
    const draftReview = {
      id,
      messKey: payload.messKey,
      date: payload.date,
      mealType: payload.mealType,
      studentAccountId: studentId,
      publicAuthor: payload.publicAuthor || `Verified Hostel Member · ${messmateProfile.hostelBlock || 'Hostel'}`,
      overallRating: Number(payload.overallRating),
      categories: payload.categories,
      dishRatings: payload.dishRatings || {},
      quickTags: payload.quickTags || [],
      comment: payload.comment || '',
      photoDataUrl: payload.photoDataUrl || '',
      createdAt: payload.createdAt || nowIso,
      updatedAt: nowIso,
      editableUntil: new Date(Date.now() + messmateConfig.reviewEditWindowMinutes * 60000).toISOString(),
      moderationStatus: 'approved',
      suspiciousBurst: false,
      reports: [],
    }
    if (!payload.bypassDuplicateSelfCheck) {
      try {
        const res = await fetch('/api/messmate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'validate-review',
            review: draftReview,
            existingSlotReviews: slotReviews,
            isVerifiedMember: Boolean(messmateProfile.verification?.verified),
            bypassWindow: Boolean(messmateConfig.demoBypassWindow),
            mealTimings: messmateProfile.mealTimings,
          }),
        })
        const data = await res.json()
        if (!res.ok || !data.ok) return { ok: false, error: data.error || 'Review validation failed.' }
        draftReview.suspiciousBurst = Boolean(data.suspiciousBurst)
        draftReview.moderationStatus = data.moderationStatus || 'approved'
      } catch {
        // Offline client fallback validation
      }
    }
    setMessmateReviews(prev => [draftReview, ...prev])
    return { ok: true, suspiciousBurst: draftReview.suspiciousBurst }
  }

  const handleMessMateEditReview = async (reviewId, patch) => {
    const existing = messmateReviews.find(r => r.id === reviewId)
    if (!existing) return { ok: false, error: 'Review not found.' }
    if (new Date(existing.editableUntil).getTime() <= Date.now()) {
      return { ok: false, error: 'The review editing window has expired.' }
    }
    setMessmateReviews(prev => prev.map(r => (
      r.id === reviewId
        ? {
            ...r,
            overallRating: Number(patch.overallRating),
            categories: patch.categories,
            dishRatings: patch.dishRatings || r.dishRatings,
            quickTags: patch.quickTags || [],
            comment: patch.comment || '',
            photoDataUrl: patch.photoDataUrl ?? r.photoDataUrl,
            updatedAt: new Date().toISOString(),
          }
        : r
    )))
    return { ok: true }
  }

  const handleMessMateReportReview = (reviewId) => {
    setMessmateReviews(prev => prev.map(r => (
      r.id === reviewId
        ? { ...r, moderationStatus: 'flagged', reports: [...(r.reports || []), { at: new Date().toISOString() }] }
        : r
    )))
  }

  const handleMessMateModerateReview = (reviewId, moderationStatus) => {
    setMessmateReviews(prev => prev.map(r => (
      r.id === reviewId
        ? { ...r, moderationStatus, suspiciousBurst: moderationStatus === 'approved_override' ? false : r.suspiciousBurst }
        : r
    )))
  }

  const handleMessMateCreateOrJoinPool = ({ mode, poolId, pool, restaurant, dish, gate, deliverySlot, paymentMethod, pricing, messKey, collegeName, hostelName, hostelBlock, mealType, otp }) => {
    const nowDate = new Date()
    const orderId = `MPORD-${String(Date.now()).slice(-5)}`
    const newPoolId = mode === 'create' ? `MPOOL-${String(Date.now()).slice(-4)}` : poolId
    const newOrderEntry = {
      orderId,
      isCurrentUser: true,
      anonymizedLabel: `Hostel Member · ${hostelBlock || 'Block B'}`,
      dishId: dish.id,
      dishName: dish.name,
      itemPrice: pricing.itemPrice,
      deliveryShare: pricing.deliveryShare,
      packagingFee: pricing.packagingFee,
      platformFee: pricing.platformFee,
      gst: pricing.gst,
      discount: pricing.discount || 0,
      finalPaid: pricing.finalPaid,
      otp,
      status: 'confirmed',
    }

    let finalCharge = pricing.finalPaid
    let finalBill = {
      itemTotal: pricing.itemPrice,
      deliveryFee: pricing.deliveryShare,
      packagingFee: pricing.packagingFee,
      platformFee: pricing.platformFee,
      gst: pricing.gst,
      discount: pricing.discount || 0,
    }
    let poolCreditDiff = 0
    if (mode === 'create') {
      const createdPool = rebalanceHostelPool({
        id: newPoolId,
        messKey,
        collegeName,
        hostelName,
        hostelGate: gate,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        restaurantCategory: restaurant.category,
        baseDeliveryFee: String(restaurant.offer || '').toLowerCase().includes('free delivery') ? 0 : DELIVERY_FEE,
        mealType,
        deliverySlot,
        minOrdersForFullBenefit: messmateConfig.poolMinOrdersForFullBenefit,
        maxPartnerCapacity: messmateConfig.poolMaxPartnerCapacity,
        createdAt: nowDate.toISOString(),
        expiresAt: new Date(nowDate.getTime() + messmateConfig.poolDurationMinutes * 60000).toISOString(),
        status: 'open',
        orders: [newOrderEntry],
      }, messmateConfig)
      const createdUserOrder = createdPool.orders.find(o => o.orderId === orderId)
      if (createdUserOrder) {
        finalCharge = createdUserOrder.finalPaid
        finalBill = {
          itemTotal: createdUserOrder.itemPrice,
          deliveryFee: createdUserOrder.deliveryShare,
          packagingFee: createdUserOrder.packagingFee,
          platformFee: createdUserOrder.platformFee,
          gst: createdUserOrder.gst,
          discount: createdUserOrder.discount || 0,
        }
      }
      setMessmatePools(prev => [createdPool, ...prev])
    } else {
      const targetPool = messmatePools.find(p => p.id === poolId) || pool
      const resolvedBaseDelivery = Number.isFinite(Number(targetPool?.baseDeliveryFee))
        ? Number(targetPool.baseDeliveryFee)
        : (String(restaurant?.offer || '').toLowerCase().includes('free delivery') ? 0 : DELIVERY_FEE)
      const updated = rebalanceHostelPool({
        ...targetPool,
        baseDeliveryFee: resolvedBaseDelivery,
        orders: [...(targetPool?.orders || []), newOrderEntry],
      }, messmateConfig)
      const rebalancedUserOrder = updated.orders.find(o => o.orderId === orderId)
      if (rebalancedUserOrder) {
        finalCharge = rebalancedUserOrder.finalPaid
        finalBill = {
          itemTotal: rebalancedUserOrder.itemPrice,
          deliveryFee: rebalancedUserOrder.deliveryShare,
          packagingFee: rebalancedUserOrder.packagingFee,
          platformFee: rebalancedUserOrder.platformFee,
          gst: rebalancedUserOrder.gst,
          discount: rebalancedUserOrder.discount || 0,
        }
      }
      setMessmatePools(prev => {
        const exists = prev.some(p => p.id === poolId)
        return exists ? prev.map(p => (p.id === poolId ? updated : p)) : [updated, ...prev]
      })
    }

    const orderRecord = {
      id: orderId,
      date: `Today, ${nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      restaurant: `${restaurant.name} (Hostel Pool ${newPoolId})`,
      items: [`1 × ${dish.name}`],
      total: finalCharge,
      billBreakdown: finalBill,
      status: 'Preparing',
      payment: paymentMethod,
      address: `${gate}, ${hostelName}`,
    }
    setOrders(prev => {
      const next = [orderRecord, ...prev]
      window.localStorage.setItem('swiggy-order-history', JSON.stringify(next))
      return next
    })
    applyBudgetEntry({
      ref: `messpool:${orderId}:pay`,
      bookingId: newPoolId,
      type: 'charge',
      amount: finalCharge - poolCreditDiff,
      restaurant: `Hostel Pool · ${dish.name} (${restaurant.name})`,
      at: nowDate.toISOString(),
    })
    return { ok: true, poolId: newPoolId, otp }
  }

  const handleMessMateSwitchPoolToIndividual = (poolId, orderId) => {
    const targetPool = messmatePools.find(p => p.id === poolId)
    const targetOrder = targetPool?.orders?.find(o => o.orderId === orderId)
    if (!targetPool || !targetOrder) return
    const soloDelivery = Number.isFinite(Number(targetPool.baseDeliveryFee))
      ? Math.max(0, Number(targetPool.baseDeliveryFee))
      : DELIVERY_FEE
    const extraDelivery = Math.max(0, soloDelivery - (Number(targetOrder.deliveryShare) || 0))
    setMessmatePools(prev => prev.map(p => {
      if (p.id !== poolId) return p
      const updatedOrders = p.orders.map(o => (
        o.orderId === orderId
          ? { ...o, status: 'switched_individual', deliveryShare: soloDelivery, finalPaid: o.finalPaid + extraDelivery }
          : o
      ))
      return rebalanceHostelPool({ ...p, orders: updatedOrders }, messmateConfig)
    }))
    if (extraDelivery > 0) {
      applyBudgetEntry({
        ref: `messpool:${orderId}:solo`,
        bookingId: poolId,
        type: 'charge',
        amount: extraDelivery,
        restaurant: `Individual Delivery Upgrade (${targetOrder.dishName})`,
        at: new Date().toISOString(),
      })
    }
    setOrders(prev => {
      const next = prev.map(ord => (
        ord.id === orderId
          ? {
              ...ord,
              restaurant: `${targetPool.restaurantName} (Individual Delivery)`,
              total: Number(ord.total) + extraDelivery,
              billBreakdown: ord.billBreakdown ? { ...ord.billBreakdown, deliveryFee: soloDelivery } : ord.billBreakdown,
            }
          : ord
      ))
      window.localStorage.setItem('swiggy-order-history', JSON.stringify(next))
      return next
    })
  }

  const handleMessMateCancelPoolOrder = (poolId, orderId) => {
    const targetPool = messmatePools.find(p => p.id === poolId)
    const targetOrder = targetPool?.orders?.find(o => o.orderId === orderId)
    if (!targetPool || !targetOrder) return
    setMessmatePools(prev => prev.map(p => {
      if (p.id !== poolId) return p
      return rebalanceHostelPool({
        ...p,
        orders: p.orders.map(o => (o.orderId === orderId ? { ...o, status: 'cancelled_refunded' } : o)),
      }, messmateConfig)
    }))
    setOrders(prev => {
      const next = prev.map(ord => (
        ord.id === orderId ? { ...ord, status: 'Cancelled · Refunded' } : ord
      ))
      window.localStorage.setItem('swiggy-order-history', JSON.stringify(next))
      return next
    })
    if (targetOrder.finalPaid > 0) {
      applyBudgetEntry({
        ref: `messpool:${orderId}:refund`,
        bookingId: poolId,
        type: 'refund',
        amount: targetOrder.finalPaid,
        restaurant: `Hostel Pool Refund (${targetOrder.dishName})`,
        at: new Date().toISOString(),
      })
    }
  }

  const handleMessMateSubmitHygiene = ({ messKey, mealType, category, severity, description, photoDataUrl }) => {
    const record = {
      id: `HYG-${Date.now()}`,
      messKey,
      mealType,
      category,
      severity,
      description,
      photoDataUrl: photoDataUrl || '',
      status: 'Reported',
      resolutionNote: '',
      createdAt: new Date().toISOString(),
    }
    setMessmateHygiene(prev => [record, ...prev])
  }

  const handleMessMateUpdateHygieneStatus = (reportId, status, resolutionNote) => {
    setMessmateHygiene(prev => prev.map(r => (
      r.id === reportId ? { ...r, status, resolutionNote } : r
    )))
  }

  const handleMessMatePublishAnnouncement = (messKey, message) => {
    const entry = {
      id: `ANN-${Date.now()}`,
      messKey,
      message,
      createdAt: new Date().toISOString(),
    }
    setMessmateAnnouncements(prev => [entry, ...prev].slice(0, 20))
  }

  const handleMessMateSetDishPref = (dishName, pref) => {
    setMessmateDishPrefs(prev => ({ ...prev, [dishName]: pref }))
  }

  const handleMessMateRemoveDishPref = (dishName) => {
    setMessmateDishPrefs(prev => {
      const next = { ...prev }
      delete next[dishName]
      return next
    })
  }

  const saveH2CProfile = (patch) => {
    setH2cProfile(previous => normalizeH2CProfile({ ...previous, ...patch }))
  }

  const replaceH2CBooking = (nextBooking) => {
    if (!nextBooking?.id) return
    const current = h2cBookingsRef.current || []
    commitH2CBookings(current.map(item => (item.id === nextBooking.id ? nextBooking : item)))
  }

  const commitH2CBooking = (record, ownerUpdates = [], ownerCredits = []) => {
    const current = h2cBookingsRef.current || []
    const updates = new Map((ownerUpdates || []).map(item => [item.id, item]))
    const merged = current.map(item => updates.get(item.id) || item)
    commitH2CBookings([record, ...merged.filter(item => item.id !== record.id)])
    if (record.payment?.paidAmount > 0) {
      applyBudgetEntry({
        ref: `h2c:${record.id}:pay`,
        bookingId: record.id,
        type: 'charge',
        amount: record.payment.paidAmount,
        restaurant: `H2C Lunchbox (${H2C_OPTION_LABELS[record.delivery?.option] || 'Delivery'})`,
        at: record.payment.paidAt || record.createdAt,
      })
    }
    for (const credit of ownerCredits || []) applyBudgetEntry(credit)
  }

  const handleH2CParentAction = (bookingId, parentAction) => {
    const current = h2cBookingsRef.current || []
    const target = current.find(item => item.id === bookingId)
    if (!target) return { ok: false, error: 'Booking not found in this browser.' }
    const result = applyParentActionToBooking(target, parentAction, new Date())
    if (result.error) return { ok: false, error: result.error }
    commitH2CBookings(current.map(item => (item.id === bookingId ? result.booking : item)))
    if (result.credit) applyBudgetEntry(result.credit)
    return { ok: true, booking: result.booking }
  }

  useEffect(() => {
    if (!navMenuOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setNavMenuOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [navMenuOpen])

  const closeNavAnd = (action) => () => {
    setNavMenuOpen(false)
    action()
  }

  return (
    <div className={`app ${mobilePreview ? 'mobile-preview-mode' : ''}`} data-astryx-theme="neutral" data-astryx-mode="light">
      {route.name !== 'h2c-parent' && (
      <header className="header">
        <div className="header-inner">
          <div className="nav-menu-wrap" ref={navMenuRef}>
            <button
              type="button"
              className={`nav-dots-btn ${navMenuOpen ? 'active' : ''}`}
              onClick={() => setNavMenuOpen(open => !open)}
              aria-label="Open navigation drawer"
              aria-expanded={navMenuOpen}
              aria-controls="left-nav-drawer"
            >
              <Menu size={20} />
            </button>
          </div>
          {navMenuOpen && (
            <div className="nav-drawer-backdrop" onClick={() => setNavMenuOpen(false)}>
              <aside
                id="left-nav-drawer"
                className="nav-drawer-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                onClick={event => event.stopPropagation()}
              >
                <div className="nav-drawer-head">
                  <div className="nav-drawer-brand">
                    <span className="nav-drawer-logo">S</span>
                    <div>
                      <strong>Swiggy</strong>
                      <small>Food &amp; Campus</small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="nav-drawer-close"
                    onClick={() => setNavMenuOpen(false)}
                    aria-label="Close navigation menu"
                  >
                    <X size={18} />
                  </button>
                </div>
                <nav className="nav-drawer-links" aria-label="Main navigation">
                  <button
                    onClick={closeNavAnd(() => { setAccountSection(''); navigate('account') })}
                    className={`nav-drawer-profile ${page === 'account' && !accountSection ? 'active' : ''}`}
                  >
                    <CircleUserRound size={20} />
                    <span>
                      <strong>{demoUser ? demoUser : 'Demo'}</strong>
                      <small>{demoUser ? 'View profile' : 'Sign in / Profile'}</small>
                    </span>
                  </button>
                  <div className="nav-dots-divider" role="separator" />
                  <button onClick={closeNavAnd(() => navigate('home'))} className={route.name === 'home' && page === 'home' && !selectedRestaurant ? 'active' : ''}><Home size={19} /><span>Home</span></button>
                  <button onClick={closeNavAnd(() => openH2C())} className={`nav-h2c ${route.name === 'h2c' ? 'active' : ''}`}><LunchboxIcon size={20} className="nav-h2c-icon" /><span>H2C</span></button>
                  <button onClick={closeNavAnd(() => openMessMate())} className={`nav-messmate ${route.name === 'messmate' ? 'active' : ''}`}><FoodTrayIcon size={20} className="nav-messmate-icon" /><span>MessMate</span></button>
                  <button onClick={closeNavAnd(() => openDineout())} className={route.name === 'dineout' ? 'active' : ''}><UtensilsCrossed size={19} /><span>Dineout</span></button>
                  <div className="nav-dots-divider" role="separator" />
                  <button onClick={closeNavAnd(() => navigate('search'))} className={page === 'search' ? 'active' : ''}><Search size={19} /><span>Search</span></button>
                  <button onClick={closeNavAnd(() => navigate('offers'))} className={page === 'offers' ? 'active' : ''}><BadgePercent size={19} /><span>Offers</span></button>
                  <button onClick={closeNavAnd(() => { setAccountSection('Orders'); navigate('account') })} className={page === 'account' && accountSection === 'Orders' ? 'active' : ''}><Clock3 size={19} /><span>History</span></button>
                  <button onClick={closeNavAnd(() => { setAccountSection('Tracking'); navigate('account') })} className={page === 'account' && accountSection === 'Tracking' ? 'active' : ''}><Navigation size={19} /><span>Track Order</span></button>
                  <button onClick={closeNavAnd(() => { setAccountSection('Favourites'); navigate('account') })} className={page === 'account' && accountSection === 'Favourites' ? 'active' : ''}><Heart size={19} /><span>Favourites</span></button>
                  <button onClick={closeNavAnd(() => setCartOpen(true))} className="nav-dots-cart"><ShoppingBag size={19} /><span>Cart</span>{cartCount > 0 && <b>{cartCount}</b>}</button>
                </nav>
              </aside>
            </div>
          )}
          <button className="brand" onClick={() => navigate('home')} aria-label="Go to home">
            <span className="brand-mark">S</span>
            <span className="brand-name">SWIGGY</span>
          </button>
          <button className="location" onClick={() => setLocationOpen(true)}>
            <span className="location-main">{location.main}</span>
            <span className="location-detail">{location.detail}</span>
            <ChevronDown size={16} />
          </button>
          <button
            type="button"
            className={`view-mode-btn ${mobilePreview ? 'active' : ''}`}
            onClick={() => {
              setNavMenuOpen(false)
              setMobilePreview(value => !value)
            }}
            aria-label={mobilePreview ? 'Switch to desktop view' : 'Switch to mobile view'}
            title={mobilePreview ? 'Desktop view' : 'Mobile view'}
          >
            {mobilePreview ? <Monitor size={19} /> : <Smartphone size={19} />}
          </button>
        </div>
      </header>
      )}

      <main className={route.name === 'h2c' ? 'h2c-route-main' : route.name === 'h2c-parent' ? 'h2c-parent-main' : route.name === 'messmate' ? 'mm-route-main' : ''}>
        {route.name === 'h2c-parent' ? (
          <H2CParentPage
            onExit={exitH2C}
            bookings={h2cBookings}
            onParentAction={handleH2CParentAction}
          />
        ) : route.name === 'h2c' ? (
          <H2CPage
            key={route.search || 'h2c'}
            LocationModal={LocationModal}
            profile={h2cProfile}
            onSaveProfile={saveH2CProfile}
            bookings={h2cBookings}
            onCommitBooking={commitH2CBooking}
            onReplaceBooking={replaceH2CBooking}
            onBudgetEntry={applyBudgetEntry}
            savedAddress={savedAddress}
            location={location}
            menuItems={menuItems}
            budgetMetrics={getBudgetMetrics(budget)}
            initialMode={route.mode}
            initialBookingId={route.booking}
            initialRebookId={route.rebook}
            onExit={exitH2C}
          />
        ) : route.name === 'messmate' ? (
          <MessMatePage
            key={route.search || 'messmate'}
            initialTab={route.tab}
            initialAction={route.action}
            profile={messmateProfile}
            onSaveProfile={handleSaveMessMateProfile}
            menus={messmateMenus}
            onUpdateMenu={handleMessMateUpdateMenu}
            reviews={messmateReviews}
            onSubmitReview={handleMessMateSubmitReview}
            onEditReview={handleMessMateEditReview}
            onReportReview={handleMessMateReportReview}
            onModerateReview={handleMessMateModerateReview}
            pools={messmatePools}
            onCreateOrJoinPool={handleMessMateCreateOrJoinPool}
            onSwitchPoolToIndividual={handleMessMateSwitchPoolToIndividual}
            onCancelPoolOrder={handleMessMateCancelPoolOrder}
            hygieneReports={messmateHygiene}
            onSubmitHygieneReport={handleMessMateSubmitHygiene}
            onUpdateHygieneStatus={handleMessMateUpdateHygieneStatus}
            announcements={messmateAnnouncements}
            onPublishAnnouncement={handleMessMatePublishAnnouncement}
            dishPreferences={messmateDishPrefs}
            onSetDishPreference={handleMessMateSetDishPref}
            onRemoveDishPreference={handleMessMateRemoveDishPref}
            notifications={messmateNotifications}
            notifSettings={messmateNotifSettings}
            onUpdateNotifSettings={setMessmateNotifSettings}
            onMarkAllNotificationsRead={() => setMessmateReadNotifs(prev => [...new Set([...prev, ...messmateNotifications.map(n => n.id)])])}
            config={messmateConfig}
            onUpdateConfig={setMessmateConfig}
            demoScenario={messmateDemoScenario}
            onChangeDemoScenario={setMessmateDemoScenario}
            budget={budget}
            setBudget={handleBudgetChange}
            menuItems={menuItems}
            restaurants={locationRestaurants}
            onAddToCart={addToCart}
            onExit={exitH2C}
          />
        ) : route.name === 'dineout' ? (
          <DineoutPage
            spots={CAMPUS_DINEOUT_SPOTS}
            budgetMetrics={getBudgetMetrics(budget)}
            emergencyReserve={messmateProfile.emergencyReserve}
            bookings={dineoutBookings}
            onCreateBooking={handleDineoutCreateBooking}
            onCancelBooking={handleDineoutCancelBooking}
            onExit={exitH2C}
          />
        ) : selectedRestaurant ? (
          <RestaurantDetail restaurant={selectedRestaurant} onBack={() => setSelectedRestaurant(null)} cart={cart} addToCart={addToCart} changeQty={changeQty} />
        ) : page === 'search' ? (
          <SearchPage search={search} setSearch={setSearch} filtered={filteredRestaurants} filter={filter} setFilter={setFilter} onOpen={setSelectedRestaurant} liked={liked} toggleLike={toggleLike} budget={budget} />
        ) : page === 'offers' ? (
          <OffersPage onOpen={setSelectedRestaurant} liked={liked} toggleLike={toggleLike} restaurants={locationRestaurants} />
        ) : page === 'account' ? (
          <AccountPage onLogin={() => setLoginOpen(true)} demoUser={demoUser} onLogout={() => { window.localStorage.removeItem('swiggy-demo-user'); setDemoUser('') }} liked={liked} restaurants={locationRestaurants} section={accountSection} setSection={setAccountSection} trackedOrderId={trackedOrderId} onTrackOrderId={setTrackedOrderId} onOpen={setSelectedRestaurant} orders={orders} address={savedAddress} onEditAddress={() => setAddressEditOpen(true)} budget={budget} setBudget={handleBudgetChange} menuItems={menuItems} h2cProfile={h2cProfile} h2cBookings={h2cBookings} onH2CNew={() => openH2C()} onH2CTrack={bookingId => openH2C({ booking: bookingId })} onH2CBookAgain={booking => openH2C({ rebook: booking?.id || '' })} onH2CSaveProfile={saveH2CProfile} LocationModal={LocationModal} messmateProfile={messmateProfile} onSaveMessMateProfile={handleSaveMessMateProfile} messmateDishPrefs={messmateDishPrefs} onRemoveMessMateDishPref={handleMessMateRemoveDishPref} onOpenMessMate={() => openMessMate()} />
        ) : (
          <HomePage onOpen={setSelectedRestaurant} liked={liked} toggleLike={toggleLike} setPage={navigate} filter={homeFilter} setFilter={setHomeFilter} restaurants={locationRestaurants} locationName={location.main} onH2C={openH2C} messmateProfile={messmateProfile} messmateTodayMenu={messmateTodayMenu} messmateCurrentSlot={messmateCurrentSlot} messmateSlotSummary={messmateCurrentSlotSummary} messmateActivePoolCount={messmateActivePools.length} messmateBudgetProtection={messmateBudgetProtection} onOpenMessMate={openMessMate} onOpenDineout={openDineout} onOpenBudgetBuddy={() => setBudgetBuddyOpen(true)} onChooseLocation={() => setLocationOpen(true)} onSwitchToHostel={() => handleSaveMessMateProfile({ ...messmateProfile, mode: 'hostel' })} />
        )}
      </main>

      {route.name !== 'h2c-parent' && (
      <nav className="mobile-nav">
        <button className={page === 'home' && route.name === 'home' ? 'active' : ''} onClick={() => navigate('home')}><Home size={20} /><span>Home</span></button>
        <button className={route.name === 'h2c' ? 'active' : ''} onClick={() => openH2C()}><LunchboxIcon size={20} /><span>H2C</span></button>
        <button className={route.name === 'messmate' ? 'active' : ''} onClick={() => openMessMate()}><FoodTrayIcon size={20} /><span>MessMate</span></button>
        <button className={route.name === 'dineout' ? 'active' : ''} onClick={() => openDineout()}><UtensilsCrossed size={20} /><span>Dineout</span></button>
        <button className={page === 'search' ? 'active' : ''} onClick={() => navigate('search')}><Search size={20} /><span>Search</span></button>
        <button onClick={() => setCartOpen(true)}><ShoppingBag size={20} /><span>Cart</span>{cartCount > 0 && <b>{cartCount}</b>}</button>
        <button className={page === 'account' ? 'active' : ''} onClick={() => navigate('account')}><User size={20} /><span>Account</span></button>
      </nav>
      )}

      {cartOpen && (
        <CartDrawer
          cart={cart}
          bill={cartBill}
          onClose={() => setCartOpen(false)}
          changeQty={changeQty}
          onCheckout={() => { setCartOpen(false); setCheckoutOpen(true) }}
          onChangeLocation={() => { setCartOpen(false); setReturnToCart(true); setLocationOpen(true) }}
          location={location}
          address={savedAddress}
          budget={budget}
          emergencyReserve={messmateProfile.emergencyReserve}
        />
      )}
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onDemo={() => { window.localStorage.setItem('swiggy-demo-user', 'Demo'); setDemoUser('Demo'); setLoginOpen(false); navigate('account') }} />}
      {locationOpen && (
        <LocationModal
          location={location}
          onClose={() => {
            setLocationOpen(false)
            setReturnToAddressEditor(false)
            if (returnToCheckout) {
              setCheckoutOpen(true)
              setReturnToCheckout(false)
            } else if (returnToCart) {
              setCartOpen(true)
              setReturnToCart(false)
            }
          }}
          onSelect={updateSelectedLocation}
        />
      )}
      {addressEditOpen && <AddressModal address={savedAddress} onClose={() => setAddressEditOpen(false)} onSave={(next) => { setSavedAddress(next); setLocation({ main: next.main, detail: next.detail, lat: next.lat, lng: next.lng }); setAddressEditOpen(false) }} onChooseLocation={() => { setAddressEditOpen(false); setReturnToAddressEditor(true); setLocationOpen(true) }} />}
      {checkoutOpen && <CheckoutModal bill={cartBill} location={location} address={savedAddress} onChangeLocation={() => { setCheckoutOpen(false); setReturnToCheckout(true); setLocationOpen(true) }} onClose={() => setCheckoutOpen(false)} onPlace={(payment, coupon, discount) => {
        const now = new Date()
        const deliveryAddress = savedAddress
          ? [savedAddress.line, savedAddress.main, savedAddress.detail].filter(Boolean).join(', ')
          : location.main && location.main !== 'Choose location'
            ? [location.main, location.detail].filter(Boolean).join(', ')
            : 'Delivery address not set'
        const finalOrderTotal = Math.max(cartBill.preCouponTotal - discount, 0)
        const newOrder = {
          id: `SWG${String(Date.now()).slice(-5)}`,
          date: `Today, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          restaurant: cart[0]?.restaurant || cart[0]?.name || 'Swiggy Order',
          items: cart.map(item => `${item.qty} × ${item.name}`),
          total: finalOrderTotal,
          billBreakdown: {
            itemTotal: cartBill.itemTotal,
            deliveryFee: cartBill.deliveryFee,
            packagingFee: cartBill.packagingFee,
            platformFee: cartBill.platformFee,
            gst: cartBill.gst,
            discount,
          },
          status: 'Preparing',
          payment,
          coupon,
          address: deliveryAddress,
        }
        const nextOrders = [newOrder, ...orders]
        setOrders(nextOrders)
        setTrackedOrderId(newOrder.id)
        window.localStorage.setItem('swiggy-order-history', JSON.stringify(nextOrders))
        setBudget(previous => {
          const historyEntry = {
            id: newOrder.id,
            date: newOrder.date,
            amount: newOrder.total,
            restaurant: newOrder.restaurant,
          }
          return {
            ...previous,
            spent: Number(previous.spent) + Number(newOrder.total),
            history: [historyEntry, ...(previous.history || [])].slice(0, 30),
          }
        })
        setOrderPlaced(true)
        setCart([])
        setCheckoutOpen(false)
      }} />}
      {orderPlaced && <OrderModal onClose={() => setOrderPlaced(false)} onTrack={() => { setOrderPlaced(false); setAccountSection('Tracking'); navigate('account') }} />}
      <BudgetBuddy
        open={budgetBuddyOpen}
        onToggle={() => setBudgetBuddyOpen(value => !value)}
        cartTotal={cartTotal}
        budget={budget}
        setBudget={handleBudgetChange}
        cart={cart}
        orders={orders}
        menuItems={menuItems}
        restaurants={locationRestaurants}
        h2cSummary={h2cAssistantSummary}
        messmateSummary={messmateAssistantSummary}
        dineoutSpots={CAMPUS_DINEOUT_SPOTS}
        onOpenH2C={() => openH2C()}
        onOpenDineout={openDineout}
        onAddToCart={addToCart}
        onOpenCart={() => setCartOpen(true)}
      />
      <FeatureTour
        enabled={page === 'home' && route.name === 'home' && !locationOpen && !cartOpen && !budgetBuddyOpen && !navMenuOpen && !loginOpen}
        mobilePreview={mobilePreview}
        onTryFeature={(id) => {
          if (id === 'h2c') openH2C({})
          else if (id === 'messmate') openMessMate({})
          else if (id === 'budgetbuddy') setBudgetBuddyOpen(true)
          else if (id === 'dineout') openDineout()
        }}
      />
    </div>
  )
}

function HomePage({ onOpen, liked, toggleLike, setPage, filter, setFilter, restaurants, locationName, onH2C, messmateSlotSummary, messmateBudgetProtection, onOpenMessMate, onOpenDineout, onOpenBudgetBuddy, onChooseLocation }) {
  const [category, setCategory] = useState('All')
  const [recommendation, setRecommendation] = useState('Recommended')
  const [selectedOfferCode, setSelectedOfferCode] = useState('')
  const categoryRowRef = useRef(null)
  const chainRowRef = useRef(null)
  const hasRealLocation = Boolean(locationName) && locationName.toLowerCase() !== 'choose location'
  const nearLabel = hasRealLocation ? `near ${locationName}` : 'near you'

  const selectFilter = (nextFilter) => {
    setFilter(nextFilter)
    if (nextFilter !== 'Offers') setSelectedOfferCode('')
  }

  const visibleRestaurants = restaurants.filter(r => {
    if (category !== 'All' && r.category !== category) return false
    if (filter === 'Pure Veg') return r.veg
    if (filter === 'Fast Delivery') return parseInt(r.time, 10) <= 25
    if (filter === 'Ratings 4.0+') return Number(r.rating) >= 4
    if (filter === 'Offers') {
      if (!r.offer) return false
      if (selectedOfferCode) {
        const offerText = r.offer.toLowerCase()
        if (selectedOfferCode === 'SWIGGY60') return offerText.includes('60%')
        if (selectedOfferCode === 'FLAT125') return offerText.includes('125')
        if (selectedOfferCode === 'FREEDEL') return offerText.includes('free delivery')
        if (selectedOfferCode === 'SWIGGY40') return offerText.includes('40%')
      }
      return true
    }
    return true
  })
  const parsePriceNumber = value => Number(String(value || '').match(/\d+/)?.[0] || 0)
  const recommendedRestaurants = [...visibleRestaurants].sort((a, b) => {
    if (recommendation === 'Top Rated') return Number(b.rating) - Number(a.rating)
    if (recommendation === 'Fastest') return parseInt(a.time, 10) - parseInt(b.time, 10)
    if (recommendation === 'Price: Low to High') return parsePriceNumber(a.price) - parsePriceNumber(b.price)
    const scoreA = Number(a.rating) * 12 - parseInt(a.time, 10) * 0.15
    const scoreB = Number(b.rating) * 12 - parseInt(b.time, 10) * 0.15
    return scoreB - scoreA
  })
  return (
    <>
      <section className="hero-banner hero-compact">
        <div className="hero-copy">
          <h1>Good food, fast delivery</h1>
          <p>Get 60% OFF on your first student order.</p>
          <button onClick={() => setPage('search')}>Order now <span>→</span></button>
        </div>
        <div className="hero-dishes">
          <div className="hero-circle"></div>
          <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=90" alt="Fresh healthy bowl" />
        </div>
      </section>

      <section className="student-services-section" aria-labelledby="student-services-heading">
        <div className="student-services-head">
          <h2 id="student-services-heading">Student Services</h2>
          <span>Everything for campus life in one place</span>
        </div>
        <div className="student-services-grid">
          <article className="service-card tone-h2c">
            <div className="service-card-visual service-h2c-video-wrap">
              <video
                className="service-h2c-video"
                src="/h2c.mp4"
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-label="Home 2 Campus delivery animation"
              />
            </div>
            <div className="service-card-body">
              <div className="service-card-top">
                <span className="service-icon"><LunchboxIcon size={18} /></span>
                <h3>Home 2 Campus</h3>
              </div>
              <p>Homemade lunch delivered to campus.</p>
              <button type="button" className="service-btn" onClick={() => onH2C({})}>Book Delivery</button>
            </div>
          </article>

          <article className="service-card tone-messmate">
            <div className="service-card-visual service-messmate-video-wrap">
              <video
                className="service-messmate-video"
                src="/messmate-visual.mp4"
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-label="MessMate hostel food and ratings animation"
              />
            </div>
            <div className="service-card-body">
              <div className="service-card-top">
                <span className="service-icon"><FoodTrayIcon size={18} /></span>
                <h3>MessMate</h3>
                {messmateSlotSummary?.avgRating && (
                  <span className="service-pill">★ {messmateSlotSummary.avgRating}</span>
                )}
              </div>
              <p>Check today&apos;s hostel food and ratings.</p>
              <button type="button" className="service-btn" onClick={() => onOpenMessMate({})}>View Menu</button>
            </div>
          </article>

          <article className="service-card tone-budget">
            <div className="service-card-visual service-bb-video-wrap">
              <video
                className="service-bb-video"
                src="/bb.mp4"
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-label="BudgetBuddy smart spending animation"
              />
            </div>
            <div className="service-card-body">
              <div className="service-card-top">
                <span className="service-icon logo">
                  <img src="/budget-logo.png" alt="BudgetBuddy" />
                </span>
                <h3>BudgetBuddy</h3>
                {messmateBudgetProtection && (
                  <span className="service-pill">₹{messmateBudgetProtection.dailyAvailable}/day</span>
                )}
              </div>
              <p>Track spending and manage your budget.</p>
              <button type="button" className="service-btn" onClick={onOpenBudgetBuddy}>View Budget</button>
            </div>
          </article>

          <article className="service-card tone-dineout">
            <div className="service-card-visual service-dineout-video-wrap">
              <video
                className="service-dineout-video"
                src="/campus-dineout.mp4"
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-label="Campus Dineout squad dining animation"
              />
            </div>
            <div className="service-card-body">
              <div className="service-card-top">
                <span className="service-icon"><UtensilsCrossed size={18} /></span>
                <h3>Campus Dineout</h3>
                <span className="service-pill">{CAMPUS_DINEOUT_SPOTS.length} spots</span>
              </div>
              <p>Dine together and split bills.</p>
              <button type="button" className="service-btn" onClick={onOpenDineout}>Explore</button>
            </div>
          </article>
        </div>
      </section>

      <section className="content-section categories-section">
        <div className="section-heading">
          <h2>What’s on your mind?</h2>
          <div className="carousel-arrows">
            <button type="button" onClick={() => categoryRowRef.current?.scrollBy({ left: -340, behavior: 'smooth' })} aria-label="Scroll categories left">‹</button>
            <button type="button" onClick={() => categoryRowRef.current?.scrollBy({ left: 340, behavior: 'smooth' })} aria-label="Scroll categories right">›</button>
          </div>
        </div>
        <div className="category-row" ref={categoryRowRef}>
          {categories.map(cat => (
            <button
              className={`category ${category === cat.name ? 'category-selected' : ''}`}
              key={cat.name}
              onClick={() => setCategory(category === cat.name ? 'All' : cat.name)}
            >
              <div><img src={cat.image} alt={cat.name} /></div><span>{cat.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="content-section home-offers-section">
        <div className="section-heading"><h2>Offers for you</h2><button className="view-all-offers" onClick={() => setPage('offers')}>View all ›</button></div>
        <div className="home-offer-row">
          {homeOffers.map(offer => (
            <button
              className={`home-offer-card ${offer.tone}`}
              key={offer.code}
              onClick={() => {
                if (filter === 'Offers' && selectedOfferCode === offer.code) {
                  selectFilter('All')
                } else {
                  setSelectedOfferCode(offer.code)
                  setFilter('Offers')
                }
              }}
            >
              <span>{offer.label}</span><b>{offer.detail}</b><small>Use {offer.code}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading">
          <h2>Top restaurant chains {nearLabel}</h2>
          <div className="carousel-arrows">
            <button type="button" onClick={() => chainRowRef.current?.scrollBy({ left: -460, behavior: 'smooth' })} aria-label="Scroll restaurant chains left">‹</button>
            <button type="button" onClick={() => chainRowRef.current?.scrollBy({ left: 460, behavior: 'smooth' })} aria-label="Scroll restaurant chains right">›</button>
          </div>
        </div>
        <div className="restaurant-row" ref={chainRowRef}>
          {restaurants.slice(0, 10).map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}
        </div>
      </section>

      <section className="content-section">
        {hasRealLocation ? (
          <>
            <div className="section-heading"><h2>{restaurants.length}+ restaurants and 100+ dishes {nearLabel}</h2></div>
            <div className="filter-row">
              <button className={filter === 'All' ? 'selected' : ''} onClick={() => selectFilter('All')}>All <SlidersHorizontal size={15} /></button>
              <button className={filter === 'Fast Delivery' ? 'selected' : ''} onClick={() => selectFilter('Fast Delivery')}>Fast Delivery</button>
              <button className={filter === 'Ratings 4.0+' ? 'selected' : ''} onClick={() => selectFilter('Ratings 4.0+')}>Ratings 4.0+</button>
              <button className={filter === 'Pure Veg' ? 'selected' : ''} onClick={() => selectFilter('Pure Veg')}>Pure Veg</button>
              <button className={filter === 'Offers' ? 'selected' : ''} onClick={() => { setSelectedOfferCode(''); setFilter('Offers') }}>
                {filter === 'Offers' && selectedOfferCode ? `Offers · ${selectedOfferCode}` : 'Offers'}
              </button>
            </div>
            <div className="recommendation-row">
              <span>Recommendations</span>
              {['Recommended', 'Top Rated', 'Fastest', 'Price: Low to High'].map(option => (
                <button key={option} className={recommendation === option ? 'selected' : ''} onClick={() => setRecommendation(option)}>{option}</button>
              ))}
            </div>
            <div className="restaurant-grid">
              {recommendedRestaurants.map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}
            </div>
          </>
        ) : (
          <div className="location-gate-card">
            <span className="location-gate-icon"><MapPin size={24} /></span>
            <div>
              <h3>Choose your location to explore restaurants</h3>
              <p>Select your college, area, or pin on the map to see {restaurants.length}+ restaurants and 100+ dishes near you.</p>
            </div>
            <button type="button" className="location-gate-btn" onClick={onChooseLocation}>
              <MapPin size={16} /> Choose Location
            </button>
          </div>
        )}
      </section>
    </>
  )
}

function RestaurantCard({ r, onOpen, liked, toggleLike }) {
  return (
    <article className="restaurant-card" onClick={() => onOpen(r)}>
      <div className="card-image">
        <img src={r.image} alt={r.name} />
        {r.offer && <span className="offer">{r.offer}</span>}
        <button className={`heart ${liked.includes(r.id) ? 'liked' : ''}`} onClick={(e) => { e.stopPropagation(); toggleLike(r.id) }} aria-label="Add to favourites"><Heart size={19} fill={liked.includes(r.id) ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="card-info">
        <h3>{r.name}</h3>
        <div className="rating-line"><span className="rating"><Star size={12} fill="currentColor" /> {r.rating}</span><span>{r.time}</span></div>
        <p>{r.cuisine}</p><p>{r.price}</p>
      </div>
    </article>
  )
}

function SearchPage({ search, setSearch, filtered, filter, setFilter, onOpen, liked, toggleLike, budget }) {
  const metrics = getBudgetMetrics(budget)
  const searchResults = filtered.filter(r => {
    if (filter === 'Ratings 4.0+' || filter === 'Rating 4.0+') return Number(r.rating) >= 4
    if (filter === 'Fast Delivery') return parseInt(r.time, 10) <= 25
    if (filter === 'Within My Budget') {
      const price = Number(r.price.match(/\d+/)?.[0] || 0)
      return metrics.remaining <= 0 ? false : price <= metrics.safePerDay
    }
    return filter === 'All' || (filter === 'Pure Veg' ? r.veg : true)
  })
  return (
    <section className="page-container">
      <div className="search-box"><Search size={21} /><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search for restaurants and food" />{search && <button onClick={() => setSearch('')}><X size={18} /></button>}</div>
      <div className="filter-row search-filters"><button className={filter === 'All' ? 'selected' : ''} onClick={() => setFilter('All')}>All</button><button className={filter === 'Pure Veg' ? 'selected' : ''} onClick={() => setFilter('Pure Veg')}>Pure Veg</button><button className={filter === 'Ratings 4.0+' || filter === 'Rating 4.0+' ? 'selected' : ''} onClick={() => setFilter('Ratings 4.0+')}>Ratings 4.0+</button><button className={filter === 'Fast Delivery' ? 'selected' : ''} onClick={() => setFilter('Fast Delivery')}>Fast Delivery</button><button className={filter === 'Within My Budget' ? 'selected' : ''} onClick={() => setFilter('Within My Budget')}>Within My Budget</button></div>
      <h2 className="page-title">{filter === 'Within My Budget' ? `Within your ₹${metrics.safePerDay}/day budget` : search ? `Results for “${search}”` : 'Popular near you'}</h2>
      {searchResults.length ? <div className="restaurant-grid">{searchResults.map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}</div> : <div className="empty-state"><Search size={38} /><h3>No results found</h3><p>{filter === 'Within My Budget' ? `No restaurants matched your ₹${metrics.safePerDay}/day safe budget right now.` : 'Try another dish or restaurant'}</p></div>}
    </section>
  )
}

function OffersPage({ onOpen, liked, toggleLike, restaurants }) {
  const offerCards = [
    { title: '60% OFF up to ₹120', code: 'SWIGGY60', detail: 'Valid on orders above ₹249', match: '60%' },
    { title: 'Flat ₹125 OFF', code: 'FLAT125', detail: 'Valid on orders above ₹499', match: '125' },
    { title: 'Free delivery', code: 'FREEDEL', detail: 'Save ₹49 on delivery fee', match: 'free delivery' },
    { title: 'Buy 1 Get 1', code: 'BOGO', detail: 'Valid on orders above ₹299', match: '60%' },
    { title: '40% OFF up to ₹80', code: 'SWIGGY40', detail: 'Valid on orders above ₹199', match: '40%' },
    { title: '₹75 OFF on ₹299+', code: 'WELCOME75', detail: 'Valid on orders above ₹299', match: '' },
  ]
  return (
    <section className="page-container">
      <h2 className="page-title">Offers for you</h2>
      <div className="offer-grid">
        {offerCards.map((offer, i) => {
          const targetRestaurant =
            (offer.match && restaurants.find(r => String(r.offer || '').toLowerCase().includes(offer.match))) ||
            restaurants[i % restaurants.length]
          return (
            <button className="offer-card" key={offer.code} onClick={() => targetRestaurant && onOpen(targetRestaurant)}>
              <span>EXCLUSIVE</span><h3>{offer.title}</h3><p>{offer.detail}</p><b className="offer-code">Use code: {offer.code}</b>
            </button>
          )
        })}
      </div>
      <h2 className="page-title">Top offers near you</h2>
      <div className="restaurant-grid">{restaurants.filter(r => Boolean(r.offer)).slice(0, 4).map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}</div>
    </section>
  )
}

const LIVE_ROAD_PTS = [
  [105, 218],
  [290, 218],
  [290, 144],
  [520, 144],
  [520, 74],
  [695, 74],
]

function getPointOnRoad(t) {
  const clamped = Math.max(0, Math.min(1, t))
  const segLengths = []
  let total = 0
  for (let i = 0; i < LIVE_ROAD_PTS.length - 1; i += 1) {
    const dx = LIVE_ROAD_PTS[i + 1][0] - LIVE_ROAD_PTS[i][0]
    const dy = LIVE_ROAD_PTS[i + 1][1] - LIVE_ROAD_PTS[i][1]
    const len = Math.hypot(dx, dy)
    segLengths.push(len)
    total += len
  }
  let target = clamped * total
  for (let i = 0; i < segLengths.length; i += 1) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const ratio = segLengths[i] ? target / segLengths[i] : 0
      const [x1, y1] = LIVE_ROAD_PTS[i]
      const [x2, y2] = LIVE_ROAD_PTS[i + 1]
      return {
        x: x1 + (x2 - x1) * ratio,
        y: y1 + (y2 - y1) * ratio,
        angle: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
        segIndex: i,
      }
    }
    target -= segLengths[i]
  }
  return { x: LIVE_ROAD_PTS[0][0], y: LIVE_ROAD_PTS[0][1], angle: 0, segIndex: 0 }
}

function buildPartialRoadPath(t) {
  const pt = getPointOnRoad(t)
  const pts = LIVE_ROAD_PTS.slice(0, pt.segIndex + 1).map(([x, y]) => `${x},${y}`)
  pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
  return pts.length > 1 ? `M ${pts.join(' L ')}` : ''
}

function LiveRoadMap({ stage, restaurant }) {
  const targetByStage = stage >= 4 ? 1 : stage === 3 ? 0.72 : stage === 2 ? 0.28 : 0.08
  const [progress, setProgress] = useState(stage >= 4 ? 1 : 0.08)

  useEffect(() => {
    if (stage >= 4) {
      setProgress(1)
      return undefined
    }
    let rafId
    let lastTs = performance.now()
    const step = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.1)
      lastTs = ts
      setProgress((prev) => {
        if (stage === 3) {
          // Continuous smooth cruise along road toward 92%
          const next = prev + dt * 0.045
          return next >= 0.92 ? 0.35 : next
        }
        const diff = targetByStage - prev
        if (Math.abs(diff) < 0.002) return targetByStage
        return prev + diff * Math.min(1, dt * 3)
      })
      rafId = window.requestAnimationFrame(step)
    }
    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [stage, targetByStage])

  const rider = getPointOnRoad(progress)
  const fullPathD = `M ${LIVE_ROAD_PTS.map(([x, y]) => `${x},${y}`).join(' L ')}`
  const donePathD = buildPartialRoadPath(progress)
  const [startX, startY] = LIVE_ROAD_PTS[0]
  const [endX, endY] = LIVE_ROAD_PTS[LIVE_ROAD_PTS.length - 1]

  return (
    <div className="tracking-map" aria-label="Live delivery tracking map">
      <svg viewBox="0 0 800 280" preserveAspectRatio="xMidYMid slice" className="tracking-road-svg" role="img" aria-label="Route from restaurant to delivery location">
        {/* City background & subtle blocks */}
        <rect x="0" y="0" width="800" height="280" fill="#eef2ea" />
        <rect x="28" y="24" width="110" height="72" rx="10" fill="#dde9d6" />
        <rect x="590" y="160" width="165" height="90" rx="12" fill="#dde9d6" />
        <rect x="160" y="26" width="90" height="60" rx="8" fill="#e5e9e0" />
        <rect x="330" y="26" width="145" height="78" rx="8" fill="#e5e9e0" />
        <rect x="330" y="182" width="150" height="68" rx="8" fill="#e5e9e0" />
        <rect x="44" y="128" width="190" height="58" rx="8" fill="#e5e9e0" />
        <rect x="560" y="106" width="190" height="36" rx="8" fill="#e5e9e0" />

        {/* Secondary cross streets */}
        <g stroke="#f7f9f5" strokeWidth="14" strokeLinecap="round">
          <line x1="0" y1="74" x2="800" y2="74" />
          <line x1="0" y1="144" x2="800" y2="144" />
          <line x1="0" y1="218" x2="800" y2="218" />
          <line x1="290" y1="0" x2="290" y2="280" />
          <line x1="520" y1="0" x2="520" y2="280" />
          <line x1="105" y1="0" x2="105" y2="280" />
          <line x1="695" y1="0" x2="695" y2="280" />
        </g>

        {/* Main road curb & asphalt centerline */}
        <path d={fullPathD} fill="none" stroke="#d5dcd0" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
        <path d={fullPathD} fill="none" stroke="#ffffff" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" />

        {/* Dashed upcoming route along road */}
        <path d={fullPathD} fill="none" stroke="#ff5200" strokeWidth="3.5" strokeDasharray="8 9" strokeOpacity="0.45" strokeLinecap="round" strokeLinejoin="round" />

        {/* Solid completed progress trail along road */}
        {donePathD && (
          <path d={donePathD} fill="none" stroke="#ff5200" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {/* Restaurant pin */}
        <g transform={`translate(${startX}, ${startY})`}>
          <circle r="19" fill="#ff5200" stroke="#ffffff" strokeWidth="3" />
          <text x="0" y="5" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="800">R</text>
          <rect x="-56" y="25" width="112" height="20" rx="10" fill="rgba(255,255,255,0.95)" stroke="#eceef2" />
          <text x="0" y="39" textAnchor="middle" fill="#1d1d1f" fontSize="10.5" fontWeight="700">{String(restaurant || 'Restaurant').slice(0, 16)}</text>
        </g>

        {/* Delivery destination pin */}
        <g transform={`translate(${endX}, ${endY})`}>
          <circle r="19" fill="#16a34a" stroke="#ffffff" strokeWidth="3" />
          <circle r="5" fill="#ffffff" />
          <rect x="-34" y="25" width="68" height="20" rx="10" fill="rgba(255,255,255,0.95)" stroke="#eceef2" />
          <text x="0" y="39" textAnchor="middle" fill="#1d1d1f" fontSize="10.5" fontWeight="700">You</text>
        </g>

        {/* Animated rider marker following exact road angle */}
        <g transform={`translate(${rider.x.toFixed(1)}, ${rider.y.toFixed(1)})`}>
          {stage < 4 && <circle r="24" fill="#ff5200" fillOpacity="0.18" className="rider-pulse-ring" />}
          <circle r="16" fill="#1d1d1f" stroke="#ffffff" strokeWidth="3" />
          <g transform={`rotate(${rider.angle.toFixed(1)})`}>
            <polygon points="8,0 -5,-5.5 -2,0 -5,5.5" fill="#ff5200" />
          </g>
        </g>
      </svg>
      <div className="tracking-live-pill">
        <span className={stage < 4 ? 'pulse' : 'done'} />
        {stage >= 4 ? 'Arrived at doorstep' : stage === 3 ? 'On the way via main road' : stage === 2 ? 'Preparing & picking up' : 'Order confirmed'}
      </div>
    </div>
  )
}

function AccountPage({ onLogin, demoUser, onLogout, liked, restaurants, section, setSection, trackedOrderId, onTrackOrderId, onOpen, orders, address, onEditAddress, budget, setBudget, menuItems, h2cProfile, h2cBookings, onH2CNew, onH2CTrack, onH2CBookAgain, onH2CSaveProfile, LocationModal, messmateProfile, onSaveMessMateProfile, messmateDishPrefs, onRemoveMessMateDishPref, onOpenMessMate }) {
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [trackingStage, setTrackingStage] = useState(1)
  const [etaMinutes, setEtaMinutes] = useState(24)
  const latestOrder = orders.find(o => o.id === trackedOrderId) || orders[0]
  const metrics = getBudgetMetrics(budget)
  const mealPlan = buildMealPlan(menuItems, metrics)

  useEffect(() => {
    if (section !== 'Tracking' || !latestOrder) return
    if (latestOrder.status === 'Delivered') {
      setTrackingStage(4)
      setEtaMinutes(0)
      return undefined
    }
    if (String(latestOrder.status).startsWith('Cancelled')) {
      setTrackingStage(0)
      setEtaMinutes(0)
      return undefined
    }
    setTrackingStage(1)
    setEtaMinutes(24)
    const stageTimer = window.setInterval(() => {
      setTrackingStage(current => Math.min(current + 1, 4))
    }, 12000)
    const etaTimer = window.setInterval(() => {
      setEtaMinutes(current => Math.max(current - 1, 1))
    }, 30000)
    return () => {
      window.clearInterval(stageTimer)
      window.clearInterval(etaTimer)
    }
  }, [section, latestOrder?.id, latestOrder?.status])

  return (
    <section className="account-page">
      {!['Orders', 'Tracking', 'Favourites'].includes(section) && (
        <div className="account-hero"><div><span>{demoUser ? 'WELCOME BACK' : 'WELCOME TO SWIGGY'}</span><h2>{demoUser ? `Hello, ${demoUser}!` : 'Sign in to your account'}</h2><p>{demoUser ? 'Manage your profile and saved delivery address' : 'Use quick demo access or sign in'}</p><button onClick={demoUser ? onLogout : onLogin}>{demoUser ? 'Log out' : 'Sign In'}</button></div><Utensils size={150} /></div>
      )}
      {(!section || section === 'Addresses') && (
        <div className="account-options">
          <button onClick={() => setSection(section === 'Addresses' ? '' : 'Addresses')}><MapPin /><span><b>Addresses</b><small>Manage your delivery location</small></span><b>›</b></button>
          <button className="account-mobile-link" onClick={() => setSection('Favourites')}><Heart /><span><b>Favourites</b><small>Your saved restaurants</small></span><b>›</b></button>
        </div>
      )}
      {section === 'MessMate' && (
        <div className="account-panel">
          <MessMateProfilePanel
            key={`${messmateProfile?.mode}-${messmateProfile?.messName}-${budget?.amount}`}
            profile={messmateProfile}
            onSaveProfile={onSaveMessMateProfile}
            budget={budget}
            onUpdateBudget={setBudget}
            dishPreferences={messmateDishPrefs}
            onRemoveDishPreference={onRemoveMessMateDishPref}
            onOpenMessMate={onOpenMessMate}
            compact
          />
        </div>
      )}
      {section === 'H2C' && (
        <div className="account-panel h2c-account-panel">
          <H2CProfilePanel
            profile={h2cProfile}
            bookings={h2cBookings || []}
            now={new Date()}
            onBookAgain={onH2CBookAgain}
            onTrack={onH2CTrack}
            onNewBooking={onH2CNew}
            onSaveProfile={onH2CSaveProfile}
            LocationModal={LocationModal}
          />
        </div>
      )}
      {section === 'Favourites' && <div className="account-panel"><h3>Saved favourites</h3>{liked.length ? <div className="restaurant-grid">{restaurants.filter(r => liked.includes(r.id)).map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={() => {}} />)}</div> : <p>No favourites yet. Tap the heart on a restaurant to save it.</p>}</div>}
      {section === 'Budget' && (
        <div className="account-panel budget-planner-panel">
          <div className="budget-planner-heading"><div><small>BUDGET PLANNER</small><h3>{budget.period === 'weekly' ? 'Weekly' : 'Monthly'} food budget</h3></div><span className={`budget-status ${metrics.indicator}`}>{metrics.indicator === 'green' ? 'On track' : metrics.indicator === 'yellow' ? 'Watch spending' : 'Over budget'}</span></div>
          <div className="budget-metrics">
            <div><small>Total spending</small><b>₹{budget.spent}</b></div>
            <div><small>Remaining</small><b>₹{metrics.remaining}</b></div>
            <div><small>Days remaining</small><b>{metrics.daysRemaining}</b></div>
            <div><small>Safe to spend/day</small><b>₹{metrics.safePerDay}</b></div>
          </div>
          <div className="budget-progress"><span style={{ width: `${metrics.percentage}%` }} className={metrics.indicator}></span></div>
          <div className="budget-controls">
            <label><span>Budget period</span><select value={budget.period} onChange={event => setBudget(previous => ({ ...previous, period: event.target.value }))}><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
            <label><span>Budget amount</span><input type="number" min="100" value={budget.amount} onChange={event => setBudget(previous => ({ ...previous, amount: Math.max(Number(event.target.value), 0) }))} /></label>
          </div>
          {budget.spent > 0 && (
            <button type="button" className="buddy-mini-btn ghost" style={{ marginTop: 8 }} onClick={() => setBudget(previous => ({ ...previous, periodStart: new Date().toISOString().slice(0, 10), spent: 0, history: [] }))}>
              Start fresh period (reset ₹{budget.spent} spent)
            </button>
          )}
          <div className="budget-history">
            <h4>Spending history</h4>
            {budget.history?.length ? budget.history.slice(0, 6).map(entry => <div key={entry.id}><span><b>{entry.restaurant}</b><small>{entry.date}{entry.type === 'refund' ? ' · refund' : ''}</small></span><b className={entry.type === 'refund' ? 'budget-refund-amount' : ''}>{entry.type === 'refund' ? '+' : ''}₹{entry.amount}</b></div>) : <p>No spending recorded in this period.</p>}
          </div>
          <div className="budget-meals">
            <h4>Weekly meal plan (live menu)</h4>
            {mealPlan.length ? mealPlan.map(item => <div key={item.day}><span><b>{item.day}</b><small>{item.meal}</small></span><b>₹{item.cost}</b></div>) : <p>No menu items available right now.</p>}
          </div>
        </div>
      )}
      {section === 'Orders' && (
        <div className="account-panel order-history-panel">
          <div className="order-history-heading"><h3>Order history</h3><span>{orders.length} orders</span></div>
          {orders.length ? (
            <div className="order-history-list">
              {orders.map(order => (
                <article className="order-history-card" key={order.id}>
                  <div className="order-history-top">
                    <div><small>{order.date}</small><h4>{order.restaurant}</h4></div>
                    <span className={`order-status ${order.status === 'Preparing' ? 'preparing' : String(order.status).startsWith('Cancelled') ? 'cancelled' : ''}`}>{order.status}</span>
                  </div>
                  <div className="order-history-items">{order.items.join(' · ')}</div>
                  <div className="order-history-bottom">
                    <span><b>₹{order.total}</b><small>{order.payment} payment</small></span>
                    <div><small>Order #{order.id}</small><div className="order-history-actions"><button onClick={() => { if (onTrackOrderId) onTrackOrderId(order.id); setSection('Tracking') }}>Track ›</button><button onClick={() => setSelectedOrder(order)}>View details ›</button></div></div>
                  </div>
                </article>
              ))}
            </div>
          ) : <p>You have no recent orders.</p>}
        </div>
      )}
      {section === 'Tracking' && (
        <div className="account-panel order-tracking-panel">
          {latestOrder ? (
            <>
              <div className="tracking-header">
                <div><small>{latestOrder.status === 'Delivered' ? 'DELIVERED ORDER' : String(latestOrder.status).startsWith('Cancelled') ? 'CANCELLED ORDER' : 'LIVE ORDER TRACKING'}</small><h3>Order #{latestOrder.id}</h3></div>
                <span className="tracking-eta">
                  <b>{latestOrder.status === 'Delivered' ? 'Delivered' : String(latestOrder.status).startsWith('Cancelled') ? 'Cancelled' : `${etaMinutes} min`}</b>
                  <small>{latestOrder.status === 'Delivered' ? latestOrder.date : String(latestOrder.status).startsWith('Cancelled') ? 'refund processed' : 'estimated delivery'}</small>
                </span>
              </div>
              <LiveRoadMap stage={trackingStage} restaurant={latestOrder.restaurant} />
              <div className="tracking-status-list">
                {[
                  ['Order confirmed', 'Restaurant received your order'],
                  ['Preparing food', latestOrder.restaurant],
                  ['Out for delivery', 'Delivery partner is on the way'],
                  ['Delivered', 'Enjoy your meal'],
                ].map(([title, detail], index) => {
                  const stage = index + 1
                  return (
                    <div className={`tracking-status ${stage < trackingStage ? 'completed' : ''} ${stage === trackingStage ? 'active' : ''}`} key={title}>
                      <span>{stage < trackingStage ? '✓' : stage}</span>
                      <div><b>{title}</b><small>{detail}</small></div>
                    </div>
                  )
                })}
              </div>
              <div className="tracking-order-summary">
                <div><small>Delivering to</small><b>{latestOrder.address || address?.main || 'Delivery address not set'}</b></div>
                <div><small>Payment</small><b>{latestOrder.payment} · ₹{latestOrder.total}</b></div>
              </div>
              <button className="tracking-support-button" onClick={() => setSelectedOrder(latestOrder)}>View order details</button>
            </>
          ) : (
            <div className="tracking-empty"><Navigation size={42} /><h3>No active order</h3><p>Place an order to start live tracking.</p></div>
          )}
        </div>
      )}
      {section === 'Addresses' && (
        <div className="account-panel">
          <h3>Saved addresses</h3>
          {address ? (
            <div className="address-row"><MapPin size={18} /><span><b>{address.label}</b><small>{address.line}, {address.main}, {address.detail}</small></span><button onClick={onEditAddress}>EDIT</button></div>
          ) : (
            <button className="add-address-button" onClick={onEditAddress}><Plus size={18} /> Add new address</button>
          )}
        </div>
      )}
      {selectedOrder && (
        <div className="overlay order-detail-overlay" onMouseDown={() => setSelectedOrder(null)}>
          <div className="order-detail-modal" onMouseDown={event => event.stopPropagation()}>
            <div className="order-detail-header">
              <div><small>ORDER DETAILS</small><h3>#{selectedOrder.id}</h3></div>
              <button onClick={() => setSelectedOrder(null)} aria-label="Close order details"><X size={20} /></button>
            </div>
            <div className="order-detail-status">
              <span className={`order-status ${selectedOrder.status === 'Preparing' ? 'preparing' : String(selectedOrder.status).startsWith('Cancelled') ? 'cancelled' : ''}`}>{selectedOrder.status}</span>
              <small>{selectedOrder.date}</small>
            </div>
            <div className="order-detail-section">
              <h4>{selectedOrder.restaurant}</h4>
              <div className="order-detail-items">
                {selectedOrder.items.map((item, index) => (
                  <div key={`${selectedOrder.id}-${item}-${index}`}><span>{item}</span><b>{selectedOrder.status === 'Preparing' ? 'Ordered' : 'Received'}</b></div>
                ))}
              </div>
            </div>
            <div className="order-detail-section">
              <h4>Delivery details</h4>
              <p><MapPin size={16} /> {selectedOrder.address || 'Delivery address not set'}</p>
              <p>Contact: Demo User · +91 98765 43210</p>
            </div>
            <div className="order-detail-section order-bill">
              <h4>Bill details</h4>
              {selectedOrder.billBreakdown ? (
                <>
                  <div><span>Item total</span><b>₹{selectedOrder.billBreakdown.itemTotal}</b></div>
                  <div><span>Delivery fee</span><b>{selectedOrder.billBreakdown.deliveryFee === 0 ? 'FREE' : `₹${selectedOrder.billBreakdown.deliveryFee}`}</b></div>
                  {Number(selectedOrder.billBreakdown.packagingFee) > 0 && (
                    <div><span>Packaging fee</span><b>₹{selectedOrder.billBreakdown.packagingFee}</b></div>
                  )}
                  {Number(selectedOrder.billBreakdown.platformFee) > 0 && (
                    <div><span>Platform fee</span><b>₹{selectedOrder.billBreakdown.platformFee}</b></div>
                  )}
                  {Number(selectedOrder.billBreakdown.gst) > 0 && (
                    <div><span>GST (5%)</span><b>₹{selectedOrder.billBreakdown.gst}</b></div>
                  )}
                  {Number(selectedOrder.billBreakdown.discount) > 0 && (
                    <div><span>Coupon discount</span><b>-₹{Math.round(selectedOrder.billBreakdown.discount)}</b></div>
                  )}
                </>
              ) : (
                <>
                  <div><span>Item total</span><b>₹{Math.max(selectedOrder.total - 49, 0)}</b></div>
                  <div><span>Delivery fee</span><b>₹49</b></div>
                </>
              )}
              <div className="order-bill-total"><span>Paid</span><b>₹{selectedOrder.total}</b></div>
              <div><span>Payment method</span><b>{selectedOrder.payment}</b></div>
            </div>
            <button className="order-detail-close" onClick={() => setSelectedOrder(null)}>Close details</button>
          </div>
        </div>
      )}
    </section>
  )
}

function RestaurantDetail({ restaurant, onBack, cart, addToCart, changeQty }) {
  const offerMinimum = getOfferMinimum(restaurant.offer)
  const categoryMenu = menuItems.filter(item =>
    item.category === restaurant.category ||
    (item.popular && (restaurant.category === 'Biryani' || restaurant.category === 'North Indian' || restaurant.category === 'Chinese'))
  )
  const commonDishes = menuItems.filter(item =>
    item.category === 'Desserts' ||
    item.category === 'Coffee' ||
    item.category === 'Shakes'
  )
  const allRestaurantMenu = [...new Map([
    ...categoryMenu.slice(0, 10),
    ...commonDishes.slice(0, 6),
  ].map(item => [item.id, item])).values()]
  return (
    <section className="detail-page">
      <button className="back-button" onClick={onBack}><ArrowLeft size={18} /> Back</button>
      <div className="detail-header">
        <div><h1>{restaurant.name}</h1><p>{restaurant.cuisine}</p><p><MapPin size={14} /> Near you · {restaurant.time}</p><div className="detail-rating"><span><Star size={14} fill="currentColor" /> {restaurant.rating}</span><span><Clock3 size={14} /> {restaurant.time}</span><span>{restaurant.price || '₹200 for two'}</span></div></div>
      </div>
      {restaurant.offer && (
        <div className="detail-offer">
          <BadgePercent size={20} />
          <div>
            <b>{restaurant.offer}</b>
            <span>{offerMinimum === 0 ? 'No minimum order · Free delivery' : `Above ₹${offerMinimum}`}</span>
          </div>
        </div>
      )}
      <div className="menu-heading"><h2>{restaurant.category} menu</h2><span>{allRestaurantMenu.length} items</span></div>
      <div className="menu-list">
        {allRestaurantMenu.map(item => {
          const inCart = cart.find(i => i.id === item.id)
          return (
            <article className="menu-item" key={item.id}>
              <div className="menu-info"><span className={`veg-mark ${item.veg ? 'green' : 'red'}`}></span>{item.popular && <small>★ Bestseller</small>}<h3>{item.name}</h3><b>₹{item.price}</b><p>{item.desc}</p></div>
              <div className="menu-image"><img src={item.image} alt={item.name} />{inCart ? <div className="qty-control"><button onClick={() => changeQty(item.id, -1)}><Minus size={14} /></button><span>{inCart.qty}</span><button onClick={() => changeQty(item.id, 1)}><Plus size={14} /></button></div> : <button className="add-button" onClick={() => addToCart(item, restaurant.name)}>ADD</button>}</div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function CartDrawer({ cart, bill, onClose, changeQty, onCheckout, onChangeLocation, location, address, budget, emergencyReserve = 0 }) {
  const metrics = getBudgetMetrics(budget)
  const itemTotal = bill.itemTotal
  const deliveryFee = bill.deliveryFee
  const extraFeesTotal = bill.packagingFee + bill.platformFee + bill.gst
  const netPayable = Math.max(bill.preCouponTotal - bill.autoDiscount, 0)
  const spendableAfterReserve = Math.max(0, metrics.remaining - Math.max(0, Number(emergencyReserve) || 0))
  const willOverspend = metrics.remaining < netPayable
  const dipsIntoReserve = !willOverspend && emergencyReserve > 0 && spendableAfterReserve < netPayable
  const cheapestAlternative = menuItems
    .filter(item => item.price <= Math.max(metrics.safePerDay, 100))
    .sort((a, b) => a.price - b.price)[0]
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={onClose}>
      <aside className="cart-drawer" onMouseDown={e => e.stopPropagation()}>
        <div className="drawer-header"><h2>Your Cart</h2><button onClick={onClose} aria-label="Close cart"><X size={20} /></button></div>
        {cart.length === 0 ? <div className="empty-cart"><ShoppingBag size={56} /><h3>Good food is waiting for you</h3><p>Your cart is empty. Add something delicious.</p><button onClick={onClose}>Browse restaurants</button></div> : <>
          <div className="cart-address"><Navigation size={18} /><div><b>Deliver to {address?.main || location.main}</b><span>{address ? `${address.label}: ${address.line}` : (location.main !== 'Choose location' ? location.detail : 'Choose delivery location')}</span></div><button onClick={() => { if (onChangeLocation) onChangeLocation() }}>Change</button></div>
          <div className="cart-items">{cart.map(item => <div className="cart-item" key={item.id}><span className={`veg-mark ${item.veg ? 'green' : 'red'}`}></span><div><b>{item.name}</b><small>₹{item.price}</small></div><div className="qty-control"><button onClick={() => changeQty(item.id, -1)}><Minus size={14} /></button><span>{item.qty}</span><button onClick={() => changeQty(item.id, 1)}><Plus size={14} /></button></div></div>)}</div>
          <div className="bill">
            <div><span>Item Total</span><b>₹{itemTotal}</b></div>
            <div><span>Delivery Fee</span><b>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</b></div>
            {extraFeesTotal > 0 && (
              <>
                {bill.packagingFee > 0 && <div><span>Packaging Fee</span><b>₹{bill.packagingFee}</b></div>}
                {bill.platformFee > 0 && <div><span>Platform Fee</span><b>₹{bill.platformFee}</b></div>}
                {bill.gst > 0 && <div><span>GST (5%)</span><b>₹{bill.gst}</b></div>}
              </>
            )}
            {bill.autoCoupon && bill.autoDiscount > 0 && (
              <div><span>Coupon ({bill.autoCoupon})</span><b>-₹{bill.autoDiscount}</b></div>
            )}
            <div className="grand-total"><span>To Pay</span><b>₹{netPayable}</b></div>
            {deliveryFee > 0 && !bill.autoCoupon && (
              <small style={{ color: '#60b246', fontWeight: 700, display: 'block', marginTop: 4 }}>Tip: Apply coupon FREEDEL at checkout for ₹0 delivery (min ₹0).</small>
            )}
          </div>
          {(willOverspend || dipsIntoReserve) && (
            <div className="budget-cart-warning">
              <div>
                <b>⚠ {willOverspend ? 'Budget warning' : 'Emergency reserve warning'}</b>
                <span>
                  {willOverspend
                    ? `This order may exceed your remaining budget of ₹${metrics.remaining}.`
                    : `This order dips into your protected ₹${emergencyReserve} month-end emergency reserve.`}
                </span>
              </div>
              {cheapestAlternative && <p>Cheaper alternative: <b>{cheapestAlternative.name}</b> for ₹{cheapestAlternative.price}</p>}
              <button onClick={onCheckout}>Continue Anyway</button>
            </div>
          )}
          <button className="checkout" onClick={onCheckout}>Proceed to Checkout</button>
        </>}
      </aside>
    </div>
  )
}

function LoginModal({ onClose, onDemo }) {
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="login-modal demo-only-login" onMouseDown={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close login"><X size={20} /></button>
        <span className="login-brand">S</span>
        <h2>Demo login</h2>
        <p>Continue with the default demo account to use Swiggy.</p>
        <button type="button" className="demo-login-button" onClick={onDemo}>
          <span className="demo-avatar">D</span>
          <span><b>Continue as Demo User</b><small>Default demo account · no password needed</small></span>
          <b className="demo-arrow">›</b>
        </button>
        <div className="demo-login-note">
          <ShieldCheck size={16} />
          <span>Demo user login is the only sign-in option. No real account, email or phone verification is used.</span>
        </div>
        <small>By continuing, you agree to our Terms of Use & Privacy Policy</small>
      </div>
    </div>
  )
}

function AddressModal({ address, onClose, onSave, onChooseLocation }) {
  const [draft, setDraft] = useState({
    label: address?.label || '',
    line: address?.line || '',
    main: address?.main || 'Choose location',
    detail: address?.detail || 'Search or use the map',
    lat: address?.lat ?? null,
    lng: address?.lng ?? null,
  })
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="address-edit-modal" onMouseDown={event => event.stopPropagation()}>
        <div className="address-edit-header">
          <div><small>EDIT ADDRESS</small><h3>Delivery address</h3></div>
          <button onClick={onClose} aria-label="Close address editor"><X size={20} /></button>
        </div>
        <label><span>ADDRESS LABEL</span><input value={draft.label || ''} onChange={event => setDraft({ ...draft, label: event.target.value })} placeholder="Home, Work, Other" /></label>
        <label><span>HOUSE / FLAT / FLOOR</span><input value={draft.line || ''} onChange={event => setDraft({ ...draft, line: event.target.value })} placeholder="123, 5th Cross Road" /></label>
        <button type="button" className="address-location-button" onClick={onChooseLocation}>
          <span className="address-location-icon"><MapPin size={20} /></span>
          <span><b>{draft.main || 'Choose location'}</b><small>{draft.detail || 'Search or use the map'}</small></span>
          <span>Change ›</span>
        </button>
        <button className="address-save-button" disabled={!(draft.label || '').trim() || !(draft.line || '').trim()} onClick={() => onSave({ ...draft, label: (draft.label || '').trim(), line: (draft.line || '').trim() })}>Save address</button>
      </div>
    </div>
  )
}

function LocationModal({ location, onClose, onSelect }) {
  const [query, setQuery] = useState('')
  const [locationStatus, setLocationStatus] = useState('')
  const [pinnedLocation, setPinnedLocation] = useState(null)
  const [pinnedPlace, setPinnedPlace] = useState(null)
  const [remoteLocations, setRemoteLocations] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [isResolvingPin, setIsResolvingPin] = useState(false)
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const normalizedQuery = query.trim().toLowerCase()
  const staticLocations = locationOptions.filter(item =>
    item.main.toLowerCase().includes(normalizedQuery) ||
    item.detail.toLowerCase().includes(normalizedQuery)
  )
  const locations = [...staticLocations, ...remoteLocations].filter((item, index, list) =>
    list.findIndex(other =>
      other.main.toLowerCase() === item.main.toLowerCase() &&
      other.detail.toLowerCase() === item.detail.toLowerCase()
    ) === index
  )

  const formatRemoteLocation = (place) => {
    const address = place.address || {}
    const main = address.neighbourhood ||
      address.suburb ||
      address.hamlet ||
      address.village ||
      address.town ||
      address.city ||
      address.district ||
      address.state_district ||
      address.county ||
      place.name ||
      place.display_name?.split(',')[0] ||
      'Selected location'
    const detailParts = [
      address.city && address.city !== main ? address.city : '',
      address.state || '',
      address.country || 'India',
    ].filter(Boolean)
    return {
      main,
      detail: [...new Set(detailParts)].join(', '),
      lat: Number(place.lat),
      lng: Number(place.lon),
    }
  }

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setRemoteLocations([])
      setIsSearching(false)
      return
    }
    const cacheKey = trimmed.toLowerCase()
    const cacheRef = (LocationModal._cache ||= new Map())
    if (cacheRef.has(cacheKey)) {
      setRemoteLocations(cacheRef.get(cacheKey))
      setIsSearching(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setIsSearching(true)
      try {
        const response = await fetch(`/api/location?type=search&q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) throw new Error('Location search unavailable')
        const places = await response.json()
        const normalized = Array.isArray(places) ? places : []
        cacheRef.set(cacheKey, normalized)
        setRemoteLocations(normalized)
      } catch (error) {
        if (error.name !== 'AbortError') setRemoteLocations([])
      } finally {
        if (!controller.signal.aborted) setIsSearching(false)
      }
    }, 180)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  useEffect(() => {
    const leafletCssId = 'leaflet-map-css'
    if (!document.getElementById(leafletCssId)) {
      const css = document.createElement('link')
      css.id = leafletCssId
      css.rel = 'stylesheet'
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(css)
    }

    const createMap = () => {
      if (!window.L || !mapContainerRef.current || mapRef.current) return
      const initialLat = location.lat || 20.5937
      const initialLng = location.lng || 78.9629
      const map = window.L.map(mapContainerRef.current).setView([initialLat, initialLng], location.lat ? 13 : 5)
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map)

      if (location.lat && location.lng) {
        markerRef.current = window.L.marker([location.lat, location.lng]).addTo(map)
      }

      map.on('click', (event) => {
        const { lat, lng } = event.latlng
        if (markerRef.current) {
          markerRef.current.setLatLng(event.latlng)
        } else {
          markerRef.current = window.L.marker(event.latlng).addTo(map)
        }
        setPinnedLocation({ lat, lng })
        setPinnedPlace(null)
        setLocationStatus(`Resolving pinned location: ${lat.toFixed(5)}, ${lng.toFixed(5)}...`)
        setIsResolvingPin(true)
        fetch(`/api/location?type=reverse&lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`)
          .then(response => response.ok ? response.json() : Promise.reject(new Error('Reverse geocoding unavailable')))
          .then(formatted => {
            if (!formatted?.main) throw new Error('Location name unavailable')
            setPinnedPlace(formatted)
            setLocationStatus(`${formatted.main}, ${formatted.detail}`)
          })
          .catch(() => setLocationStatus(`Pinned location: ${lat.toFixed(5)}, ${lng.toFixed(5)} — confirm to use exact coordinates`))
          .finally(() => setIsResolvingPin(false))
      })
      mapRef.current = map
    }

    if (window.L) {
      createMap()
    } else {
      const script = document.createElement('script')
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.onload = createMap
      document.body.appendChild(script)
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
        markerRef.current = null
      }
    }
  }, [location.lat, location.lng])

  const analyseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Location access is not supported by this browser.')
      return
    }
    setIsResolvingPin(true)
    setLocationStatus('Analysing your current location...')
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        setPinnedLocation({ lat, lng })
        if (mapRef.current && window.L) {
          mapRef.current.setView([lat, lng], 15)
          if (markerRef.current) markerRef.current.setLatLng([lat, lng])
          else markerRef.current = window.L.marker([lat, lng]).addTo(mapRef.current)
        }
        try {
          const response = await fetch(`/api/location?type=reverse&lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`)
          if (!response.ok) throw new Error('Reverse lookup failed')
          const resolved = await response.json()
          const place = {
            main: resolved.main || 'Current location',
            detail: resolved.detail || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            lat: Number.isFinite(Number(resolved.lat)) ? Number(resolved.lat) : lat,
            lng: Number.isFinite(Number(resolved.lng)) ? Number(resolved.lng) : lng,
          }
          setPinnedPlace(place)
          setLocationStatus(`Detected: ${place.main}${place.detail ? `, ${place.detail}` : ''}`)
        } catch {
          setPinnedPlace(null)
          setLocationStatus(`Pinned GPS (${lat.toFixed(4)}, ${lng.toFixed(4)}). Click Confirm pin to use it.`)
        } finally {
          setIsResolvingPin(false)
        }
      },
      (error) => {
        setIsResolvingPin(false)
        if (error.code === 1) setLocationStatus('Location permission denied. Please allow location access or pick on the map.')
        else setLocationStatus('Unable to detect your current location. Please try again or pick on the map.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    )
  }

  const confirmPinnedLocation = () => {
    if (!pinnedLocation) return
    if (pinnedPlace) {
      onSelect(pinnedPlace)
      return
    }

    const earthRadius = 6371
    const toRadians = value => value * Math.PI / 180
    const nearest = [...locationOptions].sort((a, b) => {
      const distance = (point) => {
        const latDiff = toRadians(point.lat - pinnedLocation.lat)
        const lngDiff = toRadians(point.lng - pinnedLocation.lng)
        const value = Math.sin(latDiff / 2) ** 2 +
          Math.cos(toRadians(pinnedLocation.lat)) * Math.cos(toRadians(point.lat)) *
          Math.sin(lngDiff / 2) ** 2
        return earthRadius * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
      }
      return distance(a) - distance(b)
    })[0]
    onSelect({
      main: nearest.main,
      detail: `${nearest.detail} · Pinned`,
      lat: pinnedLocation.lat,
      lng: pinnedLocation.lng,
    })
  }

  return (
    <div className="overlay location-overlay" onMouseDown={onClose}>
      <div className="location-modal" onMouseDown={e => e.stopPropagation()}>
        <div className="location-modal-header">
          <div><small>DELIVERY LOCATION</small><h2>Choose your location</h2></div>
          <button onClick={onClose} aria-label="Close location chooser"><X size={20} /></button>
        </div>
        <div className="location-search">
          <Search size={22} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for a college, city, state or locality" />
          {query && <button onClick={() => setQuery('')} aria-label="Clear location search"><X size={16} /></button>}
        </div>
        <button
          type="button"
          className="analyse-location-btn"
          onClick={analyseCurrentLocation}
          disabled={isResolvingPin}
        >
          <Navigation size={17} />
          <span>{isResolvingPin ? 'Analysing current location...' : 'Analyse my current location'}</span>
        </button>
        <div className="manual-map-section">
          <div className="manual-map-heading">
            <span><b>Choose on map</b><small>Tap anywhere to place the delivery pin</small></span>
            {pinnedLocation && <button onClick={confirmPinnedLocation} disabled={isResolvingPin}>{isResolvingPin ? 'Finding...' : 'Confirm pin'}</button>}
          </div>
          <div ref={mapContainerRef} className="manual-location-map" aria-label="Interactive map for choosing a delivery location"></div>
          {locationStatus && <p className="location-status">{locationStatus}</p>}
        </div>
        <div className="location-section-label">{query ? (isSearching ? 'Searching India...' : `${locations.length} locations found`) : 'Locations across India'}</div>
        <div className="location-list">
          {locations.length === 0 && (
            <p className="location-empty">No matching location found. Try searching by city or state.</p>
          )}
          {locations.map(item => (
            <button className={`location-option ${location.main === item.main ? 'selected' : ''}`} key={item.main} onClick={() => onSelect(item)}>
              <span className="location-pin"><MapPin size={18} /></span>
              <span className="location-text"><b>{item.main}</b><small>{item.detail}</small></span>
              {location.main === item.main && <span className="location-check">✓</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function CheckoutModal({ bill, location, address, onChangeLocation, onClose, onPlace }) {
  const itemTotal = bill.itemTotal
  const deliveryFee = bill.deliveryFee
  const [payment, setPayment] = useState('Cash')
  const [couponInput, setCouponInput] = useState(bill.autoCoupon || '')
  const [coupon, setCoupon] = useState(bill.autoCoupon || '')
  const [couponStatus, setCouponStatus] = useState(
    bill.autoCoupon ? `${bill.autoCoupon} auto-applied from MessMate${bill.autoDiscount > 0 ? ` (-₹${bill.autoDiscount})` : ''}` : ''
  )
  const [locationError, setLocationError] = useState('')
  const availableCoupons = getCheckoutCoupons(itemTotal, deliveryFee)
  const selectedCoupon = availableCoupons.find(item => item.code === coupon)
  const discount = selectedCoupon && itemTotal >= selectedCoupon.min ? selectedCoupon.discount : 0
  const applyCoupon = (code) => {
    const normalizedCode = code.trim().toUpperCase()
    const match = availableCoupons.find(item => item.code === normalizedCode)
    if (!match) {
      setCouponStatus('Invalid coupon code')
      setCoupon('')
      return
    }
    if (itemTotal < match.min) {
      setCouponStatus(`Add items worth ₹${match.min - itemTotal} more`)
      setCoupon('')
      return
    }
    setCoupon(match.code)
    setCouponInput(match.code)
    setCouponStatus(
      match.discount > 0
        ? `${match.code} applied - you save ₹${Math.round(match.discount)}`
        : `${match.code} applied (delivery already free)`
    )
  }
  const hasSavedAddress = Boolean(address?.line || (address?.main && address.main !== 'Choose location'))
  const hasSelectedLocation = Boolean(location?.main && location.main !== 'Choose location')
  const addressText = hasSavedAddress
    ? [address.line, address.main, address.detail].filter(Boolean).join(', ')
    : hasSelectedLocation
      ? [location.main, location.detail].filter(Boolean).join(', ')
      : 'No delivery address selected — tap Change to pick your area'
  const needsLocation = !hasSavedAddress && !hasSelectedLocation
  const payable = Math.max(bill.preCouponTotal - discount, 0)
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="checkout-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose}><X size={20} /></button>
        <h2>Checkout</h2>
        <div className="checkout-section">
          <h3>Delivery address</h3>
          <p><MapPin size={16} /> {addressText}</p>
          <button type="button" onClick={() => { if (onChangeLocation) onChangeLocation() }}>Change</button>
          {locationError && <p className="coupon-status" style={{ marginTop: 6 }}>{locationError}</p>}
        </div>
        <div className="checkout-section coupon-section">
          <h3>Apply coupon</h3>
          <div className="coupon-input-row"><BadgePercent size={20} /><input value={couponInput} onChange={event => setCouponInput(event.target.value.toUpperCase())} placeholder="Enter coupon code" /><button disabled={!couponInput.trim()} onClick={() => applyCoupon(couponInput)}>Apply</button></div>
          {couponStatus && <p className={`coupon-status ${coupon ? 'success' : ''}`}>{couponStatus}</p>}
          <div className="available-coupons">
            {availableCoupons.map(item => (
              (() => {
                const eligible = itemTotal >= item.min
                const remaining = Math.max(item.min - itemTotal, 0)
                return (
              <button
                key={item.code}
                className={`${couponInput === item.code ? 'selected' : ''} ${eligible ? '' : 'unavailable'}`}
                disabled={!eligible}
                onClick={() => {
                  if (!eligible) return
                  setCouponInput(item.code)
                  setCouponStatus(`${item.code} selected - tap Apply`)
                }}
              >
                <span><b>{item.code}</b><strong>{item.title}</strong><small>{item.detail}</small></span>
                <span>{coupon === item.code ? 'Applied ✓' : eligible ? (couponInput === item.code ? 'Selected' : 'Apply') : `Add ₹${remaining} more`}</span>
              </button>
                )
              })()
            ))}
          </div>
        </div>
        <div className="checkout-section"><h3>Payment</h3>{['Cash', 'UPI', 'Card'].map(method => <button key={method} className={`payment-option ${payment === method ? 'selected' : ''}`} onClick={() => setPayment(method)}><span>{method}</span>{payment === method && <b>✓</b>}</button>)}</div>
        {bill.packagingFee > 0 && <div className="coupon-savings" style={{ color: '#686b78' }}><span>Packaging fee</span><b>₹{bill.packagingFee}</b></div>}
        {bill.platformFee > 0 && <div className="coupon-savings" style={{ color: '#686b78' }}><span>Platform fee</span><b>₹{bill.platformFee}</b></div>}
        {bill.gst > 0 && <div className="coupon-savings" style={{ color: '#686b78' }}><span>GST (5%)</span><b>₹{bill.gst}</b></div>}
        <div className="coupon-savings" style={{ color: '#686b78' }}><span>Delivery fee</span><b>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</b></div>
        {discount > 0 && <div className="coupon-savings"><span>Coupon discount</span><b>-₹{Math.round(discount)}</b></div>}
        <div className="checkout-total"><span>Amount payable</span><b>₹{Math.round(payable)}</b></div>
        <button
          className="place-order"
          onClick={() => {
            if (needsLocation) {
              setLocationError('Please select a delivery location first.')
              return
            }
            onPlace(payment, coupon, discount)
          }}
        >
          Place Order
        </button>
      </div>
    </div>
  )
}

const BB_STORAGE_KEYS = {
  activity: 'swiggy-bb-activity',
  mealPlan: 'swiggy-bb-meal-plan',
  recipes: 'swiggy-bb-recipes',
}

const RECIPE_CATEGORIES = [
  'Homemade', 'South Indian', 'North Indian', 'Biryani', 'Healthy', 'Chinese',
  'Pizza', 'Burger', 'Rolls', 'Desserts', 'Cake', 'Coffee', 'Shakes',
]

function loadJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function saveJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage quota errors
  }
}

function BudgetBuddy({ open, onToggle, cartTotal, budget, setBudget, cart, orders, menuItems, restaurants, h2cSummary, messmateSummary, dineoutSpots = [], onOpenH2C, onOpenDineout, onAddToCart, onOpenCart }) {
  const [stagedFeedback, setStagedFeedback] = useState('')
  const [message, setMessage] = useState('')
  const [logoSpinning, setLogoSpinning] = useState(false)
  const [reply, setReply] = useState('Tell me your budget and I’ll help you find the best meal.')
  const [tab, setTab] = useState('Planner')
  const [conversation, setConversation] = useState([])
  const [loading, setLoading] = useState(false)
  const [chatError, setChatError] = useState('')

  // Persisted usage history (separate from budget.spent so spend math stays accurate)
  const [bbActivity, setBbActivity] = useState(() => {
    const saved = loadJsonStorage(BB_STORAGE_KEYS.activity, [])
    return Array.isArray(saved) ? saved : []
  })
  // Persisted 7-day meal plan overrides keyed by day name
  const [planOverrides, setPlanOverrides] = useState(() => {
    const saved = loadJsonStorage(BB_STORAGE_KEYS.mealPlan, {})
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
  })
  // Persisted recipe CRUD state: custom recipes, edited live recipes, deleted live recipe IDs
  const [recipeState, setRecipeState] = useState(() => {
    const saved = loadJsonStorage(BB_STORAGE_KEYS.recipes, null)
    if (!saved || typeof saved !== 'object') return { custom: [], edited: {}, deleted: [] }
    return {
      custom: Array.isArray(saved.custom) ? saved.custom : [],
      edited: saved.edited && typeof saved.edited === 'object' ? saved.edited : {},
      deleted: Array.isArray(saved.deleted) ? saved.deleted : [],
    }
  })

  // Inline editing state
  const [editingDay, setEditingDay] = useState(null)
  const [planDraft, setPlanDraft] = useState({ meal: '', category: 'Homemade', cost: '' })
  const [recipeFormMode, setRecipeFormMode] = useState(null) // null | 'add' | recipeId
  const [recipeDraft, setRecipeDraft] = useState({ name: '', category: 'Homemade', price: '', veg: true, desc: '' })

  const recordActivity = (kind, action, detail) => {
    const entry = {
      id: `bb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      action,
      detail: String(detail || '').slice(0, 140),
      date: new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    }
    setBbActivity(previous => {
      const next = [entry, ...previous].slice(0, 40)
      saveJsonStorage(BB_STORAGE_KEYS.activity, next)
      return next
    })
  }

  const metrics = getBudgetMetrics(budget)
  const baseMealPlan = buildMealPlan(menuItems, metrics)
  const mealPlan = baseMealPlan.map(item => {
    const override = planOverrides[item.day]
    if (!override) return item
    const cost = Math.max(0, Math.round(Number(override.cost) || 0))
    return {
      ...item,
      meal: override.meal,
      category: override.category || item.category,
      cost,
      withinDailyBudget: cost <= metrics.safePerDay,
      customized: true,
    }
  })
  const hasPlanEdits = Object.keys(planOverrides).length > 0

  const liveRecipePicks = buildRecipePicks(menuItems, metrics)
  const deletedRecipeIds = new Set(recipeState.deleted)
  const recipePicks = [
    ...recipeState.custom.map(item => ({ ...item, isCustom: true })),
    ...liveRecipePicks
      .filter(item => !deletedRecipeIds.has(item.id))
      .map(item => (recipeState.edited[item.id] ? { ...item, ...recipeState.edited[item.id], isEdited: true } : item)),
  ]
  const hasRecipeChanges = recipeState.custom.length > 0 || Object.keys(recipeState.edited).length > 0 || recipeState.deleted.length > 0

  const startEditPlan = item => {
    setEditingDay(item.day)
    setPlanDraft({ meal: item.meal, category: item.category, cost: String(item.cost) })
  }

  const saveEditPlan = day => {
    const meal = String(planDraft.meal || '').trim()
    if (!meal) return
    const category = String(planDraft.category || 'Homemade').trim()
    const cost = Math.max(0, Math.round(Number(planDraft.cost) || 0))
    setPlanOverrides(previous => {
      const next = { ...previous, [day]: { meal, category, cost } }
      saveJsonStorage(BB_STORAGE_KEYS.mealPlan, next)
      return next
    })
    recordActivity('plan', `Edited ${day} meal plan`, `${meal} · ${category} · ₹${cost}`)
    setEditingDay(null)
  }

  const resetMealPlan = () => {
    setPlanOverrides({})
    saveJsonStorage(BB_STORAGE_KEYS.mealPlan, {})
    setEditingDay(null)
    recordActivity('plan', 'Reset meal plan', 'Restored live menu 7-day picks')
  }

  const openAddRecipe = () => {
    setRecipeFormMode('add')
    setRecipeDraft({ name: '', category: 'Homemade', price: '', veg: true, desc: '' })
  }

  const openEditRecipe = item => {
    setRecipeFormMode(item.id)
    setRecipeDraft({
      name: item.name,
      category: item.category || 'Homemade',
      price: String(item.price ?? 0),
      veg: Boolean(item.veg),
      desc: item.desc || '',
    })
  }

  const saveRecipeForm = event => {
    event.preventDefault()
    const name = String(recipeDraft.name || '').trim()
    if (!name) return
    const cleaned = {
      name,
      category: String(recipeDraft.category || 'Homemade').trim(),
      price: Math.max(0, Math.round(Number(recipeDraft.price) || 0)),
      veg: Boolean(recipeDraft.veg),
      desc: String(recipeDraft.desc || '').trim() || 'Homemade recipe added in BudgetBuddy.',
    }
    if (recipeFormMode === 'add') {
      const newItem = { id: `custom-${Date.now()}`, ...cleaned, isCustom: true }
      setRecipeState(previous => {
        const next = { ...previous, custom: [newItem, ...previous.custom] }
        saveJsonStorage(BB_STORAGE_KEYS.recipes, next)
        return next
      })
      recordActivity('recipe', 'Added recipe', `${cleaned.name} · ₹${cleaned.price}`)
    } else {
      const targetId = recipeFormMode
      setRecipeState(previous => {
        const isCustom = previous.custom.some(item => item.id === targetId)
        const next = isCustom
          ? { ...previous, custom: previous.custom.map(item => (item.id === targetId ? { ...item, ...cleaned } : item)) }
          : { ...previous, edited: { ...previous.edited, [targetId]: cleaned } }
        saveJsonStorage(BB_STORAGE_KEYS.recipes, next)
        return next
      })
      recordActivity('recipe', 'Edited recipe', `${cleaned.name} · ₹${cleaned.price}`)
    }
    setRecipeFormMode(null)
  }

  const deleteRecipe = item => {
    setRecipeState(previous => {
      const isCustom = previous.custom.some(entry => entry.id === item.id)
      const nextEdited = { ...previous.edited }
      delete nextEdited[item.id]
      const next = isCustom
        ? { ...previous, custom: previous.custom.filter(entry => entry.id !== item.id) }
        : { ...previous, edited: nextEdited, deleted: [...new Set([...previous.deleted, item.id])] }
      saveJsonStorage(BB_STORAGE_KEYS.recipes, next)
      return next
    })
    if (recipeFormMode === item.id) setRecipeFormMode(null)
    recordActivity('recipe', 'Deleted recipe', `${item.name} · ₹${item.price}`)
  }

  const resetRecipes = () => {
    const fresh = { custom: [], edited: {}, deleted: [] }
    setRecipeState(fresh)
    saveJsonStorage(BB_STORAGE_KEYS.recipes, fresh)
    setRecipeFormMode(null)
    recordActivity('recipe', 'Reset recipes', 'Restored default live menu recipes')
  }

  const sendMessage = async (text) => {
    const input = text || message
    if (loading || !input.trim()) return
    setTab('Chat')
    setChatError('')
    setLoading(true)
    recordActivity('chat', 'Asked BudgetBuddy', input.trim())
    const nextConversation = [
      ...conversation,
      { role: 'user', content: input.trim() },
    ]
    setConversation(nextConversation)
    const answer = buildBuddyLocalReply(input, { menuItems, metrics, cart, cartTotal, mealPlan, h2cSummary, messmateSummary })
    const liveMenu = sortMenuByPrice(menuItems).slice(0, 180)
    const deliveryFee = (cart || []).length ? DELIVERY_FEE : 0

    try {
      const cartWithTotals = {
        items: (cart || []).map(item => ({
          name: item.name,
          quantity: item.qty,
          unitPrice: item.price,
          lineTotal: item.price * item.qty,
          restaurant: item.restaurant || '',
        })),
        subtotal: Number(cartTotal) || 0,
        deliveryFee,
        estimatedTotal: (Number(cartTotal) || 0) + deliveryFee,
      }
      const context = {
        generatedAt: new Date().toISOString(),
        budget: {
          period: budget.period,
          amount: budget.amount,
          spent: budget.spent,
          remaining: metrics.remaining,
          daysRemaining: metrics.daysRemaining,
          safePerDay: metrics.safePerDay,
          nextPeriodStart: budget.periodStart,
          history: (budget.history || []).slice(0, 12),
        },
        cart: cartWithTotals,
        orders: (orders || []).filter(order => !demoOrderIds.has(order.id)).slice(0, 12),
        offers: BUDDY_OFFERS,
        deliveryFee,
        menu: liveMenu.map(item => ({
          name: item.name,
          category: item.category,
          price: item.price,
          vegetarian: item.veg,
          desc: item.desc,
        })),
        restaurants: (restaurants || []).slice(0, 40).map(restaurant => ({
          name: restaurant.name,
          category: restaurant.category,
          cuisine: restaurant.cuisine,
          rating: restaurant.rating,
          deliveryTime: restaurant.time,
          priceForOne: restaurant.price,
          offer: restaurant.offer,
        })),
        mealPlan: mealPlan.map(item => ({
          day: item.day,
          meal: item.meal,
          category: item.category,
          cost: item.cost,
          withinDailyBudget: item.withinDailyBudget,
          customized: Boolean(item.customized),
        })),
        savedRecipes: recipePicks.map(item => ({
          name: item.name,
          category: item.category,
          price: item.price,
          vegetarian: Boolean(item.veg),
          desc: item.desc,
        })),
        h2c: h2cSummary || null,
        messmate: messmateSummary || null,
        dineoutSpots,
        preferences: {
          vegetarianOnly: false,
          hostelOrSharedOrder: input.toLowerCase().includes('pool') || input.toLowerCase().includes('hostel') || input.toLowerCase().includes('share'),
        },
      }
      const response = await fetch('/api/budget-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...nextConversation],
          context,
        }),
      })
      if (!response.ok) throw new Error('BudgetBuddy request failed')
      const data = await response.json()
      const aiReply = data.reply?.trim()
      if (!aiReply) throw new Error('BudgetBuddy returned no response')
      setReply(aiReply)
      setConversation([
        ...nextConversation,
        {
          role: 'assistant',
          content: aiReply,
          mcpTrace: Array.isArray(data.mcpTrace) ? data.mcpTrace : [],
          stagedAction: data.stagedAction || null,
        },
      ])
    } catch {
      setChatError('BudgetBuddy is temporarily unavailable. Showing a budget-safe fallback.')
      setReply(answer)
      setConversation([...nextConversation, { role: 'assistant', content: answer }])
    } finally {
      setLoading(false)
      setMessage('')
    }
  }

  const stageFromMcp = (staged) => {
    if (!staged || !onAddToCart) return
    const matchedDish = menuItems.find(m => m.name.toLowerCase() === String(staged.itemName || '').toLowerCase())
    if (!matchedDish) return
    onAddToCart(matchedDish, staged.restaurantName, {
      freeDelivery: Boolean(staged.freeDelivery),
      autoCoupon: staged.couponCode || '',
    })
    recordActivity('chat', 'Staged via Swiggy MCP', `${matchedDish.name} · ₹${staged.payable}`)
    setStagedFeedback(`Staged ${matchedDish.name} in Cart`)
    window.setTimeout(() => setStagedFeedback(''), 3500)
    if (onOpenCart) onOpenCart()
  }

  return (
    <>
      {open && (
        <div className="budget-buddy-backdrop" onClick={onToggle}>
        <aside className="budget-buddy-panel" aria-label="Swiggy BudgetBuddy" onClick={event => event.stopPropagation()}>
          <div className="budget-buddy-header">
            <div className="budget-buddy-title"><img src="/budget-logo.png" alt="BudgetBuddy" /><div><b>BudgetBuddy</b><small>Smart saving assistant</small></div></div>
            <button onClick={onToggle} aria-label="Close BudgetBuddy"><X size={18} /></button>
          </div>
          <div className="budget-buddy-tabs">
            {['Planner', 'Chat', 'History', 'Plan', 'Recipes'].map(name => <button key={name} className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>{name}</button>)}
          </div>
          <div className="budget-buddy-body">
            {tab === 'Planner' && (() => {
              const pct = Math.min(100, Math.max(0, Number(metrics.percentage) || 0))
              const ringRadius = 32
              const ringCirc = 2 * Math.PI * ringRadius
              const ringOffset = ringCirc * (1 - pct / 100)
              const statusTone = metrics.remaining <= 0 ? 'red' : pct >= 85 ? 'red' : pct >= 60 ? 'yellow' : 'green'
              const statusLabel = metrics.remaining <= 0 ? 'Exceeded budget' : pct >= 85 ? 'Exceeded limit' : pct >= 60 ? 'Approaching limit' : 'Within budget'
              const recentTx = Array.isArray(budget.history) ? budget.history.slice(0, 3) : []
              return (
                <div className="buddy-planner">
                  <div className="buddy-hero-card">
                    <div className="buddy-hero-copy">
                      <small>Today&apos;s available</small>
                      <strong>₹{metrics.safePerDay}</strong>
                      <span className={`buddy-status-chip ${statusTone}`}>{statusLabel}</span>
                    </div>
                    <div
                      className="buddy-ring-wrap"
                      role="progressbar"
                      aria-label="Budget used"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <svg width="80" height="80" viewBox="0 0 80 80">
                        <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="#ECEEF2" strokeWidth="8" />
                        <circle
                          cx="40"
                          cy="40"
                          r={ringRadius}
                          fill="none"
                          stroke={statusTone === 'green' ? '#1F8A3B' : statusTone === 'yellow' ? '#E3A008' : '#D63939'}
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ringCirc}
                          strokeDashoffset={ringOffset}
                          transform="rotate(-90 40 40)"
                        />
                      </svg>
                      <b>{pct}%</b>
                    </div>
                  </div>
                  <div className="buddy-period">
                    <button className={budget.period === 'weekly' ? 'active' : ''} onClick={() => { setBudget(previous => ({ ...previous, period: 'weekly' })); recordActivity('budget', 'Switched budget period', `Weekly · ₹${budget.amount}`) }}>Weekly</button>
                    <button className={budget.period === 'monthly' ? 'active' : ''} onClick={() => { setBudget(previous => ({ ...previous, period: 'monthly' })); recordActivity('budget', 'Switched budget period', `Monthly · ₹${budget.amount}`) }}>Monthly</button>
                  </div>
                  <label>{budget.period === 'weekly' ? 'Weekly' : 'Monthly'} budget <div><span>₹</span><input type="number" min="100" value={budget.amount} onChange={event => { const amount = Math.max(Number(event.target.value), 0); setBudget(previous => ({ ...previous, amount })) }} onBlur={() => recordActivity('budget', 'Updated budget amount', `${budget.period} · ₹${budget.amount}`)} /></div></label>
                  <div className="buddy-metrics">
                    <div><small>Spent</small><b>₹{budget.spent}</b></div>
                    <div><small>Remaining</small><b className={statusTone}>₹{metrics.remaining}</b></div>
                    <div><small>Days left</small><b>{metrics.daysRemaining}</b></div>
                    <div><small>Safe/day</small><b>₹{metrics.safePerDay}</b></div>
                  </div>
                  {recentTx.length > 0 && (
                    <div className="buddy-recent-tx">
                      <small className="buddy-recent-title">Recent transactions</small>
                      {recentTx.map(entry => (
                        <div key={entry.id} className="buddy-recent-row">
                          <span>{entry.restaurant}</span>
                          <b className={entry.type === 'refund' ? 'budget-refund-amount' : ''}>
                            {entry.type === 'refund' ? '+' : '-'}₹{entry.amount}
                          </b>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })()}
            {tab === 'Chat' && (
              <>
                {conversation.length > 0 ? (
                  <div className="buddy-conversation">
                    {conversation.slice(-8).map((item, index) => (
                      <div key={`${item.role}-${index}`} className={`buddy-turn ${item.role}`}>
                        {item.role === 'assistant' ? (
                          <>
                            <BuddyMarkdown text={item.content} />
                            {Array.isArray(item.mcpTrace) && item.mcpTrace.length > 0 && (
                              <details className="buddy-mcp-trace">
                                <summary>Swiggy MCP · {item.mcpTrace.length} tool{item.mcpTrace.length > 1 ? 's' : ''} ran</summary>
                                <div className="buddy-mcp-list">
                                  {item.mcpTrace.map((step, sIdx) => (
                                    <div key={`${step.tool}-${sIdx}`} className="buddy-mcp-row">
                                      <span><code>{step.tool}</code> <small>{step.durationMs}ms</small></span>
                                      <small>{step.resultSummary}</small>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            )}
                            {item.stagedAction?.type === 'add_to_cart' && (
                              <button type="button" className="buddy-stage-btn" onClick={() => stageFromMcp(item.stagedAction)}>
                                Stage in Cart · ₹{item.stagedAction.payable}{item.stagedAction.couponCode ? ` (${item.stagedAction.couponCode})` : ''}
                              </button>
                            )}
                            {item.stagedAction?.type === 'open_dineout' && onOpenDineout && (
                              <button type="button" className="buddy-stage-btn" onClick={() => onOpenDineout()}>
                                Open Campus Dineout · ~₹{item.stagedAction.perPersonShare}/person
                              </button>
                            )}
                          </>
                        ) : item.content}
                      </div>
                    ))}
                    {loading && (
                      <div className="buddy-turn assistant buddy-turn-loading">
                        <span className="buddy-typing"><i></i><i></i><i></i></span>
                        <b>Running Swiggy MCP tools…</b>
                      </div>
                    )}
                  </div>
                ) : loading ? (
                  <div className="buddy-loading"><span></span><span></span><span></span><b>BudgetBuddy is thinking</b></div>
                ) : (
                  <div className="buddy-message"><BuddyMarkdown text={reply} /></div>
                )}
                {stagedFeedback && <div className="buddy-chat-error" style={{ color: '#3e8e32' }}>{stagedFeedback}</div>}
                {chatError && <div className="buddy-chat-error">{chatError}</div>}
                <div className="buddy-prompts">
                  <button onClick={() => sendMessage('Compare H2C lunchbox charges with restaurant meals and suggest the cheapest option')}>Compare H2C</button>
                  <button onClick={() => sendMessage('What affordable meals should I order?')}>Affordable meals</button>
                  <button onClick={() => sendMessage('Find a campus Dineout spot for 4 friends within budget')}>Squad Dineout</button>
                  <button onClick={() => sendMessage('Suggest a smart pooled lunchbox delivery to save money')}>Pool &amp; save</button>
                  <button onClick={() => sendMessage('Check my cart')}>My cart</button>
                  <button onClick={() => sendMessage('What coupons can I use?')}>Coupons</button>
                  <button className="buddy-h2c-cta" onClick={() => { if (onOpenH2C) onOpenH2C() }}><LunchboxIcon size={14} /> Bring My Lunch</button>
                </div>
              </>
            )}
            {tab === 'History' && (
              <div className="buddy-history">
                <div className="buddy-section-head">
                  <small>BudgetBuddy usage</small>
                  {bbActivity.length > 0 && <button type="button" className="buddy-mini-btn ghost" onClick={() => { setBbActivity([]); saveJsonStorage(BB_STORAGE_KEYS.activity, []) }}>Clear</button>}
                </div>
                {bbActivity.length ? bbActivity.slice(0, 20).map(entry => (
                  <div key={entry.id}>
                    <span>
                      <em className={`buddy-activity-pill ${entry.kind || 'chat'}`}>{entry.kind || 'chat'}</em>
                      <b>{entry.action}</b>
                      <small>{entry.detail ? `${entry.detail} · ` : ''}{entry.date}</small>
                    </span>
                  </div>
                )) : <small>No BudgetBuddy actions yet — use Chat, Planner, Plan, or Recipes to see what BB was used for.</small>}
                <div className="buddy-section-head" style={{ marginTop: 6 }}>
                  <small>Orders &amp; H2C spends</small>
                </div>
                {budget.history?.length ? budget.history.slice(0, 8).map(entry => <div key={entry.id}><span><b>{entry.restaurant}</b><small>{entry.date}{entry.type === 'refund' ? ' · refund' : ''}</small></span><b className={entry.type === 'refund' ? 'budget-refund-amount' : ''}>{entry.type === 'refund' ? '+' : ''}₹{entry.amount}</b></div>) : <small>No orders recorded in this budget period yet.</small>}
              </div>
            )}
            {tab === 'Plan' && (
              <div className="buddy-meal-plan">
                <div className="buddy-section-head">
                  <p className="buddy-plan-note">7-day plan · Total <b>₹{mealPlan.reduce((sum, item) => sum + item.cost, 0)}</b> · Safe/day ₹{metrics.safePerDay}</p>
                  {hasPlanEdits && <button type="button" className="buddy-mini-btn ghost" onClick={resetMealPlan}>Reset</button>}
                </div>
                {mealPlan.some(item => !item.withinDailyBudget) && (
                  <p className="buddy-plan-warning">One or more days exceed your safe-to-spend of ₹{metrics.safePerDay}/day. Click Edit on any day to customize.</p>
                )}
                <datalist id="buddy-menu-suggestions">
                  {sortMenuByPrice(menuItems).slice(0, 60).map(item => <option key={item.id} value={item.name} />)}
                </datalist>
                {mealPlan.map(item => (
                  editingDay === item.day ? (
                    <form key={item.day} className="buddy-plan-edit" onSubmit={event => { event.preventDefault(); saveEditPlan(item.day) }}>
                      <b>Edit {item.day}</b>
                      <label>Meal
                        <input list="buddy-menu-suggestions" value={planDraft.meal} onChange={event => {
                          const value = event.target.value
                          const matched = menuItems.find(m => m.name.toLowerCase() === value.trim().toLowerCase())
                          setPlanDraft(prev => matched ? { meal: matched.name, category: matched.category, cost: String(Math.round(matched.price)) } : { ...prev, meal: value })
                        }} placeholder="Enter meal name" required />
                      </label>
                      <div className="buddy-form-row">
                        <label>Category
                          <select value={planDraft.category} onChange={event => setPlanDraft(prev => ({ ...prev, category: event.target.value }))}>
                            {RECIPE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                          </select>
                        </label>
                        <label>Cost (₹)
                          <input type="number" min="0" value={planDraft.cost} onChange={event => setPlanDraft(prev => ({ ...prev, cost: event.target.value }))} required />
                        </label>
                      </div>
                      <div className="buddy-form-actions">
                        <button type="button" className="buddy-mini-btn ghost" onClick={() => setEditingDay(null)}>Cancel</button>
                        <button type="submit" className="buddy-mini-btn primary">Save</button>
                      </div>
                    </form>
                  ) : (
                    <div key={item.day} className={`buddy-plan-row ${item.withinDailyBudget ? '' : 'over-budget'}`}>
                      <span>
                        <b>{item.day}{item.customized && <em className="buddy-recipe-tag">Edited</em>}</b>
                        <small>{item.meal} · {item.category}</small>
                      </span>
                      <div className="buddy-plan-right">
                        <b>₹{item.cost}</b>
                        <button type="button" className="buddy-mini-btn" onClick={() => startEditPlan(item)}>Edit</button>
                      </div>
                    </div>
                  )
                ))}
              </div>
            )}
            {tab === 'Recipes' && (
              <div>
                <div className="buddy-recipes-toolbar">
                  <button type="button" className="buddy-mini-btn primary" onClick={openAddRecipe}>+ Add recipe</button>
                  {hasRecipeChanges && <button type="button" className="buddy-mini-btn ghost" onClick={resetRecipes}>Reset defaults</button>}
                </div>
                {recipeFormMode && (
                  <form className="buddy-recipe-form" style={{ marginBottom: 8 }} onSubmit={saveRecipeForm}>
                    <b>{recipeFormMode === 'add' ? 'Add new recipe' : 'Edit recipe'}</b>
                    <label>Recipe name
                      <input value={recipeDraft.name} onChange={event => setRecipeDraft(prev => ({ ...prev, name: event.target.value }))} placeholder="e.g. Hostel Egg Fried Rice" required />
                    </label>
                    <div className="buddy-form-row">
                      <label>Category
                        <select value={recipeDraft.category} onChange={event => setRecipeDraft(prev => ({ ...prev, category: event.target.value }))}>
                          {RECIPE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        </select>
                      </label>
                      <label>Price (₹)
                        <input type="number" min="0" value={recipeDraft.price} onChange={event => setRecipeDraft(prev => ({ ...prev, price: event.target.value }))} placeholder="80" required />
                      </label>
                    </div>
                    <label>Type
                      <select value={recipeDraft.veg ? 'veg' : 'nonveg'} onChange={event => setRecipeDraft(prev => ({ ...prev, veg: event.target.value === 'veg' }))}>
                        <option value="veg">Veg</option>
                        <option value="nonveg">Non-veg</option>
                      </select>
                    </label>
                    <label>Description / steps
                      <textarea value={recipeDraft.desc} onChange={event => setRecipeDraft(prev => ({ ...prev, desc: event.target.value }))} placeholder="Ingredients or quick steps..." />
                    </label>
                    <div className="buddy-form-actions">
                      <button type="button" className="buddy-mini-btn ghost" onClick={() => setRecipeFormMode(null)}>Cancel</button>
                      <button type="submit" className="buddy-mini-btn primary">Save</button>
                    </div>
                  </form>
                )}
                <div className="buddy-recipes">
                  {recipePicks.length ? recipePicks.map(item => (
                    <article key={item.id}>
                      <div className="buddy-recipe-head">
                        <div>
                          <small>{item.category} · {item.veg ? 'Veg' : 'Non-veg'}{item.isCustom && <em className="buddy-recipe-tag">Custom</em>}{item.isEdited && <em className="buddy-recipe-tag">Edited</em>}</small>
                          <b>{item.name}</b>
                        </div>
                        <div className="buddy-recipe-actions">
                          <button type="button" className="buddy-mini-btn" onClick={() => openEditRecipe(item)}>Edit</button>
                          <button type="button" className="buddy-mini-btn danger" onClick={() => deleteRecipe(item)}>Delete</button>
                        </div>
                      </div>
                      <span>₹{item.price}</span>
                      <details>
                        <summary>Dish details</summary>
                        <p><b>Description:</b> {item.desc}</p>
                        <p><b>{item.isCustom ? 'Estimated cost:' : 'Live menu price:'}</b> ₹{item.price}</p>
                      </details>
                    </article>
                  )) : <p>No recipes yet. Click &ldquo;+ Add recipe&rdquo; to create one.</p>}
                </div>
              </div>
            )}
          </div>
          <div className="budget-buddy-input">
            <input value={message} onChange={event => setMessage(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendMessage()} placeholder="Ask for a deal..." />
            <button disabled={loading} onClick={() => sendMessage()} aria-label="Send message">{loading ? '...' : '→'}</button>
          </div>
        </aside>
        </div>
      )}
      <button
        className={`budget-buddy-fab ${open ? 'open' : ''} ${logoSpinning ? 'tossing' : ''}`}
        onClick={() => {
          if (open) {
            onToggle()
            return
          }
          if (logoSpinning) return
          setLogoSpinning(true)
          window.setTimeout(() => {
            setLogoSpinning(false)
            onToggle()
          }, 900)
        }}
        aria-label={open ? 'Close Swiggy BudgetBuddy' : 'Open Swiggy BudgetBuddy'}
        title="Swiggy BudgetBuddy"
      >
        <img className={`budget-buddy-logo ${logoSpinning ? 'spinning' : ''}`} src="/budget-logo.png" alt="" aria-hidden="true" />
      </button>
    </>
  )
}

function OrderModal({ onClose, onTrack }) {
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="order-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close order confirmation"><X size={20} /></button>
        <div className="order-check">✓</div>
        <h2>Order placed!</h2>
        <p>Your food is being prepared.</p>
        <div className="order-progress"><span className="done"></span><span></span><span></span></div>
        <div className="progress-labels"><b>Confirmed</b><span>Preparing</span><span>On the way</span></div>
        <button className="place-order" onClick={onTrack}>Track Order</button>
      </div>
    </div>
  )
}

export default App
