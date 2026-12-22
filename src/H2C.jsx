import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BadgeIndianRupee, Bike, CalendarClock, CalendarDays, Check,
  CheckCircle2, ChefHat, ChevronRight, CircleAlert, CircleX, ClipboardCheck, Clock3, Copy,
  CreditCard, ExternalLink, GraduationCap, HandCoins, Home, Info, KeyRound, Link2, ListChecks,
  LockKeyhole, MapPin, Navigation, PackageCheck, Pencil, Phone, Receipt, RefreshCw, Repeat,
  School, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Star, Timer, UserCheck, Users, Wallet, Zap,
} from 'lucide-react'
import {
  H2C_PAYMENT_METHODS, H2C_PREP_OPTIONS, H2C_PRICING, H2C_STAGES, H2C_WEEKDAYS,
  addDays, buildParentMeta,
  calculateFees, canSwitchToExpress, computeH2CQuote, createBookingId,
  createH2CBookingRecord, findPoolMatches, formatCountdown,
  formatDateLabel, formatDateTimeShort, formatDuration, formatRupees, formatTime12,
  formatTimeFromDate, getBookingStatusLabel, getPoolParticipantCount, getPoolStatus,
  getRestaurantMealBaseline, getScheduledDatesForBooking, getStatusTone, getUpcomingRecurringDates,
  isActiveBooking, isPoolBlocking,
  isPoolMatched, isValidCoordinate, isValidMobile, isValidTime, joinPoolWithParticipant,
  markBookingCancelled, maskMobile, parseTimeToMinutes, sanitizeMobile,
  switchBookingToExpress, toDateInputValue, verifyBookingOtp,
} from './h2cLogic.js'

import './h2c.css'

export function LunchboxIcon({ size = 20, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.5 6.5V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5" />
      <rect x="3.5" y="6.5" width="17" height="5.2" rx="1.8" />
      <path d="M5 11.7v5.8a2.5 2.5 0 0 0 2.5 2.5h9a2.5 2.5 0 0 0 2.5-2.5v-5.8" />
      <path d="M10.2 15.2h3.6" />
    </svg>
  )
}

const OPTION_LABELS = {
  express: 'Express Delivery',
  scheduled: 'Scheduled Delivery',
  pooled: 'Smart Pooled Delivery',
}

const STEP_META = [
  { number: 1, title: 'Pickup', caption: 'Home & sender', icon: Home },
  { number: 2, title: 'College', caption: 'Student & drop', icon: School },
  { number: 3, title: 'Delivery', caption: 'Choose a plan', icon: Bike },
  { number: 4, title: 'Review & Pay', caption: 'Confirm booking', icon: Receipt },
]

const GATE_SUGGESTIONS = ['Main Gate', 'Library Gate', 'Hostel Gate', 'Block A Reception', 'Campus Security Desk']
const INSTRUCTION_SUGGESTIONS = [
  'Lunchbox is sealed and labelled with my name.',
  'Please keep the lunchbox upright in the thermal bag.',
  'Call the sender when you reach the gate.',
]

function AddressLine({ line, main, detail }) {
  return [line, main, detail].filter(Boolean).join(', ')
}

function FieldError({ children }) {
  if (!children) return null
  return <small className="h2c-field-error" role="alert"><CircleAlert size={13} /> {children}</small>
}

function StepField({ label, required, error, hint, children, className = '' }) {
  return (
    <label className={`h2c-field ${error ? 'has-error' : ''} ${className}`}>
      <span className="h2c-field-label">{label}{required && <b aria-hidden="true"> *</b>}</span>
      {children}
      {hint && !error && <small className="h2c-field-hint">{hint}</small>}
      <FieldError>{error}</FieldError>
    </label>
  )
}

function LocationButton({ label, line, main, detail, coords, error, onPick, icon }) {
  const picked = Boolean(main && isValidCoordinate(coords?.lat, coords?.lng))
  return (
    <div className={`h2c-location-pick ${error ? 'has-error' : ''}`}>
      <button type="button" className="h2c-location-button" onClick={onPick}>
        <span className="h2c-location-icon">{icon || <MapPin size={19} />}</span>
        <span className="h2c-location-copy">
          <b>{picked ? main : label}</b>
          <small>{picked ? [line, detail].filter(Boolean).join(', ') || 'Location pinned' : 'Search an area or tap on the map'}</small>
        </span>
        <span className="h2c-location-action">Choose on map <ChevronRight size={15} /></span>
      </button>
      {picked && line && <small className="h2c-field-hint">Area: {main}{detail ? ` · ${detail}` : ''}</small>}
      <FieldError>{error}</FieldError>
    </div>
  )
}

function StatusPill({ booking, now = new Date(), className = '' }) {
  const tone = getStatusTone(booking, now)
  return <span className={`h2c-status-pill tone-${tone} ${className}`}>{getBookingStatusLabel(booking, now)}</span>
}

/* ------------------------------------------------------------------ */
/* Home page promo banner                                             */
/* ------------------------------------------------------------------ */

function H2CBannerArt() {
  return (
    <svg className="h2c-banner-svg h2c-sim-svg" viewBox="0 0 540 250" role="img" aria-label="Animated simulation showing a delivery partner carrying a sealed lunchbox on a scooter from home to college along a road">
      <defs>
        <linearGradient id="h2cBlob" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe7cf" />
          <stop offset="100%" stopColor="#fff5e9" />
        </linearGradient>
        <linearGradient id="h2cRoof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff9a3d" />
          <stop offset="100%" stopColor="#fc8019" />
        </linearGradient>
        <linearGradient id="h2cCollege" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffcf7" />
          <stop offset="100%" stopColor="#ffeedc" />
        </linearGradient>
        <linearGradient id="h2cRoad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2d5ba" />
          <stop offset="100%" stopColor="#e6c09e" />
        </linearGradient>
        <linearGradient id="h2cGrass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d8f0c8" />
          <stop offset="100%" stopColor="#c5e6b0" />
        </linearGradient>
        <clipPath id="h2cSkyClip">
          <ellipse cx="270" cy="138" rx="254" ry="112" />
        </clipPath>
      </defs>

      {/* Soft sky backdrop */}
      <ellipse cx="270" cy="138" rx="254" ry="112" fill="url(#h2cBlob)" />
      <circle cx="468" cy="48" r="18" fill="#ffd8b0" opacity=".9" />
      <circle cx="468" cy="48" r="25" fill="#ffd8b0" opacity=".28" />

      {/* Gently drifting clouds */}
      <g clipPath="url(#h2cSkyClip)" fill="#ffffff" opacity=".82">
        <g className="h2c-sim-cloud cloud-a">
          <ellipse cx="148" cy="64" rx="24" ry="8" />
          <ellipse cx="164" cy="58" rx="14" ry="7" />
        </g>
        <g className="h2c-sim-cloud cloud-b">
          <ellipse cx="332" cy="52" rx="22" ry="7" />
          <ellipse cx="348" cy="47" rx="12" ry="6" />
        </g>
      </g>

      {/* Soft distant hills */}
      <path d="M22 198 Q135 162 245 198 T518 198 L518 206 L22 206 Z" fill="#f7e2cc" opacity=".55" />

      {/* Ground lawn & paved street */}
      <ellipse cx="136" cy="204" rx="52" ry="8" fill="url(#h2cGrass)" />
      <ellipse cx="394" cy="204" rx="58" ry="8" fill="url(#h2cGrass)" />
      <rect x="26" y="198" width="488" height="16" rx="8" fill="url(#h2cRoad)" />
      {/* Subtle lane markings */}
      <line x1="126" y1="206" x2="404" y2="206" stroke="#fff7ef" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="10 10" className="h2c-sim-lane" />
      {/* Live progress bar along the road */}
      <line x1="126" y1="206" x2="400" y2="206" stroke="#fc8019" strokeWidth="4" strokeLinecap="round" strokeDasharray="274" strokeDashoffset="274" className="h2c-sim-progress" />

      {/* Start & destination pins */}
      <circle cx="126" cy="206" r="5" fill="#fc8019" stroke="#ffffff" strokeWidth="2" />
      <circle cx="400" cy="206" r="5" fill="#60b246" stroke="#ffffff" strokeWidth="2" />

      {/* House (grounded) */}
      <g className="h2c-sim-house">
        {/* Trees behind house */}
        <circle cx="30" cy="182" r="12" fill="#b7de9f" />
        <rect x="28.5" y="188" width="3" height="12" rx="1.5" fill="#c79a72" />
        <rect x="38" y="142" width="76" height="58" rx="5" fill="#ffffff" stroke="#efc29b" strokeWidth="2.5" />
        <path d="M28 146 L76 102 L124 146 Z" fill="url(#h2cRoof)" />
        <rect x="94" y="106" width="11" height="24" rx="2" fill="#e0690f" />
        {/* Warm chimney steam */}
        <circle cx="99.5" cy="98" r="3.5" fill="#ffffff" opacity=".7" className="h2c-sim-smoke smoke-1" />
        <circle cx="104" cy="90" r="4.5" fill="#ffffff" opacity=".55" className="h2c-sim-smoke smoke-2" />
        <rect x="65" y="164" width="22" height="36" rx="3" fill="#ffd3ab" />
        <circle cx="82" cy="183" r="2.2" fill="#c95f10" />
        <rect x="44" y="158" width="15" height="15" rx="3" fill="#ffe9d2" stroke="#f0b27f" strokeWidth="2" />
        <path d="M51.5 158v15M44 165.5h15" stroke="#f0b27f" strokeWidth="1.8" />
        <rect x="93" y="158" width="15" height="15" rx="3" fill="#ffe9d2" stroke="#f0b27f" strokeWidth="2" />
        <path d="M100.5 158v15M93 165.5h15" stroke="#f0b27f" strokeWidth="1.8" />
        <rect x="34" y="196" width="84" height="5" rx="2.5" fill="#e8bf9a" />
      </g>

      {/* College (grounded) */}
      <g className="h2c-sim-college">
        <rect x="404" y="114" width="106" height="86" rx="6" fill="url(#h2cCollege)" stroke="#efc19a" strokeWidth="2.5" />
        <path d="M394 118 L457 82 L520 118 Z" fill="#60b246" />
        <path d="M394 118 L457 82 L520 118 Z" fill="none" stroke="#4a9a35" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="418" y="130" width="16" height="38" rx="2.5" fill="#ffd3ab" stroke="#f0b27f" strokeWidth="2" />
        <rect x="449" y="130" width="16" height="38" rx="2.5" fill="#ffd3ab" stroke="#f0b27f" strokeWidth="2" />
        <rect x="480" y="130" width="16" height="38" rx="2.5" fill="#ffd3ab" stroke="#f0b27f" strokeWidth="2" />
        <circle cx="457" cy="103" r="9.5" fill="#ffffff" stroke="#4a9a35" strokeWidth="2.2" />
        <path d="M457 98v5l3.5 2.5" stroke="#4a9a35" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <rect x="445" y="176" width="24" height="24" rx="3" fill="#fc8019" />
        <path d="M457 200v-24" stroke="#ffffff" strokeWidth="2" />
        <path d="M510 82v-26" stroke="#c95f10" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M510 56h20l-5.5 6.5 5.5 6.5h-20z" fill="#fc8019" className="h2c-sim-flag" />
        <rect x="396" y="196" width="122" height="5" rx="2.5" fill="#e2b994" />
        <g fill="#b7de9f">
          <circle cx="394" cy="188" r="10" />
          <circle cx="518" cy="189" r="9" />
        </g>
        {/* Arrival checkmark pulse at college gate */}
        <g className="h2c-sim-delivered" transform="translate(400 162)">
          <circle cx="0" cy="0" r="13" fill="#60b246" stroke="#ffffff" strokeWidth="2.5" />
          <path d="M-5 0.5 L-1.5 4 L5.5 -4" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      {/* Delivery partner on scooter riding smoothly left → right */}
      <g className="h2c-sim-rider-track">
        <g className="h2c-sim-rider-bob" transform="translate(94 128)">
          {/* Grounded shadow */}
          <ellipse cx="32" cy="76" rx="28" ry="4.5" fill="#c99b72" opacity=".45" />
          {/* Speed puffs behind scooter */}
          <g fill="#ffffff" opacity=".8" className="h2c-sim-puffs">
            <circle cx="-4" cy="64" r="4" />
            <circle cx="-13" cy="60" r="3" />
          </g>
          {/* Back wheel */}
          <g transform="translate(14 63)">
            <circle cx="0" cy="0" r="11" fill="#3d4152" />
            <circle cx="0" cy="0" r="4.5" fill="#f4f5f7" />
            <g className="h2c-sim-wheel">
              <line x1="-7" y1="0" x2="7" y2="0" stroke="#9aa0b4" strokeWidth="1.5" />
              <line x1="0" y1="-7" x2="0" y2="7" stroke="#9aa0b4" strokeWidth="1.5" />
            </g>
          </g>
          {/* Front wheel */}
          <g transform="translate(52 63)">
            <circle cx="0" cy="0" r="11" fill="#3d4152" />
            <circle cx="0" cy="0" r="4.5" fill="#f4f5f7" />
            <g className="h2c-sim-wheel">
              <line x1="-7" y1="0" x2="7" y2="0" stroke="#9aa0b4" strokeWidth="1.5" />
              <line x1="0" y1="-7" x2="0" y2="7" stroke="#9aa0b4" strokeWidth="1.5" />
            </g>
          </g>
          {/* Scooter frame */}
          <path d="M14 63 L26 44 L47 44 L56 58 L52 63" fill="none" stroke="#fc8019" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M47 44 L51 22 L58 22" fill="none" stroke="#3d4152" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="24" y="38" width="25" height="7" rx="3.5" fill="#c95f10" />
          {/* Headlight beam */}
          <polygon points="59,25 74,21 74,31" fill="#ffe29c" opacity=".5" />
          {/* Rider */}
          <path d="M35 39 L33 19" stroke="#3d4152" strokeWidth="8.5" strokeLinecap="round" />
          <circle cx="34" cy="9" r="9.5" fill="#ffd3ab" />
          <path d="M24.5 8 A9.5 9.5 0 0 1 43.5 8 L43.5 11 L24.5 11 Z" fill="#fc8019" />
          <path d="M43 10 L48 13" stroke="#3d4152" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M38 24 L56 22" stroke="#3d4152" strokeWidth="4.2" strokeLinecap="round" />
          {/* Sealed green lunchbox bag */}
          <rect x="4" y="18" width="21" height="22" rx="5" fill="#60b246" stroke="#ffffff" strokeWidth="2.2" />
          <path d="M10.5 24.5h8M10.5 29.5h8M10.5 34.5h8" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10 18v-2.5a4.5 4.5 0 0 1 9 0V18" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </g>

      {/* Clean non-overlapping sky badges */}
      <g className="h2c-art-badge badge-one">
        <rect x="116" y="26" width="84" height="28" rx="14" fill="#ffffff" stroke="#ffd9b6" strokeWidth="1.5" />
        <circle cx="132" cy="40" r="7.5" fill="#e9f7e1" />
        <path d="M128.5 40l2.4 2.4 4.2-4.6" fill="none" stroke="#3e8e32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="145" y="44" fontSize="11.5" fontWeight="800" fill="#3d4152">Sealed</text>
      </g>
      <g className="h2c-art-badge badge-two">
        <rect x="330" y="26" width="90" height="28" rx="14" fill="#ffffff" stroke="#ffd9b6" strokeWidth="1.5" />
        <circle cx="346" cy="40" r="7.5" fill="#fff3e7" />
        <path d="M346 36v4l2.8 2" fill="none" stroke="#fc8019" strokeWidth="2" strokeLinecap="round" />
        <text x="359" y="44" fontSize="11.5" fontWeight="800" fill="#3d4152">On time</text>
      </g>

      {/* Ground labels */}
      <text x="76" y="232" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#7c5d43">Home</text>
      <text x="263" y="232" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#b3733b" className="h2c-sim-status">Live lunchbox trip</text>
      <text x="457" y="232" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#3e8e32">College Gate</text>
    </svg>
  )
}

export function H2CBanner({ onBringLunch, onSchedule }) {
  return (
    <section className="h2c-home-wrap" aria-labelledby="h2c-banner-heading">
      <div className="h2c-home-banner">
        <div className="h2c-home-copy">
          <span className="h2c-home-label"><LunchboxIcon size={15} /> HOME 2 CAMPUS</span>
          <h2 id="h2c-banner-heading">Forgot your lunch at home?</h2>
          <p>Get your homemade lunch delivered to your college.</p>
          <div className="h2c-home-actions">
            <button type="button" className="h2c-btn h2c-btn-primary" onClick={onBringLunch}>
              <LunchboxIcon size={18} /> Bring My Lunch <ArrowRight size={17} />
            </button>
            <button type="button" className="h2c-btn h2c-btn-ghost" onClick={onSchedule}>
              <CalendarClock size={17} /> Schedule Delivery
            </button>
          </div>
          <div className="h2c-home-perks">
            <span><ShieldCheck size={15} /> Sealed lunchbox care</span>
            <span><Timer size={15} /> Arrives before lunch break</span>
            <span><Users size={15} /> Smart pooling saves more</span>
          </div>
        </div>
        <div className="h2c-home-art">
          <H2CBannerArt />
        </div>
      </div>
    </section>
  )
}

