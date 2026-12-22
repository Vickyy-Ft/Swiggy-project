export const H2C_STORAGE_KEYS = {
  bookings: 'swiggy-h2c-bookings',
  profile: 'swiggy-h2c-profile',
}

export const H2C_PRICING = Object.freeze({
  expressBase: 29,
  scheduledBase: 24,
  pooledBase: 29,
  includedKm: 1,
  perExtraKm: 10,
  handling: 9,
  platform: 5,
  poolMinParticipants: 2,
  poolMaxParticipants: 3,
  poolMatchRadiusKm: 4,
  poolMaxDetourKm: 3.5,
  poolWindowMinutes: 6,
  scheduledMaxDaysAhead: 60,
  maxDistanceKm: 80,
  expressPickupBufferMinutes: 5,
  scheduledPickupBufferMinutes: 5,
  restaurantDeliveryFee: 49,
})

export const H2C_STAGES = [
  { key: 'booking_confirmed', label: 'Booking Confirmed', description: 'Payment received and lunchbox request created.' },
  { key: 'awaiting_parent', label: 'Waiting for Parent Confirmation', description: 'Your parent needs to confirm the lunchbox is ready.' },
  { key: 'food_ready', label: 'Food Ready', description: 'Parent confirmed the sealed lunchbox is ready for pickup.' },
  { key: 'partner_assigned', label: 'Delivery Partner Assigned', description: 'A delivery partner has been assigned for the pickup.' },
  { key: 'reached_home', label: 'Reached Home', description: 'Delivery partner reached the pickup address.' },
  { key: 'lunch_collected', label: 'Lunch Collected', description: 'Sealed lunchbox collected and secured in the thermal bag.' },
  { key: 'on_the_way', label: 'On the Way', description: 'Delivery partner is heading to your college.' },
  { key: 'reached_college', label: 'Reached College', description: 'Delivery partner is at the college gate. Share your OTP.' },
  { key: 'otp_verified', label: 'OTP Verified', description: 'OTP verified and lunchbox handed over.' },
  { key: 'delivered', label: 'Delivered', description: 'Your homemade lunch has been delivered. Enjoy!' },
]

export const H2C_WEEKDAYS = [
  { value: 'Mon', label: 'Mon' },
  { value: 'Tue', label: 'Tue' },
  { value: 'Wed', label: 'Wed' },
  { value: 'Thu', label: 'Thu' },
  { value: 'Fri', label: 'Fri' },
  { value: 'Sat', label: 'Sat' },
  { value: 'Sun', label: 'Sun' },
]

export const H2C_PREP_OPTIONS = [
  { value: 'ready', label: 'Ready now', hint: 'Packed, sealed and waiting at home' },
  { value: 'preparing', label: 'Preparing', hint: 'Parent is packing it right now' },
  { value: 'almost', label: 'Almost ready', hint: 'Will be packed before pickup' },
]

export const H2C_PAYMENT_METHODS = [
  { value: 'UPI', label: 'UPI', hint: 'Simulated instant payment' },
  { value: 'Card', label: 'Card', hint: 'Simulated card payment' },
  { value: 'Wallet', label: 'Wallet', hint: 'Simulated wallet payment' },
]

export const DEMO_PARTNERS = [
  { name: 'Rahul Sharma', rating: '4.9', vehicle: 'KA 01 AB 4821', phoneMasked: '+91 ••••• 48210', initials: 'RS', color: '#fc8019' },
  { name: 'Priya Nair', rating: '4.8', vehicle: 'KA 03 CD 7194', phoneMasked: '+91 ••••• 71944', initials: 'PN', color: '#6b5ce7' },
  { name: 'Imran Khan', rating: '4.9', vehicle: 'KA 05 EF 2638', phoneMasked: '+91 ••••• 26380', initials: 'IK', color: '#2f8f4e' },
  { name: 'Sneha Rao', rating: '4.8', vehicle: 'KA 02 GH 9053', phoneMasked: '+91 ••••• 90531', initials: 'SR', color: '#d9552f' },
]

const WEEKDAY_LOOKUP = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 0,
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const SNACK_CATEGORIES = ['Desserts', 'Cake', 'Coffee', 'Shakes']

export function pad2(value) {
  return String(value).padStart(2, '0')
}

export function toDateInputValue(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function parseLocalDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? null : date
}

export function combineDateTime(dateStr, timeStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '')) || !/^\d{2}:\d{2}$/.test(String(timeStr || ''))) {
    return null
  }
  const [year, month, day] = dateStr.split('-').map(Number)
  const [hour, minute] = timeStr.split(':').map(Number)
  if (hour > 23 || minute > 59) return null
  const date = new Date(year, month - 1, day, hour, minute, 0, 0)
  return Number.isNaN(date.getTime()) ? null : date
}

export function addDays(date, days) {
  const next = new Date(date instanceof Date ? date.getTime() : new Date(date).getTime())
  next.setDate(next.getDate() + days)
  return next
}

export function parseTimeToMinutes(timeStr) {
  if (!/^\d{1,2}:\d{2}$/.test(String(timeStr || ''))) return NaN
  const [hour, minute] = timeStr.split(':').map(Number)
  if (hour > 23 || minute > 59) return NaN
  return hour * 60 + minute
}

export function formatTime12(timeStr) {
  const minutes = parseTimeToMinutes(timeStr)
  if (!Number.isFinite(minutes)) return String(timeStr || '')
  const hour24 = Math.floor(minutes / 60)
  const minute = minutes % 60
  const suffix = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 || 12
  return `${hour12}:${pad2(minute)} ${suffix}`
}

export function formatTimeFromDate(date) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return formatTime12(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`)
}

export function formatDateLabel(dateStr, options = {}) {
  const date = parseLocalDate(dateStr)
  if (!date) return ''
  const today = toDateInputValue(new Date())
  const tomorrow = toDateInputValue(addDays(new Date(), 1))
  if (dateStr === today) return options.short ? 'Today' : 'Today'
  if (dateStr === tomorrow) return 'Tomorrow'
  return date.toLocaleDateString('en-IN', { weekday: options.weekday === false ? undefined : 'short', day: 'numeric', month: 'short' })
}

export function formatDateTimeShort(iso) {
  const date = iso instanceof Date ? iso : new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function formatDuration(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0))
  if (value < 60) return `${value} min`
  const hours = Math.floor(value / 60)
  const rest = value % 60
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`
}

