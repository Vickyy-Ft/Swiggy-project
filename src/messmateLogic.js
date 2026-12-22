import {
  BUDDY_OFFERS,
  DELIVERY_FEE,
  menuItems as DEFAULT_MENU_ITEMS,
  snackCategories,
} from './catalogData.js'

export const MESSMATE_STORAGE_KEYS = Object.freeze({
  profile: 'swiggy-messmate-profile',
  menus: 'swiggy-messmate-menus',
  reviews: 'swiggy-messmate-reviews',
  pools: 'swiggy-messmate-pools',
  hygieneReports: 'swiggy-messmate-hygiene',
  announcements: 'swiggy-messmate-announcements',
  preferences: 'swiggy-messmate-preferences',
  notifications: 'swiggy-messmate-notifications',
  notifSettings: 'swiggy-messmate-notif-settings',
  config: 'swiggy-messmate-config',
  demoScenario: 'swiggy-messmate-demo-scenario',
  snooze: 'swiggy-messmate-snooze',
})

export const DEFAULT_MESSMATE_CONFIG = Object.freeze({
  thresholds: {
    excellentMin: 4.0,
    averageMin: 3.0,
    poorMin: 2.0,
    veryPoorMin: 1.0,
  },
  minReviewsForRecommendation: 10,
  lowRatingTrigger: 3.0,
  goodRatingTrigger: 4.0,
  reviewEditWindowMinutes: 60,
  poolMinOrdersForFullBenefit: 4,
  poolMaxPartnerCapacity: 6,
  poolDurationMinutes: 25,
  historicalMinServings: 3,
  historicalLowThreshold: 3.0,
  emergencyReserveDefault: 300,
  packagingFee: 3,
  platformFee: 2,
  gstRate: 0.05,
})

export const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', defaultStart: '07:30', defaultEnd: '09:30', ratingStart: '07:00', ratingEnd: '12:00' },
  { key: 'lunch', label: 'Lunch', defaultStart: '12:15', defaultEnd: '14:30', ratingStart: '12:00', ratingEnd: '16:30' },
  { key: 'snacks', label: 'Snacks', defaultStart: '16:30', defaultEnd: '18:00', ratingStart: '16:15', ratingEnd: '19:30' },
  { key: 'dinner', label: 'Dinner', defaultStart: '19:30', defaultEnd: '21:45', ratingStart: '19:15', ratingEnd: '23:59' },
]

export const RATING_CATEGORIES = [
  { key: 'taste', label: 'Taste' },
  { key: 'freshness', label: 'Freshness' },
  { key: 'hygiene', label: 'Hygiene' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'variety', label: 'Food variety' },
  { key: 'satisfaction', label: 'Overall satisfaction' },
]

export const QUICK_FEEDBACK_TAGS = [
  'Excellent',
  'Good',
  'Average',
  'Too spicy',
  'Too salty',
  'Cold food',
  'Insufficient quantity',
  'Repeated menu',
  'Poor taste',
  'Hygiene concern',
]

export const NEGATIVE_FEEDBACK_TAGS = new Set([
  'Too spicy',
  'Too salty',
  'Cold food',
  'Insufficient quantity',
  'Repeated menu',
  'Poor taste',
  'Hygiene concern',
])

export const ALLERGY_OPTIONS = ['Peanuts', 'Dairy / Lactose', 'Gluten', 'Soy', 'Egg', 'Shellfish', 'Tree Nuts']
export const DIETARY_OPTIONS = ['Balanced', 'High Protein', 'Low Spice', 'Jain Friendly', 'No Onion/Garlic']

export const HOSTEL_PRESETS = [
  {
    collegeName: 'National Institute of Campus Tech',
    hostelName: 'Cauvery Hostel',
    hostelBlock: 'Block B',
    messName: 'Hostel Mess A',
    gate: 'Cauvery Hostel Gate',
  },
  {
    collegeName: 'National Institute of Campus Tech',
    hostelName: 'Narmada Hostel',
    hostelBlock: 'Block A',
    messName: 'Narmada Dining Hall',
    gate: 'Narmada Main Gate',
  },
  {
    collegeName: 'Christ University Campus',
    hostelName: 'Jonas Hall',
    hostelBlock: 'North Wing',
    messName: 'Campus Central Mess',
    gate: 'Hostel North Gate',
  },
]

export const DEMO_SCENARIOS = [
  {
    id: 'live',
    badge: 'Live Data',
    title: 'Live Mode (Real App Data)',
    shortLabel: 'Live Mode',
    description: 'Uses real student reviews, persisted menus, live budget and active hostel pools.',
  },
  {
    id: 'scenario_1',
    badge: 'Scenario 1',
    title: 'Excellent Hostel Lunch (4.6/5)',
    shortLabel: '1 · Excellent 4.6★',
    description: 'High lunch rating from 34 verified students. BudgetBuddy encourages eating at the mess to save money.',
  },
  {
    id: 'scenario_2',
    badge: 'Scenario 2',
    title: 'Poor Hostel Lunch (2.2/5 · 48 Reviews)',
    shortLabel: '2 · Poor 2.2★',
    description: '48 verified reviews cite poor taste & cold food. BudgetBuddy recommends affordable alternatives within ₹150.',
  },
  {
    id: 'scenario_3',
    badge: 'Scenario 3',
    title: '₹100 Daily Budget Guard',
    shortLabel: '3 · ₹100 Limit',
    description: 'Only ₹100 available today. Shows meals with final payable amount within ₹100.',
  },
  {
    id: 'scenario_4',
    badge: 'Scenario 4',
    title: 'Poor Dinner & Hostel Pool (2.1/5)',
    shortLabel: '4 · Auto Pool 2.1★',
    description: '12 students looking for affordable dinner alternatives; automatically surfaces eligible hostel delivery pools.',
  },
  {
    id: 'scenario_5',
    badge: 'Scenario 5',
    title: 'Join Pool & Budget Update',
    shortLabel: '5 · Pool Checkout',
    description: 'Join a 3-student pool as the 4th order, unlock full reduced delivery, complete checkout & update budget.',
  },
  {
    id: 'scenario_6',
    badge: 'Scenario 6',
    title: 'Insufficient Reviews (6/10)',
    shortLabel: '6 · <10 Reviews',
    description: 'Shows "Not enough reviews yet" (6/10) without triggering misleading low-rating purchase alerts.',
  },
]

const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DEFAULT_APP_TIMEZONE = 'Asia/Kolkata'

function pad2(value) {
  return String(value).padStart(2, '0')
}

function getZonedDateParts(date = new Date(), timeZone = DEFAULT_APP_TIMEZONE) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return null
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(d)
      const map = {}
      for (const part of parts) {
        if (part.type !== 'literal') map[part.type] = Number(part.value)
      }
      if (Number.isFinite(map.year) && Number.isFinite(map.month) && Number.isFinite(map.day)) {
        return {
          year: map.year,
          month: map.month,
          day: map.day,
          hour: map.hour === 24 ? 0 : (map.hour || 0),
          minute: map.minute || 0,
        }
      }
    } catch {
      // Fallback to local clock if Intl timeZone is unsupported.
    }
  }
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
  }
}

