import { useEffect, useState, useCallback } from 'react'
import { X, ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react'
import './feature-tour.css'

const TOUR_STORAGE_KEY = 'swiggy-features-tour-seen-v1'

const TOUR_STEPS = [
  {
    id: 'h2c',
    selector: '.service-card.tone-h2c',
    title: 'Home 2 Campus',
    subtitle: 'Homemade lunch delivered straight to college.',
    points: [
      'Enter home pickup & college drop in 4 quick steps.',
      'Compare Express, Scheduled, and Pooled delivery fees.',
      'Track your lunchbox live all the way to campus.',
    ],
    cta: 'Try H2C',
  },
  {
    id: 'messmate',
    selector: '.service-card.tone-messmate',
    title: 'MessMate',
    subtitle: "Check today's hostel mess menu & ratings.",
    points: [
      'Switch between Breakfast, Lunch, Snacks & Dinner.',
      'See real verified ratings and quick student feedback.',
      'Jump to affordable backups or hostel pools on low-rated days.',
    ],
    cta: 'Open MessMate',
  },
  {
    id: 'budgetbuddy',
    selector: '.service-card.tone-budget',
    title: 'BudgetBuddy',
    subtitle: 'Your smart student food budget assistant.',
    points: [
      'Track daily safe spending, monthly budget & reserve.',
      'Tap the floating BB coin for deals, coupons & meal plans.',
      'Browse quick student recipes and spending history.',
    ],
    cta: 'Open BudgetBuddy',
  },
  {
    id: 'dineout',
    selector: '.service-card.tone-dineout',
    title: 'Campus Dineout',
    subtitle: 'Dine together with friends and split bills.',
    points: [
      'Browse top spots near campus with student discounts.',
      'Adjust squad size to see live per-person bill splits.',
      'Check budget eligibility and reserve your table.',
    ],
    cta: 'Explore Dineout',
  },
]

function hasSeenTour() {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function markTourSeen() {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1')
  } catch {
    // ignore storage errors
  }
}

export default function FeatureTour({ enabled, mobilePreview, onTryFeature }) {
  const [active, setActive] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [rect, setRect] = useState(null)

  const finish = useCallback(() => {
    markTourSeen()
    setActive(false)
    setRect(null)
  }, [])

  // Auto-open strictly for first-time viewers on Home
  useEffect(() => {
    if (!enabled) return undefined
    if (hasSeenTour()) return undefined
    const timer = window.setTimeout(() => {
      if (document.querySelector(TOUR_STEPS[0].selector)) {
        setStepIndex(0)
        setActive(true)
      }
    }, 650)
    return () => window.clearTimeout(timer)
  }, [enabled])

  // Track highlighted card bounds cleanly on step/scroll/resize
  useEffect(() => {
    if (!active || !enabled) return undefined
    const step = TOUR_STEPS[stepIndex]
    const el = document.querySelector(step.selector)
    if (!el) return undefined

    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })

    const updateRect = () => {
      const target = document.querySelector(step.selector)
      if (!target) return
      const r = target.getBoundingClientRect()
      setRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        bottom: r.bottom,
        right: r.right,
      })
    }

    updateRect()
    const settleTimer = window.setTimeout(updateRect, 350)
    const settleTimer2 = window.setTimeout(updateRect, 700)
    window.addEventListener('resize', updateRect)
    window.addEventListener('scroll', updateRect, true)
    return () => {
      window.clearTimeout(settleTimer)
      window.clearTimeout(settleTimer2)
      window.removeEventListener('resize', updateRect)
      window.removeEventListener('scroll', updateRect, true)
    }
  }, [active, enabled, stepIndex])

  // Keyboard navigation
  useEffect(() => {
    if (!active || !enabled) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        finish()
      } else if (event.key === 'ArrowRight') {
        setStepIndex(prev => (prev < TOUR_STEPS.length - 1 ? prev + 1 : prev))
      } else if (event.key === 'ArrowLeft') {
        setStepIndex(prev => (prev > 0 ? prev - 1 : prev))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, enabled, finish])

  if (!active || !enabled || !rect) return null

  const step = TOUR_STEPS[stepIndex]
  const isFirst = stepIndex === 0
  const isLast = stepIndex === TOUR_STEPS.length - 1
  const pad = 6
  const vw = window.innerWidth
  const vh = window.innerHeight
  const useSheet = mobilePreview || vw <= 640

  // Compute safe floating tooltip position on desktop
  let popoverStyle = {}
  if (!useSheet) {
    const popW = 340
    const estH = 260
    const spaceBelow = vh - rect.bottom
    const top = spaceBelow >= estH + 24
      ? rect.bottom + 14
      : Math.max(16, rect.top - estH - 14)
    const centeredLeft = rect.left + rect.width / 2 - popW / 2
    const left = Math.max(16, Math.min(vw - popW - 16, centeredLeft))
    popoverStyle = { top: `${top}px`, left: `${left}px`, width: `${popW}px` }
  }

  return (
    <div className={`ftour-root ${useSheet ? 'is-sheet' : ''}`} role="dialog" aria-modal="true" aria-label={`Feature tour: ${step.title}`}>
      <div className="ftour-backdrop" onClick={finish} />

      <div
        className="ftour-spotlight"
        style={{
          top: `${Math.max(4, rect.top - pad)}px`,
          left: `${Math.max(4, rect.left - pad)}px`,
          width: `${rect.width + pad * 2}px`,
          height: `${rect.height + pad * 2}px`,
        }}
        aria-hidden="true"
      />

      <div className="ftour-popover" style={popoverStyle}>
        <div className="ftour-head">
          <span className="ftour-badge"><Sparkles size={12} /> Quick Tour · {stepIndex + 1}/{TOUR_STEPS.length}</span>
          <button type="button" className="ftour-close" onClick={finish} aria-label="Skip tour">
            <X size={16} />
          </button>
        </div>

        <h3 className="ftour-title">{step.title}</h3>
        <p className="ftour-sub">{step.subtitle}</p>

        <ul className="ftour-list">
          {step.points.map(point => (
            <li key={point}>{point}</li>
          ))}
        </ul>

        <div className="ftour-dots" aria-label="Tour progress">
          {TOUR_STEPS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''}
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to step ${idx + 1}: ${item.title}`}
            />
          ))}
        </div>

        <div className="ftour-actions">
          <button
            type="button"
            className="ftour-btn ghost"
            onClick={() => {
              finish()
              if (onTryFeature) onTryFeature(step.id)
            }}
          >
            {step.cta}
          </button>

          <div className="ftour-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="ftour-btn icon"
                onClick={() => setStepIndex(prev => Math.max(0, prev - 1))}
                aria-label="Previous feature"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <button
              type="button"
              className="ftour-btn primary"
              onClick={() => {
                if (isLast) finish()
                else setStepIndex(prev => prev + 1)
              }}
            >
              {isLast ? (<>Done <Check size={15} /></>) : (<>Next <ArrowRight size={15} /></>)}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