export function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(Number(ms) / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${pad2(minutes)}:${pad2(seconds)}`
}

export function formatRupees(value) {
  const amount = Math.round(Number(value) || 0)
  return `₹${amount.toLocaleString('en-IN')}`
}

export function maskMobile(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '').slice(-10)
  if (digits.length < 4) return '••••••••••'
  return `+91 ••••• ${digits.slice(-5)}`
}

export function sanitizeMobile(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10)
}

export function isValidMobile(value) {
  return /^[6-9]\d{9}$/.test(sanitizeMobile(value))
}

export function isValidTime(value) {
  return Number.isFinite(parseTimeToMinutes(value))
}

export function isValidCoordinate(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false
  if (typeof lat === 'boolean' || typeof lng === 'boolean') return false
  if (typeof lat === 'string' && lat.trim() === '') return false
  if (typeof lng === 'string' && lng.trim() === '') return false
  const nLat = Number(lat)
  const nLng = Number(lng)
  return Number.isFinite(nLat) && Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 && Math.abs(nLng) <= 180 &&
    !(nLat === 0 && nLng === 0)
}

export function getWeekdayName(dateStr) {
  const date = parseLocalDate(dateStr)
  return date ? WEEKDAY_NAMES[date.getDay()] : ''
}

export function normalizeCollegeKey(college) {
  return String(college?.name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function haversineKm(a, b) {
  const lat1 = Number(a?.lat)
  const lng1 = Number(a?.lng)
  const lat2 = Number(b?.lat)
  const lng2 = Number(b?.lng)
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return 0
  const toRad = value => (value * Math.PI) / 180
  const earthRadius = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return earthRadius * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function calculateRoute(pickup, college) {
  const rawKm = haversineKm(pickup, college)
  const distanceKm = Math.max(0.1, Math.round((rawKm || 0.1) * 10) / 10)
  const travelMinutes = Math.max(12, Math.round(8 + distanceKm * 3.2))
  return { distanceKm, travelMinutes }
}

export function calculateFees(route, option = 'express', poolSize = 1) {
  const distanceKm = Math.max(0, Number(route?.distanceKm) || 0)
  const normalizedOption = ['express', 'scheduled', 'pooled'].includes(option) ? option : 'express'
  const base = normalizedOption === 'scheduled'
    ? H2C_PRICING.scheduledBase
    : normalizedOption === 'pooled'
      ? H2C_PRICING.pooledBase
      : H2C_PRICING.expressBase
  const extraKm = Math.max(0, distanceKm - H2C_PRICING.includedKm)
  const billableKm = Math.ceil(extraKm - 0.0001)
  const distanceFee = billableKm * H2C_PRICING.perExtraKm
  const handling = H2C_PRICING.handling
  const platform = H2C_PRICING.platform

  if (normalizedOption === 'pooled') {
    const size = Math.max(1, Math.min(H2C_PRICING.poolMaxParticipants, Math.floor(Number(poolSize) || 1)))
    const sharedTripFee = base + distanceFee + platform
    const sharedPerStudent = Math.round(sharedTripFee / size)
    const total = sharedPerStudent + handling
    const lines = size > 1
      ? [
          { label: `Shared trip fee (${formatRupees(base)} base + ${formatRupees(distanceFee)} distance + ${formatRupees(platform)} platform) ÷ ${size} students`, amount: sharedPerStudent },
          { label: 'Sealed lunchbox handling', amount: handling },
        ]
      : [
          { label: 'Base delivery fee', amount: base },
          ...(distanceFee > 0 ? [{ label: `Distance fee (${billableKm} km × ₹${H2C_PRICING.perExtraKm} after first ${H2C_PRICING.includedKm} km)`, amount: distanceFee }] : []),
          { label: 'Sealed lunchbox handling', amount: handling },
          { label: 'Platform fee', amount: platform },
        ]
    return {
      option: normalizedOption,
      poolSize: size,
      base,
      billableKm,
      distanceFee,
      sharedTripFee,
      sharedPerStudent,
      handling,
      platform,
      total,
      lines,
    }
  }

  const lines = [
    { label: 'Base delivery fee', amount: base },
    ...(distanceFee > 0 ? [{ label: `Distance fee (${billableKm} km × ₹${H2C_PRICING.perExtraKm} after first ${H2C_PRICING.includedKm} km)`, amount: distanceFee }] : []),
    { label: 'Sealed lunchbox handling', amount: handling },
    { label: 'Platform fee', amount: platform },
  ]
  return {
    option: normalizedOption,
    poolSize: 1,
    base,
    billableKm,
    distanceFee,
    handling,
    platform,
    total: base + distanceFee + handling + platform,
    lines,
  }
}

export function checkFeasibility({ route, college, option = 'express', scheduledDate, scheduledTime, now = new Date() }) {
  const nowDate = now instanceof Date ? now : new Date(now)
  const routeInfo = route || { distanceKm: 0.1, travelMinutes: 12 }
  if (Number(routeInfo.distanceKm) > H2C_PRICING.maxDistanceKm) {
    return {
      feasible: false,
      reason: `Home 2 Campus supports routes up to ${H2C_PRICING.maxDistanceKm} km within the same city/region (this route is ${routeInfo.distanceKm} km).`,
    }
  }
  const lunchMinutes = parseTimeToMinutes(college?.lunchBreak || '13:30')
  const lunchLabel = isValidTime(college?.lunchBreak) ? formatTime12(college.lunchBreak) : '1:30 PM'
  const travel = Number(routeInfo.travelMinutes) || 12

  if (option === 'scheduled') {
    const target = combineDateTime(scheduledDate, scheduledTime)
    if (!target) {
      return { feasible: false, reason: 'Choose a valid delivery date and time.' }
    }
    const today = parseLocalDate(toDateInputValue(nowDate))
    const targetDay = parseLocalDate(scheduledDate)
    if (targetDay && today) {
      const diffDays = Math.round((targetDay.getTime() - today.getTime()) / 86400000)
      if (diffDays < 0) return { feasible: false, reason: 'Choose today or a future date for scheduled delivery.' }
      if (diffDays > H2C_PRICING.scheduledMaxDaysAhead) {
        return { feasible: false, reason: `Choose a date within the next ${H2C_PRICING.scheduledMaxDaysAhead} days.` }
      }
    }
    const targetMinutes = parseTimeToMinutes(scheduledTime)
    if (Number.isFinite(lunchMinutes) && targetMinutes > lunchMinutes) {
      return { feasible: false, reason: `Delivery must reach before the ${lunchLabel} lunch break. Pick an earlier time.` }
    }
    if (target.getTime() <= nowDate.getTime()) {
      return { feasible: false, reason: 'Choose a future date and time for scheduled delivery.' }
    }
    const pickupAt = new Date(target.getTime() - (travel + H2C_PRICING.scheduledPickupBufferMinutes) * 60000)
    if (pickupAt.getTime() <= nowDate.getTime()) {
      return {
        feasible: false,
        reason: `Pickup needs to start by ${formatTimeFromDate(pickupAt)} to arrive on time. Choose a later delivery slot.`,
      }
    }
    return {
      feasible: true,
      pickupAt: pickupAt.toISOString(),
      arrivalAt: target.toISOString(),
      message: `Partner picks up around ${formatTimeFromDate(pickupAt)} and reaches by ${formatTimeFromDate(target)} — before the ${lunchLabel} break.`,
    }
  }

  const pickupAt = new Date(nowDate.getTime() + H2C_PRICING.expressPickupBufferMinutes * 60000)
  const detourMinutes = option === 'pooled' ? 4 : 0
  const arrivalAt = new Date(pickupAt.getTime() + (travel + detourMinutes) * 60000)
  if (Number.isFinite(lunchMinutes)) {
    const deadline = new Date(nowDate.getTime())
    deadline.setHours(Math.floor(lunchMinutes / 60), lunchMinutes % 60, 0, 0)
    if (arrivalAt.getTime() > deadline.getTime()) {
      return {
        feasible: false,
        pickupAt: pickupAt.toISOString(),
        arrivalAt: arrivalAt.toISOString(),
        reason: `This route needs about ${travel} min and would reach around ${formatTimeFromDate(arrivalAt)}, after today's ${lunchLabel} lunch break. Choose Scheduled Delivery for a future day.`,
      }
    }
  }
  return {
    feasible: true,
    pickupAt: pickupAt.toISOString(),
    arrivalAt: arrivalAt.toISOString(),
    message: `Estimated arrival ${formatTimeFromDate(arrivalAt)} — before the ${lunchLabel} lunch break.`,
  }
}

export function getUpcomingRecurringDates(recurringDays = [], fromDate, count = 4, time = '12:30') {
  const allowed = new Set((Array.isArray(recurringDays) ? recurringDays : []).filter(day => day in WEEKDAY_LOOKUP))
  if (!allowed.size) return []
  const start = parseLocalDate(fromDate) || parseLocalDate(toDateInputValue(new Date()))
  if (!start) return []
  const results = []
  for (let offset = 0; offset < 70 && results.length < count; offset += 1) {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset)
    const weekday = WEEKDAY_NAMES[cursor.getDay()]
    if (!allowed.has(weekday)) continue
    results.push({ date: toDateInputValue(cursor), time, weekday })
  }
  return results
}

