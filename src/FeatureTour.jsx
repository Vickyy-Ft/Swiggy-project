import { useEffect, useState, useCallback, useRef } from 'react'
import { X, ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react'
import './feature-tour.css'

const TOUR_STORAGE_KEY = 'swiggy-features-tour-seen-v1'

const TOUR_STEPS = [
  {
    id: 'h2c',
    selector: '.service-card.tone-h2c',
    title: 'Home 2 Campus',
    subtitle: 'Home lunch delivered to campus.',
    points: [
      'Tap Book Delivery & add pickup/drop.',
      'Pick Express, Scheduled, or Pooled.',
      'Pay & track your lunchbox live.',
    ],
    cta: 'Try H2C',
  },
  {
    id: 'messmate',
    selector: '.service-card.tone-messmate',
    title: 'MessMate',
    subtitle: 'Hostel mess menu & student ratings.',
    points: [
      'Pick a meal tab & tap Rate Meal.',
      'Check rating & student summary.',
      'Use Alternatives or Pools if rated low.',
    ],
    cta: 'Open MessMate',
  },
  {
    id: 'budgetbuddy',
    selector: '.service-card.tone-budget',
    title: 'BudgetBuddy',
    subtitle: 'Smart daily & monthly budget guide.',
    points: [
      'Tap BB coin to open anytime.',
      'Set budget & reserve in Planner.',
      'Use Chat for deals, coupons & recipes.',
    ],
    cta: 'Open BudgetBuddy',
  },
  {
    id: 'dineout',
    selector: '.service-card.tone-dineout',
    title: 'Campus Dineout',
    subtitle: 'Dine together & split bills live.',
    points: [
      'Pick a spot near campus.',
      'Set squad size for live split price.',
      'Check budget fit & tap Reserve.',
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
  const [popSize, setPopSize] = useState({ width: 340, height: 245 })
  const popoverRef = useRef(null)

  const finish = useCallback(() => {
    markTourSeen()
    setActive(false)
    setRect(null)
  }, [])

  // Auto-open strictly for first-time viewers on Home, only AFTER page data & media load
  useEffect(() => {
    if (!enabled) return undefined
    if (hasSeenTour()) return undefined

    let cancelled = false
    let settleTimer = null
    let fallbackTimer = null

    const waitForCardMedia = () => {
      const grid = document.querySelector('.student-services-grid')
      if (!grid) return Promise.resolve()

      const videos = Array.from(grid.querySelectorAll('video'))
      const images = Array.from(grid.querySelectorAll('img'))

      const videoPromises = videos.map((video) => {
        if (video.readyState >= 2) return Promise.resolve()
        return new Promise((resolve) => {
          const done = () => {
            video.removeEventListener('loadeddata', done)
            video.removeEventListener('canplay', done)
            video.removeEventListener('error', done)
            resolve()
          }
          video.addEventListener('loadeddata', done, { once: true })
          video.addEventListener('canplay', done, { once: true })
          video.addEventListener('error', done, { once: true })
        })
      })

      const imagePromises = images.map((img) => {
        if (img.complete) return Promise.resolve()
        return new Promise((resolve) => {
          const done = () => {
            img.removeEventListener('load', done)
            img.removeEventListener('error', done)
            resolve()
          }
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
        })
      })

      return Promise.all([...videoPromises, ...imagePromises])
    }

    const waitForWindowLoad = () => {
      if (document.readyState === 'complete') return Promise.resolve()
      return new Promise((resolve) => {
        window.addEventListener('load', resolve, { once: true })
      })
    }

    const openTour = () => {
      if (cancelled || hasSeenTour()) return
      if (!document.querySelector(TOUR_STEPS[0].selector)) return
      settleTimer = window.setTimeout(() => {
        if (!cancelled && !hasSeenTour() && document.querySelector(TOUR_STEPS[0].selector)) {
          setStepIndex(0)
          setActive(true)
        }
      }, 350)
    }

    Promise.all([waitForWindowLoad(), waitForCardMedia()]).then(openTour)
    // Safe fallback so slow networks never stall the tour forever
    fallbackTimer = window.setTimeout(openTour, 8000)

    return () => {
      cancelled = true
      if (settleTimer) window.clearTimeout(settleTimer)
      if (fallbackTimer) window.clearTimeout(fallbackTimer)
    }
  }, [enabled])

  // Track highlighted card bounds cleanly on step/scroll/resize
  useEffect(() => {
    if (!active || !enabled) return undefined
    const step = TOUR_STEPS[stepIndex]
    const el = document.querySelector(step.selector)
    if (!el) return undefined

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
      if (popoverRef.current) {
        const pr = popoverRef.current.getBoundingClientRect()
        if (pr.height > 0 && pr.width > 0) {
          setPopSize(prev => (Math.abs(prev.height - pr.height) > 2 || Math.abs(prev.width - pr.width) > 2)
            ? { width: pr.width, height: pr.height }
            : prev)
        }
      }
    }

    // Position the card so BOTH the highlighted card and popover fit cleanly in the viewport
    const currentRect = el.getBoundingClientRect()
    const isCompact = window.innerWidth <= 640 || mobilePreview
    const estPairHeight = currentRect.height + 260
    const desiredTop = isCompact
      ? 72
      : Math.max(76, Math.min(110, (window.innerHeight - estPairHeight) / 2))
    const targetScrollY = window.scrollY + currentRect.top - desiredTop
    window.scrollTo({ top: Math.max(0, targetScrollY), behavior: 'smooth' })

    updateRect()
    const settleTimer = window.setTimeout(updateRect, 320)
    const settleTimer2 = window.setTimeout(updateRect, 650)
    window.addEventListener('resize', updateRect)
    window.addEventListener('scroll', updateRect, true)
    return () => {
      window.clearTimeout(settleTimer)
      window.clearTimeout(settleTimer2)
      window.removeEventListener('resize', updateRect)
      window.removeEventListener('scroll', updateRect, true)
    }
  }, [active, enabled, stepIndex, mobilePreview])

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

  // Compute non-overlapping floating tooltip position on desktop
  let popoverStyle = {}
  if (!useSheet) {
    const popW = 336
    const popH = Math.max(220, popSize.height)
    const gap = 16
    const margin = 16
    const spaceBelow = vh - rect.bottom
    const spaceAbove = rect.top
    const spaceRight = vw - rect.right
    const spaceLeft = rect.left

    let top
    let left
    if (spaceBelow >= popH + gap + margin) {
      top = rect.bottom + gap
      left = Math.max(margin, Math.min(vw - popW - margin, rect.left + rect.width / 2 - popW / 2))
    } else if (spaceRight >= popW + gap + margin) {
      left = rect.right + gap
      top = Math.max(margin, Math.min(vh - popH - margin, rect.top))
    } else if (spaceLeft >= popW + gap + margin) {
      left = rect.left - popW - gap
      top = Math.max(margin, Math.min(vh - popH - margin, rect.top))
    } else if (spaceAbove >= popH + gap + margin) {
      top = rect.top - popH - gap
      left = Math.max(margin, Math.min(vw - popW - margin, rect.left + rect.width / 2 - popW / 2))
    } else {
      top = Math.max(margin, vh - popH - margin)
      left = Math.max(margin, Math.min(vw - popW - margin, rect.left + rect.width / 2 - popW / 2))
    }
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

      <div className="ftour-popover" ref={popoverRef} style={popoverStyle}>
        <div className="ftour-head">
          <span className="ftour-badge"><Sparkles size={12} /> Quick Tour · {stepIndex + 1}/{TOUR_STEPS.length}</span>
          <button type="button" className="ftour-close" onClick={finish} aria-label="Skip tour">
            <X size={16} />
          </button>
        </div>

        <h3 className="ftour-title">{step.title}</h3>
        <p className="ftour-sub">{step.subtitle}</p>

        <ol className="ftour-steps">
          {step.points.map((point, idx) => (
            <li key={point}><span>{idx + 1}</span>{point}</li>
          ))}
        </ol>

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