export function getLocalDateStr(date = new Date(), timeZone = DEFAULT_APP_TIMEZONE) {
  const parts = getZonedDateParts(date, timeZone)
  if (!parts) return ''
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`
}

export function shiftDateStr(dateStr, offsetDays) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays))
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

export function formatShortDate(dateStr) {
  const [y, m, d] = String(dateStr || '').split('-').map(Number)
  if (!y || !m || !d) return String(dateStr || '')
  const dt = new Date(y, m - 1, d)
  return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function parseTimeMinutes(timeStr) {
  if (!/^\d{1,2}:\d{2}$/.test(String(timeStr || ''))) return NaN
  const [h, m] = String(timeStr).split(':').map(Number)
  if (h > 23 || m > 59) return NaN
  return h * 60 + m
}

export function formatTime12Hr(timeStr) {
  const mins = parseTimeMinutes(timeStr)
  if (!Number.isFinite(mins)) return String(timeStr || '')
  const h24 = Math.floor(mins / 60)
  const m = mins % 60
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return `${h12}:${pad2(m)} ${period}`
}

export function buildMessKey(profileOrFields = {}) {
  const college = String(profileOrFields.collegeName || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const hostel = String(profileOrFields.hostelName || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const mess = String(profileOrFields.messName || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `${college || 'campus'}::${hostel || 'hostel'}::${mess || 'mess'}`
}

export function createDefaultStudentProfile(h2cProfile = null, budget = null) {
  const preset = HOSTEL_PRESETS[0]
  const h2cCollege = h2cProfile?.college || {}
  return {
    mode: 'hostel', // 'hostel' | 'day_scholar'
    studentAccountId: 'STU-DEMO-2048',
    collegeName: h2cCollege.name || preset.collegeName,
    hostelName: preset.hostelName,
    hostelBlock: preset.hostelBlock,
    messName: preset.messName,
    hostelGate: h2cCollege.gate || preset.gate,
    dietaryPreference: 'veg', // 'veg' | 'non_veg' | 'eggetarian'
    allergies: [],
    dietaryTags: ['Balanced'],
    monthlyFoodBudget: Math.max(500, Number(budget?.amount) || 3000),
    emergencyReserve: 300,
    mealTimings: {
      breakfast: { start: '07:30', end: '09:30' },
      lunch: { start: '12:15', end: '14:30' },
      snacks: { start: '16:30', end: '18:00' },
      dinner: { start: '19:30', end: '21:45' },
    },
    verification: {
      verified: true,
      method: 'demo',
      rollNumber: '24CS1084',
      roomNumber: 'B-214',
      collegeEmail: 'student.demo@campus.edu.in',
      label: 'Demo Hostel Verification',
      verifiedAt: new Date().toISOString(),
    },
  }
}

export function normalizeStudentProfile(raw, h2cProfile = null, budget = null) {
  const fallback = createDefaultStudentProfile(h2cProfile, budget)
  if (!raw || typeof raw !== 'object') return fallback
  const mealTimings = {}
  for (const slot of MEAL_SLOTS) {
    const src = raw.mealTimings?.[slot.key] || {}
    mealTimings[slot.key] = {
      start: Number.isFinite(parseTimeMinutes(src.start)) ? src.start : slot.defaultStart,
      end: Number.isFinite(parseTimeMinutes(src.end)) ? src.end : slot.defaultEnd,
    }
  }
  return {
    ...fallback,
    mode: raw.mode === 'day_scholar' ? 'day_scholar' : 'hostel',
    studentAccountId: String(raw.studentAccountId || fallback.studentAccountId),
    collegeName: String(raw.collegeName || fallback.collegeName).trim().slice(0, 120),
    hostelName: String(raw.hostelName || fallback.hostelName).trim().slice(0, 80),
    hostelBlock: String(raw.hostelBlock || fallback.hostelBlock).trim().slice(0, 40),
    messName: String(raw.messName || fallback.messName).trim().replace(/^Annapurna Mess$/i, 'Hostel Mess A').slice(0, 80),
    hostelGate: String(raw.hostelGate || fallback.hostelGate).trim().slice(0, 80),
    dietaryPreference: ['veg', 'non_veg', 'eggetarian'].includes(raw.dietaryPreference) ? raw.dietaryPreference : 'veg',
    allergies: Array.isArray(raw.allergies) ? raw.allergies.filter(Boolean).slice(0, 12) : [],
    dietaryTags: Array.isArray(raw.dietaryTags) ? raw.dietaryTags.filter(Boolean).slice(0, 10) : ['Balanced'],
    monthlyFoodBudget: Math.max(100, Math.round(Number(raw.monthlyFoodBudget) || fallback.monthlyFoodBudget)),
    emergencyReserve: Math.max(0, Math.round(Number(raw.emergencyReserve ?? fallback.emergencyReserve))),
    mealTimings,
    verification: raw.verification && typeof raw.verification === 'object'
      ? {
          verified: Boolean(raw.verification.verified),
          method: raw.verification.method === 'college_id' ? 'college_id' : 'demo',
          rollNumber: String(raw.verification.rollNumber || '').slice(0, 32),
          roomNumber: String(raw.verification.roomNumber || '').slice(0, 24),
          collegeEmail: String(raw.verification.collegeEmail || '').slice(0, 80),
          label: String(raw.verification.label || 'Demo Hostel Verification').slice(0, 60),
          verifiedAt: raw.verification.verifiedAt || null,
        }
      : fallback.verification,
  }
}

export function detectCurrentMealSlot(now = new Date(), mealTimings = null, timeZone = DEFAULT_APP_TIMEZONE) {
  const parts = getZonedDateParts(now, timeZone)
  const currentMins = parts ? parts.hour * 60 + parts.minute : 12 * 60
  for (const slot of MEAL_SLOTS) {
    const start = parseTimeMinutes(mealTimings?.[slot.key]?.start || slot.defaultStart)
    const end = parseTimeMinutes(mealTimings?.[slot.key]?.end || slot.defaultEnd)
    const winStart = Math.max(0, start - 30)
    const winEnd = Math.min(23 * 60 + 59, end + 90)
    if (currentMins >= winStart && currentMins <= winEnd) return slot.key
  }
  if (currentMins < parseTimeMinutes('12:00')) return 'breakfast'
  if (currentMins < parseTimeMinutes('16:15')) return 'lunch'
  if (currentMins < parseTimeMinutes('19:15')) return 'snacks'
  return 'dinner'
}

export function isWithinMealRatingWindow(mealType, dateStr, now = new Date(), mealTimings = null, bypassWindow = false, timeZone = DEFAULT_APP_TIMEZONE) {
  if (bypassWindow) return { allowed: true, reason: 'Demo rating window override active' }
  const todayStr = getLocalDateStr(now, timeZone)
  if (dateStr !== todayStr) {
    return { allowed: false, reason: 'Ratings are only accepted for today’s served meals.' }
  }
  const slot = MEAL_SLOTS.find(item => item.key === mealType)
  if (!slot) return { allowed: false, reason: 'Invalid meal slot.' }
  const parts = getZonedDateParts(now, timeZone)
  const mins = parts ? parts.hour * 60 + parts.minute : 0
  const start = parseTimeMinutes(mealTimings?.[slot.key]?.start || slot.ratingStart)
  const winStart = Math.max(0, start - 30)
  const winEnd = parseTimeMinutes(slot.ratingEnd)
  if (mins < winStart) {
    return {
      allowed: false,
      reason: `${slot.label} rating opens at ${formatTime12Hr(`${pad2(Math.floor(winStart / 60))}:${pad2(winStart % 60)}`)} (or enable Demo Window Override).`,
    }
  }
  if (mins > winEnd) {
    return {
      allowed: false,
      reason: `${slot.label} rating window closed at ${formatTime12Hr(slot.ratingEnd)}.`,
    }
  }
  return { allowed: true, reason: '' }
}

function makeDish(name, veg = true, allergens = []) {
  return { name, veg, allergens }
}

const WEEKLY_TEMPLATE = {
  breakfast: [
    [makeDish('Idli', true), makeDish('Sambar', true), makeDish('Chutney', true)],
    [makeDish('Masala Dosa', true), makeDish('Sambar', true), makeDish('Coconut Chutney', true)],
    [makeDish('Aloo Paratha', true, ['Gluten', 'Dairy / Lactose']), makeDish('Curd', true, ['Dairy / Lactose']), makeDish('Pickle', true)],
    [makeDish('Poha', true, ['Peanuts']), makeDish('Boiled Egg', false, ['Egg']), makeDish('Masala Chai', true, ['Dairy / Lactose'])],
    [makeDish('Upma', true), makeDish('Vada', true), makeDish('Sambar', true)],
    [makeDish('Puri Bhaji', true, ['Gluten']), makeDish('Sweet Pongal', true, ['Dairy / Lactose'])],
    [makeDish('Chole Bhature', true, ['Gluten']), makeDish('Sweet Lassi', true, ['Dairy / Lactose'])],
  ],
  lunch: [
    [makeDish('Rice', true), makeDish('Sambar', true), makeDish('Rasam', true), makeDish('Potato Fry', true), makeDish('Curd', true, ['Dairy / Lactose'])],
    [makeDish('Jeera Rice', true), makeDish('Dal Tadka', true), makeDish('Paneer Masala', true, ['Dairy / Lactose']), makeDish('Roti', true, ['Gluten'])],
    [makeDish('Steamed Rice', true), makeDish('Rajma Masala', true), makeDish('Aloo Gobi', true), makeDish('Buttermilk', true, ['Dairy / Lactose'])],
    [makeDish('Veg Pulao', true), makeDish('Kadi Pakora', true, ['Dairy / Lactose']), makeDish('Bhindi Fry', true), makeDish('Papad', true)],
    [makeDish('Rice', true), makeDish('Sambar', true), makeDish('Egg Curry', false, ['Egg']), makeDish('Cabbage Poriyal', true)],
    [makeDish('Bisi Bele Bath', true, ['Peanuts']), makeDish('Curd Rice', true, ['Dairy / Lactose']), makeDish('Potato Chips', true)],
    [makeDish('Veg Biryani', true), makeDish('Chicken Curry', false), makeDish('Onion Raita', true, ['Dairy / Lactose'])],
  ],
  snacks: [
    [makeDish('Tea', true, ['Dairy / Lactose']), makeDish('Biscuits', true, ['Gluten'])],
    [makeDish('Samosa', true, ['Gluten']), makeDish('Filter Coffee', true, ['Dairy / Lactose'])],
    [makeDish('Bread Pakoda', true, ['Gluten']), makeDish('Masala Chai', true, ['Dairy / Lactose'])],
    [makeDish('Kachori', true, ['Gluten']), makeDish('Mint Chutney', true), makeDish('Tea', true, ['Dairy / Lactose'])],
    [makeDish('Veg Puff', true, ['Gluten']), makeDish('Lemon Juice', true)],
    [makeDish('Onion Bajji', true), makeDish('Ginger Tea', true, ['Dairy / Lactose'])],
    [makeDish('Maggi Bowl', true, ['Gluten']), makeDish('Cold Coffee', true, ['Dairy / Lactose'])],
  ],
  dinner: [
    [makeDish('Chapati', true, ['Gluten']), makeDish('Vegetable Kurma', true)],
    [makeDish('Chapati', true, ['Gluten']), makeDish('Dal Fry', true), makeDish('Jeera Rice', true)],
    [makeDish('Phulka', true, ['Gluten']), makeDish('Chana Masala', true), makeDish('Veg Fried Rice', true)],
    [makeDish('Chapati', true, ['Gluten']), makeDish('Palak Paneer', true, ['Dairy / Lactose']), makeDish('Rice', true)],
    [makeDish('Dosa', true), makeDish('Tomato Chutney', true), makeDish('Vegetable Kurma', true)],
    [makeDish('Chapati', true, ['Gluten']), makeDish('Mix Veg Curry', true), makeDish('Dal Makhani', true, ['Dairy / Lactose'])],
    [makeDish('Butter Naan', true, ['Gluten', 'Dairy / Lactose']), makeDish('Kadai Paneer', true, ['Dairy / Lactose']), makeDish('Gulab Jamun', true, ['Dairy / Lactose'])],
  ],
}

const MESS_DISH_IMAGE_RULES = [
  [/idli|pongal|upma|vada/i, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=240&q=80'],
  [/dosa/i, 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=240&q=80'],
  [/biryani|pulao|bisi bele/i, 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=240&q=80'],
  [/fried rice/i, 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=240&q=80'],
  [/maggi|noodle/i, 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=240&q=80'],
  [/paneer|kurma/i, 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=240&q=80'],
  [/chicken/i, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=240&q=80'],
  [/dal|rajma|chana|chole|kadi|sambar|rasam/i, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=240&q=80'],
  [/paratha|chapati|roti|phulka|naan|puri|bhature/i, 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=240&q=80'],
  [/coffee|chai|tea/i, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=240&q=80'],
  [/lassi|buttermilk|juice|shake/i, '/shakes.jpg'],
  [/gulab jamun|sweet|biscuit|dessert/i, 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=240&q=80'],
  [/samosa|kachori|puff|pakoda|bajji|chips|papad/i, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=240&q=80'],
  [/poha|egg|fry|poriyal|gobi|bhindi|curry|rice|curd|raita|chutney|pickle/i, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=240&q=80'],
]

const MESS_SLOT_FALLBACK_IMAGES = {
  breakfast: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=240&q=80',
  lunch: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=240&q=80',
  snacks: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=240&q=80',
  dinner: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=240&q=80',
}

export function getMessDishImage(dishName, mealType = 'lunch') {
  const label = String(dishName || '')
  for (const [pattern, url] of MESS_DISH_IMAGE_RULES) {
    if (pattern.test(label)) return url
  }
  return MESS_SLOT_FALLBACK_IMAGES[mealType] || MESS_SLOT_FALLBACK_IMAGES.lunch
}

export function buildDefaultMenus(todayStr = getLocalDateStr(), messKey = buildMessKey(HOSTEL_PRESETS[0])) {
  const menus = {}
  // Today uses the exact example menus from the brief at index 0, while past 6 days rotate realistically.
  for (let offset = -6; offset <= 2; offset += 1) {
    const dateStr = shiftDateStr(todayStr, offset)
    const idx = offset === 0 ? 0 : ((offset + 7) % 7)
    menus[`${messKey}::${dateStr}`] = {
      messKey,
      date: dateStr,
      updatedBy: 'Mess Committee',
      updatedAt: new Date().toISOString(),
      meals: {
        breakfast: WEEKLY_TEMPLATE.breakfast[idx].map(item => ({ ...item })),
        lunch: WEEKLY_TEMPLATE.lunch[idx].map(item => ({ ...item })),
        snacks: WEEKLY_TEMPLATE.snacks[idx].map(item => ({ ...item })),
        dinner: WEEKLY_TEMPLATE.dinner[idx].map(item => ({ ...item })),
      },
    }
  }
  return menus
}

function makeSeedReview({
  id,
  messKey,
  date,
  mealType,
  studentIndex,
  block = 'Block B',
  overallRating,
  categories,
  dishRatings = {},
  quickTags = [],
  comment = '',
  minutesAgo = 15,
}) {
  const now = Date.now()
  const created = new Date(now - minutesAgo * 60000).toISOString()
  return {
    id,
    messKey,
    date,
    mealType,
    studentAccountId: `STU-SEED-${studentIndex}`,
    publicAuthor: `Verified Hostel Member · ${block}`,
    overallRating,
    categories: categories || {
      taste: overallRating,
      freshness: overallRating,
      hygiene: Math.min(5, overallRating + 1),
      quantity: overallRating,
      variety: Math.max(1, overallRating - (overallRating > 3 ? 0 : 1)),
      satisfaction: overallRating,
    },
    dishRatings,
    quickTags,
    comment,
    photoDataUrl: '',
    createdAt: created,
    updatedAt: created,
    editableUntil: new Date(now + 45 * 60000).toISOString(),
    moderationStatus: 'approved',
    suspiciousBurst: false,
    reports: [],
  }
}

export function buildDefaultHistoricalReviews(todayStr = getLocalDateStr(), messKey = buildMessKey(HOSTEL_PRESETS[0])) {
  const reviews = []
  const dailyPatterns = [
    { offset: -6, breakfast: 4.1, lunch: 3.6, snacks: 4.2, dinner: 2.5 },
    { offset: -5, breakfast: 4.3, lunch: 4.0, snacks: 3.9, dinner: 2.3 },
    { offset: -4, breakfast: 3.8, lunch: 3.1, snacks: 4.0, dinner: 2.6 },
    { offset: -3, breakfast: 4.4, lunch: 4.2, snacks: 4.1, dinner: 2.4 },
    { offset: -2, breakfast: 3.9, lunch: 3.4, snacks: 3.7, dinner: 2.2 },
    { offset: -1, breakfast: 4.2, lunch: 3.8, snacks: 4.0, dinner: 2.5 },
  ]
  for (const day of dailyPatterns) {
    const dateStr = shiftDateStr(todayStr, day.offset)
    for (const slot of ['breakfast', 'lunch', 'snacks', 'dinner']) {
      const target = day[slot]
      const count = 12
      for (let i = 0; i < count; i += 1) {
        const delta = i % 3 === 0 ? 0.3 : i % 3 === 1 ? -0.3 : 0
        const score = Math.max(1, Math.min(5, Math.round(target + delta)))
        const isLowDinner = slot === 'dinner' && target < 3
        reviews.push(makeSeedReview({
          id: `seed-${dateStr}-${slot}-${i}`,
          messKey,
          date: dateStr,
          mealType: slot,
          studentIndex: 100 + i,
          block: i % 2 === 0 ? 'Block A' : 'Block B',
          overallRating: score,
          dishRatings: slot === 'dinner'
            ? { Chapati: Math.max(1, score), 'Vegetable Kurma': Math.max(1, score - 1) }
            : slot === 'lunch'
              ? { Rice: score, Sambar: score, 'Potato Fry': Math.min(5, score + 1), Curd: Math.min(5, score + 1) }
              : {},
          quickTags: isLowDinner ? ['Cold food', 'Poor taste'] : score >= 4 ? ['Good'] : ['Average'],
          comment: isLowDinner
            ? 'Dinner curry tasted watery and chapatis arrived cold.'
            : score >= 4
              ? 'Fresh and filling hostel meal.'
              : 'Decent portion, spice level was okay.',
          minutesAgo: 60 * 24 * Math.abs(day.offset) + i * 5,
        }))
      }
    }
  }

  // Add today's realistic baseline reviews:
  // Breakfast has 14 verified reviews (4.3 avg), Lunch has 12 verified reviews (4.1 avg),
  // Snacks has 6 verified reviews (insufficient < 10), Dinner has 0 reviews yet.
  for (let i = 0; i < 14; i += 1) {
    const score = i % 4 === 0 ? 5 : 4
    reviews.push(makeSeedReview({
      id: `today-bf-${i}`,
      messKey,
      date: todayStr,
      mealType: 'breakfast',
      studentIndex: 200 + i,
      block: i % 2 === 0 ? 'Block B' : 'Block C',
      overallRating: score,
      dishRatings: { Idli: 5, Sambar: 4, Chutney: 4 },
      quickTags: score === 5 ? ['Excellent'] : ['Good'],
      comment: i % 3 === 0 ? 'Soft hot idlis and fresh coconut chutney today.' : 'Clean breakfast counter and good sambar.',
      minutesAgo: 180 + i * 4,
    }))
  }
  for (let i = 0; i < 12; i += 1) {
    const score = i % 3 === 0 ? 5 : 4
    reviews.push(makeSeedReview({
      id: `today-ln-${i}`,
      messKey,
      date: todayStr,
      mealType: 'lunch',
      studentIndex: 300 + i,
      block: i % 2 === 0 ? 'Block A' : 'Block B',
      overallRating: score,
      dishRatings: { Rice: 4, Sambar: 4, Rasam: 4, 'Potato Fry': 5, Curd: 5 },
      quickTags: ['Good'],
      comment: i % 2 === 0 ? 'Crispy potato fry and fresh curd saved lunch today!' : 'Good homely lunch, sufficient quantity.',
      minutesAgo: 90 + i * 3,
    }))
  }
  for (let i = 0; i < 6; i += 1) {
    reviews.push(makeSeedReview({
      id: `today-sn-${i}`,
      messKey,
      date: todayStr,
      mealType: 'snacks',
      studentIndex: 400 + i,
      block: 'Block B',
      overallRating: i % 2 === 0 ? 4 : 3,
      dishRatings: { Tea: 4, Biscuits: 3 },
      quickTags: ['Average'],
      comment: 'Hot evening tea, standard biscuits.',
      minutesAgo: 25 + i * 3,
    }))
  }

  return reviews
}

export function buildDefaultHostelPools(messKey = buildMessKey(HOSTEL_PRESETS[0]), profile = createDefaultStudentProfile(), now = new Date()) {
  const createdAt = new Date(now.getTime() - 7 * 60000).toISOString()
  const expiresAt = new Date(now.getTime() + 18 * 60000).toISOString()
  const mealType = detectCurrentMealSlot(now, profile.mealTimings)
  return [
    {
      id: 'MPOOL-4821',
      messKey,
      collegeName: profile.collegeName,
      hostelName: profile.hostelName,
      hostelGate: profile.hostelGate || `${profile.hostelName} Gate`,
      restaurantId: 1003,
      restaurantName: 'Dosa Adda',
      restaurantCategory: 'South Indian',
      mealType,
      deliverySlot: 'Next 25 mins',
      minOrdersForFullBenefit: 4,
      maxPartnerCapacity: 6,
      createdAt,
      expiresAt,
      status: 'open',
      orders: [
        {
          orderId: 'MPORD-101',
          isCurrentUser: false,
          anonymizedLabel: 'Hostel Member #1 · Block A',
          dishId: 110,
          dishName: 'Idli Sambar',
          itemPrice: 90,
          deliveryShare: 17,
          packagingFee: 4,
          platformFee: 2,
          gst: 5,
          discount: 0,
          finalPaid: 118,
          otp: '****',
          status: 'confirmed',
        },
        {
          orderId: 'MPORD-102',
          isCurrentUser: false,
          anonymizedLabel: 'Hostel Member #2 · Block B',
          dishId: 103,
          dishName: 'Masala Dosa',
          itemPrice: 110,
          deliveryShare: 17,
          packagingFee: 4,
          platformFee: 2,
          gst: 6,
          discount: 0,
          finalPaid: 139,
          otp: '****',
          status: 'confirmed',
        },
        {
          orderId: 'MPORD-103',
          isCurrentUser: false,
          anonymizedLabel: 'Hostel Member #3 · Block C',
          dishId: 111,
          dishName: 'Vada Sambar',
          itemPrice: 110,
          deliveryShare: 17,
          packagingFee: 4,
          platformFee: 2,
          gst: 6,
          discount: 0,
          finalPaid: 139,
          otp: '****',
          status: 'confirmed',
        },
      ],
    },
    {
      id: 'MPOOL-9104',
      messKey,
      collegeName: profile.collegeName,
      hostelName: profile.hostelName,
      hostelGate: profile.hostelGate || `${profile.hostelName} Gate`,
      restaurantId: 1005,
      restaurantName: 'The Punjabi Kitchen',
      restaurantCategory: 'North Indian',
      baseDeliveryFee: 0,
      mealType: 'dinner',
      deliverySlot: '8:15 PM – 8:35 PM',
      minOrdersForFullBenefit: 4,
      maxPartnerCapacity: 6,
      createdAt,
      expiresAt: new Date(now.getTime() + 22 * 60000).toISOString(),
      status: 'open',
      orders: [
        {
          orderId: 'MPORD-201',
          isCurrentUser: false,
          anonymizedLabel: 'Hostel Member #1 · Block B',
          dishId: 300,
          dishName: 'Butter Naan',
          itemPrice: 90,
          deliveryShare: 0,
          packagingFee: 4,
          platformFee: 2,
          gst: 5,
          discount: 0,
          finalPaid: 101,
          otp: '****',
          status: 'confirmed',
        },
        {
          orderId: 'MPORD-202',
          isCurrentUser: false,
          anonymizedLabel: 'Hostel Member #2 · Block A',
          dishId: 112,
          dishName: 'Dal Makhani',
          itemPrice: 160,
          deliveryShare: 0,
          packagingFee: 4,
          platformFee: 2,
          gst: 8,
          discount: 0,
          finalPaid: 174,
          otp: '****',
          status: 'confirmed',
        },
      ],
    },
  ]
}

export function getQualityTier(avgRating, reviewCount, config = DEFAULT_MESSMATE_CONFIG) {
  const minReviews = Number(config?.minReviewsForRecommendation) || 10
  const thresholds = config?.thresholds || DEFAULT_MESSMATE_CONFIG.thresholds
  if (!Number.isFinite(reviewCount) || reviewCount < minReviews || !Number.isFinite(avgRating)) {
    return {
      status: 'insufficient',
      label: 'Not enough reviews yet',
      tone: 'neutral',
      color: '#686b78',
      bg: '#f4f5f7',
      border: '#e2e5e9',
      sufficient: false,
    }
  }
  if (avgRating >= thresholds.excellentMin) {
    return {
      status: 'excellent',
      label: 'Excellent',
      tone: 'green',
      color: '#24963f',
      bg: '#eaf7ed',
      border: '#bfe6c8',
      sufficient: true,
    }
  }
  if (avgRating >= thresholds.averageMin) {
    return {
      status: 'average',
      label: 'Average',
      tone: 'yellow',
      color: '#9e6f00',
      bg: '#fff8db',
      border: '#f3d97d',
      sufficient: true,
    }
  }
  if (avgRating >= thresholds.poorMin) {
    return {
      status: 'poor',
      label: 'Poor',
      tone: 'orange',
      color: '#d9650a',
      bg: '#fff1e3',
      border: '#ffc999',
      sufficient: true,
    }
  }
  return {
    status: 'very_poor',
    label: 'Very Poor',
    tone: 'red',
    color: '#d64545',
    bg: '#fdeaea',
    border: '#f4bcbc',
    sufficient: true,
  }
}

export function detectSuspiciousReviewActivity(slotReviews) {
  const items = Array.isArray(slotReviews) ? slotReviews : []
  if (items.length < 4) return new Set()
  const flaggedIds = new Set()
  // Detect rapid bursts (>=4 identical 1-star reviews within 3 minutes with matching tag/comment)
  const oneStar = items
    .filter(r => Number(r.overallRating) === 1 && r.moderationStatus !== 'approved_override')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  for (let i = 0; i < oneStar.length; i += 1) {
    const startMs = new Date(oneStar[i].createdAt).getTime()
    const windowMatches = oneStar.filter(item => {
      const t = new Date(item.createdAt).getTime()
      return t >= startMs && t <= startMs + 3 * 60000
    })
    if (windowMatches.length >= 4) {
      for (const match of windowMatches) flaggedIds.add(match.id)
    }
  }
  return flaggedIds
}

export function aggregateMealRatings(reviews, { messKey, date, mealType, config = DEFAULT_MESSMATE_CONFIG }) {
  const slotReviews = (Array.isArray(reviews) ? reviews : []).filter(
    r => r && r.messKey === messKey && r.date === date && r.mealType === mealType
  )
  const burstIds = detectSuspiciousReviewActivity(slotReviews)
  const validReviews = slotReviews.filter(
    r => r.moderationStatus !== 'hidden' && !r.suspiciousBurst && !burstIds.has(r.id)
  )
  const flaggedCount = slotReviews.filter(r => r.moderationStatus === 'flagged' || r.suspiciousBurst || burstIds.has(r.id)).length
  const totalReviews = validReviews.length

  const categoryTotals = {}
  for (const cat of RATING_CATEGORIES) categoryTotals[cat.key] = 0
  const dishStats = new Map()
  const tagCounts = new Map()
  let overallSum = 0
  let satisfiedCount = 0

  for (const rev of validReviews) {
    const overall = Number(rev.overallRating) || 0
    overallSum += overall
    if (overall >= 3) satisfiedCount += 1
    for (const cat of RATING_CATEGORIES) {
      categoryTotals[cat.key] += Number(rev.categories?.[cat.key] ?? overall) || overall
    }
    if (rev.dishRatings && typeof rev.dishRatings === 'object') {
      for (const [dishName, score] of Object.entries(rev.dishRatings)) {
        const numeric = Number(score)
        if (!Number.isFinite(numeric) || numeric < 1 || numeric > 5) continue
        const prev = dishStats.get(dishName) || { name: dishName, sum: 0, count: 0 }
        prev.sum += numeric
        prev.count += 1
        dishStats.set(dishName, prev)
      }
    }
    for (const tag of Array.isArray(rev.quickTags) ? rev.quickTags : []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1)
    }
  }

  const avgRating = totalReviews > 0 ? Math.round((overallSum / totalReviews) * 10) / 10 : null
  const satisfactionPct = totalReviews > 0 ? Math.round((satisfiedCount / totalReviews) * 100) : null
  const categoryAverages = {}
  for (const cat of RATING_CATEGORIES) {
    categoryAverages[cat.key] = totalReviews > 0 ? Math.round((categoryTotals[cat.key] / totalReviews) * 10) / 10 : null
  }
  const dishRatings = [...dishStats.values()]
    .map(item => ({
      name: item.name,
      avg: Math.round((item.sum / item.count) * 10) / 10,
      count: item.count,
    }))
    .sort((a, b) => b.avg - a.avg)

  const mostLikedDishes = dishRatings.filter(d => d.avg >= 3.5).slice(0, 3)
  const mostDislikedDishes = [...dishRatings].sort((a, b) => a.avg - b.avg).filter(d => d.avg < 3.5).slice(0, 3)
  const topComplaints = [...tagCounts.entries()]
    .filter(([tag]) => NEGATIVE_FEEDBACK_TAGS.has(tag))
    .sort((a, b) => b[1] - a[1])
    .map(([tag, count]) => ({ tag, count }))
  const topPositives = [...tagCounts.entries()]
    .filter(([tag]) => !NEGATIVE_FEEDBACK_TAGS.has(tag))
    .sort((a, b) => b[1] - a[1])
    .map(([tag, count]) => ({ tag, count }))

  const quality = getQualityTier(avgRating, totalReviews, config)

  return {
    messKey,
    date,
    mealType,
    totalReviews,
    flaggedCount,
    avgRating,
    satisfactionPct,
    categoryAverages,
    dishRatings,
    mostLikedDishes,
    mostDislikedDishes,
    topComplaints,
    topPositives,
    quality,
    publicReviews: validReviews
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(rev => ({
        id: rev.id,
        author: rev.publicAuthor || 'Verified Hostel Member',
        overallRating: rev.overallRating,
        categories: rev.categories,
        dishRatings: rev.dishRatings,
        quickTags: rev.quickTags || [],
        comment: rev.comment || '',
        photoDataUrl: rev.photoDataUrl || '',
        createdAt: rev.createdAt,
        updatedAt: rev.updatedAt,
        isSuspicious: Boolean(rev.suspiciousBurst || burstIds.has(rev.id)),
      })),
  }
}

export function predictUpcomingMealQuality({
  menuDishes = [],
  reviews = [],
  messKey,
  todayDate,
  mealType,
  config = DEFAULT_MESSMATE_CONFIG,
}) {
  const dishNames = (Array.isArray(menuDishes) ? menuDishes : []).map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
  if (!dishNames.length) return null
  const historical = (Array.isArray(reviews) ? reviews : []).filter(
    r => r && r.messKey === messKey && r.date < todayDate && r.mealType === mealType && r.moderationStatus !== 'hidden' && !r.suspiciousBurst
  )
  if (!historical.length) return null

  const dishServings = new Map()
  for (const rev of historical) {
    if (!rev.dishRatings || typeof rev.dishRatings !== 'object') continue
    for (const dishName of dishNames) {
      const score = Number(rev.dishRatings[dishName])
      if (!Number.isFinite(score)) continue
      const entry = dishServings.get(dishName) || { dates: new Set(), sum: 0, count: 0 }
      entry.dates.add(rev.date)
      entry.sum += score
      entry.count += 1
      dishServings.set(dishName, entry)
    }
  }

  const flaggedDishes = []
  let totalSum = 0
  let totalCount = 0
  const allServingDates = new Set()

  for (const [dishName, entry] of dishServings.entries()) {
    const avg = entry.sum / entry.count
    if (entry.dates.size >= (config.historicalMinServings || 3) && avg < (config.historicalLowThreshold || 3.0)) {
      flaggedDishes.push({ name: dishName, avg: Math.round(avg * 10) / 10, servings: entry.dates.size })
      totalSum += entry.sum
      totalCount += entry.count
      for (const d of entry.dates) allServingDates.add(d)
    }
  }

  if (!flaggedDishes.length || totalCount === 0) return null
  const historicalAvg = Math.round((totalSum / totalCount) * 10) / 10
  const servingsCount = allServingDates.size
  return {
    hasPrediction: true,
    isHistoricalPrediction: true,
    avgRating: historicalAvg,
    servingsCount,
    dishes: flaggedDishes,
    message: `Today's ${mealType} menu (${flaggedDishes.map(d => d.name).join(', ')}) has historically received an average rating of ${historicalAvg}/5 across ${servingsCount} previous servings. Would you like to explore backup meal options?`,
  }
}