function toCoord(value) {
  if (value === null || value === undefined || value === '') return null
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function buildDraftFromBooking(booking) {
  const p = booking?.pickup || {}
  const c = booking?.college || {}
  const lunchBreak = isValidTime(c.lunchBreak) ? c.lunchBreak : '13:30'
  const preferredDeliveryTime = isValidTime(c.preferredDeliveryTime) ? c.preferredDeliveryTime : '12:30'
  return {
    pickup: {
      line: p.line || '',
      main: p.main || '',
      detail: p.detail || '',
      lat: toCoord(p.lat),
      lng: toCoord(p.lng),
      senderName: p.senderName || '',
      mobile: sanitizeMobile(p.mobile || ''),
      prepStatus: ['ready', 'preparing', 'almost'].includes(p.prepStatus) ? p.prepStatus : 'ready',
      instructions: p.instructions || '',
    },
    college: {
      name: c.name || '',
      line: c.line || '',
      main: c.main || '',
      detail: c.detail || '',
      lat: toCoord(c.lat),
      lng: toCoord(c.lng),
      studentName: c.studentName || '',
      mobile: sanitizeMobile(c.mobile || ''),
      gate: c.gate || '',
      lunchBreak,
      preferredDeliveryTime,
    },
    scheduledDate: toDateInputValue(addDays(new Date(), 1)),
    scheduledTime: preferredDeliveryTime,
    recurringDays: [],
    saveHome: true,
    saveCollege: true,
  }
}

function buildInitialDraft({ bookings, initialRebookId, profile, savedAddress, location }) {
  const rebook = (bookings || []).find(booking => booking.id === initialRebookId)
  if (rebook) return buildDraftFromBooking(rebook)
  const prof = profile || {}
  const ph = prof.home || {}
  const pc = prof.college || {}
  const saved = savedAddress || {}
  const pickupMain = ph.main || saved.main || ''
  const useAppLocation = Boolean(pickupMain && location?.main === pickupMain)
  const pickup = {
    line: ph.line || saved.line || '',
    main: pickupMain,
    detail: ph.detail || saved.detail || '',
    lat: toCoord(ph.lat) ?? toCoord(saved.lat) ?? (useAppLocation ? toCoord(location.lat) : null),
    lng: toCoord(ph.lng) ?? toCoord(saved.lng) ?? (useAppLocation ? toCoord(location.lng) : null),
    senderName: ph.senderName || '',
    mobile: sanitizeMobile(ph.mobile || ''),
    prepStatus: 'ready',
    instructions: ph.instructions || '',
  }
  const college = {
    name: pc.name || '',
    line: pc.line || '',
    main: pc.main || '',
    detail: pc.detail || '',
    lat: toCoord(pc.lat),
    lng: toCoord(pc.lng),
    studentName: pc.studentName || '',
    mobile: sanitizeMobile(pc.mobile || ''),
    gate: pc.gate || '',
    lunchBreak: isValidTime(pc.lunchBreak) ? pc.lunchBreak : '13:30',
    preferredDeliveryTime: isValidTime(pc.preferredDeliveryTime) ? pc.preferredDeliveryTime : '12:30',
  }
  return {
    pickup,
    college,
    scheduledDate: toDateInputValue(addDays(new Date(), 1)),
    scheduledTime: college.preferredDeliveryTime,
    recurringDays: [],
    saveHome: true,
    saveCollege: true,
  }
}

function H2CBookingList({ bookings, now, onTrack, onBookAgain, title = 'Your H2C lunchbox bookings' }) {
  const sorted = [...(bookings || [])].sort((a, b) => {
    const aActive = isActiveBooking(a) ? 0 : 1
    const bActive = isActiveBooking(b) ? 0 : 1
    if (aActive !== bActive) return aActive - bActive
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
  return (
    <section className="h2c-bookings-section" aria-label="H2C booking list">
      <div className="h2c-section-head">
        <div><small>MY DELIVERIES</small><h2>{title}</h2></div>
        <span>{bookings.length} total</span>
      </div>
      {sorted.length === 0 ? (
        <div className="h2c-empty-card">
          <span className="h2c-empty-icon"><LunchboxIcon size={28} /></span>
          <div><b>No lunchbox deliveries yet</b><p>Complete the steps above to schedule your first H2C lunchbox delivery.</p></div>
        </div>
      ) : (
        <div className="h2c-booking-cards">
          {sorted.slice(0, 12).map(booking => {
            const active = isActiveBooking(booking)
            const delivered = !booking.cancelled && Number(booking.stage) >= 9
            const progress = booking.cancelled ? 0 : Math.min(100, Math.round((Number(booking.stage) / 9) * 100))
            return (
              <article className={`h2c-booking-card ${booking.cancelled ? 'is-cancelled' : delivered ? 'is-delivered' : 'is-active'}`} key={booking.id}>
                <div className="h2c-booking-card-top">
                  <span className="h2c-booking-id"><LunchboxIcon size={15} /> {booking.id}</span>
                  <StatusPill booking={booking} now={now} />
                </div>
                <div className="h2c-booking-route">
                  <b>{booking.pickup.main || 'Home'}</b>
                  <ArrowRight size={14} />
                  <b>{booking.college.name || 'College'}</b>
                </div>
                <div className="h2c-booking-meta">
                  <span>{OPTION_LABELS[booking.delivery.option] || 'Delivery'}</span>
                  <span>{formatRupees(booking.delivery.total)}{booking.delivery.option === 'pooled' && booking.delivery.poolSize > 1 ? ` · ${booking.delivery.poolSize} students` : ''}</span>
                  <span>{formatDateTimeShort(booking.createdAt)}</span>
                </div>
                {active && (
                  <div className="h2c-booking-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
                )}
                <div className="h2c-booking-actions">
                  <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={() => onTrack(booking.id)}>
                    {active ? 'Track delivery' : 'View details'} <ChevronRight size={15} />
                  </button>
                  <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => onBookAgain(booking)}>
                    <Repeat size={14} /> Book Again
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function H2CPage({
  LocationModal,
  profile,
  onSaveProfile,
  bookings,
  onCommitBooking,
  onReplaceBooking,
  onBudgetEntry,
  savedAddress,
  location,
  menuItems,
  budgetMetrics,
  initialMode = '',
  initialBookingId = '',
  initialRebookId = '',
  onExit,
}) {
  const [rebookSource] = useState(() => (bookings || []).find(booking => booking.id === initialRebookId) || null)
  const [draft, setDraft] = useState(() => buildInitialDraft({ bookings, initialRebookId, profile, savedAddress, location }))
  const [step, setStep] = useState(() => {
    if (rebookSource) return 3
    if (initialMode === 'college') return 2
    return 1
  })
  const [deliveryOption, setDeliveryOption] = useState(() => {
    if (initialMode === 'scheduled') return 'scheduled'
    const previousOption = rebookSource?.delivery?.option
    return ['express', 'scheduled', 'pooled'].includes(previousOption) ? previousOption : 'express'
  })
  const [view, setView] = useState(() => (initialBookingId && (bookings || []).some(booking => booking.id === initialBookingId) ? initialBookingId : 'wizard'))
  const [justBookedId, setJustBookedId] = useState('')
  const [errors, setErrors] = useState({})
  const [stepNotice, setStepNotice] = useState('')
  const [picker, setPicker] = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('UPI')
  const [processing, setProcessing] = useState(false)
  const [payError, setPayError] = useState('')
  const [now, setNow] = useState(() => new Date())
  const bookingsRef = useRef(bookings)
  bookingsRef.current = bookings
  const wizardTopRef = useRef(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const editDraft = (updater) => {
    setDraft(previous => updater(previous))
    setErrors({})
    setStepNotice('')
  }

  const scrollToWizardTop = () => {
    wizardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const goToStep = (nextStep, { preserveErrors = false } = {}) => {
    setStep(nextStep)
    if (!preserveErrors) setErrors({})
    setStepNotice('')
    window.setTimeout(scrollToWizardTop, 30)
  }

  const handleStepperClick = (targetStep) => {
    if (processing || targetStep === step) return
    if (targetStep < step) {
      goToStep(targetStep)
      return
    }
    if (targetStep >= 2 && !validateStep1()) {
      goToStep(1, { preserveErrors: true })
      return
    }
    if (targetStep >= 3 && !validateStep2()) {
      goToStep(2, { preserveErrors: true })
      return
    }
    if (targetStep === 4 && (!routeReady || !quote.feasibility.feasible)) {
      setStep(3)
      setStepNotice(!routeReady
        ? 'Add both pickup and college locations before continuing.'
        : (quote.feasibility.reason || 'Choose a feasible delivery option before continuing.'))
      return
    }
    goToStep(targetStep)
  }

  const restaurantBaseline = useMemo(
    () => getRestaurantMealBaseline(menuItems, H2C_PRICING.restaurantDeliveryFee),
    [menuItems]
  )

  const hasPickupCoords = Boolean(draft.pickup.main) && isValidCoordinate(draft.pickup.lat, draft.pickup.lng)
  const hasCollegeCoords = Boolean(draft.college.main) && isValidCoordinate(draft.college.lat, draft.college.lng)
  const routeReady = hasPickupCoords && hasCollegeCoords

  const computeQuoteFor = option => computeH2CQuote({
    pickup: draft.pickup,
    college: draft.college,
    option,
    scheduledDate: draft.scheduledDate,
    scheduledTime: draft.scheduledTime,
    poolSize: 1,
    recurringDays: option === 'scheduled' ? draft.recurringDays : [],
    now,
  })
  const quote = computeQuoteFor(deliveryOption)
  const expressQuote = deliveryOption === 'express' ? quote : computeQuoteFor('express')
  const scheduledQuote = deliveryOption === 'scheduled' ? quote : computeQuoteFor('scheduled')
  const pooledQuote = deliveryOption === 'pooled' ? quote : computeQuoteFor('pooled')

  const lunchLabel = isValidTime(draft.college.lunchBreak) ? formatTime12(draft.college.lunchBreak) : '1:30 PM'
  const poolFeesIf2 = calculateFees(quote.route, 'pooled', 2)
  const poolFeesIf3 = calculateFees(quote.route, 'pooled', 3)
  const selectedFees = quote.fees
  const total = selectedFees.total
  const arrivalLabel = quote.feasibility?.arrivalAt ? formatTimeFromDate(quote.feasibility.arrivalAt) : ''
  const pickupLabel = quote.feasibility?.pickupAt ? formatTimeFromDate(quote.feasibility.pickupAt) : ''
  const recurringPreview = getUpcomingRecurringDates(draft.recurringDays, draft.scheduledDate || toDateInputValue(now), 6, draft.scheduledTime || '12:30')
  const minScheduledDate = toDateInputValue(now)
  const maxScheduledDate = toDateInputValue(addDays(now, H2C_PRICING.scheduledMaxDaysAhead))

  const openPoolCandidates = routeReady
    ? (bookings || [])
        .filter(booking => isActiveBooking(booking) && booking.delivery?.option === 'pooled' && booking.pool && ['open', 'matched'].includes(getPoolStatus(booking.pool, now)) && Number(booking.stage) <= 2)
        .map(booking => booking.pool)
        .filter(pool => getPoolParticipantCount(pool) < (pool.maxParticipants || H2C_PRICING.poolMaxParticipants))
    : []
  const joinMatch = openPoolCandidates.length
    ? findPoolMatches({ college: draft.college, pickup: draft.pickup, deliveryDate: toDateInputValue(now) }, openPoolCandidates, now)[0] || null
    : null
  const joinMatchSize = joinMatch ? getPoolParticipantCount(joinMatch) + 1 : 0
  const joinMatchFee = joinMatch ? calculateFees(quote.route, 'pooled', joinMatchSize).total : 0

  const updatePickup = patch => editDraft(previous => ({ ...previous, pickup: { ...previous.pickup, ...patch } }))
  const updateCollege = patch => editDraft(previous => ({ ...previous, college: { ...previous.college, ...patch } }))

  const openPicker = target => {
    const point = target === 'pickup' ? draft.pickup : draft.college
    const picked = isValidCoordinate(point.lat, point.lng) && point.main
    setPicker({
      target,
      location: {
        main: picked ? point.main : 'Choose location',
        detail: picked ? (point.detail || 'Pinned location') : 'Search or pin on the map',
        lat: picked ? Number(point.lat) : null,
        lng: picked ? Number(point.lng) : null,
      },
    })
  }

  const handleLocationSelect = selected => {
    if (!picker || !selected) return
    const patch = {
      main: String(selected.main || '').trim(),
      detail: String(selected.detail || '').trim(),
      lat: toCoord(selected.lat),
      lng: toCoord(selected.lng),
    }
    if (picker.target === 'pickup') updatePickup(patch)
    else updateCollege(patch)
    setPicker(null)
  }

  const applySavedHome = () => {
    if (!profile?.home) return
    updatePickup({
      line: profile.home.line || '',
      main: profile.home.main || '',
      detail: profile.home.detail || '',
      lat: toCoord(profile.home.lat),
      lng: toCoord(profile.home.lng),
      senderName: profile.home.senderName || '',
      mobile: sanitizeMobile(profile.home.mobile || ''),
      instructions: profile.home.instructions || '',
    })
  }

  const applySavedCollege = () => {
    if (!profile?.college) return
    updateCollege({
      name: profile.college.name || '',
      line: profile.college.line || '',
      main: profile.college.main || '',
      detail: profile.college.detail || '',
      lat: toCoord(profile.college.lat),
      lng: toCoord(profile.college.lng),
      studentName: profile.college.studentName || '',
      mobile: sanitizeMobile(profile.college.mobile || ''),
      gate: profile.college.gate || '',
      lunchBreak: profile.college.lunchBreak || '13:30',
      preferredDeliveryTime: profile.college.preferredDeliveryTime || '12:30',
    })
  }

  const validateStep1 = () => {
    const nextErrors = {}
    const p = draft.pickup
    if (String(p.line || '').trim().length < 3) nextErrors.line = 'Enter your house / flat number and street.'
    if (!hasPickupCoords || !String(p.main || '').trim()) nextErrors.location = 'Choose the pickup area from the map or list.'
    if (String(p.senderName || '').trim().length < 2) nextErrors.senderName = 'Enter the sender’s name.'
    if (!isValidMobile(p.mobile)) nextErrors.mobile = 'Enter a valid 10-digit Indian mobile number.'
    if (!H2C_PREP_OPTIONS.some(option => option.value === p.prepStatus)) nextErrors.prepStatus = 'Select the current food prep status.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const validateStep2 = () => {
    const nextErrors = {}
    const c = draft.college
    if (String(c.name || '').trim().length < 3) nextErrors.collegeName = 'Enter your college name.'
    if (String(c.line || '').trim().length < 3) nextErrors.collegeLine = 'Enter the college address / campus road.'
    if (!hasCollegeCoords || !String(c.main || '').trim()) nextErrors.collegeLocation = 'Choose the college area from the map or list.'
    if (String(c.studentName || '').trim().length < 2) nextErrors.studentName = 'Enter the student’s name.'
    if (!isValidMobile(c.mobile)) nextErrors.collegeMobile = 'Enter a valid 10-digit student mobile number.'
    if (String(c.gate || '').trim().length < 2) nextErrors.gate = 'Enter the gate or collection point.'
    if (!isValidTime(c.lunchBreak)) nextErrors.lunchBreak = 'Choose a valid lunch break time.'
    if (!isValidTime(c.preferredDeliveryTime)) {
      nextErrors.preferredDeliveryTime = 'Choose a valid preferred delivery time.'
    } else if (isValidTime(c.lunchBreak) && parseTimeToMinutes(c.preferredDeliveryTime) > parseTimeToMinutes(c.lunchBreak)) {
      nextErrors.preferredDeliveryTime = `Preferred delivery time must be at or before your ${lunchLabel} lunch break.`
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const goNext = () => {
    setStepNotice('')
    if (step === 1) {
      if (validateStep1()) goToStep(2)
      return
    }
    if (step === 2) {
      if (validateStep2()) goToStep(3)
      return
    }
    if (step === 3) {
      if (!routeReady) {
        setStepNotice('Add both pickup and college locations before continuing.')
        return
      }
      if (!quote.feasibility.feasible) {
        setStepNotice(quote.feasibility.reason || 'This delivery option cannot arrive before your lunch break. Choose another option.')
        return
      }
      goToStep(4)
    }
  }

  const goBack = () => {
    if (processing) return
    setPayError('')
    setStepNotice('')
    setErrors({})
    if (step > 1) goToStep(step - 1)
  }

  const selectOption = option => {
    setDeliveryOption(option)
    setStepNotice('')
    if (option === 'scheduled') {
      setDraft(previous => ({
        ...previous,
        scheduledDate: previous.scheduledDate || toDateInputValue(addDays(new Date(), 1)),
        scheduledTime: previous.scheduledTime || previous.college.preferredDeliveryTime || '12:30',
      }))
    }
  }

  const toggleRecurringDay = day => {
    editDraft(previous => {
      const has = previous.recurringDays.includes(day)
      const nextDays = has ? previous.recurringDays.filter(item => item !== day) : [...previous.recurringDays, day]
      const order = H2C_WEEKDAYS.map(item => item.value)
      nextDays.sort((a, b) => order.indexOf(a) - order.indexOf(b))
      return { ...previous, recurringDays: nextDays }
    })
  }

  const resetWizardFromBooking = booking => {
    const nextDraft = buildDraftFromBooking(booking)
    setDraft(nextDraft)
    const previousOption = booking?.delivery?.option
    setDeliveryOption(['express', 'scheduled', 'pooled'].includes(previousOption) ? previousOption : 'express')
    setErrors({})
    setStepNotice('')
    setPayError('')
    setJustBookedId('')
    setView('wizard')
    setStep(3)
    window.setTimeout(scrollToWizardTop, 30)
  }

  const handleConfirm = () => {
    if (processing) return
    setPayError('')
    if (!validateStep1()) {
      goToStep(1, { preserveErrors: true })
      return
    }
    if (!validateStep2()) {
      goToStep(2, { preserveErrors: true })
      return
    }
    const freshNow = new Date()
    const freshQuote = computeH2CQuote({
      pickup: draft.pickup,
      college: draft.college,
      option: deliveryOption,
      scheduledDate: draft.scheduledDate,
      scheduledTime: draft.scheduledTime,
      poolSize: 1,
      recurringDays: deliveryOption === 'scheduled' ? draft.recurringDays : [],
      now: freshNow,
    })
    if (!freshQuote.feasibility.feasible) {
      setStepNotice(freshQuote.feasibility.reason || 'This delivery option is no longer feasible. Choose another option.')
      setStep(3)
      return
    }

    setProcessing(true)
    window.setTimeout(async () => {
      try {
        const commitNow = new Date()
        const latestBookings = bookingsRef.current || []
        const bookingId = createBookingId(commitNow)
        let payableQuote = freshQuote
        let joinPool = null
        if (freshQuote.option === 'pooled') {
          const openPools = latestBookings
            .filter(booking => isActiveBooking(booking) && booking.delivery?.option === 'pooled' && booking.pool && ['open', 'matched'].includes(getPoolStatus(booking.pool, commitNow)) && Number(booking.stage) <= 2)
            .map(booking => booking.pool)
            .filter(pool => getPoolParticipantCount(pool) < (pool.maxParticipants || H2C_PRICING.poolMaxParticipants))
          const match = openPools.length
            ? findPoolMatches({ college: draft.college, pickup: draft.pickup, deliveryDate: toDateInputValue(commitNow) }, openPools, commitNow)[0] || null
            : null
          if (match) {
            joinPool = match
            const nextSize = getPoolParticipantCount(match) + 1
            const joinedFees = calculateFees(freshQuote.route, 'pooled', nextSize)
            payableQuote = {
              ...freshQuote,
              fees: joinedFees,
              poolSavings: Math.max(0, freshQuote.expressFees.total - joinedFees.total),
            }
          }
        }

        let record = createH2CBookingRecord({
          id: bookingId,
          draft,
          quote: payableQuote,
          paymentMethod,
          restaurantBaseline,
          joinPool,
          now: commitNow,
        })

        // Update nearby pooled bookings that this new booking just joined.
        const ownerUpdates = []
        const ownerCredits = []
        if (joinPool) {
          const newcomer = record.pool?.participants?.[record.pool.participants.length - 1]
          if (newcomer) {
            latestBookings
              .filter(booking => booking.pool?.id === joinPool.id && !booking.cancelled && Number(booking.stage) <= 2)
              .forEach(owner => {
                const joined = joinPoolWithParticipant(owner, newcomer, commitNow)
                if (joined.booking !== owner) {
                  ownerUpdates.push(joined.booking)
                  if (joined.credit) ownerCredits.push(joined.credit)
                }
              })
          }
        }

        // Create a signed, expiring parent confirmation link on the server.
        try {
          const response = await fetch('/api/h2c', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ action: 'create-link', bookingId: record.id, meta: buildParentMeta(record) }),
          })
          const data = await response.json().catch(() => ({}))
          if (response.ok && data.ok && data.path) {
            record = {
              ...record,
              parent: {
                ...record.parent,
                link: data.path,
                token: data.token,
                expiresAt: data.expiresAt,
                sentAt: new Date().toISOString(),
                linkError: '',
              },
            }
          } else {
            record = { ...record, parent: { ...record.parent, linkError: data.error || 'Could not create the parent confirmation link.' } }
          }
        } catch {
          record = { ...record, parent: { ...record.parent, linkError: 'Could not create the parent confirmation link. Check your connection and resend from tracking.' } }
        }

        if (draft.saveHome) {
          onSaveProfile({
            home: {
              line: draft.pickup.line.trim(),
              main: draft.pickup.main,
              detail: draft.pickup.detail,
              lat: Number(draft.pickup.lat),
              lng: Number(draft.pickup.lng),
              senderName: draft.pickup.senderName.trim(),
              mobile: sanitizeMobile(draft.pickup.mobile),
              instructions: draft.pickup.instructions.trim(),
            },
          })
        }
        if (draft.saveCollege) {
          onSaveProfile({
            college: {
              name: draft.college.name.trim(),
              line: draft.college.line.trim(),
              main: draft.college.main,
              detail: draft.college.detail,
              lat: Number(draft.college.lat),
              lng: Number(draft.college.lng),
              studentName: draft.college.studentName.trim(),
              mobile: sanitizeMobile(draft.college.mobile),
              gate: draft.college.gate.trim(),
              lunchBreak: draft.college.lunchBreak,
              preferredDeliveryTime: draft.college.preferredDeliveryTime,
            },
          })
        }

        onCommitBooking(record, ownerUpdates, ownerCredits)
        setJustBookedId(record.id)
        setView(record.id)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } catch (error) {
        console.error('H2C booking failed:', error?.message || error)
        setPayError('The simulated payment could not be completed. Please try again.')
      } finally {
        setProcessing(false)
      }
    }, 900)
  }

  const activeBooking = view !== 'wizard' ? (bookings || []).find(booking => booking.id === view) || null : null

  if (activeBooking) {
    return (
      <>
        <H2CTrackingDashboard
          booking={activeBooking}
          now={now}
          justBooked={justBookedId === activeBooking.id}
          onBack={() => { setView('wizard'); setJustBookedId(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
          onBookAgain={() => resetWizardFromBooking(activeBooking)}
          onReplaceBooking={onReplaceBooking}
          onBudgetEntry={onBudgetEntry}
          profile={profile}
        />
        {picker?.target && LocationModal && (
          <LocationModal location={picker.location} onClose={() => setPicker(null)} onSelect={handleLocationSelect} />
        )}
      </>
    )
  }

  const profileHome = profile?.home
  const profileCollege = profile?.college
  const comparisonSavings = restaurantBaseline && routeReady
    ? Math.max(0, Number(restaurantBaseline.total) - Number(total))
    : 0
  const restaurantCheaper = restaurantBaseline && routeReady && Number(restaurantBaseline.total) < Number(total)
  const budgetRemaining = Number(budgetMetrics?.remaining)
  const budgetSafePerDay = Number(budgetMetrics?.safePerDay)
  const hasBudgetMetrics = Number.isFinite(budgetRemaining)
  const budgetAfterPayment = hasBudgetMetrics ? budgetRemaining - total : null
  const budgetShortfall = hasBudgetMetrics ? Math.max(0, total - budgetRemaining) : 0
  const selectedOptionFeasible = quote.feasibility.feasible
  const selectedOptionMessage = quote.feasibility.message || quote.feasibility.reason || ''
  const expressFeasible = expressQuote.feasibility.feasible
  const pooledFeasible = pooledQuote.feasibility.feasible
  const poolMatchedPreview = joinMatch
    ? `Nearby open pool found: join ${Math.max(1, joinMatchSize - 1)} student${joinMatchSize - 1 === 1 ? '' : 's'} and pay ${formatRupees(joinMatchFee)} per student.`
    : ''

  return (
    <div className="h2c-page">
      <div className="h2c-page-hero">
        <div className="h2c-page-hero-copy">
          <button type="button" className="h2c-back-link" onClick={onExit}><ArrowLeft size={16} /> Back to Swiggy</button>
          <span className="h2c-home-label"><LunchboxIcon size={15} /> HOME 2 CAMPUS</span>
          <h1>Bring your homemade lunch to campus</h1>
          <p>Book a careful, sealed lunchbox pickup from home to your college — express, scheduled or smart pooled with nearby students.</p>
          <div className="h2c-hero-chips">
            <span><ShieldCheck size={15} /> Parent-confirmed dispatch</span>
            <span><KeyRound size={15} /> OTP-protected handover</span>
            <span><HandCoins size={15} /> Transparent fees</span>
          </div>
        </div>
      </div>

      {profile?.home?.main && !routeReady && (
        <div className="h2c-saved-banner h2c-saved-banner-wide">
          <span><Sparkles size={16} /> Saved home{profile?.college?.name ? ' and college' : ''} found in your H2C profile. Apply them in the steps below to book faster.</span>
        </div>
      )}

      <ol className="h2c-stepper" aria-label="H2C booking steps">
        {STEP_META.map(item => {
          const Icon = item.icon
          const state = step === item.number ? 'current' : step > item.number ? 'done' : 'upcoming'
          return (
            <li key={item.number} className={`h2c-stepper-item ${state}`}>
              <button type="button" onClick={() => handleStepperClick(item.number)} disabled={processing} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="h2c-stepper-bubble">{step > item.number ? <Check size={17} /> : <Icon size={18} />}</span>
                <span className="h2c-stepper-copy"><small>STEP {item.number}</small><b>{item.title}</b><em>{item.caption}</em></span>
              </button>
            </li>
          )
        })}
      </ol>

      <div ref={wizardTopRef} className="h2c-wizard-grid">
        <div className="h2c-wizard-main">
          {step === 1 && (
            <section className="h2c-card h2c-step-card" aria-labelledby="h2c-step1-title">
              <div className="h2c-card-head">
                <span className="h2c-step-chip"><Home size={20} /></span>
                <div><small>STEP 1 OF 4 · PICKUP</small><h2 id="h2c-step1-title">Pickup from home</h2><p>Where should the delivery partner collect your sealed lunchbox?</p></div>
              </div>
              {profileHome?.main && (
                <div className="h2c-saved-banner">
                  <span><Sparkles size={16} /> Saved home: <b>{profileHome.line ? `${profileHome.line}, ` : ''}{profileHome.main}</b></span>
                  <button type="button" onClick={applySavedHome}>Use saved home</button>
                </div>
              )}
              <div className="h2c-form-grid">
                <StepField label="House / flat / street" required error={errors.line} className="span-2">
                  <input value={draft.pickup.line} onChange={event => updatePickup({ line: event.target.value })} placeholder="e.g. 12, 5th Cross, Green Residency" maxLength={120} autoComplete="off" />
                </StepField>
                <div className="span-2">
                  <span className="h2c-field-label">Pickup area <b aria-hidden="true">*</b></span>
                  <LocationButton label="Choose pickup area" line={draft.pickup.line} main={draft.pickup.main} detail={draft.pickup.detail} coords={draft.pickup} error={errors.location} onPick={() => openPicker('pickup')} icon={<Home size={18} />} />
                </div>
                <StepField label="Sender name (parent / guardian)" required error={errors.senderName}>
                  <input value={draft.pickup.senderName} onChange={event => updatePickup({ senderName: event.target.value })} placeholder="e.g. Sunita Sharma" maxLength={60} autoComplete="off" />
                </StepField>
                <StepField label="Sender mobile number" required error={errors.mobile} hint="Used only for pickup coordination. Masked everywhere outside this form.">
                  <div className="h2c-mobile-input"><span>+91</span><input value={draft.pickup.mobile} onChange={event => updatePickup({ mobile: sanitizeMobile(event.target.value) })} placeholder="10-digit mobile" inputMode="numeric" maxLength={10} autoComplete="off" /></div>
                </StepField>
                <div className="span-2 h2c-field">
                  <span className="h2c-field-label">Food prep status <b aria-hidden="true">*</b></span>
                  <div className="h2c-choice-row">
                    {H2C_PREP_OPTIONS.map(option => (
                      <button type="button" key={option.value} className={`h2c-choice ${draft.pickup.prepStatus === option.value ? 'selected' : ''}`} onClick={() => updatePickup({ prepStatus: option.value })} aria-pressed={draft.pickup.prepStatus === option.value}>
                        <b>{option.label}</b><small>{option.hint}</small>
                      </button>
                    ))}
                  </div>
                  <FieldError>{errors.prepStatus}</FieldError>
                </div>
                <StepField label="Pickup instructions (optional)" className="span-2" hint={`${draft.pickup.instructions.length}/240 · Never share door codes or sensitive info.`}>
                  <textarea rows={3} value={draft.pickup.instructions} maxLength={240} placeholder="e.g. Lunchbox is sealed and kept on the dining table. Please call when at the gate." onChange={event => updatePickup({ instructions: event.target.value })} />
                  <div className="h2c-suggestion-row">
                    {INSTRUCTION_SUGGESTIONS.map(suggestion => (
                      <button type="button" key={suggestion} onClick={() => updatePickup({ instructions: suggestion })}>{suggestion}</button>
                    ))}
                  </div>
                </StepField>
                <label className="h2c-check span-2">
                  <input type="checkbox" checked={draft.saveHome} onChange={event => editDraft(previous => ({ ...previous, saveHome: event.target.checked }))} />
                  <span><b>Save home address</b><small>Remember pickup details in your H2C profile for faster rebooking.</small></span>
                </label>
              </div>
              <div className="h2c-step-actions">
                <button type="button" className="h2c-btn h2c-btn-ghost" onClick={onExit}>Cancel</button>
                <button type="button" className="h2c-btn h2c-btn-primary" onClick={goNext}>Continue to College <ArrowRight size={17} /></button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="h2c-card h2c-step-card" aria-labelledby="h2c-step2-title">
              <div className="h2c-card-head">
                <span className="h2c-step-chip"><School size={20} /></span>
                <div><small>STEP 2 OF 4 · COLLEGE</small><h2 id="h2c-step2-title">Deliver to college</h2><p>Tell us where and when to hand over the lunchbox on campus.</p></div>
              </div>
              {profileCollege?.name && (
                <div className="h2c-saved-banner">
                  <span><Sparkles size={16} /> Saved college: <b>{profileCollege.name}</b></span>
                  <button type="button" onClick={applySavedCollege}>Use saved college</button>
                </div>
              )}
              <div className="h2c-form-grid">
                <StepField label="College name" required error={errors.collegeName} className="span-2">
                  <input value={draft.college.name} onChange={event => updateCollege({ name: event.target.value })} placeholder="e.g. Christ University" maxLength={120} autoComplete="off" />
                </StepField>
                <StepField label="College address / campus road" required error={errors.collegeLine} className="span-2">
                  <input value={draft.college.line} onChange={event => updateCollege({ line: event.target.value })} placeholder="e.g. Hosur Road, Dairy Circle" maxLength={120} autoComplete="off" />
                </StepField>
                <div className="span-2">
                  <span className="h2c-field-label">College area <b aria-hidden="true">*</b></span>
                  <LocationButton label="Choose college area" line={draft.college.line} main={draft.college.main} detail={draft.college.detail} coords={draft.college} error={errors.collegeLocation} onPick={() => openPicker('college')} icon={<School size={18} />} />
                </div>
                <StepField label="Student name" required error={errors.studentName}>
                  <input value={draft.college.studentName} onChange={event => updateCollege({ studentName: event.target.value })} placeholder="e.g. Riya Sharma" maxLength={60} autoComplete="off" />
                </StepField>
                <StepField label="Student mobile number" required error={errors.collegeMobile} hint="Used for delivery updates and OTP handover only.">
                  <div className="h2c-mobile-input"><span>+91</span><input value={draft.college.mobile} onChange={event => updateCollege({ mobile: sanitizeMobile(event.target.value) })} placeholder="10-digit mobile" inputMode="numeric" maxLength={10} autoComplete="off" /></div>
                </StepField>
                <StepField label="Gate / collection point" required error={errors.gate} className="span-2" hint="Pick a suggestion or type the exact spot on campus.">
                  <input value={draft.college.gate} onChange={event => updateCollege({ gate: event.target.value })} placeholder="e.g. Main Gate" maxLength={100} autoComplete="off" />
                  <div className="h2c-suggestion-row">
                    {GATE_SUGGESTIONS.map(gate => (
                      <button type="button" key={gate} className={draft.college.gate === gate ? 'selected' : ''} onClick={() => updateCollege({ gate })}>{gate}</button>
                    ))}
                  </div>
                </StepField>
                <StepField label="Lunch break time" required error={errors.lunchBreak}>
                  <input type="time" value={draft.college.lunchBreak} onChange={event => updateCollege({ lunchBreak: event.target.value })} />
                </StepField>
                <StepField label="Preferred delivery time" required error={errors.preferredDeliveryTime} hint={`Delivery must reach at or before your ${lunchLabel} lunch break.`}>
                  <input type="time" value={draft.college.preferredDeliveryTime} onChange={event => updateCollege({ preferredDeliveryTime: event.target.value })} />
                </StepField>
                <label className="h2c-check span-2">
                  <input type="checkbox" checked={draft.saveCollege} onChange={event => editDraft(previous => ({ ...previous, saveCollege: event.target.checked }))} />
                  <span><b>Save college details</b><small>Stored only in this browser profile and used to prefill your next H2C booking.</small></span>
                </label>
              </div>
              <div className="h2c-step-actions">
                <button type="button" className="h2c-btn h2c-btn-ghost" onClick={goBack}><ArrowLeft size={16} /> Back</button>
                <button type="button" className="h2c-btn h2c-btn-primary" onClick={goNext}>Choose Delivery Option <ArrowRight size={17} /></button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="h2c-card h2c-step-card" aria-labelledby="h2c-step3-title">
              <div className="h2c-card-head">
                <span className="h2c-step-chip"><Bike size={20} /></span>
                <div><small>STEP 3 OF 4 · DELIVERY OPTIONS</small><h2 id="h2c-step3-title">How should your lunchbox travel?</h2><p>Every option is checked against your route and {lunchLabel} lunch break.</p></div>
              </div>

              <div className="h2c-option-grid" role="radiogroup" aria-label="Delivery options">
                <button type="button" role="radio" aria-checked={deliveryOption === 'express'} className={`h2c-option-card ${deliveryOption === 'express' ? 'selected' : ''} ${!expressFeasible || !routeReady ? 'is-unavailable' : ''}`} onClick={() => selectOption('express')}>
                  <span className="h2c-option-top"><span className="h2c-option-icon express"><Zap size={19} /></span><span className="h2c-option-radio">{deliveryOption === 'express' && <Check size={13} />}</span></span>
                  <b className="h2c-option-title">Express</b>
                  <small className="h2c-option-tag">Direct home → college</small>
                  <span className="h2c-option-price">{formatRupees(expressQuote.fees.total)}</span>
                  <span className="h2c-option-meta"><Clock3 size={13} /> {routeReady ? `~${expressQuote.route.travelMinutes} min · arrives ${formatTimeFromDate(expressQuote.feasibility.arrivalAt)}` : 'Add locations to see ETA'}</span>
                  {!expressFeasible && routeReady && <span className="h2c-option-warning"><CircleAlert size={13} /> Not available right now</span>}
                </button>
                <button type="button" role="radio" aria-checked={deliveryOption === 'scheduled'} className={`h2c-option-card ${deliveryOption === 'scheduled' ? 'selected' : ''}`} onClick={() => selectOption('scheduled')}>
                  <span className="h2c-option-top"><span className="h2c-option-icon scheduled"><CalendarClock size={19} /></span><span className="h2c-option-radio">{deliveryOption === 'scheduled' && <Check size={13} />}</span></span>
                  <b className="h2c-option-title">Scheduled</b>
                  <small className="h2c-option-tag">Future date & recurring days</small>
                  <span className="h2c-option-price">{formatRupees(scheduledQuote.fees.total)}</span>
                  <span className="h2c-option-meta"><CalendarDays size={13} /> {formatDateLabel(draft.scheduledDate)} · {formatTime12(draft.scheduledTime)}</span>
                  {draft.recurringDays.length > 0 && <span className="h2c-option-chip"><Repeat size={12} /> Repeats {draft.recurringDays.join(', ')}</span>}
                </button>
                <button type="button" role="radio" aria-checked={deliveryOption === 'pooled'} className={`h2c-option-card h2c-option-pooled ${deliveryOption === 'pooled' ? 'selected' : ''} ${!pooledFeasible || !routeReady ? 'is-unavailable' : ''}`} onClick={() => selectOption('pooled')}>
                  <span className="h2c-option-popular">SMART SAVER</span>
                  <span className="h2c-option-top"><span className="h2c-option-icon pooled"><Users size={19} /></span><span className="h2c-option-radio">{deliveryOption === 'pooled' && <Check size={13} />}</span></span>
                  <b className="h2c-option-title">Smart Pooled</b>
                  <small className="h2c-option-tag">Share the trip with nearby students</small>
                  <span className="h2c-option-price">{formatRupees(pooledQuote.fees.total)} <em>/ student before match</em></span>
                  <span className="h2c-option-meta"><HandCoins size={13} /> {routeReady ? `${formatRupees(poolFeesIf2.total)} with 1 student · ${formatRupees(poolFeesIf3.total)} with 2` : 'Pay less when nearby students join'}</span>
                  {!pooledFeasible && routeReady && <span className="h2c-option-warning"><CircleAlert size={13} /> Not available before lunch break</span>}
                </button>
              </div>

              {deliveryOption === 'express' && (
                <div className="h2c-option-detail">
                  <div className="h2c-option-detail-head"><span className="h2c-option-icon express"><Zap size={18} /></span><div><b>Express delivery</b><small>Direct pickup from your home to your college, no detours.</small></div></div>
                  <div className="h2c-info-strip">
                    <span><Home size={15} /> Pickup around <b>{pickupLabel || '—'}</b></span>
                    <span><Navigation size={15} /> {routeReady ? `${quote.route.distanceKm} km · ~${quote.route.travelMinutes} min` : 'Choose locations first'}</span>
                    <span><School size={15} /> Arrives around <b>{arrivalLabel || '—'}</b></span>
                  </div>
                  <p className={`h2c-feasibility ${selectedOptionFeasible ? 'ok' : 'bad'}`}>{selectedOptionFeasible ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}<span>{selectedOptionMessage}</span></p>
                </div>
              )}

              {deliveryOption === 'scheduled' && (
                <div className="h2c-option-detail">
                  <div className="h2c-option-detail-head"><span className="h2c-option-icon scheduled"><CalendarClock size={18} /></span><div><b>Schedule for later</b><small>Pick a future date and time before your lunch break, and optionally repeat it on weekdays.</small></div></div>
                  <div className="h2c-form-grid">
                    <StepField label="Delivery date" required error={!draft.scheduledDate ? 'Choose a delivery date.' : ''}>
                      <input type="date" value={draft.scheduledDate} min={minScheduledDate} max={maxScheduledDate} onChange={event => editDraft(previous => ({ ...previous, scheduledDate: event.target.value }))} />
                    </StepField>
                    <StepField label="Delivery time" required error={!isValidTime(draft.scheduledTime) ? 'Choose a delivery time.' : ''} hint={`Must be at or before your ${lunchLabel} lunch break.`}>
                      <input type="time" value={draft.scheduledTime} onChange={event => editDraft(previous => ({ ...previous, scheduledTime: event.target.value }))} />
                    </StepField>
                    <div className="span-2 h2c-field">
                      <span className="h2c-field-label">Repeat on weekdays (optional)</span>
                      <div className="h2c-weekday-row">
                        {H2C_WEEKDAYS.map(day => (
                          <button type="button" key={day.value} className={draft.recurringDays.includes(day.value) ? 'selected' : ''} onClick={() => toggleRecurringDay(day.value)} aria-pressed={draft.recurringDays.includes(day.value)}>{day.label}</button>
                        ))}
                      </div>
                      {recurringPreview.length > 0 ? (
                        <div className="h2c-recurring-preview">
                          <span><Repeat size={14} /> Next recurring slots:</span>
                          <div>{recurringPreview.map(slot => <b key={`${slot.date}-${slot.time}`}>{formatDateLabel(slot.date, { weekday: true })} · {formatTime12(slot.time)}</b>)}</div>
                          <small>Payment now covers the first scheduled delivery ({formatDateLabel(draft.scheduledDate)}). Recurring weekdays are saved as a schedule reminder in your profile and are billed per delivery.</small>
                        </div>
                      ) : (
                        <small className="h2c-field-hint">Select weekdays to see the upcoming recurring delivery slots. Each repeated lunch delivery is billed per delivery.</small>
                      )}
                    </div>
                  </div>
                  <p className={`h2c-feasibility ${selectedOptionFeasible ? 'ok' : 'bad'}`}>{selectedOptionFeasible ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}<span>{selectedOptionMessage}</span></p>
                </div>
              )}

              {deliveryOption === 'pooled' && (
                <div className="h2c-option-detail h2c-pool-preview">
                  <div className="h2c-option-detail-head"><span className="h2c-option-icon pooled"><Users size={18} /></span><div><b>Smart Pooled delivery</b><small>We auto-match students from the same college, nearby homes and a similar route into one trip.</small></div></div>
                  <div className="h2c-pool-flow">
                    <div className="h2c-pool-step done"><span><Check size={14} /></span><div><b>You</b><small>{draft.pickup.main || 'Home'} pickup</small></div></div>
                    <ChevronRight size={16} />
                    <div className={`h2c-pool-step ${joinMatch ? 'done' : 'searching'}`}><span>{joinMatch ? <Check size={14} /> : <RefreshCw size={14} />}</span><div><b>{joinMatch ? `${joinMatchSize - 1} nearby student${joinMatchSize - 1 === 1 ? '' : 's'} found` : 'Searching nearby homes'}</b><small>{joinMatch ? joinMatch.pickupArea : 'Up to 2 more students'}</small></div></div>
                    <ChevronRight size={16} />
                    <div className="h2c-pool-step"><span><School size={14} /></span><div><b>Same college</b><small>{draft.college.name || 'Your college'} · {formatTime12(draft.college.preferredDeliveryTime)}</small></div></div>
                  </div>
                  {joinMatch && <p className="h2c-feasibility ok"><Sparkles size={16} /><span>{poolMatchedPreview} You will join the existing pool immediately after payment.</span></p>}
                  <div className="h2c-pool-math">
                    <div><small>Per-student charge now</small><b>{formatRupees(selectedFees.total)}</b><span>If no one joins before the timer ends, switch to Express or cancel for a refund.</span></div>
                    <div className="highlight"><small>With 1 nearby student</small><b>{formatRupees(poolFeesIf2.total)}</b><span>Save {formatRupees(Math.max(0, expressQuote.fees.total - poolFeesIf2.total))} vs Express · auto credit to your budget</span></div>
                    <div><small>With 2 nearby students</small><b>{formatRupees(poolFeesIf3.total)}</b><span>Save {formatRupees(Math.max(0, expressQuote.fees.total - poolFeesIf3.total))} vs Express · 3 pickups, one trip</span></div>
                  </div>
                  <p className={`h2c-feasibility ${selectedOptionFeasible ? 'ok' : 'bad'}`}>{selectedOptionFeasible ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}<span>{selectedOptionMessage}{selectedOptionFeasible ? ' The pool search stays open for 6 minutes after booking.' : ''}</span></p>
                  <div className="h2c-pool-rules">
                    <b><Info size={14} /> How pooling stays fair</b>
                    <ul>
                      <li>Matches need the same college, nearby home within {H2C_PRICING.poolMatchRadiusKm} km and a detour under {H2C_PRICING.poolMaxDetourKm} km.</li>
                      <li>The trip must still reach college before your {lunchLabel} lunch break.</li>
                      <li>While the pool is incomplete you can cancel for a refund or switch to Express.</li>
                    </ul>
                  </div>
                </div>
              )}

              {stepNotice && <div className="h2c-alert error" role="alert"><CircleAlert size={17} /><span>{stepNotice}</span></div>}

              <div className="h2c-step-actions">
                <button type="button" className="h2c-btn h2c-btn-ghost" onClick={goBack}><ArrowLeft size={16} /> Back</button>
                <button type="button" className="h2c-btn h2c-btn-primary" onClick={goNext} disabled={!routeReady || !selectedOptionFeasible}>
                  Review & Pay <ArrowRight size={17} />
                </button>
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="h2c-card h2c-step-card h2c-review-card" aria-labelledby="h2c-step4-title">
              <div className="h2c-card-head">
                <span className="h2c-step-chip"><Receipt size={20} /></span>
                <div><small>STEP 4 OF 4 · REVIEW & PAYMENT</small><h2 id="h2c-step4-title">Review your lunchbox delivery</h2><p>Check every detail before confirming. Payment is simulated for this demo.</p></div>
              </div>

              <div className="h2c-review-grid">
                <div className="h2c-review-block">
                  <div className="h2c-review-block-head"><span><Home size={17} /></span><b>Pickup from home</b><button type="button" onClick={() => goToStep(1)} disabled={processing}>Edit</button></div>
                  <p className="h2c-review-address">{AddressLine(draft.pickup)}</p>
                  <div className="h2c-review-meta">
                    <span>Sender: <b>{draft.pickup.senderName}</b></span>
                    <span>Mobile: <b>{maskMobile(draft.pickup.mobile)}</b></span>
                    <span>Food status: <b>{H2C_PREP_OPTIONS.find(option => option.value === draft.pickup.prepStatus)?.label}</b></span>
                    {draft.pickup.instructions && <span>Instructions: <b>{draft.pickup.instructions}</b></span>}
                  </div>
                </div>
                <div className="h2c-review-block">
                  <div className="h2c-review-block-head"><span><School size={17} /></span><b>Deliver to college</b><button type="button" onClick={() => goToStep(2)} disabled={processing}>Edit</button></div>
                  <p className="h2c-review-address"><b>{draft.college.name}</b> · {AddressLine({ line: '', main: draft.college.line, detail: [draft.college.main, draft.college.detail].filter(Boolean).join(', ') })}</p>
                  <div className="h2c-review-meta">
                    <span>Student: <b>{draft.college.studentName}</b></span>
                    <span>Mobile: <b>{maskMobile(draft.college.mobile)}</b></span>
                    <span>Collection point: <b>{draft.college.gate}</b></span>
                    <span>Lunch break: <b>{lunchLabel}</b> · Preferred: <b>{formatTime12(draft.college.preferredDeliveryTime)}</b></span>
                  </div>
                </div>
                <div className="h2c-review-block">
                  <div className="h2c-review-block-head"><span><Bike size={17} /></span><b>{OPTION_LABELS[deliveryOption]}</b><button type="button" onClick={() => goToStep(3)} disabled={processing}>Edit</button></div>
                  <div className="h2c-review-meta">
                    {deliveryOption === 'scheduled' ? (
                      <>
                        <span>Slot: <b>{formatDateLabel(draft.scheduledDate)} at {formatTime12(draft.scheduledTime)}</b></span>
                        {draft.recurringDays.length > 0 && <span>Repeats: <b>{draft.recurringDays.join(', ')}</b> (billed per delivery)</span>}
                      </>
                    ) : deliveryOption === 'pooled' ? (
                      <>
                        <span>Per-student charge before match: <b>{formatRupees(selectedFees.total)}</b></span>
                        <span>Pool match window: <b>6 minutes after booking</b></span>
                      </>
                    ) : (
                      <span>Arrival: <b>Today around {arrivalLabel || formatTime12(draft.college.preferredDeliveryTime)}</b></span>
                    )}
                    <span>Distance: <b>{quote.route.distanceKm} km</b> · Travel estimate: <b>{formatDuration(quote.route.travelMinutes)}</b></span>
                    <span>ETA note: <b>{selectedOptionMessage}</b></span>
                  </div>
                </div>
              </div>

              <div className="h2c-payment-block">
                <div className="h2c-review-block-head"><span><Wallet size={17} /></span><b>Payment method</b><em className="h2c-sim-tag">SIMULATED</em></div>
                <div className="h2c-payment-options">
                  {H2C_PAYMENT_METHODS.map(method => {
                    const Icon = method.value === 'Card' ? CreditCard : method.value === 'Wallet' ? Wallet : Smartphone
                    return (
                      <button type="button" key={method.value} className={paymentMethod === method.value ? 'selected' : ''} onClick={() => setPaymentMethod(method.value)} aria-pressed={paymentMethod === method.value}>
                        <span className="h2c-payment-icon"><Icon size={19} /></span>
                        <span><b>{method.label}</b><small>{method.hint}</small></span>
                        <span className="h2c-payment-radio">{paymentMethod === method.value && <Check size={13} />}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="h2c-sim-notice"><ShieldCheck size={17} /><span><b>Simulated payment:</b> no real UPI, card or wallet is charged. Confirming auto-approves a demo payment of {formatRupees(total)} so you can test the full flow.</span></div>
              </div>

              {payError && <div className="h2c-alert error" role="alert"><CircleAlert size={17} /><span>{payError}</span></div>}
              {!selectedOptionFeasible && <div className="h2c-alert error" role="alert"><CircleAlert size={17} /><span>{selectedOptionMessage}</span></div>}

              <div className="h2c-step-actions">
                <button type="button" className="h2c-btn h2c-btn-ghost" onClick={goBack} disabled={processing}><ArrowLeft size={16} /> Back</button>
                <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-pay" onClick={handleConfirm} disabled={processing || !routeReady || !selectedOptionFeasible}>
                  {processing ? <><RefreshCw size={17} className="h2c-spin" /> Processing simulated payment…</> : <><LockKeyhole size={16} /> Pay {formatRupees(total)} & Confirm Booking</>}
                </button>
              </div>
              <p className="h2c-payment-footnote"><ShieldCheck size={14} /> A delivery partner is dispatched only after your parent confirms the lunchbox is ready. You can cancel for a simulated refund before delivery.</p>
            </section>
          )}
        </div>

        <aside className="h2c-wizard-aside" aria-label="Live booking summary">
          <div className="h2c-route-card">
            <small>YOUR H2C ROUTE</small>
            <button type="button" className="h2c-route-line h2c-route-editable" onClick={() => { if (!processing) { goToStep(1); openPicker('pickup') } }} aria-label="Edit pickup area">
              <span className="h2c-route-dot pickup"><Home size={14} /></span>
              <div><b>{draft.pickup.main || 'Pickup area'}</b><small>{draft.pickup.line || 'Add home address'}</small></div>
              <em className="h2c-route-edit-tag">Edit</em>
            </button>
            <div className="h2c-route-connector"><span /><em>{routeReady ? `${quote.route.distanceKm} km · ~${formatDuration(quote.route.travelMinutes)}` : 'Add both locations'}</em></div>
            <button type="button" className="h2c-route-line h2c-route-editable" onClick={() => { if (!processing) { goToStep(2); openPicker('college') } }} aria-label="Edit college details">
              <span className="h2c-route-dot college"><School size={14} /></span>
              <div><b>{draft.college.name || 'College'}</b><small>{[draft.college.main, draft.college.gate].filter(Boolean).join(' · ') || 'Add college details'}</small></div>
              <em className="h2c-route-edit-tag">Edit</em>
            </button>
          </div>

          <div className="h2c-aside-card">
            <small>SMART COMPARISON</small>
            {restaurantBaseline ? (
              <>
                <div className="h2c-compare-row"><span>Cheapest live restaurant meal</span><b>{formatRupees(restaurantBaseline.total)}</b></div>
                <div className="h2c-compare-sub">{restaurantBaseline.dishName} {formatRupees(restaurantBaseline.dishPrice)} + {formatRupees(restaurantBaseline.deliveryFee)} delivery</div>
                {routeReady ? (
                  <>
                    <div className="h2c-compare-row selected"><span>Your H2C {OPTION_LABELS[deliveryOption]} {deliveryOption === 'pooled' ? '(before match)' : ''}</span><b>{formatRupees(total)}</b></div>
                    <div className={`h2c-compare-result ${restaurantCheaper ? 'warn' : ''}`}>
                      {restaurantCheaper
                        ? <>A restaurant meal is {formatRupees(Number(restaurantBaseline.total) - total)} cheaper right now. H2C still wins on homemade food and pooled savings.</>
                        : <><Sparkles size={14} /> You save about {formatRupees(comparisonSavings)} vs the cheapest restaurant meal.</>}
                    </div>
                  </>
                ) : (
                  <p className="h2c-aside-note">Add pickup and college locations to compare H2C charges with this restaurant total.</p>
                )}
              </>
            ) : (
              <p className="h2c-aside-note">No live menu prices are available right now, so the restaurant comparison is hidden.</p>
            )}
          </div>

          {deliveryOption === 'pooled' && routeReady && (
            <div className="h2c-aside-card h2c-aside-pool">
              <small>POOL SAVINGS POTENTIAL</small>
              <div className="h2c-compare-row"><span>With 1 nearby student</span><b>{formatRupees(poolFeesIf2.total)}</b></div>
              <div className="h2c-compare-row"><span>With 2 nearby students</span><b>{formatRupees(poolFeesIf3.total)}</b></div>
              <p className="h2c-aside-note">Savings are auto-credited to your budget if students join your pool.</p>
            </div>
          )}

          {hasBudgetMetrics && (
            <div className="h2c-aside-card h2c-aside-budget">
              <small>BUDGETBUDDY CHECK</small>
              <div className="h2c-budget-bar"><span style={{ width: `${Math.min(100, Math.max(0, (total / Math.max(1, budgetRemaining + (budgetMetrics?.spent || 0))) * 100))}%` }} /></div>
              <p className="h2c-aside-note">Remaining budget: <b>{formatRupees(budgetRemaining)}</b> · Safe/day: <b>{formatRupees(Number.isFinite(budgetSafePerDay) ? budgetSafePerDay : 0)}</b></p>
              {routeReady && (
                <p className={`h2c-aside-budget-result ${budgetAfterPayment < 0 ? 'warn' : ''}`}>
                  {budgetAfterPayment < 0
                    ? `This booking is ${formatRupees(budgetShortfall)} over your remaining budget.`
                    : `After this booking you will have ${formatRupees(budgetAfterPayment)} left.`}
                </p>
              )}
            </div>
          )}

          <div className="h2c-aside-card h2c-aside-help">
            <span className="h2c-aside-help-icon"><ShieldCheck size={19} /></span>
            <div>
              <b>Sealed lunchbox care</b>
              <p>Partners carry the lunchbox upright in a sealed thermal bag and never open it. The 4-digit OTP protects handover at your college gate.</p>
            </div>
          </div>
        </aside>
      </div>

      <H2CBookingList
        bookings={bookings || []}
        now={now}
        onTrack={id => { setJustBookedId(''); setView(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
        onBookAgain={resetWizardFromBooking}
      />

      {picker?.target && LocationModal && (
        <LocationModal location={picker.location} onClose={() => setPicker(null)} onSelect={handleLocationSelect} />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tracking dashboard                                                 */
/* ------------------------------------------------------------------ */

const CANCEL_REASONS = ['Plans changed', 'Lunchbox no longer needed', 'Parent unavailable', 'Booked by mistake', 'Other']

const MAP_HOME = { x: 150, y: 250 }
const MAP_COLLEGE = { x: 650, y: 100 }
const MAP_CTRL = { x: 390, y: 325 }
const MAP_ROUTE = `M ${MAP_HOME.x} ${MAP_HOME.y} Q ${MAP_CTRL.x} ${MAP_CTRL.y} ${MAP_COLLEGE.x} ${MAP_COLLEGE.y}`

function pointOnRoute(t) {
  const k = Math.max(0, Math.min(1, Number(t) || 0))
  const inv = 1 - k
  return {
    x: inv * inv * MAP_HOME.x + 2 * inv * k * MAP_CTRL.x + k * k * MAP_COLLEGE.x,
    y: inv * inv * MAP_HOME.y + 2 * inv * k * MAP_CTRL.y + k * k * MAP_COLLEGE.y,
  }
}

function partnerRoutePoint(stage, cancelled) {
  if (cancelled || stage <= 2) return null
  if (stage <= 4) return pointOnRoute(0.04)
  if (stage === 5) return pointOnRoute(0.2)
  if (stage === 6) return pointOnRoute(0.58)
  return pointOnRoute(0.98)
}

const CURRENT_STAGE_HINTS = {
  0: 'Simulated payment received. Creating your booking.',
  1: 'Share the parent link — dispatch waits for Food Ready.',
  2: 'Parent confirmed the food is packed and sealed.',
  7: 'Enter the 4-digit OTP above to verify handover.',
}

function PoolStatusBadge({ status }) {
  const labels = {
    open: 'Matching students',
    matched: 'Pool matched',
    expired: 'Pool window expired',
    switched: 'Switched to Express',
    cancelled: 'Pool cancelled',
  }
  return <span className={`h2c-pool-badge pool-${status || 'open'}`}>{labels[status] || 'Smart pool'}</span>
}

function TrackingMap({ booking, partnerPoint, cancelled }) {
  const from = booking.pickup
  const to = booking.college
  return (
    <div
      className="h2c-map-canvas"
      role="img"
      aria-label={`Simulated live map showing the route from ${from.main || 'home'} to ${to.name || 'college'}`}
    >
      <svg viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="h2cMapBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f1f6ec" />
            <stop offset="100%" stopColor="#e6f0e2" />
          </linearGradient>
          <pattern id="h2cMapBlocks" width="70" height="56" patternUnits="userSpaceOnUse">
            <rect x="8" y="8" width="46" height="32" rx="7" fill="#dfeadb" />
            <rect x="30" y="24" width="28" height="18" rx="5" fill="#d5e4d0" opacity=".7" />
          </pattern>
          <filter id="h2cMapShadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#3d4152" floodOpacity=".22" />
          </filter>
        </defs>

        <rect width="800" height="360" fill="url(#h2cMapBg)" />
        <rect width="800" height="360" fill="url(#h2cMapBlocks)" opacity=".72" />

        {/* Parks and water */}
        <path d="M 520 232 C 590 206, 664 228, 704 270 C 660 318, 566 322, 514 288 Z" fill="#cfe8c4" opacity=".85" />
        <ellipse cx="82" cy="96" rx="62" ry="34" fill="#cfe8c4" opacity=".8" />
        <path d="M 0 318 C 120 300, 210 344, 320 332 C 420 322, 470 344, 520 360 L 0 360 Z" fill="#d4e8f4" />

        {/* Roads */}
        <g fill="none" stroke="#ffffff" strokeLinecap="round">
          <path d="M -20 150 C 160 138, 300 176, 470 150 C 590 132, 690 156, 830 130" strokeWidth="22" />
          <path d="M 110 -20 C 128 100, 108 220, 168 380" strokeWidth="18" />
          <path d="M 690 -20 C 660 90, 706 220, 678 380" strokeWidth="16" />
          <path d="M 420 -20 C 446 90, 400 210, 432 380" strokeWidth="12" />
        </g>
        <g fill="none" stroke="#f3dcc6" strokeWidth="2.5" strokeDasharray="10 14" strokeLinecap="round">
          <path d="M -20 150 C 160 138, 300 176, 470 150 C 590 132, 690 156, 830 130" />
          <path d="M 110 -20 C 128 100, 108 220, 168 380" />
        </g>

        {/* Trees */}
        <g fill="#b9dbab">
          <circle cx="262" cy="86" r="12" /><circle cx="284" cy="96" r="9" /><circle cx="64" cy="236" r="11" />
          <circle cx="560" cy="212" r="10" /><circle cx="738" cy="204" r="12" /><circle cx="482" cy="292" r="10" />
        </g>

        {/* Dotted route */}
        <path d={MAP_ROUTE} fill="none" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" opacity=".85" />
        <path d={MAP_ROUTE} fill="none" stroke="#ffd9b6" strokeWidth="7" strokeLinecap="round" />
        <path d={MAP_ROUTE} fill="none" stroke="#fc8019" strokeWidth="3.6" strokeLinecap="round" strokeDasharray="1 11" className="h2c-map-route-dash" />

        {/* Partner marker */}
        {partnerPoint && (
          <g className="h2c-map-partner" style={{ transform: `translate(${partnerPoint.x}px, ${partnerPoint.y}px)` }} filter="url(#h2cMapShadow)">
            <circle r="20" fill="#ffffff" />
            <circle r="16" fill="#fc8019" />
            <text y="5.5" textAnchor="middle" fontSize="16">🛵</text>
          </g>
        )}
      </svg>

      <div className="h2c-map-pin pickup" style={{ left: '18.75%', top: '69.4%' }}>
        <div className="h2c-map-pin-label"><b>Pickup</b><small>{from.main || 'Home'}</small></div>
        <span className="h2c-map-pin-dot"><Home size={15} /></span>
      </div>
      <div className="h2c-map-pin college" style={{ left: '81.25%', top: '27.8%' }}>
        <div className="h2c-map-pin-label"><b>{cancelled ? 'Drop' : 'College'}</b><small>{to.name || 'College'}</small></div>
        <span className="h2c-map-pin-dot"><School size={15} /></span>
      </div>

      <span className="h2c-map-badge"><span className="h2c-live-dot" /> Simulated live map</span>
    </div>
  )
}

export function H2CTrackingDashboard({
  booking,
  now,
  justBooked = false,
  onBack,
  onBookAgain,
  onReplaceBooking,
  onBudgetEntry,
}) {
  const [otpInput, setOtpInput] = useState('')
  const [otpError, setOtpError] = useState('')
  const [showCancel, setShowCancel] = useState(false)
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0])
  const [cancelNote, setCancelNote] = useState('')
  const [busyLink, setBusyLink] = useState(false)
  const [busySwitch, setBusySwitch] = useState(false)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const stage = Math.min(9, Math.max(0, Number(booking.stage) || 0))
  const cancelled = Boolean(booking.cancelled)
  const delivered = !cancelled && stage >= 9
  const active = !cancelled && stage < 9
  const partner = booking.tracking?.partner || null
  const pool = booking.pool || null
  const poolStatus = pool ? getPoolStatus(pool, now) : null
  const poolCount = getPoolParticipantCount(pool)
  const poolMin = pool?.minParticipants || H2C_PRICING.poolMinParticipants
  const poolMax = pool?.maxParticipants || H2C_PRICING.poolMaxParticipants
  const poolMatched = pool ? isPoolMatched(pool, now) : false
  const parent = booking.parent || {}
  const parentStatus = booking.parentStatus || 'pending'
  const fees = booking.delivery?.fees || { lines: [], total: Number(booking.delivery?.total) || 0, poolSize: 1 }
  const paidAmount = Math.max(0, Number(booking.payment?.paidAmount) || 0)
  const refundedTotal = Math.max(0, Number(booking.payment?.refunded) || 0)
  const netPaid = Math.max(0, paidAmount - refundedTotal)
  const adjustments = Array.isArray(booking.payment?.adjustments) ? booking.payment.adjustments : []
  const baseline = booking.savings?.restaurantBaseline || null
  const savingsVsRestaurant = baseline && !cancelled ? baseline.total - netPaid : 0
  const poolCredits = cancelled ? 0 : adjustments.filter(item => item.type === 'pool_credit').reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  const scheduledDates = getScheduledDatesForBooking(booking)
  const parentExpiresAt = parent.expiresAt ? new Date(parent.expiresAt) : null
  const parentLinkExpired = Boolean(parentExpiresAt && Number.isFinite(parentExpiresAt.getTime()) && parentExpiresAt.getTime() <= now.getTime())
  const parentLinkUrl = parent.link && typeof window !== 'undefined' ? `${window.location.origin}${parent.link}` : ''
  const parentTtl = parentExpiresAt && Number.isFinite(parentExpiresAt.getTime()) ? Math.max(0, parentExpiresAt.getTime() - now.getTime()) : 0
  const partnerPoint = partnerRoutePoint(stage, cancelled)
  const canSwitch = canSwitchToExpress(booking, now)
  const expressFees = calculateFees({ distanceKm: Number(booking.delivery?.distanceKm) || 0 }, 'express', 1)
  const switchExtra = Math.max(0, expressFees.total - netPaid)
  const canCancel = !cancelled && !delivered && stage < 6
  const progressPercent = cancelled ? Math.round((stage / 9) * 100) : Math.min(100, Math.round((stage / 9) * 100))
  const otpDigits = String(booking.tracking?.otp || '----').padStart(4, '0').slice(0, 4).split('')
  const stageTimes = {}
  for (const entry of Array.isArray(booking.statusHistory) ? booking.statusHistory : []) {
    if (entry && Number.isFinite(Number(entry.stage)) && !stageTimes[entry.stage]) stageTimes[entry.stage] = entry.at
  }

  const optionLabel = OPTION_LABELS[booking.delivery?.option] || 'Delivery'
  const etaLabel = booking.delivery?.option === 'scheduled'
    ? `${formatDateLabel(booking.delivery.scheduledDate)} · ${formatTime12(booking.delivery.scheduledTime)}`
    : booking.delivery?.estimatedArrivalAt
      ? `Today, ${formatTimeFromDate(booking.delivery.estimatedArrivalAt)}`
      : (booking.delivery?.scheduledAt ? formatDateTimeShort(booking.delivery.scheduledAt) : 'Today')

  const parentCopy = parentStatus === 'ready'
    ? { tone: 'ok', title: 'Food Ready confirmed', text: 'Your parent confirmed the lunchbox is packed and sealed. Dispatch continues automatically.' }
    : parentStatus === 'preparing'
      ? { tone: 'warn', title: 'Parent is preparing the food', text: 'Your parent needs a little more time. No delivery partner is dispatched until the food is marked ready.' }
      : { tone: 'wait', title: 'Waiting for parent confirmation', text: 'Share the secure link with your parent. They must confirm the lunchbox is ready before any delivery partner is assigned.' }

  const partnerWaitingReason = parentStatus === 'pending'
    ? 'Waiting for your parent to confirm Food Ready before a partner is assigned.'
    : parentStatus === 'preparing'
      ? 'Parent is still preparing the food. A partner will be assigned after Food Ready.'
      : (booking.delivery?.option === 'pooled' && isPoolBlocking(booking, now))
        ? (poolStatus === 'expired'
            ? 'The pool window expired. Switch to Express or cancel for a refund.'
            : 'Food is ready. A partner is assigned as soon as a nearby student joins your pool.')
        : 'Food is ready. Assigning a delivery partner now…'

  const createParentLink = async () => {
    if (busyLink || cancelled) return
    setBusyLink(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/h2c', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'create-link', bookingId: booking.id, meta: buildParentMeta(booking) }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.path) throw new Error(data.error || 'Could not create the parent confirmation link.')
      onReplaceBooking({
        ...booking,
        parent: {
          ...booking.parent,
          link: data.path,
          token: data.token,
          expiresAt: data.expiresAt,
          sentAt: new Date().toISOString(),
          linkError: '',
        },
      })
      setNotice(`A fresh parent confirmation link is ready and expires in ${Number(data.ttlMinutes) || 30} minutes.`)
    } catch (err) {
      setError(err?.message || 'Could not create the parent confirmation link. Check your connection and try again.')
    } finally {
      setBusyLink(false)
    }
  }

  const copyParentLink = async () => {
    if (!parentLinkUrl) return
    setError('')
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(parentLinkUrl)
      } else {
        const area = document.createElement('textarea')
        area.value = parentLinkUrl
        area.setAttribute('readonly', 'readonly')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        area.remove()
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
      setNotice('Parent confirmation link copied. Send it to your parent — it is single-booking and expires automatically.')
    } catch {
      setError('Could not copy the link automatically. Open the parent demo screen and copy it from the browser address bar.')
    }
  }

  const confirmCancel = () => {
    if (cancelled) return
    const reason = cancelNote.trim() ? `${cancelReason} — ${cancelNote.trim()}` : cancelReason
    const result = markBookingCancelled(booking, { reason, by: 'student', now: new Date() })
    if (!result.booking?.cancelled) return
    onReplaceBooking(result.booking)
    if (result.credit) onBudgetEntry(result.credit)
    setShowCancel(false)
    setCancelNote('')
    setNotice(result.credit
      ? `Booking cancelled. Simulated refund of ${formatRupees(result.credit.amount)} processed and credited back in BudgetBuddy.`
      : 'Booking cancelled.')
  }

  const handleSwitchToExpress = () => {
    if (busySwitch) return
    setBusySwitch(true)
    setError('')
    setNotice('')
    const result = switchBookingToExpress(booking, new Date())
    if (result.error || !result.booking) {
      setError(result.error || 'This booking could not be switched to Express.')
    } else {
      onReplaceBooking(result.booking)
      if (result.charge) onBudgetEntry(result.charge)
      setNotice(result.charge
        ? `Switched to Express. Extra ${formatRupees(result.charge.amount)} paid (simulated) and added to your BudgetBuddy spending.`
        : 'Switched to Express at no extra cost. A delivery partner will be assigned after Food Ready.')
    }
    setBusySwitch(false)
  }

  const handleVerifyOtp = event => {
    event.preventDefault()
    const result = verifyBookingOtp(booking, otpInput, new Date())
    if (!result.ok) {
      setOtpError(result.error || 'Incorrect OTP. Try again.')
      return
    }
    setOtpError('')
    setOtpInput('')
    onReplaceBooking(result.booking)
    setNotice('OTP verified — the sealed lunchbox was handed over at your college gate.')
  }

  const poolRemainingMs = pool?.expiresAt ? new Date(pool.expiresAt).getTime() - now.getTime() : 0
  const poolTotalMs = pool ? new Date(pool.expiresAt).getTime() - new Date(pool.createdAt).getTime() : 1
  const poolTimerPercent = Math.max(0, Math.min(100, Math.round((Math.max(0, poolRemainingMs) / Math.max(1, poolTotalMs)) * 100)))
  const pooledFeesIf2 = calculateFees({ distanceKm: Number(booking.delivery?.distanceKm) || 0 }, 'pooled', 2)
  const pooledFeesIf3 = calculateFees({ distanceKm: Number(booking.delivery?.distanceKm) || 0 }, 'pooled', 3)

  return (
    <div className="h2c-page h2c-track-page">
      <div className="h2c-track-topbar">
        <button type="button" className="h2c-back-link" onClick={onBack}><ArrowLeft size={16} /> Back to H2C booking</button>
        <div className="h2c-track-topbar-actions">
          <span className="h2c-sim-tag">SIMULATED TRACKING</span>
          <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={onBookAgain}><Repeat size={15} /> Book Again</button>
        </div>
      </div>

      {justBooked && !cancelled && (
        <div className="h2c-alert success h2c-celebrate" role="status">
          <CheckCircle2 size={20} />
          <span><b>Booking confirmed — simulated payment of {formatRupees(paidAmount)} received.</b> Share the secure parent confirmation link below. A delivery partner is dispatched only after your parent marks the food ready.</span>
        </div>
      )}
      {cancelled && (
        <div className="h2c-alert error" role="status">
          <CircleX size={18} />
          <span>
            <b>Booking cancelled{booking.cancelledBy === 'parent' ? ' by your parent' : ''}.</b>{' '}
            {Number(booking.refund?.totalRefunded) > 0
              ? `Simulated refund of ${formatRupees(booking.refund.totalRefunded)} processed to ${booking.payment?.method || 'your payment method'} and credited back in BudgetBuddy.`
              : 'No amount was refunded for this booking.'}
            {booking.cancelReason ? ` Reason: ${booking.cancelReason}.` : ''}
          </span>
        </div>
      )}
      {delivered && (
        <div className="h2c-alert success" role="status">
          <PackageCheck size={19} />
          <span><b>Lunchbox delivered!</b> OTP verified at {booking.college?.gate || 'your college gate'}. Enjoy your homemade lunch — estimated savings vs the cheapest live restaurant meal: {formatRupees(Math.max(0, savingsVsRestaurant))}.</span>
        </div>
      )}
      {notice && <div className="h2c-alert info" role="status"><Info size={17} /><span>{notice}</span></div>}
      {error && <div className="h2c-alert error" role="alert"><CircleAlert size={17} /><span>{error}</span></div>}

      <div className="h2c-track-header">
        <div className="h2c-track-header-copy">
          <span className="h2c-home-label"><LunchboxIcon size={15} /> H2C TRACKING · {optionLabel.toUpperCase()}</span>
          <h1>{active ? 'Tracking your lunchbox' : cancelled ? 'Cancelled booking' : 'Delivered lunchbox'}</h1>
          <div className="h2c-track-meta">
            <span className="h2c-order-id"><b>Order ID:</b> {booking.id}</span>
            <StatusPill booking={booking} now={now} />
            <span className="h2c-track-date"><Clock3 size={13} /> Booked {formatDateTimeShort(booking.createdAt)}</span>
          </div>
        </div>
        <div className="h2c-track-stats">
          <div><small>ETA / SLOT</small><b>{etaLabel}</b></div>
          <div><small>DISTANCE</small><b>{booking.delivery?.distanceKm} km</b></div>
          <div><small>PER-STUDENT FARE</small><b>{formatRupees(fees.total)}</b></div>
          <div><small>PROGRESS</small><b>{progressPercent}%</b></div>
        </div>
      </div>
      <div className="h2c-track-progress" aria-hidden="true"><span style={{ width: `${progressPercent}%` }} /></div>

      <div className="h2c-track-grid">
        <div className="h2c-track-main">
          <section className="h2c-card h2c-map-card" aria-label="Simulated live map">
            <TrackingMap booking={booking} partnerPoint={partnerPoint} cancelled={cancelled} />
            <div className="h2c-map-footer">
              <div className="h2c-map-route-summary">
                <span><Home size={15} /> {booking.pickup?.line ? `${booking.pickup.line}, ` : ''}{booking.pickup?.main}</span>
                <ArrowRight size={14} />
                <span><School size={15} /> {booking.college?.name}{booking.college?.gate ? ` · ${booking.college.gate}` : ''}</span>
              </div>
              <div className="h2c-map-legend">
                <span><i className="dot pickup" /> Pickup</span>
                <span><i className="dot college" /> College</span>
                <span><i className="dot partner" /> Partner (simulated)</span>
              </div>
            </div>
          </section>

          {booking.delivery?.option === 'pooled' && pool && (
            <section className="h2c-card h2c-pool-card h2c-track-pool" aria-labelledby="h2c-track-pool-title">
              <div className="h2c-pool-card-head">
                <div>
                  <small>SMART POOLED DELIVERY</small>
                  <h2 id="h2c-track-pool-title">One trip, shared fare</h2>
                </div>
                <PoolStatusBadge status={poolStatus} />
              </div>

              {!cancelled && poolStatus === 'open' && poolCount < poolMin && (
                <div className="h2c-pool-timer">
                  <div className="h2c-pool-timer-copy">
                    <span><span className="h2c-live-dot" /><b>Finding nearby students…</b></span>
                    <strong>{formatCountdown(poolRemainingMs)}</strong>
                  </div>
                  <div className="h2c-pool-timer-bar"><span style={{ width: `${poolTimerPercent}%` }} /></div>
                  <p>Matching students from <b>{booking.college?.name}</b> with a nearby home (within {H2C_PRICING.poolMatchRadiusKm} km) and a short detour. Each new member lowers everyone's share automatically.</p>
                </div>
              )}

              <div className="h2c-pool-participants">
                {Array.from({ length: poolMax }).map((_, index) => {
                  const participant = pool.participants?.[index]
                  if (!participant) {
                    const closed = cancelled || poolStatus === 'expired' || poolStatus === 'switched' || poolStatus === 'cancelled'
                    const openSlot = !closed && (poolStatus === 'open' || poolStatus === 'matched')
                    return (
                      <div className={`h2c-pool-person empty ${openSlot ? 'is-searching' : ''}`} key={`empty-${index}`}>
                        <span className="h2c-pool-avatar empty">{openSlot ? <RefreshCw size={15} className="h2c-spin" /> : <Users size={15} />}</span>
                        <div>
                          <b>{openSlot ? 'Waiting for a nearby student' : 'Slot closed'}</b>
                          <small>{openSlot ? 'Same college · nearby home · short detour' : 'No more students can join this pool'}</small>
                        </div>
                      </div>
                    )
                  }
                  const isYou = participant.isOwner || String(participant.id || '').startsWith('you-')
                  const initials = String(participant.name || 'S').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()
                  return (
                    <div className={`h2c-pool-person ${isYou ? 'is-you' : ''}`} key={participant.id}>
                      <span className="h2c-pool-avatar">{initials || 'S'}</span>
                      <div>
                        <b>{participant.name || 'Student'} {isYou && <em>You</em>} {participant.demo && <em className="demo">Demo</em>}</b>
                        <small><MapPin size={12} /> {participant.pickupMain || 'Nearby home'}</small>
                      </div>
                    </div>
                  )
                })}
              </div>

              {!cancelled && poolMatched && (
                <div className="h2c-pool-matched">
                  <CheckCircle2 size={17} />
                  <span><b>Pool matched with {Math.max(1, poolCount - 1)} nearby student{poolCount - 1 === 1 ? '' : 's'}.</b> One partner collects every sealed lunchbox on a single route. Feasibility is rechecked so the trip still reaches before the {formatTime12(booking.college?.lunchBreak || '13:30')} lunch break.</span>
                </div>
              )}

              {!cancelled && poolStatus === 'expired' && !poolMatched && (
                <div className="h2c-pool-expired">
                  <ShieldAlert size={17} />
                  <span><b>No nearby student joined within {H2C_PRICING.poolWindowMinutes} minutes.</b> Switch to Express by paying the difference, or cancel this booking below for a full simulated refund.</span>
                </div>
              )}

              {poolStatus === 'switched' && !cancelled && (
                <div className="h2c-pool-matched neutral">
                  <Zap size={17} />
                  <span><b>Switched to Express.</b> Pool matching ended and this lunchbox now travels on a direct home → college trip.</span>
                </div>
              )}

              {!cancelled && (
                <div className="h2c-pool-fare">
                  <div>
                    <small>You paid</small>
                    <b>{formatRupees(paidAmount)}</b>
                  </div>
                  <div className="highlight">
                    <small>{poolMatched ? `Current share (${poolCount} students)` : `With 1 nearby student`}</small>
                    <b>{formatRupees(poolMatched ? fees.total : pooledFeesIf2.total)}</b>
                    {!poolMatched && poolMax > 2 && <span>With 2 students: {formatRupees(pooledFeesIf3.total)}</span>}
                  </div>
                  <div>
                    <small>Credited to budget</small>
                    <b className={poolCredits > 0 ? 'credit' : ''}>{formatRupees(poolCredits)}</b>
                  </div>
                </div>
              )}

              {!cancelled && canSwitch && (
                <div className="h2c-pool-actions">
                  <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={handleSwitchToExpress} disabled={busySwitch}>
                    {busySwitch ? <RefreshCw size={15} className="h2c-spin" /> : <Zap size={15} />}
                    Switch to Express {switchExtra > 0 ? `· pay ${formatRupees(switchExtra)} extra` : '· no extra cost'}
                  </button>
                  <small>Switching ends pool matching immediately. {switchExtra > 0 ? `The extra ${formatRupees(switchExtra)} is a simulated payment added to your BudgetBuddy spending.` : 'Your Express fare is already covered by what you paid.'} You can also cancel below for a refund.</small>
                </div>
              )}
            </section>
          )}

          {scheduledDates.length > 0 && (
            <section className="h2c-card h2c-schedule-card" aria-labelledby="h2c-track-schedule-title">
              <div className="h2c-side-card-head">
                <span className="h2c-side-icon"><CalendarClock size={18} /></span>
                <div><small>SCHEDULED DELIVERIES</small><b id="h2c-track-schedule-title">{booking.delivery?.recurringDays?.length ? 'Recurring lunchbox schedule' : 'Upcoming lunchbox slot'}</b></div>
              </div>
              <div className="h2c-schedule-list">
                {scheduledDates.slice(0, 6).map(slot => (
                  <div key={`${slot.date}-${slot.time}`} className={`h2c-schedule-row ${slot.primary ? 'primary' : ''}`}>
                    <span><CalendarDays size={15} /></span>
                    <div>
                      <b>{formatDateLabel(slot.date, { weekday: true })} · {formatTime12(slot.time)}</b>
                      <small>{slot.primary ? 'Paid delivery slot for this booking' : `Recurring ${slot.weekday || ''} reminder · book and pay separately`}</small>
                    </div>
                    {slot.primary && <em className="h2c-sim-tag">BOOKED</em>}
                  </div>
                ))}
              </div>
              {booking.delivery?.recurringDays?.length > 0 && (
                <p className="h2c-aside-note"><Repeat size={13} /> Repeats every {booking.delivery.recurringDays.join(', ')}. Each recurring delivery is priced and billed per delivery.</p>
              )}
            </section>
          )}

          <section className="h2c-card h2c-timeline-card" aria-labelledby="h2c-timeline-title">
            <div className="h2c-side-card-head">
              <span className="h2c-side-icon"><ListChecks size={18} /></span>
              <div><small>LIVE JOURNEY</small><b id="h2c-timeline-title">Delivery status timeline</b></div>
              <em className="h2c-sim-tag">SIMULATED</em>
            </div>
            <ol className="h2c-timeline">
              {H2C_STAGES.map((item, index) => {
                const reached = index < stage || (index === stage && (cancelled || delivered))
                const current = index === stage && !cancelled && !delivered
                const state = reached ? 'done' : current ? 'current' : 'upcoming'
                const time = stageTimes[index] ? formatTimeFromDate(stageTimes[index]) : ''
                return (
                  <li key={item.key} className={`h2c-timeline-item ${state}`}>
                    <span className="h2c-timeline-marker">
                      {state === 'done' ? <Check size={14} /> : state === 'current' ? <span className="h2c-timeline-pulse" /> : <span className="h2c-timeline-dot" />}
                    </span>
                    <div className="h2c-timeline-copy">
                      <div>
                        <b>{item.label}</b>
                        {time && (state === 'done' || state === 'current') && <small>{time}</small>}
                        {state === 'current' && <em>In progress</em>}
                      </div>
                      <p>{state === 'current' && CURRENT_STAGE_HINTS[index] ? CURRENT_STAGE_HINTS[index] : item.description}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
            {cancelled && <p className="h2c-timeline-cancelled"><CircleX size={14} /> Journey stopped at stage {stage + 1} — this booking was cancelled.</p>}
          </section>
        </div>

        <aside className="h2c-track-side" aria-label="Booking controls and bill">
          <section className="h2c-card h2c-parent-card">
            <div className="h2c-side-card-head">
              <span className="h2c-side-icon"><UserCheck size={18} /></span>
              <div><small>PARENT CONFIRMATION</small><b>Secure expiring link</b></div>
              <em className="h2c-sim-tag">DEMO</em>
            </div>
            <div className={`h2c-parent-status tone-${parentCopy.tone}`}>
              {parentCopy.tone === 'ok' ? <CheckCircle2 size={18} /> : parentCopy.tone === 'warn' ? <Clock3 size={18} /> : <Timer size={18} />}
              <div>
                <b>{cancelled ? (booking.cancelledBy === 'parent' ? 'Parent cancelled the lunch delivery' : 'Booking cancelled by you') : parentCopy.title}</b>
                <p>{cancelled ? 'No further parent confirmation is needed for this booking.' : parentCopy.text}</p>
              </div>
            </div>

            {!cancelled && parentStatus !== 'ready' && (
              parent.link ? (
                <div className="h2c-parent-link">
                  <div className="h2c-parent-link-head">
                    <span><Link2 size={15} /> Parent confirmation link</span>
                    {parent.expiresAt && (
                      <small className={parentLinkExpired ? 'expired' : ''}>
                        {parentLinkExpired ? 'Expired — resend a fresh link' : `Expires in ${formatCountdown(parentTtl)}`}
                      </small>
                    )}
                  </div>
                  <code className="h2c-parent-url">{parentLinkUrl || parent.link}</code>
                  <div className="h2c-parent-link-actions">
                    <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={copyParentLink}><Copy size={14} /> {copied ? 'Copied!' : 'Copy link'}</button>
                    <a className="h2c-btn h2c-btn-ghost h2c-btn-sm" href={parent.link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Parent demo screen</a>
                    <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={createParentLink} disabled={busyLink}>
                      <RefreshCw size={14} className={busyLink ? 'h2c-spin' : ''} /> {parentLinkExpired ? 'Resend fresh link' : 'Resend'}
                    </button>
                  </div>
                  <p className="h2c-parent-link-note"><ShieldCheck size={13} /> The link only opens this one booking's demo confirmation screen and expires automatically. Addresses, mobile numbers and OTP are never placed in the link.</p>
                </div>
              ) : (
                <div className="h2c-parent-link empty">
                  <p>{parent.linkError || 'No parent confirmation link exists for this booking yet.'}</p>
                  <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={createParentLink} disabled={busyLink}>
                    {busyLink ? <RefreshCw size={14} className="h2c-spin" /> : <Link2 size={14} />} {busyLink ? 'Creating link…' : 'Create parent link'}
                  </button>
                </div>
              )
            )}
            {!cancelled && parentStatus === 'ready' && (
              <p className="h2c-aside-note"><CheckCircle2 size={14} /> Parent responded {parent.respondedAt ? `at ${formatDateTimeShort(parent.respondedAt)}` : 'with Food Ready'}. The confirmation link is no longer needed.</p>
            )}
          </section>

          <section className="h2c-card h2c-partner-card">
            <div className="h2c-side-card-head">
              <span className="h2c-side-icon"><Bike size={18} /></span>
              <div><small>DELIVERY PARTNER</small><b>{partner ? 'Your delivery partner' : 'Partner not assigned yet'}</b></div>
            </div>
            {partner ? (
              <>
                <div className="h2c-partner-row">
                  <span className="h2c-avatar" style={{ background: partner.color || '#fc8019' }}>{partner.initials || 'DP'}</span>
                  <div className="h2c-partner-info">
                    <b>{partner.name}</b>
                    <small><Star size={12} /> {partner.rating} · {partner.vehicle}</small>
                    <small><Phone size={12} /> {partner.phoneMasked}</small>
                  </div>
                  {booking.tracking?.assignedAt && <span className="h2c-partner-assigned">Assigned {formatTimeFromDate(booking.tracking.assignedAt)}</span>}
                </div>
                <p className="h2c-partner-note"><ShieldCheck size={14} /> Carries your sealed lunchbox upright in a thermal bag and never opens it. Demo partner details are masked.</p>
              </>
            ) : (
              <div className="h2c-partner-wait">
                <span className="h2c-wait-pulse"><Clock3 size={17} /></span>
                <p>{cancelled ? 'No partner was dispatched for this cancelled booking.' : partnerWaitingReason}</p>
              </div>
            )}
          </section>

          <section className="h2c-card h2c-otp-card">
            <div className="h2c-side-card-head">
              <span className="h2c-side-icon"><KeyRound size={18} /></span>
              <div><small>DELIVERY OTP</small><b>Share only at handover</b></div>
              <em className="h2c-sim-tag">DEMO</em>
            </div>
            {cancelled ? (
              <p className="h2c-aside-note">This booking was cancelled, so no OTP handover is needed.</p>
            ) : (
              <>
                <div className="h2c-otp-boxes" aria-label="Your 4-digit delivery OTP">
                  {otpDigits.map((digit, index) => <span key={index}>{digit}</span>)}
                </div>
                {stage < 7 ? (
                  <p className="h2c-aside-note">
                    <LockKeyhole size={14} /> {stage < 6
                      ? 'Keep this OTP private. The verification form unlocks when your partner reaches college.'
                      : 'Your partner is on the way. Verify this OTP when they reach your college gate.'}
                  </p>
                ) : stage === 7 ? (
                  <>
                    <p className="h2c-aside-note active"><KeyRound size={14} /> Partner has reached {booking.college?.gate || 'your college gate'}. Enter the 4-digit OTP above to verify handover.</p>
                    <form className="h2c-otp-form" onSubmit={handleVerifyOtp}>
                      <input
                        value={otpInput}
                        onChange={event => { setOtpInput(event.target.value.replace(/\D/g, '').slice(0, 4)); setOtpError('') }}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={4}
                        placeholder="• • • •"
                        aria-label="Enter 4-digit delivery OTP"
                      />
                      <button type="submit" className="h2c-btn h2c-btn-primary h2c-btn-sm" disabled={otpInput.length !== 4}><UserCheck size={15} /> Verify OTP</button>
                    </form>
                    {otpError && <small className="h2c-field-error" role="alert"><CircleAlert size={13} /> {otpError}</small>}
                  </>
                ) : (
                  <p className="h2c-aside-note active"><CheckCircle2 size={14} /> OTP verified{booking.tracking?.otpVerifiedAt ? ` at ${formatTimeFromDate(booking.tracking.otpVerifiedAt)}` : ''}. Lunchbox handed over successfully.</p>
                )}
              </>
            )}
          </section>

          <section className="h2c-card h2c-bill-card">
            <div className="h2c-side-card-head">
              <span className="h2c-side-icon"><Receipt size={18} /></span>
              <div><small>BILL &amp; PAYMENT</small><b>{cancelled ? 'Refund summary' : 'Fare breakdown'}</b></div>
              <em className="h2c-sim-tag">SIMULATED</em>
            </div>

            <div className="h2c-bill-route">
              <div><span className="h2c-bill-dot pickup"><Home size={12} /></span><p><b>Pickup</b><small>{[booking.pickup?.line, booking.pickup?.main, booking.pickup?.detail].filter(Boolean).join(', ')}</small><em>Sender: {booking.pickup?.senderName} · {maskMobile(booking.pickup?.mobile)}</em></p></div>
              <div><span className="h2c-bill-dot college"><School size={12} /></span><p><b>Drop · {booking.college?.name}</b><small>{[booking.college?.line, booking.college?.main, booking.college?.detail].filter(Boolean).join(', ')}</small><em>Student: {booking.college?.studentName} · {maskMobile(booking.college?.mobile)} · {booking.college?.gate}</em></p></div>
            </div>
            {booking.pickup?.instructions && <p className="h2c-bill-note"><ClipboardCheck size={13} /> Pickup note: {booking.pickup.instructions}</p>}

            <div className="h2c-bill-rows">
              {fees.lines.map((line, index) => (
                <div className="h2c-bill-row" key={`${line.label}-${index}`}>
                  <span>{line.label}</span>
                  <b>{formatRupees(line.amount)}</b>
                </div>
              ))}
              <div className="h2c-bill-row total">
                <span>{fees.poolSize > 1 ? `Pooled share (${fees.poolSize} students)` : `${optionLabel} fare`}</span>
                <b>{formatRupees(fees.total)}</b>
              </div>
              {paidAmount !== fees.total && (
                <div className="h2c-bill-row"><span>Total simulated payments made</span><b>{formatRupees(paidAmount)}</b></div>
              )}
              {adjustments.map(adjustment => (
                <div className="h2c-bill-row credit" key={adjustment.id || `${adjustment.type}-${adjustment.at}`}>
                  <span>
                    {adjustment.type === 'pool_credit'
                      ? `Pool savings credited${adjustment.poolSize ? ` (${adjustment.poolSize} students)` : ''}`
                      : adjustment.type === 'express_upgrade'
                        ? 'Express upgrade paid (simulated)'
                        : adjustment.type === 'cancel_refund'
                          ? 'Cancellation refund (simulated)'
                          : 'Adjustment'}
                  </span>
                  <b>{adjustment.type === 'express_upgrade' ? '+' : '−'}{formatRupees(adjustment.amount)}</b>
                </div>
              ))}
              {cancelled && refundedTotal > 0 && !adjustments.some(item => item.type === 'cancel_refund') && (
                <div className="h2c-bill-row credit"><span>Cancellation refund (simulated)</span><b>−{formatRupees(refundedTotal)}</b></div>
              )}
              <div className="h2c-bill-row net">
                <span>{cancelled ? 'Net amount paid after refund' : 'Net amount paid'}</span>
                <b>{formatRupees(cancelled ? 0 : netPaid)}</b>
              </div>
            </div>

            {baseline && (
              <div className={`h2c-bill-compare ${savingsVsRestaurant > 0 ? 'good' : 'warn'}`}>
                <Sparkles size={15} />
                <div>
                  <b>{savingsVsRestaurant > 0 ? `You saved ${formatRupees(savingsVsRestaurant)} vs a restaurant meal` : `Cheapest live restaurant meal is ${formatRupees(Math.abs(savingsVsRestaurant))} cheaper`}</b>
                  <small>{baseline.dishName}: {formatRupees(baseline.dishPrice)} + {formatRupees(baseline.deliveryFee)} delivery = {formatRupees(baseline.total)}{savingsVsRestaurant <= 0 ? ' (H2C still wins on homemade food and pooled savings)' : ''}</small>
                </div>
              </div>
            )}

            <div className="h2c-bill-meta">
              <span>Method: <b>{booking.payment?.method}</b></span>
              <span>Txn: <b>{booking.payment?.txnId}</b></span>
              <span>Status: <b>{cancelled ? (refundedTotal > 0 ? 'Refunded (simulated)' : 'Cancelled') : booking.payment?.status === 'paid' ? 'Paid (simulated)' : booking.payment?.status}</b></span>
              <span>Paid: <b>{formatDateTimeShort(booking.payment?.paidAt)}</b></span>
            </div>
          </section>

          {canCancel && (
            <section className="h2c-card h2c-cancel-card">
              {!showCancel ? (
                <>
                  <button type="button" className="h2c-btn h2c-btn-danger h2c-btn-block" onClick={() => setShowCancel(true)}><CircleX size={16} /> Cancel booking</button>
                  <p className="h2c-aside-note center">Free simulated refund any time before the lunchbox is on the way.</p>
                </>
              ) : (
                <div className="h2c-cancel-confirm">
                  <b><CircleAlert size={15} /> Cancel this lunchbox delivery?</b>
                  <p>You will get a simulated refund of <b>{formatRupees(Math.max(0, paidAmount - refundedTotal))}</b> to {booking.payment?.method}{poolCredits > 0 ? ` (pool savings of ${formatRupees(poolCredits)} were already credited separately)` : ''} and your BudgetBuddy spending is adjusted automatically.</p>
                  <label className="h2c-field">
                    <span className="h2c-field-label">Reason</span>
                    <select value={cancelReason} onChange={event => setCancelReason(event.target.value)}>
                      {CANCEL_REASONS.map(reason => <option key={reason} value={reason}>{reason}</option>)}
                    </select>
                  </label>
                  <input value={cancelNote} onChange={event => setCancelNote(event.target.value)} placeholder="Add a note (optional)" maxLength={80} aria-label="Cancellation note" />
                  <div className="h2c-cancel-actions">
                    <button type="button" className="h2c-btn h2c-btn-danger h2c-btn-sm" onClick={confirmCancel}><CircleX size={14} /> Confirm cancellation</button>
                    <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => setShowCancel(false)}>Keep booking</button>
                  </div>
                </div>
              )}
            </section>
          )}
          {cancelled && booking.refund && (
            <section className="h2c-card h2c-refund-card">
              <div className="h2c-side-card-head">
                <span className="h2c-side-icon"><BadgeIndianRupee size={18} /></span>
                <div><small>REFUND DETAILS</small><b>Simulated refund completed</b></div>
              </div>
              <div className="h2c-bill-rows">
                <div className="h2c-bill-row"><span>Total paid</span><b>{formatRupees(booking.refund.totalPaid)}</b></div>
                <div className="h2c-bill-row credit"><span>Total refunded (simulated)</span><b>−{formatRupees(booking.refund.totalRefunded)}</b></div>
                <div className="h2c-bill-row net"><span>Net paid</span><b>{formatRupees(Math.max(0, booking.refund.totalPaid - booking.refund.totalRefunded))}</b></div>
              </div>
              <p className="h2c-aside-note"><Info size={13} /> Refunded {formatDateTimeShort(booking.refund.at)} to {booking.payment?.method} · {booking.refund.reason}</p>
            </section>
          )}

          <div className="h2c-aside-card h2c-aside-help">
            <span className="h2c-aside-help-icon"><ShieldCheck size={19} /></span>
            <div>
              <b>Sealed lunchbox care</b>
              <p>Partners carry the lunchbox upright in a sealed thermal bag and never open it. The 4-digit OTP protects handover at {booking.college?.gate || 'your college gate'}.{active ? ' All delivery events on this page are simulated.' : ''}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Parent confirmation page (opened from the secure expiring link)    */
/* ------------------------------------------------------------------ */

export function H2CParentPage({ onExit, bookings = [], onParentAction }) {
  const [params] = useState(() => {
    try {
      return new URLSearchParams(window.location.search)
    } catch {
      return new URLSearchParams()
    }
  })
  const bookingId = String(params.get('booking') || '').trim().toUpperCase()
  const token = String(params.get('token') || '').trim()

  const [status, setStatus] = useState(() => (bookingId && token ? 'verifying' : 'error'))
  const [meta, setMeta] = useState(null)
  const [expiresAt, setExpiresAt] = useState(null)
  const [error, setError] = useState(() => (bookingId && token ? '' : 'This confirmation link is incomplete. Ask the student to resend a fresh link from their tracking dashboard.'))
  const [errorCode, setErrorCode] = useState(() => (bookingId && token ? '' : 'invalid'))
  const [submitting, setSubmitting] = useState('')
  const [actionError, setActionError] = useState('')
  const [localResponse, setLocalResponse] = useState('')
  const [ack, setAck] = useState(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!bookingId || !token) return undefined
    let alive = true
    setStatus('verifying')
    setError('')
    setErrorCode('')
    const run = async () => {
      try {
        const response = await fetch('/api/h2c', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'verify-link', bookingId, token }),
        })
        const data = await response.json().catch(() => ({}))
        if (!alive) return
        if (response.ok && data.ok) {
          setStatus('ready')
          setMeta(data.meta || {})
          setExpiresAt(data.expiresAt || null)
        } else {
          const code = data.code === 'expired' ? 'expired' : 'invalid'
          setStatus(code === 'expired' ? 'expired' : 'error')
          setErrorCode(code)
          setError(data.error || (code === 'expired' ? 'This confirmation link has expired.' : 'This confirmation link is not valid.'))
        }
      } catch {
        if (!alive) return
        setStatus('error')
        setErrorCode('network')
        setError('Could not reach the secure link service. Check your connection and try again.')
      }
    }
    run()
    return () => { alive = false }
  }, [bookingId, token])

  const localBooking = useMemo(() => (bookings || []).find(booking => booking.id === bookingId) || null, [bookings, bookingId])
  const localCancelled = Boolean(localBooking?.cancelled)
  const localStage = Number(localBooking?.stage) || 0
  const localParentStatus = localBooking?.parentStatus || ''
  const localCancelByParent = localCancelled && localBooking?.cancelledBy === 'parent'
  const localCancelByStudent = localCancelled && localBooking?.cancelledBy !== 'parent'
  const activeResponse = localResponse
    || (localCancelByParent ? 'cancel' : '')
    || (!localCancelled && ['ready', 'preparing'].includes(localParentStatus) ? localParentStatus : '')
  const completed = Boolean(localBooking) && !localCancelled && localStage >= 9
  const partnerAlreadyAssigned = Boolean(localBooking) && !localCancelled && localStage >= 3
  const locked = Boolean(localBooking) && (localCancelled || localStage >= 3)
  const expiresDate = expiresAt ? new Date(expiresAt) : null
  const remainingMs = expiresDate && Number.isFinite(expiresDate.getTime()) ? expiresDate.getTime() - now.getTime() : null

  useEffect(() => {
    if (status === 'ready' && remainingMs !== null && remainingMs <= 0) {
      setStatus('expired')
      setErrorCode('expired')
      setError('This confirmation link has expired. Ask the student to open their tracking dashboard and tap Resend to create a fresh link.')
    }
  }, [status, remainingMs])

  const handleAction = async parentAction => {
    if (submitting || locked) return
    setSubmitting(parentAction)
    setActionError('')
    try {
      const response = await fetch('/api/h2c', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'parent-action', bookingId, token, parentAction }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) {
        if (data.code === 'expired') {
          setStatus('expired')
          setErrorCode('expired')
          setError(data.error || 'This confirmation link has expired.')
          return
        }
        if (data.code === 'invalid') {
          setStatus('error')
          setErrorCode('invalid')
          setError(data.error || 'This confirmation link is not valid.')
          return
        }
        setActionError(data.error || 'Could not record your response. Please try again.')
        return
      }
      if (onParentAction) onParentAction(bookingId, parentAction)
      setLocalResponse(parentAction)
      setAck({ action: parentAction, message: data.message, at: data.acknowledgedAt })
      setConfirmCancel(false)
    } catch {
      setActionError('Network error — could not reach the H2C service. Please try again.')
    } finally {
      setSubmitting('')
    }
  }

  const shell = content => (
    <div className="h2c-parent-page">
      <header className="h2c-parent-topbar">
        <button type="button" className="h2c-back-link" onClick={onExit}><ArrowLeft size={16} /> Back to Swiggy</button>
        <span className="h2c-sim-tag">DEMO PARENT SCREEN</span>
      </header>
      <div className="h2c-parent-shell">{content}</div>
    </div>
  )

  if (status === 'verifying') {
    return shell(
      <div className="h2c-card h2c-parent-center">
        <span className="h2c-parent-state-icon verifying"><RefreshCw size={26} className="h2c-spin" /></span>
        <h1>Verifying your secure link…</h1>
        <p>Checking the signature and expiry of this parent confirmation link.</p>
      </div>
    )
  }

  if (status === 'expired' || status === 'error') {
    const expired = status === 'expired'
    return shell(
      <div className="h2c-card h2c-parent-center">
        <span className={`h2c-parent-state-icon ${expired ? 'expired' : 'invalid'}`}>{expired ? <Timer size={28} /> : <ShieldAlert size={28} />}</span>
        <span className="h2c-home-label"><LunchboxIcon size={15} /> HOME 2 CAMPUS</span>
        <h1>{expired ? 'This confirmation link has expired' : 'This confirmation link is not valid'}</h1>
        <p>{error}</p>
        {expired && (
          <p className="h2c-parent-help"><Info size={15} /> Parent links expire automatically for safety. Ask the student to open their H2C tracking dashboard and tap <b>Resend</b> to generate a fresh secure link.</p>
        )}
        {!expired && errorCode !== 'network' && (
          <p className="h2c-parent-help"><Info size={15} /> Links are single-booking and signed. Make sure you opened the complete link shared from the student&apos;s tracking dashboard.</p>
        )}
        <button type="button" className="h2c-btn h2c-btn-primary" onClick={onExit}><ArrowLeft size={16} /> Back to Swiggy</button>
      </div>
    )
  }

  const parentMeta = meta || {}
  const ttlLabel = remainingMs !== null ? formatCountdown(remainingMs) : '—'
  const responseLockedReason = completed
    ? 'This lunchbox has already been delivered.'
    : localCancelByStudent
      ? 'The student cancelled this booking, so no confirmation is needed.'
      : partnerAlreadyAssigned
        ? 'A delivery partner has already been assigned, so this confirmation is locked. Cancel is no longer available from this link.'
        : localCancelled
          ? 'This booking is already cancelled.'
          : ''

  return shell(
    <>
      <div className="h2c-parent-hero">
        <span className="h2c-home-label"><LunchboxIcon size={15} /> HOME 2 CAMPUS · PARENT CONFIRMATION</span>
        <h1>Confirm {parentMeta.studentName || 'your child'}&apos;s lunchbox</h1>
        <p>
          {parentMeta.studentName || 'Your child'} booked an H2C lunchbox delivery from your home to <b>{parentMeta.collegeName || 'college'}</b>.
          Tell us when the homemade lunch is ready — a delivery partner is dispatched <b>only after you confirm Food Ready</b>.
        </p>
        <div className="h2c-parent-secure">
          <span><LockKeyhole size={14} /> Secure signed link</span>
          <span><Timer size={14} /> {remainingMs !== null ? `Expires in ${ttlLabel}` : 'Single-booking link'}</span>
          {expiresDate && Number.isFinite(expiresDate.getTime()) && <span>Valid until {formatTimeFromDate(expiresDate)}</span>}
        </div>
      </div>

      <div className="h2c-parent-grid">
        <section className="h2c-card h2c-parent-details" aria-labelledby="h2c-parent-details-title">
          <div className="h2c-card-head compact">
            <span className="h2c-step-chip"><ClipboardCheck size={19} /></span>
            <div>
              <small>BOOKING SUMMARY</small>
              <h2 id="h2c-parent-details-title">Today&apos;s lunchbox</h2>
            </div>
          </div>
          <dl className="h2c-parent-facts">
            <div><dt><GraduationCap size={15} /> Student</dt><dd>{parentMeta.studentName || 'Student'}</dd></div>
            <div><dt><Home size={15} /> Pickup area</dt><dd>{parentMeta.pickupMain || 'Home'}</dd></div>
            <div><dt><School size={15} /> College</dt><dd>{parentMeta.collegeName || 'College'}{parentMeta.collegeMain ? ` · ${parentMeta.collegeMain}` : ''}</dd></div>
            <div><dt><MapPin size={15} /> Collection point</dt><dd>{parentMeta.gate || 'College gate'}</dd></div>
            <div><dt><CalendarClock size={15} /> Delivery</dt><dd>{parentMeta.deliveryLabel || 'Today'}</dd></div>
            <div><dt><Receipt size={15} /> Booking ID</dt><dd className="mono">{bookingId}</dd></div>
          </dl>
          {localBooking && (
            <div className="h2c-parent-live">
              <span className={`h2c-pool-badge pool-${localCancelled ? 'cancelled' : 'open'}`}><StatusPill booking={localBooking} now={now} /></span>
              <small>Live status from the student&apos;s tracking dashboard{localParentStatus === 'ready' ? ' · food marked ready' : ''}</small>
            </div>
          )}
          <p className="h2c-parent-privacy">
            <ShieldCheck size={15} /> For privacy, this link never contains your full home address, mobile numbers or the delivery OTP.
          </p>
        </section>

        <section className="h2c-card h2c-parent-choose" aria-labelledby="h2c-parent-choose-title">
          <div className="h2c-card-head compact">
            <span className="h2c-step-chip"><ChefHat size={19} /></span>
            <div>
              <small>YOUR RESPONSE</small>
              <h2 id="h2c-parent-choose-title">Is the lunchbox ready?</h2>
              <p>Sealed, labelled and kept ready at home means the partner can be dispatched.</p>
            </div>
          </div>

          {activeResponse === 'ready' && (
            <div className="h2c-parent-status tone-ok">
              <CheckCircle2 size={19} />
              <div>
                <b>Food Ready — partner dispatch started</b>
                <p>The student&apos;s tracking dashboard now moves to <b>Food Ready</b> and a delivery partner is assigned within moments{parentMeta.gate ? ` to collect from ${parentMeta.pickupMain || 'home'} and deliver at ${parentMeta.gate}` : ''}.</p>
              </div>
            </div>
          )}
          {activeResponse === 'preparing' && (
            <div className="h2c-parent-status tone-warn">
              <Clock3 size={19} />
              <div>
                <b>Marked as Preparing</b>
                <p>No delivery partner will be dispatched yet. When the lunchbox is packed and sealed, tap <b>Food Ready</b> below.</p>
              </div>
            </div>
          )}
          {activeResponse === 'cancel' && (
            <div className="h2c-parent-status tone-danger">
              <CircleX size={19} />
              <div>
                <b>Lunch delivery cancelled</b>
                <p>The booking is cancelled and the student&apos;s simulated payment is fully refunded. The refund is reflected in BudgetBuddy automatically.</p>
              </div>
            </div>
          )}
          {locked && responseLockedReason && activeResponse === '' && (
            <div className="h2c-parent-status tone-neutral">
              <Info size={19} />
              <div><b>No action available</b><p>{responseLockedReason}</p></div>
            </div>
          )}

          {!locked && (
            <div className="h2c-parent-options" role="group" aria-label="Parent confirmation options">
              <button
                type="button"
                className={`h2c-parent-option ready ${activeResponse === 'ready' ? 'selected' : ''}`}
                onClick={() => handleAction('ready')}
                disabled={Boolean(submitting) || activeResponse === 'ready'}
                aria-pressed={activeResponse === 'ready'}
              >
                <span className="h2c-parent-option-icon"><PackageCheck size={22} /></span>
                <span className="h2c-parent-option-copy">
                  <b>{submitting === 'ready' ? 'Confirming Food Ready…' : 'Food Ready'}</b>
                  <small>The lunchbox is packed, sealed and ready at home. Dispatch the delivery partner now.</small>
                </span>
                <span className="h2c-parent-option-go">{submitting === 'ready' ? <RefreshCw size={17} className="h2c-spin" /> : activeResponse === 'ready' ? <Check size={17} /> : <ChevronRight size={18} />}</span>
              </button>

              <button
                type="button"
                className={`h2c-parent-option preparing ${activeResponse === 'preparing' ? 'selected' : ''}`}
                onClick={() => handleAction('preparing')}
                disabled={Boolean(submitting) || activeResponse === 'preparing' || activeResponse === 'ready' || partnerAlreadyAssigned}
                aria-pressed={activeResponse === 'preparing'}
              >
                <span className="h2c-parent-option-icon"><Clock3 size={22} /></span>
                <span className="h2c-parent-option-copy">
                  <b>{submitting === 'preparing' ? 'Saving response…' : 'Preparing'}</b>
                  <small>Still packing the lunch. Wait before dispatching a partner — you can mark Food Ready once it is sealed.</small>
                </span>
                <span className="h2c-parent-option-go">{submitting === 'preparing' ? <RefreshCw size={17} className="h2c-spin" /> : activeResponse === 'preparing' ? <Check size={17} /> : <ChevronRight size={18} />}</span>
              </button>

              <button
                type="button"
                className="h2c-parent-option cancel"
                onClick={() => setConfirmCancel(true)}
                disabled={Boolean(submitting)}
              >
                <span className="h2c-parent-option-icon"><CircleX size={22} /></span>
                <span className="h2c-parent-option-copy">
                  <b>{submitting === 'cancel' ? 'Cancelling delivery…' : 'Cancel'}</b>
                  <small>Cancel today&apos;s lunch delivery. The student receives a full simulated refund.</small>
                </span>
                <span className="h2c-parent-option-go">{submitting === 'cancel' ? <RefreshCw size={17} className="h2c-spin" /> : <ChevronRight size={18} />}</span>
              </button>
            </div>
          )}

          {confirmCancel && !locked && (
            <div className="h2c-parent-confirm-cancel" role="alertdialog" aria-label="Confirm cancellation">
              <b><CircleAlert size={16} /> Cancel {parentMeta.studentName || 'the student'}&apos;s lunch delivery?</b>
              <p>The booking will be cancelled immediately and the simulated payment is refunded in full. This cannot be undone.</p>
              <div>
                <button type="button" className="h2c-btn h2c-btn-danger h2c-btn-sm" onClick={() => handleAction('cancel')} disabled={Boolean(submitting)}>
                  {submitting === 'cancel' ? <RefreshCw size={14} className="h2c-spin" /> : <CircleX size={14} />} Yes, cancel delivery
                </button>
                <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => setConfirmCancel(false)} disabled={Boolean(submitting)}>No, keep it</button>
              </div>
            </div>
          )}

          {actionError && <div className="h2c-alert error" role="alert"><CircleAlert size={17} /><span>{actionError}</span></div>}

          {ack && (
            <div className={`h2c-parent-ack ${ack.action === 'cancel' ? 'cancel' : 'ok'}`} role="status">
              {ack.action === 'cancel' ? <CircleX size={18} /> : ack.action === 'preparing' ? <Clock3 size={18} /> : <CheckCircle2 size={18} />}
              <span>
                <b>{ack.message}</b>
                <small>
                  Responded {ack.at ? formatTimeFromDate(ack.at) : 'just now'} · {localBooking
                    ? 'The student’s tracking dashboard updates automatically in this browser.'
                    : 'Demo note: status syncs automatically when student & parent share this browser session.'}
                </small>
              </span>
            </div>
          )}

          {locked && activeResponse === 'ready' && responseLockedReason && (
            <p className="h2c-parent-help"><Info size={15} /> {responseLockedReason}</p>
          )}
        </section>
      </div>

    </>
  )
}

/* ------------------------------------------------------------------ */
/* Account → H2C profile panel                                        */
/* ------------------------------------------------------------------ */

function profileHomeToForm(home) {
  return {
    line: home?.line || '',
    main: home?.main || '',
    detail: home?.detail || '',
    lat: Number.isFinite(Number(home?.lat)) ? Number(home.lat) : null,
    lng: Number.isFinite(Number(home?.lng)) ? Number(home.lng) : null,
    senderName: home?.senderName || '',
    mobile: sanitizeMobile(home?.mobile || ''),
    instructions: home?.instructions || '',
  }
}

function profileCollegeToForm(college) {
  return {
    name: college?.name || '',
    line: college?.line || '',
    main: college?.main || '',
    detail: college?.detail || '',
    lat: Number.isFinite(Number(college?.lat)) ? Number(college.lat) : null,
    lng: Number.isFinite(Number(college?.lng)) ? Number(college.lng) : null,
    studentName: college?.studentName || '',
    mobile: sanitizeMobile(college?.mobile || ''),
    gate: college?.gate || '',
    lunchBreak: isValidTime(college?.lunchBreak) ? college.lunchBreak : '13:30',
    preferredDeliveryTime: isValidTime(college?.preferredDeliveryTime) ? college.preferredDeliveryTime : '12:30',
  }
}

export function H2CProfilePanel({
  profile,
  bookings = [],
  now = new Date(),
  onBookAgain,
  onTrack,
  onNewBooking,
  onSaveProfile,
  LocationModal,
}) {
  const [editing, setEditing] = useState('')
  const [homeForm, setHomeForm] = useState(() => profileHomeToForm(profile?.home))
  const [collegeForm, setCollegeForm] = useState(() => profileCollegeToForm(profile?.college))
  const [errors, setErrors] = useState({})
  const [picker, setPicker] = useState(null)
  const [notice, setNotice] = useState('')

  const safeBookings = Array.isArray(bookings) ? bookings : []
  const activeBookings = safeBookings
    .filter(booking => isActiveBooking(booking))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const scheduledSlots = safeBookings
    .flatMap(booking => getScheduledDatesForBooking(booking).map(slot => ({ ...slot, booking })))
    .sort((a, b) => `${a.date}-${a.time}`.localeCompare(`${b.date}-${b.time}`))
  const historyBookings = safeBookings
    .filter(booking => booking.cancelled || Number(booking.stage) >= 9)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
  const deliveredCount = safeBookings.filter(booking => !booking.cancelled && Number(booking.stage) >= 9).length
  const totalSavings = safeBookings.reduce((sum, booking) => {
    if (booking.cancelled) return sum
    const baselineTotal = Number(booking.savings?.restaurantBaseline?.total) || 0
    const net = Math.max(0, (Number(booking.payment?.paidAmount) || 0) - (Number(booking.payment?.refunded) || 0))
    return sum + (baselineTotal ? Math.max(0, baselineTotal - net) : 0)
  }, 0)
  const poolSavingsTotal = safeBookings.reduce((sum, booking) => {
    if (booking.cancelled || booking.delivery?.option !== 'pooled') return sum
    const expressTotal = calculateFees({ distanceKm: Number(booking.delivery?.distanceKm) || 0 }, 'express', 1).total
    return sum + Math.max(0, expressTotal - (Number(booking.delivery?.total) || 0))
  }, 0)

  const profileHome = profile?.home || null
  const profileCollege = profile?.college || null

  const startEdit = target => {
    setErrors({})
    setNotice('')
    if (target === 'home') setHomeForm(profileHomeToForm(profileHome))
    else setCollegeForm(profileCollegeToForm(profileCollege))
    setEditing(target)
  }

  const pickLocation = (target, current) => {
    if (!LocationModal) return
    setPicker({
      target,
      location: {
        main: current.main || 'Choose location',
        detail: current.detail || 'Search or pin on the map',
        lat: Number.isFinite(Number(current.lat)) ? Number(current.lat) : null,
        lng: Number.isFinite(Number(current.lng)) ? Number(current.lng) : null,
      },
    })
  }

  const handleLocationSelect = selected => {
    if (!picker || !selected) return
    const patch = {
      main: String(selected.main || '').trim(),
      detail: String(selected.detail || '').trim(),
      lat: Number.isFinite(Number(selected.lat)) ? Number(selected.lat) : null,
      lng: Number.isFinite(Number(selected.lng)) ? Number(selected.lng) : null,
    }
    if (picker.target === 'home') setHomeForm(previous => ({ ...previous, ...patch }))
    else setCollegeForm(previous => ({ ...previous, ...patch }))
    setErrors(previous => ({ ...previous, location: '', collegeLocation: '' }))
    setPicker(null)
  }

  const saveHome = () => {
    const nextErrors = {}
    if (String(homeForm.line || '').trim().length < 3) nextErrors.line = 'Enter your house / flat number and street.'
    if (!String(homeForm.main || '').trim() || !isValidCoordinate(homeForm.lat, homeForm.lng)) nextErrors.location = 'Choose the pickup area from the map or list.'
    if (String(homeForm.senderName || '').trim().length < 2) nextErrors.senderName = 'Enter the sender’s name.'
    if (!isValidMobile(homeForm.mobile)) nextErrors.mobile = 'Enter a valid 10-digit Indian mobile number.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSaveProfile({
      home: {
        line: homeForm.line.trim(),
        main: homeForm.main,
        detail: homeForm.detail,
        lat: Number(homeForm.lat),
        lng: Number(homeForm.lng),
        senderName: homeForm.senderName.trim(),
        mobile: sanitizeMobile(homeForm.mobile),
        instructions: String(homeForm.instructions || '').trim().slice(0, 200),
      },
    })
    setEditing('')
    setErrors({})
    setNotice('Home pickup details saved to your H2C profile.')
  }

  const saveCollege = () => {
    const nextErrors = {}
    const lunchLabel = isValidTime(collegeForm.lunchBreak) ? formatTime12(collegeForm.lunchBreak) : '1:30 PM'
    if (String(collegeForm.name || '').trim().length < 3) nextErrors.collegeName = 'Enter your college name.'
    if (String(collegeForm.line || '').trim().length < 3) nextErrors.collegeLine = 'Enter the college address / campus road.'
    if (!String(collegeForm.main || '').trim() || !isValidCoordinate(collegeForm.lat, collegeForm.lng)) nextErrors.collegeLocation = 'Choose the college area from the map or list.'
    if (String(collegeForm.studentName || '').trim().length < 2) nextErrors.studentName = 'Enter the student’s name.'
    if (!isValidMobile(collegeForm.mobile)) nextErrors.collegeMobile = 'Enter a valid 10-digit student mobile number.'
    if (String(collegeForm.gate || '').trim().length < 2) nextErrors.gate = 'Enter the gate or collection point.'
    if (!isValidTime(collegeForm.lunchBreak)) nextErrors.lunchBreak = 'Choose a valid lunch break time.'
    if (!isValidTime(collegeForm.preferredDeliveryTime)) nextErrors.preferredDeliveryTime = 'Choose a valid preferred delivery time.'
    else if (isValidTime(collegeForm.lunchBreak) && parseTimeToMinutes(collegeForm.preferredDeliveryTime) > parseTimeToMinutes(collegeForm.lunchBreak)) {
      nextErrors.preferredDeliveryTime = `Preferred delivery time must be at or before your ${lunchLabel} lunch break.`
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSaveProfile({
      college: {
        name: collegeForm.name.trim(),
        line: collegeForm.line.trim(),
        main: collegeForm.main,
        detail: collegeForm.detail,
        lat: Number(collegeForm.lat),
        lng: Number(collegeForm.lng),
        studentName: collegeForm.studentName.trim(),
        mobile: sanitizeMobile(collegeForm.mobile),
        gate: collegeForm.gate.trim(),
        lunchBreak: collegeForm.lunchBreak,
        preferredDeliveryTime: collegeForm.preferredDeliveryTime,
      },
    })
    setEditing('')
    setErrors({})
    setNotice('College drop details saved to your H2C profile.')
  }

  return (
    <div className="h2c-profile-panel">
      <div className="h2c-profile-head">
        <div>
          <span className="h2c-home-label"><LunchboxIcon size={15} /> HOME 2 CAMPUS</span>
          <h2>H2C lunchbox deliveries</h2>
          <p>Saved addresses, active lunchbox tracking, scheduled deliveries and savings — stored privately in this browser.</p>
        </div>
        {onNewBooking && (
          <button type="button" className="h2c-btn h2c-btn-primary" onClick={onNewBooking}><LunchboxIcon size={17} /> Bring My Lunch</button>
        )}
      </div>

      {notice && <div className="h2c-alert success" role="status"><CheckCircle2 size={17} /><span>{notice}</span></div>}

      <div className="h2c-profile-stats">
        <div><span className="h2c-stat-icon orange"><Bike size={18} /></span><small>ACTIVE BOOKINGS</small><b>{activeBookings.length}</b></div>
        <div><span className="h2c-stat-icon green"><HandCoins size={18} /></span><small>TOTAL ESTIMATED SAVINGS</small><b>{formatRupees(totalSavings)}</b></div>
        <div><span className="h2c-stat-icon blue"><Users size={18} /></span><small>POOL SAVINGS</small><b>{formatRupees(poolSavingsTotal)}</b></div>
        <div><span className="h2c-stat-icon purple"><CalendarClock size={18} /></span><small>SCHEDULED SLOTS</small><b>{scheduledSlots.length}</b></div>
        <div><span className="h2c-stat-icon teal"><PackageCheck size={18} /></span><small>DELIVERED</small><b>{deliveredCount}</b></div>
      </div>

      <section className="h2c-profile-section" aria-labelledby="h2c-profile-address-title">
        <div className="h2c-section-head">
          <div><small>SAVED ADDRESSES</small><h3 id="h2c-profile-address-title">Home pickup &amp; college drop</h3></div>
        </div>
        <div className="h2c-address-grid">
          <article className="h2c-address-card">
            {editing === 'home' ? (
              <div className="h2c-profile-form">
                <div className="h2c-address-card-head">
                  <span className="h2c-address-icon home"><Home size={18} /></span>
                  <div><small>EDIT HOME PICKUP</small><b>Pickup address &amp; sender</b></div>
                </div>
                <div className="h2c-form-grid">
                  <StepField label="House / flat / street" required error={errors.line} className="span-2">
                    <input value={homeForm.line} onChange={event => setHomeForm(previous => ({ ...previous, line: event.target.value }))} placeholder="e.g. 12, 5th Cross, Green Residency" maxLength={120} autoComplete="off" />
                  </StepField>
                  <div className="span-2">
                    <span className="h2c-field-label">Pickup area <b aria-hidden="true">*</b></span>
                    <LocationButton label="Choose pickup area" line={homeForm.line} main={homeForm.main} detail={homeForm.detail} coords={homeForm} error={errors.location} onPick={() => pickLocation('home', homeForm)} icon={<Home size={18} />} />
                  </div>
                  <StepField label="Sender name (parent / guardian)" required error={errors.senderName}>
                    <input value={homeForm.senderName} onChange={event => setHomeForm(previous => ({ ...previous, senderName: event.target.value }))} placeholder="e.g. Sunita Sharma" maxLength={60} autoComplete="off" />
                  </StepField>
                  <StepField label="Sender mobile number" required error={errors.mobile}>
                    <div className="h2c-mobile-input"><span>+91</span><input value={homeForm.mobile} onChange={event => setHomeForm(previous => ({ ...previous, mobile: sanitizeMobile(event.target.value) }))} placeholder="10-digit mobile" inputMode="numeric" maxLength={10} autoComplete="off" /></div>
                  </StepField>
                  <StepField label="Pickup instructions (optional)" className="span-2">
                    <textarea rows={2} value={homeForm.instructions} maxLength={200} placeholder="e.g. Lunchbox is sealed on the dining table. Please call at the gate." onChange={event => setHomeForm(previous => ({ ...previous, instructions: event.target.value }))} />
                  </StepField>
                </div>
                <div className="h2c-profile-form-actions">
                  <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={saveHome}><Check size={15} /> Save home address</button>
                  <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => { setEditing(''); setErrors({}) }}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div className="h2c-address-card-head">
                  <span className="h2c-address-icon home"><Home size={18} /></span>
                  <div><small>HOME PICKUP</small><b>{profileHome?.main || 'No saved home address'}</b></div>
                  <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => startEdit('home')}><Pencil size={14} /> {profileHome?.main ? 'Edit' : 'Add'}</button>
                </div>
                {profileHome?.main ? (
                  <>
                    <p className="h2c-address-line">{[profileHome.line, profileHome.main, profileHome.detail].filter(Boolean).join(', ')}</p>
                    <div className="h2c-address-meta">
                      <span><b>Sender:</b> {profileHome.senderName || '—'}</span>
                      <span><b>Mobile:</b> {profileHome.mobile ? maskMobile(profileHome.mobile) : '—'}</span>
                      {profileHome.instructions && <span><b>Instructions:</b> {profileHome.instructions}</span>}
                    </div>
                  </>
                ) : (
                  <p className="h2c-address-empty">Save your home pickup when you book an H2C lunchbox and it will appear here for faster rebooking.</p>
                )}
              </>
            )}
          </article>

          <article className="h2c-address-card">
            {editing === 'college' ? (
              <div className="h2c-profile-form">
                <div className="h2c-address-card-head">
                  <span className="h2c-address-icon college"><School size={18} /></span>
                  <div><small>EDIT COLLEGE DROP</small><b>College address &amp; student</b></div>
                </div>
                <div className="h2c-form-grid">
                  <StepField label="College name" required error={errors.collegeName} className="span-2">
                    <input value={collegeForm.name} onChange={event => setCollegeForm(previous => ({ ...previous, name: event.target.value }))} placeholder="e.g. Christ University" maxLength={120} autoComplete="off" />
                  </StepField>
                  <StepField label="College address / campus road" required error={errors.collegeLine} className="span-2">
                    <input value={collegeForm.line} onChange={event => setCollegeForm(previous => ({ ...previous, line: event.target.value }))} placeholder="e.g. Hosur Road, Dairy Circle" maxLength={120} autoComplete="off" />
                  </StepField>
                  <div className="span-2">
                    <span className="h2c-field-label">College area <b aria-hidden="true">*</b></span>
                    <LocationButton label="Choose college area" line={collegeForm.line} main={collegeForm.main} detail={collegeForm.detail} coords={collegeForm} error={errors.collegeLocation} onPick={() => pickLocation('college', collegeForm)} icon={<School size={18} />} />
                  </div>
                  <StepField label="Student name" required error={errors.studentName}>
                    <input value={collegeForm.studentName} onChange={event => setCollegeForm(previous => ({ ...previous, studentName: event.target.value }))} placeholder="e.g. Riya Sharma" maxLength={60} autoComplete="off" />
                  </StepField>
                  <StepField label="Student mobile number" required error={errors.collegeMobile}>
                    <div className="h2c-mobile-input"><span>+91</span><input value={collegeForm.mobile} onChange={event => setCollegeForm(previous => ({ ...previous, mobile: sanitizeMobile(event.target.value) }))} placeholder="10-digit mobile" inputMode="numeric" maxLength={10} autoComplete="off" /></div>
                  </StepField>
                  <StepField label="Gate / collection point" required error={errors.gate} className="span-2">
                    <input value={collegeForm.gate} onChange={event => setCollegeForm(previous => ({ ...previous, gate: event.target.value }))} placeholder="e.g. Main Gate" maxLength={100} autoComplete="off" />
                    <div className="h2c-suggestion-row">
                      {GATE_SUGGESTIONS.map(gate => (
                        <button type="button" key={gate} className={collegeForm.gate === gate ? 'selected' : ''} onClick={() => setCollegeForm(previous => ({ ...previous, gate }))}>{gate}</button>
                      ))}
                    </div>
                  </StepField>
                  <StepField label="Lunch break time" required error={errors.lunchBreak}>
                    <input type="time" value={collegeForm.lunchBreak} onChange={event => setCollegeForm(previous => ({ ...previous, lunchBreak: event.target.value }))} />
                  </StepField>
                  <StepField label="Preferred delivery time" required error={errors.preferredDeliveryTime}>
                    <input type="time" value={collegeForm.preferredDeliveryTime} onChange={event => setCollegeForm(previous => ({ ...previous, preferredDeliveryTime: event.target.value }))} />
                  </StepField>
                </div>
                <div className="h2c-profile-form-actions">
                  <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={saveCollege}><Check size={15} /> Save college details</button>
                  <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => { setEditing(''); setErrors({}) }}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div className="h2c-address-card-head">
                  <span className="h2c-address-icon college"><School size={18} /></span>
                  <div><small>COLLEGE DROP</small><b>{profileCollege?.name || 'No saved college details'}</b></div>
                  <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => startEdit('college')}><Pencil size={14} /> {profileCollege?.name ? 'Edit' : 'Add'}</button>
                </div>
                {profileCollege?.name ? (
                  <>
                    <p className="h2c-address-line">{[profileCollege.line, profileCollege.main, profileCollege.detail].filter(Boolean).join(', ') || profileCollege.name}</p>
                    <div className="h2c-address-meta">
                      <span><b>Student:</b> {profileCollege.studentName || '—'}</span>
                      <span><b>Mobile:</b> {profileCollege.mobile ? maskMobile(profileCollege.mobile) : '—'}</span>
                      <span><b>Gate:</b> {profileCollege.gate || '—'}</span>
                      <span><b>Lunch break:</b> {formatTime12(profileCollege.lunchBreak || '13:30')} · <b>Preferred:</b> {formatTime12(profileCollege.preferredDeliveryTime || '12:30')}</span>
                    </div>
                  </>
                ) : (
                  <p className="h2c-address-empty">Save your college name, gate and lunch break timings to prefill every new H2C booking.</p>
                )}
              </>
            )}
          </article>
        </div>
      </section>

      <section className="h2c-profile-section" aria-labelledby="h2c-profile-active-title">
        <div className="h2c-section-head">
          <div><small>ACTIVE BOOKINGS</small><h3 id="h2c-profile-active-title">Track your lunchbox</h3></div>
          <span>{activeBookings.length} active</span>
        </div>
        {activeBookings.length === 0 ? (
          <div className="h2c-empty-card small">
            <span className="h2c-empty-icon"><Bike size={22} /></span>
            <div><b>No active lunchbox deliveries</b><p>Start an H2C booking to send a homemade lunch to college.</p></div>
          </div>
        ) : (
          <div className="h2c-profile-bookings">
            {activeBookings.map(booking => (
              <article className="h2c-profile-booking" key={booking.id}>
                <div className="h2c-profile-booking-top">
                  <span className="h2c-booking-id"><LunchboxIcon size={15} /> {booking.id}</span>
                  <StatusPill booking={booking} now={now} />
                </div>
                <div className="h2c-booking-route">
                  <b>{booking.pickup.main || 'Home'}</b>
                  <ArrowRight size={14} />
                  <b>{booking.college.name || 'College'}</b>
                </div>
                <div className="h2c-booking-meta">
                  <span>{OPTION_LABELS[booking.delivery.option] || 'Delivery'}</span>
                  <span>{formatRupees(booking.delivery.total)}{booking.delivery.option === 'pooled' && booking.delivery.poolSize > 1 ? ` · ${booking.delivery.poolSize} students` : ''}</span>
                  <span>{booking.delivery.option === 'scheduled' ? `${formatDateLabel(booking.delivery.scheduledDate)} · ${formatTime12(booking.delivery.scheduledTime)}` : `ETA ${formatTimeFromDate(booking.delivery.estimatedArrivalAt) || '—'}`}</span>
                </div>
                <div className="h2c-booking-actions">
                  <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={() => onTrack(booking.id)}><Navigation size={14} /> Track delivery</button>
                  <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => onBookAgain(booking)}><Repeat size={14} /> Book Again</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="h2c-profile-section" aria-labelledby="h2c-profile-scheduled-title">
        <div className="h2c-section-head">
          <div><small>SCHEDULED DELIVERIES</small><h3 id="h2c-profile-scheduled-title">Upcoming lunchbox slots</h3></div>
          <span>{scheduledSlots.length} slot{scheduledSlots.length === 1 ? '' : 's'}</span>
        </div>
        {scheduledSlots.length === 0 ? (
          <div className="h2c-empty-card small">
            <span className="h2c-empty-icon purple"><CalendarClock size={22} /></span>
            <div><b>No scheduled deliveries</b><p>Choose Scheduled Delivery in H2C to plan future or recurring weekday lunches.</p></div>
          </div>
        ) : (
          <div className="h2c-schedule-list h2c-profile-schedule">
            {scheduledSlots.slice(0, 8).map((slot, index) => (
              <div key={`${slot.booking.id}-${slot.date}-${slot.time}-${index}`} className={`h2c-schedule-row ${slot.primary ? 'primary' : ''}`}>
                <span><CalendarDays size={15} /></span>
                <div>
                  <b>{formatDateLabel(slot.date, { weekday: true })} · {formatTime12(slot.time)}</b>
                  <small>{slot.booking.college.name} · {slot.primary ? 'Paid slot for' : 'Recurring delivery ·'} {slot.booking.id}</small>
                </div>
                <StatusPill booking={slot.booking} now={now} />
                <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => onTrack(slot.booking.id)}>Manage <ChevronRight size={14} /></button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="h2c-profile-section" aria-labelledby="h2c-profile-history-title">
        <div className="h2c-section-head">
          <div><small>DELIVERY HISTORY</small><h3 id="h2c-profile-history-title">Past &amp; cancelled lunchbox deliveries</h3></div>
          <span>{historyBookings.length} total</span>
        </div>
        {historyBookings.length === 0 ? (
          <div className="h2c-empty-card small">
            <span className="h2c-empty-icon green"><PackageCheck size={22} /></span>
            <div><b>No delivery history yet</b><p>Delivered and cancelled H2C bookings will be listed here with their savings.</p></div>
          </div>
        ) : (
          <div className="h2c-history-table-wrap">
            <table className="h2c-history-table">
              <thead>
                <tr><th>Booking</th><th>Route &amp; option</th><th>Fare / refund</th><th>Status</th><th>Saved</th><th><span className="h2c-sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {historyBookings.slice(0, 20).map(booking => {
                  const net = Math.max(0, (Number(booking.payment?.paidAmount) || 0) - (Number(booking.payment?.refunded) || 0))
                  const saved = booking.cancelled ? 0 : Math.max(0, (Number(booking.savings?.restaurantBaseline?.total) || 0) - net)
                  const refunded = Number(booking.refund?.totalRefunded) || 0
                  return (
                    <tr key={booking.id}>
                      <td><b>{booking.id}</b><small>{formatDateTimeShort(booking.createdAt)}</small></td>
                      <td><b>{booking.pickup.main} → {booking.college.name}</b><small>{OPTION_LABELS[booking.delivery.option] || 'Delivery'}{booking.cancelled && booking.cancelReason ? ` · ${booking.cancelReason}` : ''}</small></td>
                      <td>
                        <b>{formatRupees(net)}{booking.cancelled && refunded > 0 ? ' net' : ''}</b>
                        <small>{booking.cancelled && refunded > 0 ? `${formatRupees(refunded)} refunded (simulated)` : booking.delivery.option === 'pooled' && booking.delivery.poolSize > 1 ? `${booking.delivery.poolSize} students pooled` : `Paid via ${booking.payment?.method || 'UPI'} (simulated)`}</small>
                      </td>
                      <td><StatusPill booking={booking} now={now} /></td>
                      <td>{saved > 0 ? <b className="h2c-saved-cell">{formatRupees(saved)}</b> : <span className="h2c-muted">—</span>}</td>
                      <td>
                        <div className="h2c-history-actions">
                          <button type="button" className="h2c-btn h2c-btn-ghost h2c-btn-sm" onClick={() => onTrack(booking.id)}>View</button>
                          <button type="button" className="h2c-btn h2c-btn-primary h2c-btn-sm" onClick={() => onBookAgain(booking)}><Repeat size={13} /> Book Again</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {picker?.target && LocationModal && (
        <LocationModal location={picker.location} onClose={() => setPicker(null)} onSelect={handleLocationSelect} />
      )}
    </div>
  )
}