export function computeH2CQuote({
  pickup,
  college,
  option = 'express',
  scheduledDate,
  scheduledTime,
  poolSize = 1,
  recurringDays = [],
  now = new Date(),
}) {
  const normalizedOption = ['express', 'scheduled', 'pooled'].includes(option) ? option : 'express'
  const route = calculateRoute(pickup, college)
  const fees = calculateFees(route, normalizedOption, poolSize)
  const expressFees = calculateFees(route, 'express', 1)
  const feasibility = checkFeasibility({ route, college, option: normalizedOption, scheduledDate, scheduledTime, now })
  const poolSavings = normalizedOption === 'pooled' ? Math.max(0, expressFees.total - fees.total) : 0
  const safeRecurringDays = normalizedOption === 'scheduled'
    ? (Array.isArray(recurringDays) ? recurringDays : []).filter(day => day in WEEKDAY_LOOKUP)
    : []
  const recurringDates = normalizedOption === 'scheduled' && safeRecurringDays.length
    ? getUpcomingRecurringDates(safeRecurringDays, scheduledDate || toDateInputValue(now), 4, scheduledTime || '12:30')
    : []
  return {
    option: normalizedOption,
    route,
    fees,
    expressFees,
    feasibility,
    poolSavings,
    recurringDays: safeRecurringDays,
    recurringDates,
  }
}

export function getRestaurantMealBaseline(menuItems, deliveryFee = H2C_PRICING.restaurantDeliveryFee) {
  const items = (Array.isArray(menuItems) ? menuItems : [])
    .filter(item => item && typeof item.name === 'string' && Number.isFinite(Number(item.price)) && Number(item.price) > 0)
  if (!items.length) return null
  const mains = items.filter(item => !SNACK_CATEGORIES.includes(item.category))
  const pool = mains.length ? mains : items
  const cheapest = [...pool].sort((a, b) => Number(a.price) - Number(b.price))[0]
  return {
    dishName: cheapest.name,
    dishPrice: Math.round(Number(cheapest.price)),
    deliveryFee: Number(deliveryFee) || 0,
    total: Math.round(Number(cheapest.price)) + (Number(deliveryFee) || 0),
  }
}

export function getDemoPartner(bookingId) {
  const key = String(bookingId || 'H2C')
  let hash = 0
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0
  return DEMO_PARTNERS[hash % DEMO_PARTNERS.length]
}

export function generateOtp() {
  try {
    if (globalThis.crypto?.getRandomValues) {
      const buffer = new Uint32Array(1)
      globalThis.crypto.getRandomValues(buffer)
      return String(1000 + (buffer[0] % 9000))
    }
  } catch {
    // fall through to Math.random for non-browser environments
  }
  return String(Math.floor(1000 + Math.random() * 9000))
}

export function createBookingId(now = new Date()) {
  const time = (now instanceof Date ? now.getTime() : Date.now()).toString(36).toUpperCase().slice(-5)
  const random = Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0').slice(-2)
  return `H2C-${time}${random}`
}

export function createPoolId(bookingId) {
  return `POOL-${String(bookingId || '').replace(/^H2C-/, '')}`
}

export function getPoolStatus(pool, now = new Date()) {
  if (!pool) return null
  if (pool.status === 'open' && new Date(pool.expiresAt).getTime() <= new Date(now).getTime()) return 'expired'
  return pool.status
}

export function isPoolMatched(pool, now = new Date()) {
  const status = getPoolStatus(pool, now)
  if (status === 'matched') return true
  return Boolean(pool && ['open', 'expired'].includes(status) && Array.isArray(pool.participants) && pool.participants.length >= H2C_PRICING.poolMinParticipants && status !== 'expired')
}

export function isPoolBlocking(booking, now = new Date()) {
  if (!booking || booking.delivery?.option !== 'pooled') return false
  const pool = booking.pool
  if (!pool) return false
  if (pool.status === 'matched' || pool.status === 'switched' || pool.status === 'cancelled') return false
  const count = Array.isArray(pool.participants) ? pool.participants.length : 0
  if (count >= H2C_PRICING.poolMinParticipants) return false
  const status = getPoolStatus(pool, now)
  return status === 'open' || status === 'expired'
}

export function getPoolParticipantCount(pool) {
  return Array.isArray(pool?.participants) ? pool.participants.length : 0
}

export function isActiveBooking(booking) {
  return Boolean(booking) && !booking.cancelled && Number(booking.stage) < 9
}

export function getBookingStatusLabel(booking, now = new Date()) {
  if (!booking) return 'No booking'
  if (booking.cancelled) {
    return booking.refund?.totalRefunded > 0 ? 'Cancelled · Refunded' : 'Cancelled'
  }
  if (Number(booking.stage) >= 9) return 'Delivered'
  if (booking.parentStatus === 'pending') return 'Waiting for Parent Confirmation'
  if (booking.parentStatus === 'preparing') return 'Parent is Preparing Food'
  if (booking.parentStatus === 'ready') {
    if (booking.delivery.option === 'pooled') {
      const poolStatus = getPoolStatus(booking.pool, now)
      if (poolStatus === 'expired') return 'Pool Expired · Switch to Express'
      if (poolStatus === 'open' && getPoolParticipantCount(booking.pool) < H2C_PRICING.poolMinParticipants) {
        return 'Food Ready · Waiting for Pool Match'
      }
      if (Number(booking.stage) <= 2) return 'Food Ready · Assigning Partner'
    } else if (Number(booking.stage) <= 2) {
      return 'Food Ready · Assigning Partner'
    }
  }
  const stage = Number(booking.stage) || 0
  if (stage === 3 && booking.delivery.option === 'scheduled') return 'Partner Assigned · Scheduled'
  return H2C_STAGES[Math.min(Math.max(stage, 0), H2C_STAGES.length - 1)].label
}

export function getStatusTone(booking, now = new Date()) {
  if (!booking) return 'neutral'
  if (booking.cancelled) return 'danger'
  if (Number(booking.stage) >= 9) return 'success'
  if (booking.delivery?.option === 'pooled' && getPoolStatus(booking.pool, now) === 'expired') return 'warning'
  if (booking.parentStatus === 'pending') return 'warning'
  if (booking.parentStatus === 'preparing') return 'warning'
  return 'info'
}

export function setBookingStage(booking, stage, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  const safeStage = Math.max(0, Math.min(H2C_STAGES.length - 1, Math.floor(Number(stage) || 0)))
  const previousStage = Number(booking?.stage)
  const next = {
    ...booking,
    stage: safeStage,
    updatedAt: at.toISOString(),
    ...(previousStage !== safeStage || !booking?.stageChangedAt ? { stageChangedAt: at.toISOString() } : {}),
  }
  const definition = H2C_STAGES[safeStage]
  const history = Array.isArray(next.statusHistory) ? next.statusHistory : []
  if (definition && !history.some(entry => entry.stage === safeStage)) {
    next.statusHistory = [...history, { stage: safeStage, key: definition.key, label: definition.label, at: at.toISOString() }]
  }
  return next
}

export function assignPartnerToBooking(booking, now = new Date()) {
  let next = booking
  if (!next.tracking?.partner) {
    const partner = getDemoPartner(next.id)
    next = {
      ...next,
      tracking: {
        ...next.tracking,
        partner,
        assignedAt: now.toISOString(),
      },
    }
  }
  if (Number(next.stage) < 3) next = setBookingStage(next, 3, now)
  return next
}