export function computeBudgetProtection(budget = {}, profile = {}, now = new Date()) {
  const start = new Date(`${budget.periodStart || getLocalDateStr(now)}T00:00:00`)
  const periodDays = budget.period === 'weekly' ? 7 : 30
  const elapsed = Number.isNaN(start.getTime()) ? 0 : Math.max(0, Math.floor((now - start) / 86400000))
  const daysRemaining = Math.max(1, periodDays - elapsed)
  const hasExplicitBudget = budget && budget.amount !== undefined && budget.amount !== null && budget.amount !== '' && Number.isFinite(Number(budget.amount))
  const totalBudget = hasExplicitBudget ? Math.max(0, Number(budget.amount)) : Math.max(0, Number(profile?.monthlyFoodBudget) || 3000)
  const spent = Math.max(0, Number(budget.spent) || 0)
  const remaining = Math.max(0, totalBudget - spent)
  const emergencyReserve = Math.min(remaining, Math.max(0, Number(profile?.emergencyReserve ?? 300)))
  const spendableAfterReserve = Math.max(0, remaining - emergencyReserve)
  const safePerDay = Math.max(0, Math.floor(remaining / daysRemaining))
  const dailyAvailable = Math.max(0, Math.floor(spendableAfterReserve / daysRemaining))
  const percentage = totalBudget > 0 ? Math.min(100, Math.round((spent / totalBudget) * 100)) : 0
  return {
    totalBudget,
    spent,
    remaining,
    emergencyReserve,
    spendableAfterReserve,
    daysRemaining,
    safePerDay,
    dailyAvailable,
    percentage,
    inEmergencyZone: remaining > 0 && remaining <= Math.max(0, Number(profile?.emergencyReserve ?? 300)),
  }
}

