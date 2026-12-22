import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import {
  H2C_PRICING,
  computeH2CQuote,
  isValidMobile,
  isValidTime,
  sanitizeMobile,
} from '../src/h2cLogic.js'

const BOOKING_ID_PATTERN = /^H2C-[A-Z0-9]{4,16}$/
const PARENT_ACTIONS = ['ready', 'preparing', 'cancel']
const DEFAULT_LINK_TTL_MINUTES = 30

function readSecret() {
  const candidates = [
    process.env.H2C_TOKEN_SECRET,
    process.env.GROQ_API_KEY,
    process.env.GEMINI_API_KEY,
  ]
  for (const candidate of candidates) {
    const value = String(candidate || '').trim()
    if (value && value !== '[SENSITIVE]') return value
  }
  return 'swiggy-h2c-prototype-demo-secret'
}

function getLinkTtlMinutes() {
  const configured = Number(process.env.H2C_LINK_TTL_MINUTES)
  if (Number.isFinite(configured) && configured >= 1 && configured <= 240) return configured
  return DEFAULT_LINK_TTL_MINUTES
}

function base64url(input) {
  return Buffer.from(input).toString('base64url')
}

function fromBase64url(input) {
  return Buffer.from(input, 'base64url').toString('utf8')
}

function signPayload(payloadB64, secret) {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url')
}

function safeCompare(a, b) {
  const left = Buffer.from(String(a || ''))
  const right = Buffer.from(String(b || ''))
  if (left.length !== right.length) return false
  try {
    return timingSafeEqual(left, right)
  } catch {
    return false
  }
}

function sanitizeMeta(meta) {
  const source = meta && typeof meta === 'object' ? meta : {}
  const clean = value => String(value ?? '').replace(/[<>]/g, '').trim().slice(0, 80)
  return {
    studentName: clean(source.studentName || 'Student'),
    pickupMain: clean(source.pickupMain || 'Home'),
    collegeName: clean(source.collegeName || 'College'),
    collegeMain: clean(source.collegeMain || ''),
    gate: clean(source.gate || ''),
    deliveryLabel: clean(source.deliveryLabel || 'Today'),
  }
}

function createParentToken(bookingId, meta) {
  const now = Date.now()
  const ttlMinutes = getLinkTtlMinutes()
  const payload = {
    v: 1,
    bid: bookingId,
    iat: now,
    exp: now + ttlMinutes * 60 * 1000,
    jti: randomBytes(9).toString('base64url'),
    meta: sanitizeMeta(meta),
  }
  const payloadB64 = base64url(JSON.stringify(payload))
  const signature = signPayload(payloadB64, readSecret())
  return {
    token: `${payloadB64}.${signature}`,
    expiresAt: new Date(payload.exp).toISOString(),
    ttlMinutes,
  }
}

function verifyParentToken(token, bookingId) {
  if (typeof token !== 'string' || token.length > 2400) return { ok: false, code: 'invalid', error: 'Confirmation link is not valid.' }
  const [payloadB64, signature, ...rest] = token.split('.')
  if (!payloadB64 || !signature || rest.length) return { ok: false, code: 'invalid', error: 'Confirmation link is not valid.' }
  const expected = signPayload(payloadB64, readSecret())
  if (!safeCompare(signature, expected)) return { ok: false, code: 'invalid', error: 'Confirmation link signature is invalid.' }

  let payload
  try {
    payload = JSON.parse(fromBase64url(payloadB64))
  } catch {
    return { ok: false, code: 'invalid', error: 'Confirmation link is not valid.' }
  }
  if (!payload || payload.v !== 1 || typeof payload.bid !== 'string') {
    return { ok: false, code: 'invalid', error: 'Confirmation link is not valid.' }
  }
  if (payload.bid !== bookingId) {
    return { ok: false, code: 'invalid', error: 'Confirmation link does not match this booking.' }
  }
  if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) <= Date.now()) {
    return { ok: false, code: 'expired', error: 'This confirmation link has expired. Ask the student to resend a fresh link.' }
  }
  return { ok: true, payload }
}

function parseCoordinate(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return NaN
  if (typeof value === 'string' && value.trim() === '') return NaN
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : NaN
}