export function createPoolForBooking(booking, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  const participant = {
    id: `you-${booking.id}`,
    name: `${booking.college.studentName || 'Student'} (You)`,
    demo: false,
    isOwner: true,
    pickupMain: booking.pickup.main || 'Home',
    lat: Number(booking.pickup.lat),
    lng: Number(booking.pickup.lng),
    joinedAt: at.toISOString(),
  }
  return {
    id: createPoolId(booking.id),
    status: 'open',
    createdAt: at.toISOString(),
    expiresAt: new Date(at.getTime() + H2C_PRICING.poolWindowMinutes * 60000).toISOString(),
    matchedAt: null,
    minParticipants: H2C_PRICING.poolMinParticipants,
    maxParticipants: H2C_PRICING.poolMaxParticipants,
    collegeKey: normalizeCollegeKey(booking.college),
    collegeName: booking.college.name,
    collegeLat: Number(booking.college.lat),
    collegeLng: Number(booking.college.lng),
    deliveryDate: toDateInputValue(at),
    pickupArea: booking.pickup.main || 'Home',
    participants: [participant],
  }
}

export function createDemoPoolParticipant(booking, index = 1, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  const names = ['Aarav (demo student)', 'Meera (demo student)']
  const baseLat = Number(booking.pickup.lat) || 12.9352
  const baseLng = Number(booking.pickup.lng) || 77.6245
  const offsetLat = 0.006 + (index - 1) * 0.004
  const offsetLng = 0.005 - (index - 1) * 0.003
  return {
    id: `demo-${booking.id}-${index}-${at.getTime().toString(36)}`,
    name: names[index - 1] || `Demo student ${index}`,
    demo: true,
    isOwner: false,
    pickupMain: `${booking.pickup.main || 'Nearby'} · nearby home`,
    lat: baseLat + offsetLat,
    lng: baseLng + offsetLng,
    joinedAt: at.toISOString(),
  }
}

export function findPoolMatches(candidate, pools, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  const candidateKey = normalizeCollegeKey(candidate?.college)
  const candidateCollege = { lat: Number(candidate?.college?.lat), lng: Number(candidate?.college?.lng) }
  const candidatePickup = { lat: Number(candidate?.pickup?.lat), lng: Number(candidate?.pickup?.lng) }
  const deliveryDate = candidate?.deliveryDate || toDateInputValue(at)
  if (!normalizeCollegeKey(candidate?.college) && !isValidCoordinate(candidateCollege.lat, candidateCollege.lng)) return []

  if (!isValidCoordinate(candidatePickup.lat, candidatePickup.lng)) return []
  const matches = []
  for (const pool of Array.isArray(pools) ? pools : []) {
    if (!pool) continue
    const status = getPoolStatus(pool, at)
    if (status !== 'open' && status !== 'matched') continue
    if (!Array.isArray(pool.participants) || pool.participants.length >= (pool.maxParticipants || H2C_PRICING.poolMaxParticipants)) continue
    if (pool.deliveryDate !== deliveryDate) continue
    const sameName = candidateKey && pool.collegeKey === candidateKey
    const sameCampus = isValidCoordinate(candidateCollege.lat, candidateCollege.lng) &&
      isValidCoordinate(pool.collegeLat, pool.collegeLng) &&
      haversineKm(candidateCollege, { lat: pool.collegeLat, lng: pool.collegeLng }) <= 0.8
    if (!sameName && !sameCampus) continue
    const anchor = pool.participants[0]
    const anchorPoint = { lat: Number(anchor?.lat), lng: Number(anchor?.lng) }
    if (!isValidCoordinate(anchorPoint.lat, anchorPoint.lng) || !isValidCoordinate(pool.collegeLat, pool.collegeLng)) continue
    const nearHome = pool.participants.some(participant =>
      haversineKm(candidatePickup, { lat: Number(participant.lat), lng: Number(participant.lng) }) <= H2C_PRICING.poolMatchRadiusKm
    )
    if (!nearHome) continue
    const collegePoint = { lat: Number(pool.collegeLat), lng: Number(pool.collegeLng) }
    const detour = haversineKm(anchorPoint, candidatePickup) + haversineKm(candidatePickup, collegePoint) - haversineKm(anchorPoint, collegePoint)
    if (detour > H2C_PRICING.poolMaxDetourKm) continue
    matches.push({ pool, detour: Math.max(0, detour) })
  }
  return matches.sort((a, b) => a.detour - b.detour).map(match => match.pool)
}

export function buildParentMeta(booking) {
  return {
    studentName: String(booking?.college?.studentName || 'Student').slice(0, 60),
    pickupMain: String(booking?.pickup?.main || 'Home').slice(0, 60),
    collegeName: String(booking?.college?.name || 'College').slice(0, 80),
    collegeMain: String(booking?.college?.main || '').slice(0, 60),
    gate: String(booking?.college?.gate || '').slice(0, 60),
    deliveryLabel: String(booking?.delivery?.option === 'scheduled'
      ? `${formatDateLabel(booking.delivery.scheduledDate)} ${formatTime12(booking.delivery.scheduledTime)}`
      : booking?.delivery?.option === 'pooled' ? 'Today · Pooled delivery' : 'Today · Express delivery').slice(0, 80),
  }
}