const ALLERGEN_KEYWORDS = {
  Peanuts: ['peanut', 'bisi bele', 'poha', 'peanut chutney'],
  'Dairy / Lactose': ['paneer', 'cheese', 'butter', 'curd', 'milk', 'lassi', 'shake', 'ice cream', 'sundae', 'rasmalai', 'kheer', 'gulab jamun', 'makhani', 'shahi', 'cappuccino', 'latte', 'mocha', 'tea', 'coffee', 'brownie', 'cake', 'pastry', 'pasta'],
  Gluten: ['naan', 'roti', 'chapati', 'paratha', 'pizza', 'burger', 'noodles', 'pasta', 'roll', 'wrap', 'shawarma', 'momos', 'bhatura', 'kulcha', 'biscuit', 'samosa', 'cake', 'pastry', 'brownie', 'tacos'],
  Soy: ['manchurian', 'schezwan', 'hakka', 'chilli', 'noodles', 'fried rice', 'momos'],
  Egg: ['egg'],
  Shellfish: ['prawn', 'shrimp', 'crab', 'lobster'],
  'Tree Nuts': ['cashew', 'badam', 'almond', 'shahi', 'gulab jamun', 'brownie'],
}

export function detectDishAllergens(item) {
  const hay = `${item?.name || ''} ${item?.desc || ''}`.toLowerCase()
  const detected = []
  for (const [allergen, words] of Object.entries(ALLERGEN_KEYWORDS)) {
    if (words.some(w => hay.includes(w))) detected.push(allergen)
  }
  return detected
}

