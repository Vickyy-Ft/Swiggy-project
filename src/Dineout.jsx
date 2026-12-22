import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  ShieldAlert,
  Sparkles,
  Star,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { CAMPUS_DINEOUT_SPOTS, calculateDineoutSplit } from './catalogData.js'

const OCCASION_FILTERS = ['All', 'Post-Exam Treat', 'Club Meetup', 'Birthday Squad', 'Hostel Night Out']

export function DineoutHomeBanner({ onOpenDineout, spotsCount = CAMPUS_DINEOUT_SPOTS.length, safePerDay = 0 }) {
  return (
    <section className="dineout-home-banner" aria-label="Swiggy Campus Dineout & Squad Split">
      <div className="dineout-home-copy">
        <span className="dineout-pill"><UtensilsCrossed size={14} /> SWIGGY DINEOUT · CAMPUS SQUAD</span>
        <h2>Post-exam treats &amp; club tables — pre-book up to 35% OFF + Student ID bonus</h2>
        <p>
          Calculate the exact per-person bill split across 2–12 friends before booking so your share fits your{' '}
          <b>₹{Math.round(Number(safePerDay) || 0)}/day</b> BudgetBuddy cap.
        </p>
      </div>
      <div className="dineout-home-actions">
        <button type="button" className="dineout-cta-btn" onClick={() => onOpenDineout()}>
          Explore Dineout ({spotsCount} spots) →
        </button>
      </div>
    </section>
  )
}