export function createH2CBookingRecord({
  id,
  draft,
  quote,
  paymentMethod = 'UPI',
  parent = null,
  restaurantBaseline = null,
  joinPool = null,
  now = new Date(),
}) {
  const at = now instanceof Date ? now : new Date(now)
  const createdAt = at.toISOString()
  const option = quote.option
  const scheduledAt = option === 'scheduled' ? combineDateTime(draft.scheduledDate, draft.scheduledTime) : null
  const vsRestaurant = restaurantBaseline ? Math.max(0, Number(restaurantBaseline.total) - Number(quote.fees.total)) : 0
  const ownParticipant = {
    id: `you-${id}`,
    name: `${draft.college.studentName || 'Student'} (You)`,
    demo: false,
    isOwner: true,
    pickupMain: draft.pickup.main || 'Home',
    lat: Number(draft.pickup.lat),
    lng: Number(draft.pickup.lng),
    joinedAt: createdAt,
  }
  const joinedParticipants = joinPool && Array.isArray(joinPool.participants) ? [...joinPool.participants, ownParticipant] : null
  const pool = option === 'pooled'
    ? joinedParticipants
      ? {
          ...joinPool,
          participants: joinedParticipants,
          status: joinedParticipants.length >= (joinPool.minParticipants || H2C_PRICING.poolMinParticipants) ? 'matched' : 'open',
          matchedAt: joinedParticipants.length >= (joinPool.minParticipants || H2C_PRICING.poolMinParticipants)
            ? (joinPool.matchedAt || createdAt)
            : null,
        }
      : {
          id: createPoolId(id),
          status: 'open',
          createdAt,
          expiresAt: new Date(at.getTime() + H2C_PRICING.poolWindowMinutes * 60000).toISOString(),
          matchedAt: null,
          minParticipants: H2C_PRICING.poolMinParticipants,
          maxParticipants: H2C_PRICING.poolMaxParticipants,
          collegeKey: normalizeCollegeKey(draft.college),
          collegeName: draft.college.name,
          collegeLat: Number(draft.college.lat),
          collegeLng: Number(draft.college.lng),
          deliveryDate: toDateInputValue(at),
          pickupArea: draft.pickup.main || 'Home',
          participants: [ownParticipant],
        }
    : null

  let booking = {
    id,
    createdAt,
    updatedAt: createdAt,
    stage: 0,
    stageChangedAt: createdAt,
    cancelled: false,
    cancelledAt: null,
    cancelReason: '',
    refund: null,
    parentStatus: 'pending',
    pickup: {
      line: String(draft.pickup.line || '').trim(),
      main: String(draft.pickup.main || '').trim(),
      detail: String(draft.pickup.detail || '').trim(),
      lat: Number(draft.pickup.lat),
      lng: Number(draft.pickup.lng),
      senderName: String(draft.pickup.senderName || '').trim(),
      mobile: sanitizeMobile(draft.pickup.mobile),
      prepStatus: ['ready', 'preparing', 'almost'].includes(draft.pickup.prepStatus) ? draft.pickup.prepStatus : 'ready',
      instructions: String(draft.pickup.instructions || '').trim().slice(0, 240),
    },
    college: {
      name: String(draft.college.name || '').trim(),
      line: String(draft.college.line || '').trim(),
      main: String(draft.college.main || '').trim(),
      detail: String(draft.college.detail || '').trim(),
      lat: Number(draft.college.lat),
      lng: Number(draft.college.lng),
      studentName: String(draft.college.studentName || '').trim(),
      mobile: sanitizeMobile(draft.college.mobile),
      gate: String(draft.college.gate || '').trim(),
      lunchBreak: draft.college.lunchBreak,
      preferredDeliveryTime: draft.college.preferredDeliveryTime,
    },
    delivery: {
      option,
      distanceKm: quote.route.distanceKm,
      travelMinutes: quote.route.travelMinutes,
      scheduledDate: option === 'scheduled' ? draft.scheduledDate : null,
      scheduledTime: option === 'scheduled' ? draft.scheduledTime : null,
      scheduledAt: scheduledAt ? scheduledAt.toISOString() : null,
      recurringDays: quote.recurringDays || [],
      recurringDates: quote.recurringDates || [],
      fees: quote.fees,
      total: quote.fees.total,
      poolSize: quote.fees.poolSize || 1,
      estimatedArrivalAt: quote.feasibility?.arrivalAt || null,
      pickupAt: quote.feasibility?.pickupAt || null,
    },
    pool,
    payment: {
      method: H2C_PAYMENT_METHODS.some(method => method.value === paymentMethod) ? paymentMethod : 'UPI',
      status: 'paid',
      simulated: true,
      paidAmount: quote.fees.total,
      refunded: 0,
      adjustments: [],
      txnId: `SIM-${at.getTime().toString(36).toUpperCase()}`,
      paidAt: createdAt,
    },
    parent: {
      status: 'pending',
      link: parent?.link || '',
      token: parent?.token || '',
      expiresAt: parent?.expiresAt || null,
      sentAt: parent?.link ? createdAt : null,
      respondedAt: null,
      linkError: parent?.error || '',
    },
    tracking: {
      otp: generateOtp(),
      partner: null,
      assignedAt: null,
      otpVerifiedAt: null,
    },
    savings: {
      restaurantBaseline: restaurantBaseline
        ? {
            dishName: restaurantBaseline.dishName,
            dishPrice: Number(restaurantBaseline.dishPrice),
            deliveryFee: Number(restaurantBaseline.deliveryFee),
            total: Number(restaurantBaseline.total),
          }
        : null,
      h2cFee: quote.fees.total,
      vsRestaurant,
      poolSavings: Number(quote.poolSavings) || 0,
      total: vsRestaurant,
    },
    statusHistory: [],
  }

  booking = setBookingStage(booking, 0, at)
  booking = setBookingStage(booking, 1, at)
  return booking
}

export function formatBudgetHistoryDate(date) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return `${formatDateLabel(toDateInputValue(d))}, ${formatTimeFromDate(d)}`
}

export function applyH2CBudgetEntry(budget, entry) {
  const base = budget && typeof budget === 'object' ? budget : {}
  const history = Array.isArray(base.history) ? base.history : []
  const ref = String(entry?.ref || '').trim()
  const amount = Math.max(0, Math.round(Number(entry?.amount) || 0))
  if (!ref || amount <= 0 || history.some(item => item && item.ref === ref)) return base
  const rawDate = entry.at ? new Date(entry.at) : new Date()
  const safeDate = Number.isNaN(rawDate.getTime()) ? new Date() : rawDate
  const type = entry.type === 'refund' ? 'refund' : 'charge'
  const delta = type === 'refund' ? -amount : amount
  const historyEntry = {
    id: ref,
    ref,
    bookingId: entry.bookingId || '',
    date: formatBudgetHistoryDate(safeDate),
    amount,
    type,
    restaurant: String(entry.restaurant || entry.label || (type === 'refund' ? 'H2C refund' : 'H2C lunchbox')).slice(0, 80),
  }
  return {
    ...base,
    spent: Math.max(0, Math.round((Number(base.spent) || 0) + delta)),
    history: [historyEntry, ...history].slice(0, 40),
  }
}

export function canSwitchToExpress(booking, now = new Date()) {
  if (!booking || booking.cancelled || Number(booking.stage) > 2) return false
  if (booking.delivery?.option !== 'pooled') return false
  const pool = booking.pool
  if (!pool) return false
  const status = getPoolStatus(pool, now)
  if (status === 'switched' || status === 'cancelled') return false
  if (status === 'matched' || getPoolParticipantCount(pool) >= H2C_PRICING.poolMinParticipants) return false
  return status === 'open' || status === 'expired'
}

export function joinPoolWithParticipant(booking, participant, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  if (!booking || booking.cancelled || booking.delivery?.option !== 'pooled' || !booking.pool || !participant) {
    return { booking, credit: null }
  }
  const status = getPoolStatus(booking.pool, at)
  if (status !== 'open' && status !== 'matched') return { booking, credit: null }
  const participants = Array.isArray(booking.pool.participants) ? booking.pool.participants : []
  const maxParticipants = booking.pool.maxParticipants || H2C_PRICING.poolMaxParticipants
  if (participants.length >= maxParticipants) return { booking, credit: null }
  if (participants.some(item => item.id === participant.id)) return { booking, credit: null }

  const nextParticipants = [...participants, { ...participant, joinedAt: participant.joinedAt || at.toISOString() }]
  const size = nextParticipants.length
  const minParticipants = booking.pool.minParticipants || H2C_PRICING.poolMinParticipants
  const nextFees = calculateFees({ distanceKm: booking.delivery.distanceKm }, 'pooled', size)
  const newTotal = nextFees.total
  const paidAmount = Number(booking.payment?.paidAmount) || 0
  const refundedBefore = Number(booking.payment?.refunded) || 0
  const netPaid = paidAmount - refundedBefore
  const adjustment = Math.max(0, netPaid - newTotal)
  const payment = {
    ...booking.payment,
    refunded: refundedBefore + adjustment,
    adjustments: Array.isArray(booking.payment?.adjustments) ? [...booking.payment.adjustments] : [],
  }
  let credit = null
  if (adjustment > 0) {
    const ref = `h2c:${booking.id}:pool-credit:${size}`
    payment.adjustments.push({ id: ref, type: 'pool_credit', amount: adjustment, at: at.toISOString(), poolSize: size })
    credit = {
      ref,
      bookingId: booking.id,
      type: 'refund',
      amount: adjustment,
      label: `Pool savings · ${booking.id}`,
      restaurant: `H2C Pool savings (${size} students)`,
      at: at.toISOString(),
    }
  }
  const expressFees = calculateFees({ distanceKm: booking.delivery.distanceKm }, 'express', 1)
  const baselineTotal = Number(booking.savings?.restaurantBaseline?.total) || 0
  const vsRestaurant = baselineTotal ? Math.max(0, baselineTotal - newTotal) : 0
  const matched = size >= minParticipants
  const next = {
    ...booking,
    pool: {
      ...booking.pool,
      participants: nextParticipants,
      status: matched ? 'matched' : 'open',
      matchedAt: booking.pool.matchedAt || (matched ? at.toISOString() : null),
    },
    delivery: {
      ...booking.delivery,
      fees: nextFees,
      total: newTotal,
      poolSize: size,
    },
    payment,
    savings: {
      ...booking.savings,
      h2cFee: newTotal,
      vsRestaurant,
      poolSavings: Math.max(0, expressFees.total - newTotal),
      total: vsRestaurant,
    },
    updatedAt: at.toISOString(),
  }
  return { booking: next, credit }
}