export function getRestaurantForCategory(category, restaurants = []) {
  const list = Array.isArray(restaurants) ? restaurants : []
  return (
    list.find(r => r.category === category) ||
    list.find(r => r.cuisine?.toLowerCase().includes(String(category || '').toLowerCase())) ||
    list[0] || {
      id: 1000,
      name: 'The Biryani House',
      category: 'North Indian',
      rating: '4.2',
      time: '25–30 mins',
      offer: 'Free delivery',
      veg: false,
    }
  )
}

export function computeItemPricingBreakdown(item, restaurant, { activePoolMembers = 0, config = DEFAULT_MESSMATE_CONFIG } = {}) {
  const originalPrice = Math.max(0, Math.round(Number(item?.price) || 0))
  const hasRestaurantFreeDelivery = String(restaurant?.offer || '').toLowerCase().includes('free delivery')
  const baseDeliveryFee = hasRestaurantFreeDelivery ? 0 : DELIVERY_FEE
  const isLightSnack = snackCategories.includes(item?.category)
  const packagingFee = isLightSnack ? 0 : config.packagingFee
  const platformFee = config.platformFee
  const gst = Math.round(originalPrice * config.gstRate)

  // Evaluate eligible coupons from BUDDY_OFFERS honestly
  const couponOptions = BUDDY_OFFERS.map(offer => {
    if (originalPrice < (Number(offer.minimum) || 0)) return null
    let discount = 0
    if (offer.code === 'FREEDEL') discount = baseDeliveryFee
    else if (offer.code === 'SWIGGY60') discount = Math.min(Math.round(originalPrice * 0.6), 120)
    else if (offer.code === 'SWIGGY40') discount = Math.min(Math.round(originalPrice * 0.4), 80)
    else if (offer.code === 'WELCOME75') discount = 75
    else if (offer.code === 'FLAT125') discount = 125
    else if (offer.code === 'BOGO') discount = Math.min(Math.round(originalPrice * 0.5), 150)
    return { code: offer.code, title: offer.title, discount }
  }).filter(Boolean)

  // Best solo coupon (for cheap items < 249, FREEDEL applies if deliveryFee > 0)
  const bestCoupon = couponOptions.sort((a, b) => b.discount - a.discount)[0] || null
  const soloDiscount = bestCoupon ? bestCoupon.discount : 0
  const finalPayable = Math.max(0, originalPrice + baseDeliveryFee + packagingFee + platformFee + gst - soloDiscount)

  // Pool calculation (4+ orders unlocks full pooled split of delivery + waived platform fee)
  const effectivePoolCount = Math.max(config.poolMinOrdersForFullBenefit, activePoolMembers || config.poolMinOrdersForFullBenefit)
  const pooledDeliveryShare = baseDeliveryFee > 0 ? Math.ceil(baseDeliveryFee / effectivePoolCount) : 0
  const nonDeliveryCoupon = couponOptions.filter(c => c.code !== 'FREEDEL').sort((a, b) => b.discount - a.discount)[0] || null
  const poolFinalPayable = Math.max(0, originalPrice + pooledDeliveryShare + packagingFee + gst - (nonDeliveryCoupon?.discount || 0))
  const soloWithoutFreedel = originalPrice + baseDeliveryFee + packagingFee + platformFee + gst - (nonDeliveryCoupon?.discount || 0)
  const poolSavingsVsSolo = Math.max(0, soloWithoutFreedel - poolFinalPayable)

  return {
    originalPrice,
    baseDeliveryFee,
    packagingFee,
    platformFee,
    gst,
    bestCoupon,
    discount: soloDiscount,
    finalPayable,
    pooledDeliveryShare,
    poolFinalPayable,
    poolSavingsVsSolo,
    isFreeDelivery: baseDeliveryFee === 0 || bestCoupon?.code === 'FREEDEL',
  }
}