export function DineoutPage({
  spots = CAMPUS_DINEOUT_SPOTS,
  budgetMetrics,
  emergencyReserve = 0,
  bookings = [],
  onCreateBooking,
  onCancelBooking,
  onExit,
}) {
  const [occasion, setOccasion] = useState('All')
  const [vegOnly, setVegOnly] = useState(false)
  const [withinBudgetOnly, setWithinBudgetOnly] = useState(false)
  const [partySize, setPartySize] = useState(4)
  const [activeSpot, setActiveSpot] = useState(null)
  const [customBill, setCustomBill] = useState('')
  const [timeSlot, setTimeSlot] = useState('8:00 PM')
  const [toast, setToast] = useState('')

  const safePerDay = Math.max(0, Number(budgetMetrics?.safePerDay) || 0)
  const remaining = Math.max(0, Number(budgetMetrics?.remaining) || 0)

  const computedSpots = useMemo(() => {
    return spots.map(spot => {
      const split = calculateDineoutSplit({
        spot,
        partySize,
        dailyBudget: safePerDay,
        remainingBudget: remaining,
        emergencyReserve,
      })
      return { spot, split }
    }).filter(({ spot, split }) => {
      if (occasion !== 'All' && spot.occasion !== occasion) return false
      if (vegOnly && !spot.veg) return false
      if (withinBudgetOnly && !split.fitsDailyBudget) return false
      return true
    })
  }, [spots, occasion, vegOnly, withinBudgetOnly, partySize, safePerDay, remaining, emergencyReserve])

  const openBookingModal = (spot) => {
    const defaultGross = Math.round(((Number(spot.avgBillForTwo) || 500) * partySize) / 2)
    setActiveSpot(spot)
    setCustomBill(String(defaultGross))
    setTimeSlot(spot.timeSlots?.[1] || spot.timeSlots?.[0] || '8:00 PM')
  }

  const modalSplit = useMemo(() => {
    if (!activeSpot) return null
    const parsedBill = Number(customBill)
    return calculateDineoutSplit({
      spot: activeSpot,
      partySize,
      estimatedBill: Number.isFinite(parsedBill) && parsedBill >= 100 ? parsedBill : undefined,
      dailyBudget: safePerDay,
      remainingBudget: remaining,
      emergencyReserve,
    })
  }, [activeSpot, partySize, customBill, safePerDay, remaining, emergencyReserve])

  const confirmReservation = () => {
    if (!activeSpot || !modalSplit) return
    const record = {
      id: `DOUT-${String(Date.now()).slice(-5)}`,
      spotId: activeSpot.id,
      spotName: activeSpot.name,
      occasion: activeSpot.occasion,
      timeSlot,
      partySize: modalSplit.partySize,
      grossBill: modalSplit.grossBill,
      totalSaved: modalSplit.totalSaved,
      netBill: modalSplit.netBill,
      perPersonShare: modalSplit.perPersonShare,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    }
    onCreateBooking(record)
    setActiveSpot(null)
    setToast(`Table confirmed at ${record.spotName} (${record.timeSlot}). Your ₹${record.perPersonShare} share synced to BudgetBuddy.`)
    window.setTimeout(() => setToast(''), 5000)
  }

  return (
    <section className="dineout-page" aria-label="Swiggy Campus Dineout & Squad Split">
      <div className="dineout-topbar">
        <button type="button" className="back-button" onClick={onExit}>
          <ArrowLeft size={18} /> Back to Swiggy
        </button>
        <div className="dineout-budget-chip">
          Safe daily budget: <b>₹{safePerDay}</b> · Remaining: <b>₹{remaining}</b>
        </div>
      </div>

      <header className="dineout-hero">
        <div>
          <span className="dineout-pill"><UtensilsCrossed size={14} /> SWIGGY DINEOUT · CAMPUS HANGOUTS</span>
          <h1>Reserve campus tables &amp; split the bill before you go</h1>
          <p>
            Pre-book student group spots for post-exam treats, club meetups, and birthdays with automatic
            table discounts, verified student ID bonus, and BudgetBuddy reserve protection.
          </p>
        </div>
        <div className="dineout-squad-box">
          <small>SQUAD SIZE</small>
          <div className="dineout-stepper">
            <button type="button" onClick={() => setPartySize(s => Math.max(2, s - 1))} aria-label="Decrease squad size">
              <Minus size={16} />
            </button>
            <b>{partySize} friends</b>
            <button type="button" onClick={() => setPartySize(s => Math.min(12, s + 1))} aria-label="Increase squad size">
              <Plus size={16} />
            </button>
          </div>
          <span>Splits update live across every table below</span>
        </div>
      </header>

      {toast && (
        <div className="dineout-toast" role="status">
          <CheckCircle2 size={17} /> <span>{toast}</span>
        </div>
      )}

      <div className="filter-row">
        {OCCASION_FILTERS.map(label => (
          <button
            key={label}
            type="button"
            className={occasion === label ? 'selected' : ''}
            onClick={() => setOccasion(label)}
          >
            {label}
          </button>
        ))}
        <button type="button" className={vegOnly ? 'selected' : ''} onClick={() => setVegOnly(v => !v)}>
          Pure Veg
        </button>
        <button
          type="button"
          className={withinBudgetOnly ? 'selected' : ''}
          onClick={() => setWithinBudgetOnly(v => !v)}
        >
          Within ₹{safePerDay}/person
        </button>
      </div>

      <div className="dineout-grid">
        {computedSpots.length === 0 ? (
          <div className="empty-state" style={{ gridColumn: '1 / -1', padding: '48px 20px' }}>
            <Users size={38} />
            <h3>No Dineout venues matched these filters</h3>
            <p>Try expanding your squad size or turning off strict budget/veg filters.</p>
          </div>
        ) : computedSpots.map(({ spot, split }) => (
          <article className="dineout-card" key={spot.id}>
            <div className="dineout-card-img">
              <img src={spot.image} alt={spot.name} />
              <span className="offer">{spot.discountPercent}% OFF + ₹{spot.studentExtraOff} ID BONUS</span>
              <span className="dineout-occasion-tag">{spot.occasion}</span>
            </div>
            <div className="dineout-card-body">
              <div className="dineout-card-head">
                <div>
                  <h3>{spot.name}</h3>
                  <small>{spot.cuisine}</small>
                </div>
                <span className="rating"><Star size={12} fill="currentColor" /> {spot.rating}</span>
              </div>
              <p className="dineout-meta"><MapPin size={13} /> {spot.area} · {spot.veg ? 'Pure Veg' : 'Veg & Non-Veg'}</p>
              <p className="dineout-perk"><Sparkles size={13} /> {spot.perk}</p>

              <div className="dineout-split-summary">
                <div>
                  <small>EST. {split.partySize}-FRIEND BILL</small>
                  <b>₹{split.netBill} <s>₹{split.grossBill}</s></b>
                </div>
                <div>
                  <small>YOUR SHARE / PERSON</small>
                  <strong className={split.fitsDailyBudget ? 'ok' : 'warn'}>₹{split.perPersonShare}</strong>
                </div>
              </div>

              {split.dipsIntoReserve ? (
                <p className="dineout-budget-flag warn"><ShieldAlert size={13} /> Dips into ₹{emergencyReserve} emergency reserve</p>
              ) : split.fitsDailyBudget ? (
                <p className="dineout-budget-flag ok"><BadgePercent size={13} /> Fits today&apos;s ₹{safePerDay} safe budget</p>
              ) : (
                <p className="dineout-budget-flag neutral">Above ₹{safePerDay}/day safe limit — split with {Math.min(12, partySize + 2)} to lower share</p>
              )}

              <button type="button" className="dineout-book-btn" onClick={() => openBookingModal(spot)}>
                Split &amp; Reserve Table
              </button>
            </div>
          </article>
        ))}
      </div>

      {bookings.length > 0 && (
        <section className="dineout-bookings-section">
          <h2>Your Squad Dineout Reservations</h2>
          <div className="dineout-bookings-list">
            {bookings.map(booking => (
              <div className="dineout-booking-row" key={booking.id}>
                <div>
                  <div className="dineout-booking-title">
                    <b>{booking.spotName}</b>
                    <span className={`order-status ${booking.status === 'cancelled' ? 'cancelled' : ''}`}>
                      {booking.status === 'cancelled' ? 'Cancelled · Refunded' : 'Confirmed'}
                    </span>
                  </div>
                  <small>
                    <CalendarClock size={12} /> {booking.timeSlot} · {booking.partySize} friends · Net ₹{booking.netBill} (saved ₹{booking.totalSaved}) · Your share: <b>₹{booking.perPersonShare}</b>
                  </small>
                </div>
                {booking.status !== 'cancelled' && (
                  <button
                    type="button"
                    className="buddy-mini-btn danger"
                    onClick={() => {
                      onCancelBooking(booking.id)
                      setToast(`Cancelled ${booking.spotName}; ₹${booking.perPersonShare} credited back to BudgetBuddy.`)
                    }}
                  >
                    Cancel &amp; Refund Share
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {activeSpot && modalSplit && (
        <div className="overlay" onMouseDown={() => setActiveSpot(null)}>
          <div className="checkout-modal dineout-modal" onMouseDown={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Squad Dineout Bill Split">
            <button type="button" className="modal-close" onClick={() => setActiveSpot(null)} aria-label="Close"><X size={20} /></button>
            <span className="dineout-pill"><UtensilsCrossed size={13} /> PRE-BOOK &amp; SQUAD SPLIT</span>
            <h2 style={{ marginTop: 10 }}>{activeSpot.name}</h2>
            <p className="dineout-modal-sub">{activeSpot.area} · {activeSpot.perk}</p>

            <div className="dineout-modal-controls">
              <label>
                <span>TIME SLOT</span>
                <div className="dineout-slot-pills">
                  {(activeSpot.timeSlots || ['7:30 PM', '8:30 PM']).map(slot => (
                    <button
                      key={slot}
                      type="button"
                      className={timeSlot === slot ? 'active' : ''}
                      onClick={() => setTimeSlot(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </label>
              <label>
                <span>FRIENDS AT TABLE ({partySize})</span>
                <input
                  type="range"
                  min="2"
                  max="12"
                  value={partySize}
                  onChange={e => {
                    const nextSize = Number(e.target.value)
                    setPartySize(nextSize)
                    setCustomBill(String(Math.round(((Number(activeSpot.avgBillForTwo) || 500) * nextSize) / 2)))
                  }}
                />
              </label>
              <label>
                <span>ESTIMATED GROUP BILL (₹)</span>
                <input
                  type="number"
                  min="100"
                  step="50"
                  value={customBill}
                  onChange={e => setCustomBill(e.target.value)}
                />
              </label>
            </div>

            <div className="dineout-breakdown">
              <div><span>Estimated gross bill</span><b>₹{modalSplit.grossBill}</b></div>
              <div><span>Pre-book Dineout ({activeSpot.discountPercent}% OFF)</span><b className="green">-₹{modalSplit.dineoutDiscount}</b></div>
              <div>
                <span>Campus Student ID bonus ({modalSplit.studentBonus > 0 ? 'Unlocked' : `Min ₹${activeSpot.studentMinBill}`})</span>
                <b className={modalSplit.studentBonus > 0 ? 'green' : ''}>-₹{modalSplit.studentBonus}</b>
              </div>
              <div className="total"><span>Net group bill ({modalSplit.partySize} friends)</span><b>₹{modalSplit.netBill}</b></div>
              <div className="share"><span>Your individual split share</span><b>₹{modalSplit.perPersonShare}</b></div>
            </div>

            {modalSplit.dipsIntoReserve && (
              <p className="dineout-budget-flag warn" style={{ marginBottom: 12 }}>
                <ShieldAlert size={14} /> Warning: Your ₹{modalSplit.perPersonShare} share leaves ₹{modalSplit.remainingAfterShare}, dipping into your protected ₹{emergencyReserve} emergency reserve.
              </p>
            )}

            <button type="button" className="place-order" onClick={confirmReservation}>
              Reserve Table &amp; Sync ₹{modalSplit.perPersonShare} Share
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