export function markBookingCancelled(booking, { reason = 'Cancelled by student', by = 'student', now = new Date() } = {}) {
  const at = now instanceof Date ? now : new Date(now)
  if (!booking || booking.cancelled) return { booking, credit: null }
  const paidAmount = Math.max(0, Number(booking.payment?.paidAmount) || 0)
  const refundedBefore = Math.max(0, Number(booking.payment?.refunded) || 0)
  const refundAmount = Math.max(0, paidAmount - refundedBefore)
  const totalRefunded = refundedBefore + refundAmount
  const reasonText = String(reason || 'Cancelled').slice(0, 160)
  const ref = `h2c:${booking.id}:cancel-refund`
  const adjustments = Array.isArray(booking.payment?.adjustments) ? [...booking.payment.adjustments] : []
  let credit = null
  if (refundAmount > 0) {
    adjustments.push({ id: ref, type: 'cancel_refund', amount: refundAmount, at: at.toISOString() })
    credit = {
      ref,
      bookingId: booking.id,
      type: 'refund',
      amount: refundAmount,
      label: `Refund · ${booking.id}`,
      restaurant: `H2C Refund (${booking.delivery?.option || 'express'})`,
      at: at.toISOString(),
    }
  }
  const next = {
    ...booking,
    cancelled: true,
    cancelledAt: at.toISOString(),
    cancelReason: reasonText,
    cancelledBy: by,
    refund: {
      totalPaid: paidAmount,
      totalRefunded,
      lastRefund: refundAmount,
      reason: reasonText,
      by,
      at: at.toISOString(),
      simulated: true,
    },
    payment: {
      ...booking.payment,
      status: totalRefunded >= paidAmount ? 'refunded' : 'partially_refunded',
      refunded: totalRefunded,
      refundedAt: at.toISOString(),
      adjustments,
    },
    pool: booking.pool
      ? { ...booking.pool, status: booking.pool.status === 'matched' ? 'matched' : 'cancelled', cancelledAt: at.toISOString() }
      : null,
    updatedAt: at.toISOString(),
  }
  return { booking: next, credit }
}

export function switchBookingToExpress(booking, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  if (!canSwitchToExpress(booking, at)) {
    return { booking, charge: null, error: 'This pooled booking can no longer be switched to Express.' }
  }
  const newFees = calculateFees({ distanceKm: booking.delivery.distanceKm }, 'express', 1)
  const newTotal = newFees.total
  const paidAmount = Number(booking.payment?.paidAmount) || 0
  const refundedBefore = Number(booking.payment?.refunded) || 0
  const netPaid = Math.max(0, paidAmount - refundedBefore)
  const extra = Math.max(0, newTotal - netPaid)
  const adjustments = Array.isArray(booking.payment?.adjustments) ? [...booking.payment.adjustments] : []
  let charge = null
  if (extra > 0) {
    const ref = `h2c:${booking.id}:switch-express`
    adjustments.push({ id: ref, type: 'express_upgrade', amount: extra, at: at.toISOString() })
    charge = {
      ref,
      bookingId: booking.id,
      type: 'charge',
      amount: extra,
      label: `Express upgrade · ${booking.id}`,
      restaurant: 'H2C Express upgrade',
      at: at.toISOString(),
    }
  }
  const baselineTotal = Number(booking.savings?.restaurantBaseline?.total) || 0
  const vsRestaurant = baselineTotal ? Math.max(0, baselineTotal - newTotal) : 0
  let next = {
    ...booking,
    delivery: {
      ...booking.delivery,
      option: 'express',
      feeMode: 'express',
      fees: newFees,
      total: newTotal,
      poolSize: 1,
      scheduledDate: null,
      scheduledTime: null,
      scheduledAt: null,
      recurringDays: [],
      recurringDates: [],
      switchedFromPooledAt: at.toISOString(),
    },
    pool: { ...booking.pool, status: 'switched', switchedAt: at.toISOString() },
    payment: {
      ...booking.payment,
      paidAmount: paidAmount + extra,
      status: 'paid',
      adjustments,
      ...(extra > 0 ? {
        txnId: `SIM-${at.getTime().toString(36).toUpperCase()}`,
        paidAt: at.toISOString(),
      } : {}),
    },
    savings: {
      ...booking.savings,
      h2cFee: newTotal,
      vsRestaurant,
      poolSavings: 0,
      total: vsRestaurant,
    },
    updatedAt: at.toISOString(),
  }
  if (Number(next.stage) === 2 && next.parentStatus === 'ready') next = assignPartnerToBooking(next, at)
  return { booking: next, charge, error: '' }
}

export function applyParentActionToBooking(booking, parentAction, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  const action = String(parentAction || '').trim().toLowerCase()
  if (!booking) return { booking, credit: null, error: 'Booking not found.' }
  if (booking.cancelled) return { booking, credit: null, error: 'This booking is already cancelled.' }
  if (Number(booking.stage) >= 3) return { booking, credit: null, error: 'The delivery partner has already been assigned.' }
  if (action === 'ready') {
    let next = {
      ...booking,
      parentStatus: 'ready',
      parent: { ...booking.parent, respondedAt: at.toISOString() },
      updatedAt: at.toISOString(),
    }
    if (Number(next.stage) < 2) next = setBookingStage(next, 2, at)
    return { booking: next, credit: null, error: '' }
  }
  if (action === 'preparing') {
    if (booking.parentStatus === 'ready') return { booking, credit: null, error: 'Food is already marked ready.' }
    return {
      booking: {
        ...booking,
        parentStatus: 'preparing',
        parent: { ...booking.parent, respondedAt: at.toISOString() },
        updatedAt: at.toISOString(),
      },
      credit: null,
      error: '',
    }
  }
  if (action === 'cancel') {
    return markBookingCancelled(booking, { reason: 'Cancelled by parent', by: 'parent', now: at })
  }
  return { booking, credit: null, error: 'Choose Food Ready, Preparing or Cancel.' }
}

export function verifyBookingOtp(booking, input, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  if (!booking) return { ok: false, booking, error: 'Booking not found.' }
  if (booking.cancelled) return { ok: false, booking, error: 'This booking was cancelled.' }
  if (Number(booking.stage) >= 9) return { ok: true, booking, error: '' }
  if (Number(booking.stage) !== 7) {
    return {
      ok: false,
      booking,
      error: Number(booking.stage) < 7 ? 'The delivery partner has not reached your college yet.' : 'The OTP is already verified.',
    }
  }
  const entered = String(input || '').replace(/\D/g, '').slice(0, 4)
  const expected = String(booking.tracking?.otp || '')
  if (entered.length !== 4) return { ok: false, booking, error: 'Enter the 4-digit delivery OTP.' }
  if (!expected || entered !== expected) {
    return { ok: false, booking, error: 'Incorrect OTP. Check the code shown in your tracking dashboard.' }
  }
  const next = {
    ...setBookingStage(booking, 8, at),
    tracking: { ...booking.tracking, otpVerifiedAt: at.toISOString() },
  }
  return { ok: true, booking: next, error: '' }
}

const AUTO_STAGE_DWELL_MS = { 3: 8000, 4: 8000, 5: 8000, 6: 12000, 8: 2500 }
const DEMO_POOL_JOIN_DELAYS_MS = [12000, 30000]