export function computeAffordableRecommendations({
  menuItems = DEFAULT_MENU_ITEMS,
  restaurants = [],
  pools = [],
  profile = {},
  budgetMetrics = {},
  filters = [],
  similarToCategory = '',
  sortBy = 'payable_asc',
}) {
  const allergies = new Set(profile?.allergies || [])
  const vegOnly = profile?.dietaryPreference === 'veg' || filters.includes('Vegetarian')
  const nonVegOnly = filters.includes('Non-Vegetarian')
  const rawDaily = budgetMetrics?.dailyAvailable ?? budgetMetrics?.safePerDay
  const dailyBudget = Number.isFinite(Number(rawDaily)) ? Math.max(0, Number(rawDaily)) : 150

  const poolRestNames = new Set((Array.isArray(pools) ? pools : []).filter(p => p.status === 'open' || p.status === 'unlocked').map(p => p.restaurantName))

  let items = (Array.isArray(menuItems) ? menuItems : []).map(item => {
    const restaurant = getRestaurantForCategory(item.category, restaurants)
    const allergens = detectDishAllergens(item)
    const hasAllergenConflict = allergens.some(a => allergies.has(a))
    const hasActivePool = poolRestNames.has(restaurant.name) || ['South Indian', 'North Indian', 'Biryani', 'Chinese'].includes(item.category)
    const pricing = computeItemPricingBreakdown(item, restaurant)
    const deliveryMins = parseInt(restaurant.time, 10) || 25

    return {
      ...item,
      restaurantName: restaurant.name,
      restaurantId: restaurant.id,
      restaurantRating: restaurant.rating,
      restaurantOffer: restaurant.offer,
      deliveryTime: restaurant.time,
      deliveryMins,
      allergens,
      hasAllergenConflict,
      poolAvailable: hasActivePool,
      hasLiveOpenPool: poolRestNames.has(restaurant.name),
      ...pricing,
      remainingDailyAfter: Math.max(0, dailyBudget - pricing.finalPayable),
      remainingMonthlyAfter: Math.max(0, (Number(budgetMetrics.remaining) || 0) - pricing.finalPayable),
      fitsDailyBudget: pricing.finalPayable <= dailyBudget,
    }
  })

  // Exclude allergen-unsafe items by default
  items = items.filter(item => !item.hasAllergenConflict)

  if (vegOnly && !nonVegOnly) items = items.filter(item => item.veg)
  if (nonVegOnly && !vegOnly) items = items.filter(item => !item.veg)
  if (similarToCategory) items = items.filter(item => item.category === similarToCategory)

  if (filters.includes('Under ₹50')) items = items.filter(item => item.finalPayable <= 50)
  if (filters.includes('Under ₹75')) items = items.filter(item => item.finalPayable <= 75)
  if (filters.includes('Under ₹100')) items = items.filter(item => item.finalPayable <= 100)
  if (filters.includes('Under ₹150')) items = items.filter(item => item.finalPayable <= 150)
  if (filters.includes('Within My Budget')) items = items.filter(item => item.finalPayable <= dailyBudget)
  if (filters.includes('Free Delivery')) items = items.filter(item => item.isFreeDelivery)
  if (filters.includes('Hostel Pool Available')) items = items.filter(item => item.poolAvailable)

  items.sort((a, b) => {
    if (sortBy === 'discount_desc') return b.discount - a.discount || a.finalPayable - b.finalPayable
    if (sortBy === 'time_asc') return a.deliveryMins - b.deliveryMins || a.finalPayable - b.finalPayable
    if (sortBy === 'rating_desc') return Number(b.restaurantRating) - Number(a.restaurantRating) || a.finalPayable - b.finalPayable
    return a.finalPayable - b.finalPayable || a.deliveryMins - b.deliveryMins
  })

  return items
}

export function generatePrivateOtp() {
  return String(Math.floor(1000 + Math.random() * 9000))
}

export function rebalanceHostelPool(pool, config = DEFAULT_MESSMATE_CONFIG) {
  if (!pool) return pool
  const activeOrders = (pool.orders || []).filter(o => o.status === 'confirmed')
  const count = activeOrders.length
  const fullUnlocked = count >= (pool.minOrdersForFullBenefit || config.poolMinOrdersForFullBenefit)
  const soloDelivery = Number.isFinite(Number(pool.baseDeliveryFee))
    ? Math.max(0, Number(pool.baseDeliveryFee))
    : DELIVERY_FEE
  const deliveryShare = soloDelivery === 0 ? 0 : (count > 0 ? Math.ceil(soloDelivery / count) : soloDelivery)
  const platformFee = fullUnlocked ? 0 : config.platformFee
  const nextOrders = (pool.orders || []).map(order => {
    if (order.status !== 'confirmed') return order
    const gst = Math.round(Number(order.itemPrice) * config.gstRate)
    const packaging = Number(order.packagingFee) || 0
    const discount = Number(order.discount) || 0
    const finalPaid = Math.max(0, Number(order.itemPrice) + deliveryShare + packaging + platformFee + gst - discount)
    return {
      ...order,
      deliveryShare,
      platformFee,
      gst,
      finalPaid,
    }
  })
  return {
    ...pool,
    status: fullUnlocked ? 'unlocked' : pool.status === 'cancelled' ? 'cancelled' : 'open',
    orders: nextOrders,
  }
}