function sanitizeQuoteInput(body) {
  const pickup = body?.pickup || {}
  const college = body?.college || {}
  const option = ['express', 'scheduled', 'pooled'].includes(body?.option) ? body.option : 'express'
  const pickupLat = parseCoordinate(pickup.lat)
  const pickupLng = parseCoordinate(pickup.lng)
  const collegeLat = parseCoordinate(college.lat)
  const collegeLng = parseCoordinate(college.lng)
  if (![pickupLat, pickupLng, collegeLat, collegeLng].every(Number.isFinite)) {
    return { error: 'Pickup and college coordinates are required.' }
  }
  if (Math.abs(pickupLat) > 90 || Math.abs(pickupLng) > 180 || Math.abs(collegeLat) > 90 || Math.abs(collegeLng) > 180) {
    return { error: 'Coordinates are out of range.' }
  }
  if (pickupLat === 0 && pickupLng === 0) return { error: 'Pickup coordinates are invalid.' }
  if (collegeLat === 0 && collegeLng === 0) return { error: 'College coordinates are invalid.' }
  const lunchBreak = isValidTime(college.lunchBreak) ? college.lunchBreak : '13:00'
  const scheduledDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body?.scheduledDate || '')) ? String(body.scheduledDate) : undefined
  const scheduledTime = isValidTime(body?.scheduledTime) ? body.scheduledTime : undefined
  const poolSize = Math.max(1, Math.min(H2C_PRICING.poolMaxParticipants, Math.floor(Number(body?.poolSize) || 1)))
  const recurringDays = Array.isArray(body?.recurringDays)
    ? body.recurringDays.filter(day => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(day)).slice(0, 7)
    : []
  return {
    pickup: { lat: pickupLat, lng: pickupLng },
    college: { lat: collegeLat, lng: collegeLng, lunchBreak },
    option,
    scheduledDate,
    scheduledTime,
    poolSize,
    recurringDays,
  }
}

export default async function handler(request, response) {
  if (request.method === 'GET') {
    return response.status(200).json({
      ok: true,
      service: 'h2c',
      actions: ['create-link', 'verify-link', 'parent-action', 'quote'],
    })
  }
  if (request.method !== 'POST') {
    return response.status(405).json({ ok: false, error: 'Method not allowed' })
  }

  const body = request.body && typeof request.body === 'object' ? request.body : {}
  const action = String(body.action || '')

  try {
    if (action === 'create-link') {
      const bookingId = String(body.bookingId || '').trim().toUpperCase()
      if (!BOOKING_ID_PATTERN.test(bookingId)) {
        return response.status(400).json({ ok: false, error: 'A valid booking ID is required.' })
      }
      const { token, expiresAt, ttlMinutes } = createParentToken(bookingId, body.meta)
      const query = new URLSearchParams({ booking: bookingId, token })
      return response.status(200).json({
        ok: true,
        token,
        expiresAt,
        ttlMinutes,
        path: `/h2c/parent?${query.toString()}`,
      })
    }

    if (action === 'verify-link') {
      const bookingId = String(body.bookingId || '').trim().toUpperCase()
      if (!BOOKING_ID_PATTERN.test(bookingId)) {
        return response.status(400).json({ ok: false, code: 'invalid', error: 'A valid booking ID is required.' })
      }
      const result = verifyParentToken(body.token, bookingId)
      if (!result.ok) {
        return response.status(result.code === 'expired' ? 410 : 400).json({
          ok: false,
          code: result.code,
          error: result.error,
        })
      }
      return response.status(200).json({
        ok: true,
        bookingId: result.payload.bid,
        expiresAt: new Date(result.payload.exp).toISOString(),
        meta: result.payload.meta,
      })
    }

    if (action === 'parent-action') {
      const bookingId = String(body.bookingId || '').trim().toUpperCase()
      const parentAction = String(body.parentAction || body.responseAction || '').trim().toLowerCase()
      if (!BOOKING_ID_PATTERN.test(bookingId)) {
        return response.status(400).json({ ok: false, code: 'invalid', error: 'A valid booking ID is required.' })
      }
      if (!PARENT_ACTIONS.includes(parentAction)) {
        return response.status(400).json({ ok: false, code: 'invalid', error: 'Choose Food Ready, Preparing or Cancel.' })
      }
      const result = verifyParentToken(body.token, bookingId)
      if (!result.ok) {
        return response.status(result.code === 'expired' ? 410 : 400).json({
          ok: false,
          code: result.code,
          error: result.error,
        })
      }
      const acknowledgedAt = new Date().toISOString()
      const messages = {
        ready: 'Food Ready confirmed. The delivery partner will be assigned now.',
        preparing: 'Marked as Preparing. We will wait for Food Ready before assigning a partner.',
        cancel: 'Lunch delivery cancelled. A simulated refund will be processed for the student.',
      }
      return response.status(200).json({
        ok: true,
        bookingId,
        parentStatus: parentAction,
        acknowledgedAt,
        expiresAt: new Date(result.payload.exp).toISOString(),
        message: messages[parentAction],
      })
    }

    if (action === 'quote') {
      const input = sanitizeQuoteInput(body)
      if (input.error) return response.status(400).json({ ok: false, error: input.error })
      const quote = computeH2CQuote(input)
      return response.status(200).json({ ok: true, quote })
    }

    return response.status(400).json({ ok: false, error: 'Unknown H2C action.' })
  } catch (error) {
    console.error('H2C API error:', error?.message || error)
    return response.status(500).json({ ok: false, error: 'H2C request could not be processed.' })
  }
}

export const __test__ = {
  sanitizeMobile,
  isValidMobile,
  createParentToken,
  verifyParentToken,
}