export function advanceH2CBookings(bookings, now = new Date()) {
  const at = now instanceof Date ? now : new Date(now)
  const credits = []
  let changed = false

  const nextBookings = (Array.isArray(bookings) ? bookings : []).map(booking => {
    if (!booking || booking.cancelled) return booking
    let next = booking

    // 1) Form the pool: nearby demo students join while the pool window is open.
    if (next.delivery?.option === 'pooled' && next.pool && Number(next.stage) <= 2) {
      const createdAtMs = new Date(next.pool.createdAt).getTime()
      const elapsed = Number.isFinite(createdAtMs) ? at.getTime() - createdAtMs : 0
      for (let slot = 1; slot <= 2; slot += 1) {
        if (elapsed < DEMO_POOL_JOIN_DELAYS_MS[slot - 1]) continue
        const status = getPoolStatus(next.pool, at)
        if (status !== 'open' && status !== 'matched') break
        const count = getPoolParticipantCount(next.pool)
        const maxParticipants = next.pool.maxParticipants || H2C_PRICING.poolMaxParticipants
        if (count >= maxParticipants) break
        if (slot === 1 && count >= H2C_PRICING.poolMinParticipants) continue
        if (slot === 2 && count < H2C_PRICING.poolMinParticipants) continue
        const marker = `demo-${next.id}-${slot}-`
        if (next.pool.participants.some(item => String(item.id).startsWith(marker))) continue
        const participant = createDemoPoolParticipant(next, slot, at)
        const joined = joinPoolWithParticipant(next, participant, at)
        if (joined.booking !== next) {
          next = joined.booking
          if (joined.credit) credits.push(joined.credit)
        }
      }
      if (getPoolStatus(next.pool, at) === 'expired' && next.pool.status === 'open') {
        next = {
          ...next,
          pool: { ...next.pool, status: 'expired', expiredAt: at.toISOString() },
          updatedAt: at.toISOString(),
        }
      }
    }

    // 2) Dispatch the partner only after parent confirms Food Ready (and a pooled trip is matched).
    if (Number(next.stage) === 2 && next.parentStatus === 'ready') {
      const dispatchAllowed = next.delivery.option !== 'pooled' || isPoolMatched(next.pool, at)
      if (dispatchAllowed) next = assignPartnerToBooking(next, at)
    }

    // 3) Automatic simulated milestone progress. Future-dated scheduled bookings wait at Stage 3; Stage 7 waits for student OTP.
    const scheduledFuture = next.delivery?.option === 'scheduled' &&
      next.delivery?.scheduledDate &&
      next.delivery.scheduledDate > toDateInputValue(at)
    if (Number(next.stage) >= 3 && Number(next.stage) < 9 && !scheduledFuture) {
      let cursor = new Date(next.stageChangedAt || next.updatedAt || next.createdAt).getTime()
      if (!Number.isFinite(cursor)) cursor = at.getTime()
      let guard = 0
      while (Number(next.stage) >= 3 && Number(next.stage) < 9 && guard < 8) {
        const dwell = AUTO_STAGE_DWELL_MS[next.stage]
        if (!Number.isFinite(dwell) || at.getTime() - cursor < dwell) break
        cursor += dwell
        next = setBookingStage(next, Number(next.stage) + 1, new Date(cursor))
        guard += 1
      }
    }

    if (next !== booking) changed = true
    return next
  })

  return { bookings: changed ? nextBookings : bookings, credits }
}