export function computeWeeklyAnalytics({
  reviews = [],
  messKey,
  todayDate,
  budget = {},
  pools = [],
  budgetMetrics = {},
}) {
  const days = []
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateStr = shiftDateStr(todayDate, offset)
    const dayReviews = (reviews || []).filter(
      r => r.messKey === messKey && r.date === dateStr && r.moderationStatus !== 'hidden' && !r.suspiciousBurst
    )
    const mealAvgs = {}
    for (const slot of ['breakfast', 'lunch', 'snacks', 'dinner']) {
      const m = dayReviews.filter(r => r.mealType === slot)
      mealAvgs[slot] = m.length ? Math.round((m.reduce((s, r) => s + Number(r.overallRating), 0) / m.length) * 10) / 10 : null
    }
    const avg = dayReviews.length
      ? Math.round((dayReviews.reduce((s, r) => s + Number(r.overallRating), 0) / dayReviews.length) * 10) / 10
      : null
    const dt = new Date(`${dateStr}T00:00:00`)
    days.push({
      date: dateStr,
      dayLabel: offset === 0 ? 'Today' : DAY_KEYS[dt.getDay()],
      fullLabel: formatShortDate(dateStr),
      avgRating: avg,
      reviewCount: dayReviews.length,
      satisfactionPct: dayReviews.length ? Math.round((dayReviews.filter(r => Number(r.overallRating) >= 3).length / dayReviews.length) * 100) : null,
      mealAvgs,
    })
  }

  const ratedDays = days.filter(d => d.avgRating !== null)
  const overallAvg = ratedDays.length
    ? Math.round((ratedDays.reduce((s, d) => s + d.avgRating, 0) / ratedDays.length) * 10) / 10
    : null
  const bestDay = ratedDays.length ? [...ratedDays].sort((a, b) => b.avgRating - a.avgRating)[0] : null
  const lowestDay = ratedDays.length ? [...ratedDays].sort((a, b) => a.avgRating - b.avgRating)[0] : null

  const mealComparison = MEAL_SLOTS.map(slot => {
    const slotDays = days.map(d => d.mealAvgs[slot.key]).filter(v => v !== null)
    return {
      key: slot.key,
      label: slot.label,
      avg: slotDays.length ? Math.round((slotDays.reduce((a, b) => a + b, 0) / slotDays.length) * 10) / 10 : null,
    }
  })

  // Aggregate top dish & complaints across week
  const weekReviews = (reviews || []).filter(
    r => r.messKey === messKey && r.date >= shiftDateStr(todayDate, -6) && r.date <= todayDate && r.moderationStatus !== 'hidden' && !r.suspiciousBurst
  )
  const dishMap = new Map()
  const complaintMap = new Map()
  for (const r of weekReviews) {
    for (const [dish, val] of Object.entries(r.dishRatings || {})) {
      const prev = dishMap.get(dish) || { name: dish, sum: 0, count: 0 }
      prev.sum += Number(val)
      prev.count += 1
      dishMap.set(dish, prev)
    }
    for (const tag of r.quickTags || []) {
      if (NEGATIVE_FEEDBACK_TAGS.has(tag)) complaintMap.set(tag, (complaintMap.get(tag) || 0) + 1)
    }
  }
  const mostLikedDish = [...dishMap.values()]
    .map(d => ({ name: d.name, avg: Math.round((d.sum / d.count) * 10) / 10, count: d.count }))
    .sort((a, b) => b.avg - a.avg)[0] || null
  const commonComplaints = [...complaintMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tag, count]) => ({ tag, count }))

  const outsideFoodExpenditure = Math.max(0, Number(budget?.spent) || 0)
  const poolSavings = (Array.isArray(pools) ? pools : []).reduce((sum, p) => {
    const userOrders = (p.orders || []).filter(o => o.isCurrentUser && o.status === 'confirmed')
    for (const o of userOrders) {
      sum += Math.max(0, DELIVERY_FEE - (Number(o.deliveryShare) || DELIVERY_FEE))
    }
    return sum
  }, 0)

  const adherencePct = budgetMetrics.totalBudget > 0
    ? Math.max(0, Math.min(100, Math.round(((budgetMetrics.totalBudget - outsideFoodExpenditure) / budgetMetrics.totalBudget) * 100)))
    : 100

  return {
    days,
    overallAvg,
    bestDay,
    lowestDay,
    mealComparison,
    mostLikedDish,
    commonComplaints,
    outsideFoodExpenditure,
    poolSavings,
    adherencePct,
    totalWeekReviews: weekReviews.length,
  }
}

export function buildLocalSentimentSummary({ reviews = [], mealLabel = 'Lunch', quality }) {
  if (!reviews.length) {
    return {
      summary: `No written student feedback yet for ${mealLabel}.`,
      commonComplaints: [],
      positiveFeedback: [],
      sentimentBreakdown: { positive: 0, neutral: 0, negative: 0 },
      fallback: true,
    }
  }
  let positive = 0
  let neutral = 0
  let negative = 0
  const posTags = new Map()
  const negTags = new Map()
  for (const r of reviews) {
    const rating = Number(r.overallRating) || 0
    if (rating >= 4) positive += 1
    else if (rating === 3) neutral += 1
    else negative += 1
    for (const tag of r.quickTags || []) {
      if (NEGATIVE_FEEDBACK_TAGS.has(tag)) negTags.set(tag, (negTags.get(tag) || 0) + 1)
      else posTags.set(tag, (posTags.get(tag) || 0) + 1)
    }
  }
  const commonComplaints = [...negTags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, c]) => `${t} (${c})`)
  const positiveFeedback = [...posTags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, c]) => `${t} (${c})`)

  let summary = `${reviews.length} verified reviews analyzed (${positive} positive, ${neutral} neutral, ${negative} negative). `
  if (!quality?.sufficient) {
    summary += 'Community sample is still under 10 reviews, so recommendations are held until more verified ratings arrive.'
  } else if (commonComplaints.length && negative > positive) {
    summary += `Most students flagged ${commonComplaints.map(c => c.split(' (')[0].toLowerCase()).join(' and ')}.`
  } else if (positiveFeedback.length) {
    summary += `Students appreciated ${positiveFeedback.map(p => p.split(' (')[0].toLowerCase()).join(' and ')}.`
  }

  return {
    summary,
    commonComplaints,
    positiveFeedback,
    sentimentBreakdown: { positive, neutral, negative },
    fallback: true,
  }
}

export function applyDemoScenarioState({
  scenarioId,
  baseProfile,
  baseMenus,
  baseReviews,
  basePools,
  baseBudget,
  todayStr = getLocalDateStr(),
  now = new Date(),
}) {
  if (!scenarioId || scenarioId === 'live') {
    return {
      isDemo: false,
      scenarioId: 'live',
      activeMealSlot: detectCurrentMealSlot(now, baseProfile?.mealTimings),
      profile: baseProfile,
      menus: baseMenus,
      reviews: baseReviews,
      pools: basePools,
      budget: baseBudget,
    }
  }

  const messKey = buildMessKey(baseProfile)
  const scenarioReviews = [...(baseReviews || []).filter(r => r.date !== todayStr || r.messKey !== messKey)]
  let scenarioProfile = { ...baseProfile, mode: 'hostel' }
  let scenarioBudget = { ...baseBudget }
  let scenarioPools = [...(basePools || [])]
  let activeMealSlot = 'lunch'

  if (scenarioId === 'scenario_1') {
    // 4.6/5 Excellent hostel lunch from 34 verified demo reviews
    activeMealSlot = 'lunch'
    for (let i = 0; i < 34; i += 1) {
      const score = i % 5 < 3 ? 5 : 4
      scenarioReviews.push(makeSeedReview({
        id: `demo-s1-${i}`,
        messKey,
        date: todayStr,
        mealType: 'lunch',
        studentIndex: 1000 + i,
        block: i % 2 === 0 ? 'Block B' : 'Block A',
        overallRating: score,
        dishRatings: { Rice: 5, Sambar: 4, Rasam: 5, 'Potato Fry': 5, Curd: 5 },
        quickTags: score === 5 ? ['Excellent'] : ['Good'],
        comment: i % 2 === 0 ? 'Hot steamed rice, crispy potato fry and thick fresh curd today!' : 'Great lunch quality today—definitely eating at the mess.',
        minutesAgo: 20 + i * 2,
      }))
    }
  } else if (scenarioId === 'scenario_2') {
    // 2.2/5 Poor hostel lunch from 48 verified demo reviews; ₹150/day available
    activeMealSlot = 'lunch'
    scenarioBudget = {
      ...scenarioBudget,
      period: 'monthly',
      amount: 4500,
      spent: 0,
      periodStart: todayStr,
    }
    scenarioProfile = { ...scenarioProfile, monthlyFoodBudget: 4500, emergencyReserve: 0 }
    for (let i = 0; i < 48; i += 1) {
      // Exact 2.2 average: 38 ratings of 2 and 10 ratings of 3 -> (76 + 30)/48 = 2.208 -> 2.2
      const score = i < 38 ? 2 : 3
      scenarioReviews.push(makeSeedReview({
        id: `demo-s2-${i}`,
        messKey,
        date: todayStr,
        mealType: 'lunch',
        studentIndex: 2000 + i,
        block: i % 3 === 0 ? 'Block C' : 'Block B',
        overallRating: score,
        dishRatings: { Rice: 2, Sambar: 2, Rasam: 2, 'Potato Fry': 3, Curd: 3 },
        quickTags: i % 2 === 0 ? ['Poor taste', 'Cold food'] : ['Cold food', 'Insufficient quantity'],
        comment: i % 2 === 0 ? 'Poor taste in sambar and food was served cold by 1 PM.' : 'Rice was lumpy and potato fry felt cold.',
        minutesAgo: 15 + i,
      }))
    }
  } else if (scenarioId === 'scenario_3') {
    // Student has only ₹100 available today
    activeMealSlot = 'lunch'
    scenarioBudget = {
      ...scenarioBudget,
      period: 'monthly',
      amount: 3300,
      spent: 0,
      periodStart: todayStr,
    }
    scenarioProfile = { ...scenarioProfile, monthlyFoodBudget: 3300, emergencyReserve: 300 }
    for (let i = 0; i < 24; i += 1) {
      const score = i < 18 ? 2 : 3
      scenarioReviews.push(makeSeedReview({
        id: `demo-s3-${i}`,
        messKey,
        date: todayStr,
        mealType: 'lunch',
        studentIndex: 3000 + i,
        overallRating: score,
        dishRatings: { Rice: 2, Sambar: 2, 'Potato Fry': 3 },
        quickTags: ['Cold food', 'Poor taste'],
        comment: 'Below average lunch today, keeping outside spending under ₹100.',
        minutesAgo: 15 + i,
      }))
    }
  } else if (scenarioId === 'scenario_4') {
    // Poor dinner rating 2.1/5; 12 students looking for affordable alternatives -> active dinner pool
    activeMealSlot = 'dinner'
    for (let i = 0; i < 30; i += 1) {
      // 27 * 2 + 3 * 3 = 63 / 30 = 2.1
      const score = i < 27 ? 2 : 3
      scenarioReviews.push(makeSeedReview({
        id: `demo-s4-${i}`,
        messKey,
        date: todayStr,
        mealType: 'dinner',
        studentIndex: 4000 + i,
        overallRating: score,
        dishRatings: { Chapati: 2, 'Vegetable Kurma': 2 },
        quickTags: ['Cold food', 'Repeated menu', 'Poor taste'],
        comment: 'Chapatis are hard and kurma is watery again tonight.',
        minutesAgo: 10 + i,
      }))
    }
    scenarioPools = [
      {
        id: 'MPOOL-DIN-77',
        messKey,
        collegeName: scenarioProfile.collegeName,
        hostelName: scenarioProfile.hostelName,
        hostelGate: scenarioProfile.hostelGate || 'Cauvery Hostel Gate',
        restaurantId: 1003,
        restaurantName: 'Dosa Adda',
        restaurantCategory: 'South Indian',
        mealType: 'dinner',
        deliverySlot: '8:30 PM – 8:50 PM',
        minOrdersForFullBenefit: 4,
        maxPartnerCapacity: 14,
        createdAt: new Date(now.getTime() - 5 * 60000).toISOString(),
        expiresAt: new Date(now.getTime() + 20 * 60000).toISOString(),
        status: 'unlocked',
        orders: Array.from({ length: 12 }, (_, idx) => ({
          orderId: `MP-DIN-${idx + 1}`,
          isCurrentUser: false,
          anonymizedLabel: `Hostel Member #${idx + 1} · Block ${idx % 2 === 0 ? 'B' : 'A'}`,
          dishId: idx % 2 === 0 ? 110 : 103,
          dishName: idx % 2 === 0 ? 'Idli Sambar' : 'Masala Dosa',
          itemPrice: idx % 2 === 0 ? 90 : 110,
          deliveryShare: 5,
          packagingFee: 4,
          platformFee: 0,
          gst: 5,
          discount: 0,
          finalPaid: idx % 2 === 0 ? 104 : 124,
          otp: '****',
          status: 'confirmed',
        })),
      },
      ...scenarioPools,
    ]
  } else if (scenarioId === 'scenario_5') {
    // Student joins a 3-student open pool as the 4th order -> unlocks full pool savings!
    activeMealSlot = 'lunch'
    for (let i = 0; i < 18; i += 1) {
      scenarioReviews.push(makeSeedReview({
        id: `demo-s5-${i}`,
        messKey,
        date: todayStr,
        mealType: 'lunch',
        studentIndex: 5000 + i,
        overallRating: 2,
        dishRatings: { Rice: 2, Sambar: 2 },
        quickTags: ['Cold food'],
        comment: 'Cold mess lunch; joining a hostel pool instead.',
        minutesAgo: 10 + i,
      }))
    }
    scenarioPools = [
      {
        id: 'MPOOL-JOIN-4TH',
        messKey,
        collegeName: scenarioProfile.collegeName,
        hostelName: scenarioProfile.hostelName,
        hostelGate: scenarioProfile.hostelGate || 'Cauvery Hostel Gate',
        restaurantId: 1003,
        restaurantName: 'Dosa Adda',
        restaurantCategory: 'South Indian',
        mealType: 'lunch',
        deliverySlot: 'Next 20 mins',
        minOrdersForFullBenefit: 4,
        maxPartnerCapacity: 6,
        createdAt: new Date(now.getTime() - 4 * 60000).toISOString(),
        expiresAt: new Date(now.getTime() + 18 * 60000).toISOString(),
        status: 'open',
        orders: [
          {
            orderId: 'MP5-1',
            isCurrentUser: false,
            anonymizedLabel: 'Hostel Member #1 · Block B',
            dishId: 110,
            dishName: 'Idli Sambar',
            itemPrice: 90,
            deliveryShare: 17,
            packagingFee: 4,
            platformFee: 2,
            gst: 5,
            discount: 0,
            finalPaid: 118,
            otp: '****',
            status: 'confirmed',
          },
          {
            orderId: 'MP5-2',
            isCurrentUser: false,
            anonymizedLabel: 'Hostel Member #2 · Block A',
            dishId: 103,
            dishName: 'Masala Dosa',
            itemPrice: 110,
            deliveryShare: 17,
            packagingFee: 4,
            platformFee: 2,
            gst: 6,
            discount: 0,
            finalPaid: 139,
            otp: '****',
            status: 'confirmed',
          },
          {
            orderId: 'MP5-3',
            isCurrentUser: false,
            anonymizedLabel: 'Hostel Member #3 · Block C',
            dishId: 111,
            dishName: 'Vada Sambar',
            itemPrice: 110,
            deliveryShare: 17,
            packagingFee: 4,
            platformFee: 2,
            gst: 6,
            discount: 0,
            finalPaid: 139,
            otp: '****',
            status: 'confirmed',
          },
        ],
      },
    ]
  } else if (scenarioId === 'scenario_6') {
    // Insufficient student reviews (6 / 10)
    activeMealSlot = 'lunch'
    for (let i = 0; i < 6; i += 1) {
      scenarioReviews.push(makeSeedReview({
        id: `demo-s6-${i}`,
        messKey,
        date: todayStr,
        mealType: 'lunch',
        studentIndex: 6000 + i,
        overallRating: 2,
        dishRatings: { Rice: 2, Sambar: 2 },
        quickTags: ['Cold food'],
        comment: 'Early sample review — only 6 reviews so far.',
        minutesAgo: 8 + i,
      }))
    }
  }

  return {
    isDemo: true,
    scenarioId,
    activeMealSlot,
    profile: scenarioProfile,
    menus: baseMenus,
    reviews: scenarioReviews,
    pools: scenarioPools,
    budget: scenarioBudget,
  }
}

export function loadStorageJson(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) ?? fallback
  } catch {
    return fallback
  }
}

export function saveStorageJson(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore quota errors in restricted browsing contexts.
  }
}