export function summarizeH2CForAssistant({
  profile,
  bookings = [],
  menuItems = [],
  metrics = {},
  budget = {},
  now = new Date(),
}) {
  const at = now instanceof Date ? now : new Date(now)
  const home = profile?.home
  const college = profile?.college
  const hasSavedRoute = Boolean(
    home && college &&
    isValidCoordinate(home.lat, home.lng) &&
    isValidCoordinate(college.lat, college.lng) &&
    String(home.line || '').trim() &&
    String(college.name || '').trim()
  )
  const restaurant = getRestaurantMealBaseline(menuItems, H2C_PRICING.restaurantDeliveryFee)
  let comparison = null

  if (hasSavedRoute) {
    const route = calculateRoute(home, college)
    const expressFees = calculateFees(route, 'express', 1)
    const scheduledFees = calculateFees(route, 'scheduled', 1)
    const pooledFeesWithBuddy = calculateFees(route, 'pooled', 2)
    const pooledFeesWithTwoBuddies = calculateFees(route, 'pooled', 3)
    const expressFeasibleNow = checkFeasibility({ route, college, option: 'express', now: at }).feasible
    const pooledFeasibleNow = checkFeasibility({ route, college, option: 'pooled', now: at }).feasible
    const tomorrow = toDateInputValue(addDays(at, 1))
    const scheduledTime = isValidTime(college.preferredDeliveryTime) && parseTimeToMinutes(college.preferredDeliveryTime) <= parseTimeToMinutes(college.lunchBreak || '13:30')
      ? college.preferredDeliveryTime
      : '12:30'
    const scheduledFeasible = checkFeasibility({ route, college, option: 'scheduled', scheduledDate: tomorrow, scheduledTime, now: at }).feasible

    const options = []
    if (expressFeasibleNow) {
      options.push({
        option: 'pooled',
        label: 'Smart Pooled Delivery (with 1 nearby student)',
        fee: pooledFeesWithBuddy.total,
        guaranteed: false,
        feasibleNow: pooledFeasibleNow,
        note: 'Per-student fee if one nearby student joins the pool; match is not guaranteed.',
      })
      options.push({
        option: 'pooled',
        label: 'Smart Pooled Delivery (with 2 nearby students)',
        fee: pooledFeesWithTwoBuddies.total,
        guaranteed: false,
        feasibleNow: pooledFeasibleNow,
        note: 'Per-student fee if two nearby students join the same trip; match is not guaranteed.',
      })
      options.push({
        option: 'express',
        label: 'Express Delivery',
        fee: expressFees.total,
        guaranteed: true,
        feasibleNow: true,
        note: `Arrives today around ${formatTimeFromDate(new Date(new Date(at.getTime() + 5 * 60000).getTime() + (route.travelMinutes + 0) * 60000))}.`,
      })
    }
    if (scheduledFeasible) {
      options.push({
        option: 'scheduled',
        label: 'Scheduled Delivery',
        fee: scheduledFees.total,
        guaranteed: true,
        feasibleNow: true,
        note: `Next available slot ${formatDateLabel(tomorrow)} at ${formatTime12(scheduledTime)}.`,
      })
    }

    const cheapestH2COption = options.length
      ? [...options].sort((a, b) => a.fee - b.fee)[0]
      : { option: 'scheduled', label: 'Scheduled Delivery', fee: scheduledFees.total, guaranteed: true, feasibleNow: false, note: 'Choose a future slot in H2C.' }
    const guaranteedOptions = options.filter(item => item.guaranteed && item.feasibleNow)
    const cheapestGuaranteedH2COption = guaranteedOptions.length
      ? [...guaranteedOptions].sort((a, b) => a.fee - b.fee)[0]
      : cheapestH2COption
    let recommended = cheapestGuaranteedH2COption
    if (restaurant && restaurant.total < recommended.fee && (guaranteedOptions.length > 0 || options.length === 0)) {
      recommended = {
        option: 'restaurant',
        label: `${restaurant.dishName} from Swiggy`,
        fee: restaurant.total,
        guaranteed: true,
        feasibleNow: true,
        note: `Cheapest live restaurant meal ${formatRupees(restaurant.dishPrice)} + ${formatRupees(restaurant.deliveryFee)} delivery.`,
      }
    }
    const poolSuggestion = pooledFeasibleNow
      ? {
          option: 'pooled',
          label: 'Smart Pooled Delivery',
          feePerStudentWithOneBuddy: pooledFeesWithBuddy.total,
          feePerStudentWithTwoBuddies: pooledFeesWithTwoBuddies.total,
          savingsVsExpressWithOneBuddy: Math.max(0, expressFees.total - pooledFeesWithBuddy.total),
          savingsVsExpressWithTwoBuddies: Math.max(0, expressFees.total - pooledFeesWithTwoBuddies.total),
          savingsVsRestaurantWithOneBuddy: restaurant ? Math.max(0, restaurant.total - pooledFeesWithBuddy.total) : null,
        }
      : null

    const remaining = Number(metrics.remaining)
    comparison = {
      pickupArea: home.main || 'Home',
      collegeName: college.name,
      distanceKm: route.distanceKm,
      travelMinutes: route.travelMinutes,
      expressFeasibleNow,
      pooledFeasibleNow,
      expressFee: expressFees.total,
      scheduledFee: scheduledFees.total,
      pooledFeeWithBuddy: pooledFeesWithBuddy.total,
      pooledFeeWithTwoBuddies: pooledFeesWithTwoBuddies.total,
      poolSavingsWithBuddy: Math.max(0, expressFees.total - pooledFeesWithBuddy.total),
      restaurant: restaurant ? { ...restaurant } : null,
      options,
      cheapestH2COption,
      cheapestGuaranteedH2COption,
      poolSuggestion,
      recommended,
      remainingBudget: Number.isFinite(remaining) ? remaining : null,
      safePerDay: Number(metrics.safePerDay) || 0,
      withinBudgetAfterRecommended: Number.isFinite(remaining) ? remaining >= recommended.fee : null,
      budgetAfterRecommended: Number.isFinite(remaining) ? Math.max(0, remaining - recommended.fee) : null,
      dailySafeAfterRecommended: Math.max(0, (Number(metrics.safePerDay) || 0) - recommended.fee),
    }
  }

  const summarizeBooking = booking => ({
    id: booking.id,
    status: getBookingStatusLabel(booking, at),
    option: booking.delivery?.option || 'express',
    total: Number(booking.delivery?.total) || 0,
    currentFee: booking.delivery?.fees?.total ?? booking.delivery?.total ?? 0,
    paidAmount: Number(booking.payment?.paidAmount) || 0,
    refunded: Number(booking.payment?.refunded) || 0,
    scheduled: booking.delivery?.option === 'scheduled' && booking.delivery?.scheduledDate
      ? `${formatDateLabel(booking.delivery.scheduledDate)} ${formatTime12(booking.delivery.scheduledTime)}`
      : null,
    recurringDays: booking.delivery?.recurringDays || [],
    pickupArea: booking.pickup?.main || 'Home',
    collegeName: booking.college?.name || 'College',
    parentStatus: booking.parentStatus,
    savingsVsRestaurant: Number(booking.savings?.vsRestaurant) || 0,
    poolSavings: Number(booking.savings?.poolSavings) || 0,
    cancelled: Boolean(booking.cancelled),
    delivered: Number(booking.stage) >= 9 && !booking.cancelled,
    createdAt: booking.createdAt,
  })

  const safeBookings = Array.isArray(bookings) ? bookings : []
  const active = safeBookings.filter(isActiveBooking)
  const notCancelled = safeBookings.filter(booking => !booking.cancelled)
  const totalEstimatedSavings = notCancelled.reduce((sum, booking) => sum + Math.max(0, Number(booking.savings?.vsRestaurant) || 0), 0)
  const totalPoolSavings = notCancelled.reduce((sum, booking) => sum + Math.max(0, Number(booking.savings?.poolSavings) || 0), 0)
  const scheduledDeliveries = active
    .filter(booking => booking.delivery?.option === 'scheduled' || (booking.delivery?.option === 'express' && Number(booking.stage) < 3))
    .map(summarizeBooking)
  const recentHistory = safeBookings
    .filter(booking => booking.cancelled || Number(booking.stage) >= 9)
    .slice(0, 8)
    .map(summarizeBooking)
  const activeBookings = active.slice(0, 8).map(summarizeBooking)

  return {
    hasSavedRoute,
    hasSavedHome: Boolean(home?.main),
    hasSavedCollege: Boolean(college?.name),
    pickupArea: home?.main || null,
    collegeName: college?.name || null,
    comparison,
    activeBookings,
    scheduledDeliveries,
    recentHistory,
    totals: {
      bookings: safeBookings.length,
      active: active.length,
      delivered: safeBookings.filter(booking => Number(booking.stage) >= 9 && !booking.cancelled).length,
      cancelled: safeBookings.filter(booking => booking.cancelled).length,
      totalEstimatedSavings,
      totalPoolSavings,
      totalPaidNet: notCancelled.reduce((sum, booking) => sum + Math.max(0, Number(booking.payment?.paidAmount) || 0), 0),
      totalRefunded: safeBookings.reduce((sum, booking) => sum + Math.max(0, Number(booking.payment?.refunded) || 0), 0),
    },
    budget: {
      remaining: Number(metrics.remaining) || 0,
      safePerDay: Number(metrics.safePerDay) || 0,
      amount: Number(budget.amount) || 0,
    },
  }
}

export function getScheduledDatesForBooking(booking) {
  if (!booking || booking.cancelled || Number(booking.stage) >= 9) return []
  if (booking.delivery?.option !== 'scheduled') return []
  const primary = booking.delivery.scheduledDate
    ? [{ date: booking.delivery.scheduledDate, time: booking.delivery.scheduledTime, weekday: getWeekdayName(booking.delivery.scheduledDate), primary: true }]
    : []
  const recurring = Array.isArray(booking.delivery.recurringDates) ? booking.delivery.recurringDates : []
  const seen = new Set(primary.map(item => `${item.date}-${item.time}`))
  return [
    ...primary,
    ...recurring
      .filter(item => item && item.date && !seen.has(`${item.date}-${item.time}`))
      .map(item => ({ ...item, primary: false })),
  ]
}

export function readH2CStorage(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

export function loadH2CBookings() {
  const parsed = readH2CStorage(H2C_STORAGE_KEYS.bookings, [])
  return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.id === 'string') : []
}

export function loadH2CProfile() {
  const parsed = readH2CStorage(H2C_STORAGE_KEYS.profile, {})
  return parsed && typeof parsed === 'object' ? parsed : {}
}

export function normalizeH2CProfile(profile) {
  const source = profile && typeof profile === 'object' ? profile : {}
  const cleanLocation = location => {
    if (!location || typeof location !== 'object') return null
    return {
      line: String(location.line || '').slice(0, 160),
      main: String(location.main || '').slice(0, 80),
      detail: String(location.detail || '').slice(0, 120),
      lat: Number.isFinite(Number(location.lat)) ? Number(location.lat) : null,
      lng: Number.isFinite(Number(location.lng)) ? Number(location.lng) : null,
    }
  }
  const homeSource = source.home
  const collegeSource = source.college
  const home = homeSource && typeof homeSource === 'object'
    ? {
        ...cleanLocation(homeSource),
        senderName: String(homeSource.senderName || '').slice(0, 60),
        mobile: sanitizeMobile(homeSource.mobile),
        instructions: String(homeSource.instructions || '').slice(0, 200),
      }
    : null
  const college = collegeSource && typeof collegeSource === 'object'
    ? {
        ...cleanLocation(collegeSource),
        name: String(collegeSource.name || '').slice(0, 120),
        studentName: String(collegeSource.studentName || '').slice(0, 60),
        mobile: sanitizeMobile(collegeSource.mobile),
        gate: String(collegeSource.gate || '').slice(0, 100),
        lunchBreak: isValidTime(collegeSource.lunchBreak) ? collegeSource.lunchBreak : '13:00',
        preferredDeliveryTime: isValidTime(collegeSource.preferredDeliveryTime) ? collegeSource.preferredDeliveryTime : '12:30',
      }
    : null
  return { home, college }
}
