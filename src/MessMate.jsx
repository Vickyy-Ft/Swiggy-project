import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BadgePercent, Bell, Check, CheckCircle2,
  Clock3, Flag, Flame, Heart, Lock, Megaphone, Plus, RefreshCw, ShieldAlert,
  ShieldCheck, ShoppingBag, Sparkles, Star, ThumbsDown, ThumbsUp, Timer,
  TrendingUp, Users, Utensils,
} from 'lucide-react'
import { FoodTrayIcon, MessMateIllustration } from './MessMateIcons.jsx'
import {
  HygieneReportModal,
  NotificationsDrawer,
  PoolCheckoutModal,
  RateMealModal,
} from './MessMateModals.jsx'
import {
  HostelManagementView,
  MessMateProfilePanel,
  WeeklyAnalyticsView,
} from './MessMateManagement.jsx'
import {
  DEMO_SCENARIOS,
  MEAL_SLOTS,
  RATING_CATEGORIES,
  aggregateMealRatings,
  applyDemoScenarioState,
  buildLocalSentimentSummary,
  buildMessKey,
  computeAffordableRecommendations,
  computeBudgetProtection,
  computeWeeklyAnalytics,
  detectCurrentMealSlot,
  formatShortDate,
  formatTime12Hr,
  generatePrivateOtp,
  getLocalDateStr,
  getMessDishImage,
  isWithinMealRatingWindow,
  predictUpcomingMealQuality,
  rebalanceHostelPool,
} from './messmateLogic.js'
import { DELIVERY_FEE } from './catalogData.js'
import './messmate.css'

const ALTERNATIVE_FILTERS = [
  'Under ₹50',
  'Under ₹75',
  'Under ₹100',
  'Under ₹150',
  'Within My Budget',
  'Free Delivery',
  'Hostel Pool Available',
  'Vegetarian',
  'Non-Vegetarian',
]

function formatCountdownMs(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function MessMateHomeCard({
  profile,
  todayMenu,
  activeSlot,
  slotSummary,
  activePoolCount = 0,
  budgetProtection,
  onOpenMessMate,
  onRateMeal,
  onFindAlternatives,
  onSwitchToHostel,
}) {
  if (profile?.mode === 'day_scholar') {
    return (
      <section className="mm-home-wrap" aria-label="MessMate mode status">
        <div className="mm-dayscholar-strip">
          <div className="mm-dayscholar-left">
            <FoodTrayIcon size={18} />
            <span>
              <b>Day Scholar Mode</b> is active — Hostel MessMate rating card is hidden on Home.
            </span>
          </div>
          <div className="mm-dayscholar-actions">
            <button type="button" className="mm-btn soft sm" onClick={onSwitchToHostel}>Switch to Hostel Mode</button>
            <button type="button" className="mm-btn ghost sm" onClick={onOpenMessMate}>Open MessMate</button>
          </div>
        </div>
      </section>
    )
  }

  const slotInfo = MEAL_SLOTS.find(s => s.key === activeSlot) || MEAL_SLOTS[1]
  const dishes = todayMenu?.meals?.[activeSlot] || []
  const quality = slotSummary?.quality || { tone: 'neutral', label: 'Not enough reviews yet', sufficient: false }
  const lowRating = quality.sufficient && slotSummary.avgRating < 3.0
  const goodRating = quality.sufficient && slotSummary.avgRating >= 4.0

  return (
    <section className="mm-home-wrap" aria-labelledby="mm-home-heading">
      <div className="mm-home-card">
        <div className="mm-home-copy">
          <div className="mm-home-top-badges">
            <span className="mm-home-eyebrow"><FoodTrayIcon size={14} /> MESSMATE · {profile.hostelName}</span>
            <span className={`mm-badge ${quality.tone}`}>
              {quality.sufficient
                ? <><Star size={12} fill="currentColor" /> {slotSummary.avgRating}/5 · {quality.label}</>
                : `Not enough reviews yet (${slotSummary?.totalReviews || 0}/10)`}
            </span>
            {activePoolCount > 0 && (
              <span className="mm-badge orange-soft"><Users size={12} /> {activePoolCount} hostel pool{activePoolCount > 1 ? 's' : ''} open</span>
            )}
          </div>

          <h2 id="mm-home-heading">
            Today&apos;s {slotInfo.label} at {profile.messName}
          </h2>

          <p className="mm-home-sub">
            <Clock3 size={14} /> {formatTime12Hr(profile.mealTimings?.[activeSlot]?.start || slotInfo.defaultStart)} – {formatTime12Hr(profile.mealTimings?.[activeSlot]?.end || slotInfo.defaultEnd)}
            {' · '}
            {quality.sufficient
              ? `${slotSummary.totalReviews} verified reviews · ${slotSummary.satisfactionPct}% satisfied`
              : `${slotSummary?.totalReviews || 0} of 10 verified reviews collected`}
            {' · '}
            Today&apos;s safe budget: <b>₹{budgetProtection.dailyAvailable}</b>
          </p>

          <div className="mm-home-dishes">
            {dishes.length ? dishes.map(d => {
              const name = typeof d === 'string' ? d : d.name
              return <span className="mm-dish-pill" key={name}>{name}</span>
            }) : <span className="mm-dish-pill">Menu pending</span>}
          </div>

          {lowRating && (
            <div className="mm-home-alert warn">
              <Sparkles size={15} />
              <span>Rated {slotSummary.avgRating}/5 today. See budget meals &amp; pools.</span>
            </div>
          )}
          {goodRating && (
            <div className="mm-home-alert good">
              <CheckCircle2 size={15} />
              <span>Great meal today ({slotSummary.avgRating}/5)! Save ₹{budgetProtection.dailyAvailable}.</span>
            </div>
          )}

          <div className="mm-home-actions">
            <button type="button" className="mm-btn primary" onClick={onOpenMessMate}>
              <FoodTrayIcon size={17} /> Open MessMate <ArrowRight size={16} />
            </button>
            <button type="button" className="mm-btn soft" onClick={onRateMeal}>
              <Star size={16} /> Rate Meal
            </button>
            <button type="button" className="mm-btn ghost" onClick={onFindAlternatives}>
              Alternatives
            </button>
          </div>
        </div>

        <div className="mm-home-art">
          <MessMateIllustration />
        </div>
      </div>
    </section>
  )
}

export function MessMatePage({
  initialTab = 'today',
  initialAction = '',
  profile,
  onSaveProfile,
  menus,
  onUpdateMenu,
  reviews,
  onSubmitReview,
  onEditReview,
  onReportReview,
  onModerateReview,
  pools,
  onCreateOrJoinPool,
  onSwitchPoolToIndividual,
  onCancelPoolOrder,
  hygieneReports,
  onSubmitHygieneReport,
  onUpdateHygieneStatus,
  announcements,
  onPublishAnnouncement,
  dishPreferences,
  onSetDishPreference,
  onRemoveDishPreference,
  notifications,
  notifSettings,
  onUpdateNotifSettings,
  onMarkAllNotificationsRead,
  config,
  onUpdateConfig,
  demoScenario,
  onChangeDemoScenario,
  budget,
  setBudget,
  menuItems,
  restaurants,
  onAddToCart,
  onExit,
}) {
  const [now, setNow] = useState(() => new Date())
  const todayStr = getLocalDateStr(now)
  const [activeTab, setActiveTab] = useState(initialTab || 'today')
  const [selectedMealSlot, setSelectedMealSlot] = useState(() => detectCurrentMealSlot(new Date(), profile?.mealTimings))
  const [altFilters, setAltFilters] = useState([])
  const [altSort, setAltSort] = useState('payable_asc')
  const [similarCategory, setSimilarCategory] = useState('')
  const [rateModalOpen, setRateModalOpen] = useState(initialAction === 'rate')
  const [hygieneModalOpen, setHygieneModalOpen] = useState(false)
  const [showAllReviews, setShowAllReviews] = useState(false)
  const [poolModal, setPoolModal] = useState(null) // { mode: 'create'|'join', pool?, initialDish? }
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false)
  const [snoozedKey, setSnoozedKey] = useState('')
  const [eatMessKey, setEatMessKey] = useState('')
  const [toastMsg, setToastMsg] = useState('')
  const [windowBlockedMsg, setWindowBlockedMsg] = useState('')
  const [aiSummary, setAiSummary] = useState(null)
  const [aiInsight, setAiInsight] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [confirmSwitchPool, setConfirmSwitchPool] = useState(null)
  const reviewsSectionRef = useRef(null)

  useEffect(() => {
    const anyModalOpen = hygieneModalOpen || Boolean(poolModal) || notifDrawerOpen || rateModalOpen || Boolean(confirmSwitchPool)
    if (!anyModalOpen) return undefined
    const handleEsc = (event) => {
      if (event.key !== 'Escape') return
      if (confirmSwitchPool) setConfirmSwitchPool(null)
      else if (hygieneModalOpen) setHygieneModalOpen(false)
      else if (poolModal) setPoolModal(null)
      else if (notifDrawerOpen) setNotifDrawerOpen(false)
      else if (rateModalOpen) setRateModalOpen(false)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [hygieneModalOpen, poolModal, notifDrawerOpen, rateModalOpen, confirmSwitchPool])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  // Apply Hackathon Demo Scenario overlay cleanly without mutating live data
  const effectiveState = useMemo(
    () => applyDemoScenarioState({
      scenarioId: demoScenario,
      baseProfile: profile,
      baseMenus: menus,
      baseReviews: reviews,
      basePools: pools,
      baseBudget: budget,
      todayStr,
      now,
    }),
    [demoScenario, profile, menus, reviews, pools, budget, todayStr, now]
  )

  const selectDemoScenario = scenarioId => {
    onChangeDemoScenario(scenarioId)
    const preview = applyDemoScenarioState({
      scenarioId,
      baseProfile: profile,
      baseMenus: menus,
      baseReviews: reviews,
      basePools: pools,
      baseBudget: budget,
      todayStr,
      now,
    })
    if (preview.isDemo && preview.activeMealSlot) {
      setSelectedMealSlot(preview.activeMealSlot)
    } else if (scenarioId === 'live') {
      setSelectedMealSlot(detectCurrentMealSlot(new Date(), profile?.mealTimings))
    }
    if (scenarioId === 'scenario_3') {
      setAltFilters(['Under ₹100'])
    } else if (scenarioId === 'live') {
      setAltFilters([])
    }
  }

  const activeProfile = effectiveState.profile
  const messKey = buildMessKey(activeProfile)
  const todayMenu = effectiveState.menus?.[`${messKey}::${todayStr}`]
  const currentMenuDishes = useMemo(
    () => todayMenu?.meals?.[selectedMealSlot] || [],
    [todayMenu, selectedMealSlot]
  )

  const slotSummary = useMemo(
    () => aggregateMealRatings(effectiveState.reviews, {
      messKey,
      date: todayStr,
      mealType: selectedMealSlot,
      config,
    }),
    [effectiveState.reviews, messKey, todayStr, selectedMealSlot, config]
  )

  const budgetProtection = useMemo(
    () => computeBudgetProtection(effectiveState.budget, activeProfile, now),
    [effectiveState.budget, activeProfile, now]
  )

  const activePoolsForMess = useMemo(
    () => (effectiveState.pools || [])
      .filter(p => {
        if (!p || p.messKey !== messKey || p.status === 'cancelled') return false
        const notExpired = new Date(p.expiresAt).getTime() > now.getTime()
        const hasConfirmedUserOrder = (p.orders || []).some(o => o.isCurrentUser && o.status === 'confirmed')
        return notExpired || hasConfirmedUserOrder
      })
      .map(p => rebalanceHostelPool(p, config)),
    [effectiveState.pools, messKey, now, config]
  )

  const historicalPrediction = useMemo(
    () => predictUpcomingMealQuality({
      menuDishes: currentMenuDishes,
      reviews: effectiveState.reviews,
      messKey,
      todayDate: todayStr,
      mealType: selectedMealSlot,
      config,
    }),
    [currentMenuDishes, effectiveState.reviews, messKey, todayStr, selectedMealSlot, config]
  )

  const analytics = useMemo(
    () => computeWeeklyAnalytics({
      reviews: effectiveState.reviews,
      messKey,
      todayDate: todayStr,
      budget: effectiveState.budget,
      pools: effectiveState.pools,
      budgetMetrics: budgetProtection,
    }),
    [effectiveState.reviews, messKey, todayStr, effectiveState.budget, effectiveState.pools, budgetProtection]
  )

  const recommendations = useMemo(
    () => computeAffordableRecommendations({
      menuItems,
      restaurants,
      pools: activePoolsForMess,
      profile: activeProfile,
      budgetMetrics: budgetProtection,
      filters: altFilters,
      similarToCategory: similarCategory,
      sortBy: altSort,
    }),
    [menuItems, restaurants, activePoolsForMess, activeProfile, budgetProtection, altFilters, similarCategory, altSort]
  )

  const existingUserReview = useMemo(
    () => (effectiveState.reviews || []).find(
      r => r.messKey === messKey && r.date === todayStr && r.mealType === selectedMealSlot && r.studentAccountId === activeProfile.studentAccountId
    ) || null,
    [effectiveState.reviews, messKey, todayStr, selectedMealSlot, activeProfile.studentAccountId]
  )

  const canEditExisting = existingUserReview && new Date(existingUserReview.editableUntil).getTime() > now.getTime()

  // Personalized dish preference check: avoid unnecessary outside purchase prompt if user likes a served dish!
  const matchedFavouriteDish = useMemo(() => {
    for (const d of currentMenuDishes) {
      const name = typeof d === 'string' ? d : d.name
      if (dishPreferences?.[name] === 'Favourite') return name
    }
    return ''
  }, [currentMenuDishes, dishPreferences])

  const slotObj = MEAL_SLOTS.find(s => s.key === selectedMealSlot) || MEAL_SLOTS[1]
  const activeAlertKey = `${demoScenario}:${messKey}:${todayStr}:${selectedMealSlot}`
  const localAiSummary = useMemo(
    () => buildLocalSentimentSummary({ reviews: slotSummary.publicReviews, mealLabel: slotObj.label, quality: slotSummary.quality }),
    [slotSummary.publicReviews, slotObj.label, slotSummary.quality]
  )
  const activeAiSummary = aiSummary?.key === activeAlertKey ? aiSummary.data : localAiSummary
  const activeAiInsight = aiInsight?.key === activeAlertKey ? aiInsight.text : ''

  // Fetch Groq AI review summary & recommendation insight asynchronously
  const runAiFetch = async (signal) => {
    setAiLoading(true)
    try {
      const [sumRes, recRes] = await Promise.all([
        fetch('/api/messmate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            action: 'analyze-reviews',
            mealLabel: slotObj.label,
            reviews: slotSummary.publicReviews.map(r => ({
              overallRating: r.overallRating,
              quickTags: r.quickTags,
              comment: r.comment,
            })),
          }),
        }),
        fetch('/api/messmate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            action: 'recommend-insight',
            mealLabel: slotObj.label,
            avgRating: slotSummary.avgRating,
            reviewCount: slotSummary.totalReviews,
            sufficient: slotSummary.quality.sufficient,
            dailyAvailable: budgetProtection.dailyAvailable,
            remaining: budgetProtection.remaining,
            emergencyReserve: budgetProtection.emergencyReserve,
            activePoolCount: activePoolsForMess.length,
            favouriteDishMatched: matchedFavouriteDish,
            topPicks: recommendations.slice(0, 4).map(r => ({
              name: r.name,
              restaurantName: r.restaurantName,
              finalPayable: r.finalPayable,
              veg: r.veg,
            })),
          }),
        }),
      ])
      if (sumRes.ok) {
        const sumData = await sumRes.json()
        setAiSummary({ key: activeAlertKey, data: sumData })
      }
      if (recRes.ok) {
        const recData = await recRes.json()
        if (recData.insight) setAiInsight({ key: activeAlertKey, text: recData.insight })
      }
    } catch {
      // Ignore aborts/offline errors; localAiSummary remains active automatically.
    } finally {
      setAiLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    let alive = true
    Promise.resolve().then(() => {
      if (alive) runAiFetch(controller.signal)
    })
    return () => {
      alive = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAlertKey, slotSummary.totalReviews])

  const showToast = msg => {
    setToastMsg(msg)
    window.setTimeout(() => setToastMsg(prev => (prev === msg ? '' : prev)), 4000)
  }

  const toggleFilter = filterName => {
    setAltFilters(prev => (prev.includes(filterName) ? prev.filter(f => f !== filterName) : [...prev, filterName]))
  }

  const handleOpenRateModal = () => {
    setWindowBlockedMsg('')
    if (effectiveState.isDemo) {
      selectDemoScenario('live')
      showToast('Switched to Live Mode so your rating is saved permanently.')
    }
    if (!activeProfile.verification?.verified) {
      setActiveTab('profile')
      showToast('Verify your hostel membership in Profile before submitting a rating.')
      return
    }
    const windowCheck = isWithinMealRatingWindow(selectedMealSlot, todayStr, now, activeProfile.mealTimings, config.demoBypassWindow)
    if (!windowCheck.allowed && !existingUserReview) {
      setWindowBlockedMsg(windowCheck.reason)
      return
    }
    if (existingUserReview && !canEditExisting) {
      showToast(`You already rated today's ${slotObj.label}. The ${config.reviewEditWindowMinutes}-min edit window has closed.`)
      return
    }
    setRateModalOpen(true)
  }

  const handleRatingSubmit = async payload => {
    if (payload.id) {
      const res = await onEditReview(payload.id, payload)
      if (res.ok) {
        setRateModalOpen(false)
        showToast('Your verified review was updated.')
      }
      return res
    }
    const res = await onSubmitReview({
      messKey,
      date: todayStr,
      mealType: selectedMealSlot,
      ...payload,
    })
    if (res.ok) {
      setRateModalOpen(false)
      showToast(res.suspiciousBurst
        ? 'Review recorded (flagged for automated burst check).'
        : 'Thank you! Your anonymous verified rating is live.')
    }
    return res
  }

  const handlePoolCheckoutConfirm = checkoutData => {
    if (effectiveState.isDemo && demoScenario !== 'scenario_5') {
      onChangeDemoScenario('live')
    }
    const res = onCreateOrJoinPool({
      ...checkoutData,
      pool: poolModal?.pool || null,
      messKey,
      collegeName: activeProfile.collegeName,
      hostelName: activeProfile.hostelName,
      hostelBlock: activeProfile.hostelBlock,
      mealType: selectedMealSlot,
      otp: generatePrivateOtp(),
    })
    if (res?.ok) {
      setPoolModal(null)
      setActiveTab('pools')
      if (demoScenario === 'scenario_5') {
        onChangeDemoScenario('live')
      }
      showToast(`Order confirmed in ${res.poolId}! Your private collection OTP is ${res.otp}. BudgetBuddy updated.`)
    }
  }

  const triggerSimulateBurstTest = () => {
    onChangeDemoScenario('live')
    const baseTime = Date.now()
    for (let i = 0; i < 4; i += 1) {
      onSubmitReview({
        messKey,
        date: todayStr,
        mealType: selectedMealSlot,
        studentAccountId: `BOT-BURST-${baseTime}-${i}`,
        publicAuthor: 'Verified Hostel Member · Block X',
        overallRating: 1,
        categories: { taste: 1, freshness: 1, hygiene: 1, quantity: 1, variety: 1, satisfaction: 1 },
        quickTags: ['Poor taste'],
        comment: 'Coordinated spam burst test',
        createdAt: new Date(baseTime + i * 5000).toISOString(),
        bypassDuplicateSelfCheck: true,
      })
    }
    showToast('Simulated 4 coordinated 1★ burst reviews in 20s — anti-fake detector flagged them for Management Moderation.')
  }

  const unreadNotifCount = (notifications || []).filter(n => !n.read).length
  const latestAnnouncement = (announcements || []).find(a => a.messKey === messKey)
  const lowRatedConfirmed = slotSummary.quality.sufficient && slotSummary.avgRating < config.lowRatingTrigger
  const highRatedConfirmed = slotSummary.quality.sufficient && slotSummary.avgRating >= config.goodRatingTrigger
  const mixedRatedConfirmed = slotSummary.quality.sufficient && !lowRatedConfirmed && !highRatedConfirmed
  const HYGIENE_TAG_PATTERN = /hygien|clean|hair|insect|bug|dirty|spoiled|stale|smell|undercook|raw|sick|stomach/i
  const hygieneComplaints = (slotSummary.topComplaints || []).filter(c => HYGIENE_TAG_PATTERN.test(c.tag))
  const tasteComplaints = (slotSummary.topComplaints || []).filter(c => !HYGIENE_TAG_PATTERN.test(c.tag))
  const minReviewsRequired = config.minReviewsForRecommendation || 10
  const reviewProgressPct = Math.min(100, Math.round((slotSummary.totalReviews / minReviewsRequired) * 100))
  const proactiveHidden = snoozedKey === activeAlertKey || eatMessKey === activeAlertKey
  const totalConfirmedPoolsCount = activePoolsForMess.reduce((sum, p) => sum + (p.orders || []).filter(o => o.status === 'confirmed').length, 0)

  return (
    <div className="mm-page">
      {/* Top Bar */}
      <header className="mm-topbar">
        <div className="mm-topbar-left">
          <button type="button" className="mm-back-btn" onClick={onExit}>
            <ArrowLeft size={16} /> Swiggy Home
          </button>
          <div className="mm-brand-title">
            <span className="mm-brand-icon"><FoodTrayIcon size={22} /></span>
            <div>
              <h1>MessMate</h1>
              <small>{activeProfile.collegeName} · {activeProfile.hostelName} ({activeProfile.hostelBlock}) · {activeProfile.messName}</small>
            </div>
          </div>
        </div>

        <div className="mm-topbar-right">
          <span className={`mm-badge ${activeProfile.mode === 'hostel' ? 'green' : 'neutral'}`}>
            {activeProfile.mode === 'hostel' ? 'Hostel Mode' : 'Day Scholar Mode'}
          </span>
          <button
            type="button"
            className="mm-notif-btn"
            onClick={() => setNotifDrawerOpen(true)}
            aria-label="Open notifications"
          >
            <Bell size={18} />
            {unreadNotifCount > 0 && <b>{unreadNotifCount}</b>}
          </button>
          <button
            type="button"
            className={`mm-btn sm ${activeTab === 'management' ? 'primary' : 'soft'}`}
            onClick={() => setActiveTab(activeTab === 'management' ? 'today' : 'management')}
          >
            <Lock size={14} /> {activeTab === 'management' ? 'Student View' : 'Hostel Management'}
          </button>
        </div>
      </header>

      {/* Compact Demo Scenario Dropdown */}
      <section className="mm-demo-bar mm-demo-compact" aria-label="Demo scenarios">
        <div className="mm-demo-compact-row">
          <span className="mm-demo-compact-label"><Sparkles size={14} /> Demo Scenario</span>
          <select
            className="mm-demo-select"
            aria-label="Choose demo scenario"
            value={demoScenario}
            onChange={event => selectDemoScenario(event.target.value)}
          >
            {DEMO_SCENARIOS.map(sc => (
              <option key={sc.id} value={sc.id}>{sc.shortLabel}</option>
            ))}
          </select>
          {effectiveState.isDemo && (
            <button type="button" className="mm-link-btn" onClick={() => selectDemoScenario('live')}>
              Reset to Live
            </button>
          )}
        </div>
      </section>

      {toastMsg && (
        <div className="mm-toast" role="status">
          <CheckCircle2 size={17} /> <span>{toastMsg}</span>
        </div>
      )}

      {windowBlockedMsg && (
        <div className="mm-alert warn" role="alert" style={{ marginBottom: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>{windowBlockedMsg}</span>
          <button
            type="button"
            className="mm-btn soft sm"
            onClick={() => {
              onUpdateConfig({ ...config, demoBypassWindow: true })
              setWindowBlockedMsg('')
              setRateModalOpen(true)
            }}
          >
            Enable Demo Window &amp; Rate Now
          </button>
        </div>
      )}

      {latestAnnouncement && (
        <div className="mm-announcement-banner">
          <Megaphone size={17} />
          <div>
            <b>Management Update ({activeProfile.messName}):</b> {latestAnnouncement.message}
          </div>
        </div>
      )}

      {/* Proactive BudgetBuddy AI Notification Card */}
      {activeTab !== 'management' && (
        <section className="mm-budgetbuddy-banner-wrap" aria-label="BudgetBuddy MessMate intelligence">
          {!slotSummary.quality.sufficient ? (
            <div className="mm-bb-card tone-neutral">
              <div className="mm-bb-avatar"><img src="/budget-logo.png" alt="BudgetBuddy" /></div>
              <div className="mm-bb-content">
                <div className="mm-bb-head">
                  <b>Waiting for more reviews</b>
                  <span className="mm-badge neutral">{slotSummary.totalReviews}/{minReviewsRequired} verified</span>
                </div>
                <p>
                  Purchase alerts stay paused until <b>{minReviewsRequired} verified students</b> rate this meal.
                </p>
                <div
                  className="mm-review-progress"
                  role="progressbar"
                  aria-label="Review progress"
                  aria-valuenow={slotSummary.totalReviews}
                  aria-valuemin={0}
                  aria-valuemax={minReviewsRequired}
                >
                  <div className="mm-review-progress-bar">
                    <span style={{ width: `${reviewProgressPct}%` }} />
                  </div>
                  <small>{slotSummary.totalReviews}/{minReviewsRequired}</small>
                </div>
              </div>
              <button type="button" className="mm-btn soft sm" onClick={handleOpenRateModal}>
                <Star size={14} /> Rate Meal
              </button>
            </div>
          ) : highRatedConfirmed ? (
            <div className="mm-bb-card tone-green">
              <div className="mm-bb-avatar"><img src="/budget-logo.png" alt="BudgetBuddy" /></div>
              <div className="mm-bb-content">
                <div className="mm-bb-head">
                  <b>Great mess meal today!</b>
                  <span className="mm-badge green">{slotSummary.avgRating}/5 · {slotSummary.totalReviews} reviews</span>
                </div>
                <p>
                  Eat your prepaid hostel meal (<b>₹0 extra</b>) and save <b>₹{budgetProtection.dailyAvailable}/day</b> from your budget.
                </p>
                {activeAiInsight && <p className="mm-ai-quote"><Sparkles size={13} /> {activeAiInsight}</p>}
              </div>
            </div>
          ) : mixedRatedConfirmed && !proactiveHidden ? (
            <div className="mm-bb-card tone-yellow">
              <div className="mm-bb-avatar"><img src="/budget-logo.png" alt="BudgetBuddy" /></div>
              <div className="mm-bb-content">
                <div className="mm-bb-head">
                  <b>Mixed feedback today</b>
                  <span className="mm-badge yellow">{slotSummary.avgRating}/5 · {slotSummary.totalReviews} reviews</span>
                </div>
                <p>
                  Students rated this <b>{slotSummary.avgRating}/5</b> ({slotSummary.satisfactionPct}% happy).
                  {slotSummary.mostLikedDishes.length > 0 && (
                    <> Top picks: <b>{slotSummary.mostLikedDishes.slice(0, 2).map(d => `${d.name} (${d.avg}★)`).join(', ')}</b>.</>
                  )}
                </p>
                <div className="mm-bb-quick-actions">
                  <button type="button" className="mm-btn soft sm" onClick={() => setActiveTab('alternatives')}>Optional Alternatives</button>
                  <button type="button" className="mm-btn ghost sm" onClick={() => setEatMessKey(activeAlertKey)}>Eat at Mess</button>
                </div>
              </div>
            </div>
          ) : lowRatedConfirmed && !proactiveHidden ? (
            matchedFavouriteDish ? (
              <div className="mm-bb-card tone-yellow">
                <div className="mm-bb-avatar"><img src="/budget-logo.png" alt="BudgetBuddy" /></div>
                <div className="mm-bb-content">
                  <div className="mm-bb-head">
                    <b>{matchedFavouriteDish} is on the menu!</b>
                    <span className="mm-badge yellow">Favourite Match</span>
                  </div>
                  <p>
                    Overall rating is {slotSummary.avgRating}/5, but your favourite is served today. Check dish ratings before ordering out.
                  </p>
                  <div className="mm-bb-quick-actions">
                    <button type="button" className="mm-btn soft sm" onClick={() => setActiveTab('alternatives')}>See Alternatives</button>
                    <button type="button" className="mm-btn ghost sm" onClick={() => setEatMessKey(activeAlertKey)}>Eat at Mess</button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mm-bb-card tone-red">
                <div className="mm-bb-avatar"><img src="/budget-logo.png" alt="BudgetBuddy" /></div>
                <div className="mm-bb-content">
                  <div className="mm-bb-head">
                    <b>Low rating today</b>
                    <span className="mm-badge red">{slotSummary.avgRating}/5 · {slotSummary.totalReviews} reviews</span>
                  </div>
                  <p>
                    Rated <b>{slotSummary.avgRating}/5</b>.
                    {tasteComplaints.length > 0 && (
                      <> Common feedback: <b>{tasteComplaints.slice(0, 2).map(c => c.tag.toLowerCase()).join(', ')}</b>.</>
                    )}{' '}
                    Today&apos;s budget: <b>₹{budgetProtection.dailyAvailable}</b>.
                  </p>
                  {hygieneComplaints.length > 0 && (
                    <div className="mm-hygiene-separate-alert">
                      <ShieldAlert size={14} />
                      <span><b>Hygiene concern reported separately:</b> {hygieneComplaints.map(c => c.tag).join(', ')}</span>
                    </div>
                  )}
                  {recommendations.length > 0 && (
                    <div className="mm-inline-alts">
                      {recommendations.slice(0, 3).map(item => (
                        <button
                          key={item.id}
                          type="button"
                          className="mm-inline-alt-chip"
                          onClick={() => setActiveTab('alternatives')}
                        >
                          <img
                            src={item.image}
                            alt=""
                            onError={event => {
                              const fallback = getMessDishImage(item.name, selectedMealSlot)
                              if (event.currentTarget.src !== fallback) {
                                event.currentTarget.src = fallback
                              } else {
                                event.currentTarget.style.display = 'none'
                              }
                            }}
                          />
                          <span>{item.name}</span>
                          <b>₹{item.finalPayable}</b>
                        </button>
                      ))}
                    </div>
                  )}
                  {activePoolsForMess.length > 0 && (
                    <div className="mm-pool-callout">
                      <Users size={15} />
                      <span>
                        <b>{totalConfirmedPoolsCount} hostelmates</b> in {activePoolsForMess.length} active pool{activePoolsForMess.length > 1 ? 's' : ''} — join to split delivery fees.
                      </span>
                    </div>
                  )}
                  <div className="mm-bb-quick-actions">
                    <button type="button" className="mm-btn primary sm" onClick={() => { setAltFilters(['Under ₹100']); setActiveTab('alternatives') }}>Under ₹100</button>
                    {activePoolsForMess.length > 0 && (
                      <button type="button" className="mm-btn soft sm" onClick={() => setActiveTab('pools')}>Join Pool</button>
                    )}
                    <button type="button" className="mm-btn soft sm" onClick={() => { setAltSort('discount_desc'); setActiveTab('alternatives') }}>Best offers</button>
                    <button type="button" className="mm-btn ghost sm" onClick={() => { setActiveTab('today'); reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth' }) }}>Reviews</button>
                    <button type="button" className="mm-btn ghost sm" onClick={() => { setSnoozedKey(activeAlertKey); showToast('Alert snoozed for this meal slot.') }}>Later</button>
                    <button type="button" className="mm-btn success sm" onClick={() => { setEatMessKey(activeAlertKey); showToast('Great choice! Mess meal kept at ₹0 extra.') }}>Eat at Mess</button>
                  </div>
                </div>
              </div>
            )
          ) : eatMessKey === activeAlertKey ? (
            <div className="mm-bb-card tone-green">
              <div className="mm-bb-avatar"><img src="/budget-logo.png" alt="BudgetBuddy" /></div>
              <div className="mm-bb-content">
                <b>Sticking with today&apos;s prepaid hostel meal (₹0 extra cost)</b>
                <p>Your daily budget of ₹{budgetProtection.dailyAvailable} remains untouched.</p>
              </div>
            </div>
          ) : null}

          {historicalPrediction?.hasPrediction && (
            <div className="mm-prediction-banner">
              <div>
                <span className="mm-pred-tag">HISTORICAL PREDICTION · NOT TODAY&apos;S CONFIRMED RATING</span>
                <p>{historicalPrediction.message}</p>
              </div>
              <div className="mm-pred-actions">
                <button type="button" className="mm-btn soft sm" onClick={() => setActiveTab('alternatives')}>Explore Backup Meals</button>
                <button type="button" className="mm-btn ghost sm" onClick={() => setPoolModal({ mode: 'create' })}>Schedule Future Pool</button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Primary Dashboard Navigation Tabs */}
      <nav className="mm-main-tabs" aria-label="MessMate dashboard sections">
        {[
          { id: 'today', label: 'Today & Reviews', icon: FoodTrayIcon },
          { id: 'alternatives', label: `Alternatives (${recommendations.length})`, icon: BadgePercent },
          { id: 'pools', label: `Pools (${activePoolsForMess.length})`, icon: Users },
          { id: 'analytics', label: 'Weekly Insights', icon: TrendingUp },
          { id: 'profile', label: 'Profile', icon: ShieldCheck },
          { id: 'management', label: 'Management', icon: Lock },
        ].map(t => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              type="button"
              className={activeTab === t.id ? 'active' : ''}
              onClick={() => setActiveTab(t.id)}
            >
              <Icon size={16} /> <span>{t.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Tab Content + Sticky Right BudgetBuddy Card */}
      <div className={`mm-container ${activeTab !== 'management' ? 'mm-dashboard-layout' : ''}`}>
        <div className="mm-dashboard-main">
        {activeTab === 'today' && (
          <div className="mm-today-tab">
            {/* Meal Slot Switcher */}
            <div className="mm-meal-tabs" role="tablist" aria-label="Daily meal slots">
              {MEAL_SLOTS.map(slot => {
                const isNow = detectCurrentMealSlot(now, activeProfile.mealTimings) === slot.key
                const slotStats = aggregateMealRatings(effectiveState.reviews, { messKey, date: todayStr, mealType: slot.key, config })
                return (
                  <button
                    key={slot.key}
                    type="button"
                    role="tab"
                    aria-selected={selectedMealSlot === slot.key}
                    className={`mm-meal-tab ${selectedMealSlot === slot.key ? 'active' : ''}`}
                    onClick={() => setSelectedMealSlot(slot.key)}
                  >
                    <div className="mm-meal-tab-top">
                      <b>{slot.label}</b>
                      {isNow && <span className="mm-now-pill">Now</span>}
                    </div>
                    <small>{formatTime12Hr(activeProfile.mealTimings?.[slot.key]?.start || slot.defaultStart)} – {formatTime12Hr(activeProfile.mealTimings?.[slot.key]?.end || slot.defaultEnd)}</small>
                    <span className={`mm-mini-score ${slotStats.quality.tone}`}>
                      {slotStats.quality.sufficient ? `${slotStats.avgRating}★ (${slotStats.totalReviews})` : `${slotStats.totalReviews}/10 reviews`}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Large Meal Preview Card */}
            {(() => {
              const firstDish = currentMenuDishes[0]
              const heroDishName = typeof firstDish === 'string' ? firstDish : firstDish?.name
              const heroImg = (typeof firstDish === 'object' && firstDish?.image) || getMessDishImage(heroDishName || slotObj.label, selectedMealSlot)
              const heroStart = formatTime12Hr(activeProfile.mealTimings?.[selectedMealSlot]?.start || slotObj.defaultStart)
              const heroEnd = formatTime12Hr(activeProfile.mealTimings?.[selectedMealSlot]?.end || slotObj.defaultEnd)
              return (
                <section className="mm-card mm-meal-hero-card">
                  <div className="mm-meal-hero-media">
                    <img
                      src={heroImg.replace('w=240', 'w=900')}
                      alt={`Today's ${slotObj.label}`}
                      onError={event => {
                        const fallback = getMessDishImage('', selectedMealSlot).replace('w=240', 'w=900')
                        if (event.currentTarget.src !== fallback) {
                          event.currentTarget.src = fallback
                        } else {
                          event.currentTarget.style.display = 'none'
                        }
                      }}
                    />
                    <span className={`mm-meal-hero-badge tone-${slotSummary.quality.tone}`}>{slotSummary.quality.label}</span>
                  </div>

                  <div className="mm-meal-hero-body">
                    <div className="mm-meal-hero-head">
                      <div>
                        <small className="mm-hero-kicker">{activeProfile.messName} · {formatShortDate(todayStr)}</small>
                        <h3>Today&apos;s {slotObj.label}</h3>
                        <p className="mm-meal-hero-time"><Clock3 size={14} /> {heroStart} – {heroEnd}</p>
                      </div>
                      <div className={`mm-score-dial ${slotSummary.quality.tone}`}>
                        <strong>{slotSummary.avgRating ?? '—'}</strong>
                        <small>/ 5.0</small>
                      </div>
                    </div>

                    <div className="mm-meal-hero-stats">
                      <div className="mm-hero-stat">
                        <Star size={15} fill="currentColor" />
                        <span><b>{slotSummary.avgRating ?? '—'}</b> rating</span>
                      </div>
                      <div className="mm-hero-stat">
                        <ShieldCheck size={15} />
                        <span><b>{slotSummary.totalReviews}</b> verified review{slotSummary.totalReviews === 1 ? '' : 's'}</span>
                      </div>
                      <div className="mm-hero-stat green">
                        <ThumbsUp size={15} />
                        <span><b>{slotSummary.satisfactionPct !== null ? `${slotSummary.satisfactionPct}%` : '—'}</b> satisfied</span>
                      </div>
                    </div>

                    <div className="mm-cat-bars compact">
                      {RATING_CATEGORIES.map(cat => {
                        const val = slotSummary.categoryAverages?.[cat.key]
                        const pct = val ? Math.round((val / 5) * 100) : 0
                        return (
                          <div className="mm-cat-bar-row" key={cat.key}>
                            <span>{cat.label}</span>
                            <div className="mm-bar-track"><span className="mm-bar-fill orange" style={{ width: `${pct}%` }} /></div>
                            <b>{val ?? '—'}</b>
                          </div>
                        )
                      })}
                    </div>

                    <div className="mm-score-actions">
                      <button type="button" className="mm-btn primary" onClick={handleOpenRateModal}>
                        <Star size={16} /> {canEditExisting ? 'Edit Rating' : 'Rate Meal'}
                      </button>
                      <button type="button" className="mm-btn soft" onClick={() => setActiveTab('alternatives')}>
                        Alternatives
                      </button>
                      <button type="button" className="mm-btn danger-outline" onClick={() => setHygieneModalOpen(true)}>
                        <ShieldAlert size={15} /> Report Issue
                      </button>
                    </div>
                  </div>
                </section>
              )
            })()}

            {/* Individual Dishes Grid */}
            <section className="mm-card mm-menu-card">
              <div className="mm-card-head">
                <div>
                  <small>TODAY&apos;S {slotObj.label.toUpperCase()} MENU</small>
                  <h4>Dishes &amp; Ratings ({currentMenuDishes.length})</h4>
                </div>
                <div className="mm-liked-inline">
                  {slotSummary.mostLikedDishes.slice(0, 1).map(d => (
                    <span className="mm-badge green" key={d.name}><ThumbsUp size={11} /> Top: {d.name} ({d.avg}★)</span>
                  ))}
                  {slotSummary.mostDislikedDishes.slice(0, 1).map(d => (
                    <span className="mm-badge red" key={d.name}><ThumbsDown size={11} /> Watch: {d.name} ({d.avg}★)</span>
                  ))}
                </div>
              </div>

              {currentMenuDishes.length === 0 ? (
                <div className="mm-empty-box">
                  <Utensils size={28} />
                  <b>Menu not published yet</b>
                  <p>Hostel management can publish today&apos;s menu from the Management tab.</p>
                </div>
              ) : (
                <div className="mm-dish-cards-grid">
                  {currentMenuDishes.map(dish => {
                    const dishName = typeof dish === 'string' ? dish : dish.name
                    const isVeg = typeof dish === 'string' ? true : dish.veg !== false
                    const allergens = (typeof dish === 'object' && Array.isArray(dish?.allergens)) ? dish.allergens : []
                    const dishStat = slotSummary.dishRatings.find(d => d.name === dishName)
                    const pref = dishPreferences?.[dishName] || ''
                    const isFav = pref === 'Favourite'
                    const dishImg = (typeof dish === 'object' && dish?.image) || getMessDishImage(dishName, selectedMealSlot)
                    const ratingTone = !dishStat ? 'neutral' : dishStat.avg >= 4 ? 'green' : dishStat.avg >= 3 ? 'yellow' : 'red'
                    return (
                      <article className="mm-dish-card" key={dishName}>
                        <div className="mm-dish-card-top">
                          <div className="mm-dish-circle">
                            <img
                              src={dishImg}
                              alt={dishName}
                              loading="lazy"
                              onError={event => {
                                const fallback = getMessDishImage('', selectedMealSlot)
                                if (event.currentTarget.src !== fallback) {
                                  event.currentTarget.src = fallback
                                } else {
                                  event.currentTarget.style.display = 'none'
                                }
                              }}
                            />
                            <span className={`mm-veg-dot ${isVeg ? 'veg' : 'nonveg'}`} title={isVeg ? 'Veg' : 'Non-veg'} />
                          </div>

                          <div className="mm-dish-card-title">
                            <div className="mm-dish-name-row">
                              <b>{dishName}</b>
                              <button
                                type="button"
                                className={`mm-heart-btn ${isFav ? 'active' : ''}`}
                                onClick={() => isFav ? onRemoveDishPreference(dishName) : onSetDishPreference(dishName, 'Favourite')}
                                aria-label={isFav ? `Remove ${dishName} from favourites` : `Add ${dishName} to favourites`}
                                title={isFav ? 'Favourited' : 'Mark as favourite'}
                              >
                                <Heart size={16} fill={isFav ? 'currentColor' : 'none'} />
                              </button>
                            </div>

                            <span className={`mm-dish-rating-pill tone-${ratingTone}`}>
                              <Star size={11} fill="currentColor" />
                              {dishStat ? `${Number(dishStat.avg).toFixed(1)}` : '—'}
                              <small>{dishStat ? `(${dishStat.count})` : 'No votes'}</small>
                            </span>
                          </div>
                        </div>

                        {(allergens.length > 0 || pref === 'Dietary restriction' || pref === 'Avoid') && (
                          <div className="mm-dietary-row">
                            {allergens.map(tag => (
                              <span key={tag} className="mm-diet-chip">{tag}</span>
                            ))}
                            {pref === 'Dietary restriction' && (
                              <span className="mm-diet-chip warn">Dietary restriction</span>
                            )}
                            {pref === 'Avoid' && (
                              <span className="mm-diet-chip warn">Marked Avoid</span>
                            )}
                          </div>
                        )}

                        <div className="mm-dish-pref-select-wrap">
                          <label htmlFor={`pref-${dishName}`}>Preference</label>
                          <select
                            id={`pref-${dishName}`}
                            className="mm-dish-pref-select"
                            value={pref}
                            onChange={event => {
                              const value = event.target.value
                              if (!value) onRemoveDishPreference(dishName)
                              else onSetDishPreference(dishName, value)
                            }}
                          >
                            <option value="">None</option>
                            <option value="Favourite">Favourite</option>
                            <option value="Disliked">Disliked</option>
                            <option value="Avoid">Avoid</option>
                            <option value="Dietary restriction">Dietary restriction</option>
                          </select>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Groq AI Sentiment Summary + 7-Day History */}
            <div className="mm-today-grid">
              <section className="mm-card">
                <div className="mm-card-head">
                  <div>
                    <small>STUDENT FEEDBACK</small>
                    <h4>What Students Are Saying</h4>
                  </div>
                  <button type="button" className="mm-btn soft sm" onClick={() => runAiFetch()} disabled={aiLoading}>
                    <RefreshCw size={14} className={aiLoading ? 'mm-spin' : ''} /> {aiLoading ? 'Updating...' : 'Refresh'}
                  </button>
                </div>

                {activeAiSummary ? (
                  <div className="mm-sentiment-body">
                    <p className="mm-summary-text">{activeAiSummary.summary}</p>
                    <div className="mm-sentiment-pills">
                      <span className="mm-badge green">Positive: {activeAiSummary.sentimentBreakdown?.positive || 0}</span>
                      <span className="mm-badge yellow">Neutral: {activeAiSummary.sentimentBreakdown?.neutral || 0}</span>
                      <span className="mm-badge red">Negative: {activeAiSummary.sentimentBreakdown?.negative || 0}</span>
                      <span className="mm-badge neutral">Verified Student Summary</span>
                    </div>
                    <div className="mm-sentiment-cols">
                      <div>
                        <small>POSITIVE HIGHLIGHTS</small>
                        {activeAiSummary.positiveFeedback?.length ? (
                          <ul>{activeAiSummary.positiveFeedback.map(item => <li key={item}>{item}</li>)}</ul>
                        ) : <p className="mm-muted-p">No positive tags highlighted yet.</p>}
                      </div>
                      <div>
                        <small>COMMON COMPLAINTS</small>
                        {activeAiSummary.commonComplaints?.length ? (
                          <ul>{activeAiSummary.commonComplaints.map(item => <li key={item}>{item}</li>)}</ul>
                        ) : <p className="mm-muted-p">No common complaints reported.</p>}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mm-muted-p">Loading sentiment insights...</p>
                )}
              </section>

              <section className="mm-card">
                <div className="mm-card-head">
                  <div>
                    <small>PREVIOUS 7 DAYS</small>
                    <h4>Historical Ratings (Separate from Today)</h4>
                  </div>
                  <button type="button" className="mm-link-btn" onClick={() => setActiveTab('analytics')}>Weekly Insights ›</button>
                </div>
                <div className="mm-7day-strip">
                  {analytics.days.map(day => (
                    <div className="mm-7day-col" key={day.date}>
                      <div className="mm-7day-bar-wrap">
                        <div
                          className={`mm-7day-bar ${!day.avgRating ? 'neutral' : day.avgRating >= 4 ? 'green' : day.avgRating >= 3 ? 'yellow' : day.avgRating >= 2 ? 'orange' : 'red'}`}
                          style={{ height: `${day.avgRating ? Math.round((day.avgRating / 5) * 100) : 10}%` }}
                          title={`${day.fullLabel}: ${day.avgRating ?? 'No ratings'}`}
                        />
                      </div>
                      <b>{day.avgRating ?? '—'}</b>
                      <small>{day.dayLabel}</small>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Public Anonymous Reviews */}
            <section className="mm-card" ref={reviewsSectionRef}>
              <div className="mm-card-head">
                <div>
                  <small>ANONYMOUS VERIFIED REVIEWS · {showAllReviews ? slotSummary.publicReviews.length : Math.min(3, slotSummary.publicReviews.length)} OF {slotSummary.publicReviews.length} SHOWN</small>
                  <h4>{slotObj.label} Student Reviews</h4>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {slotSummary.flaggedCount > 0 && (
                    <span className="mm-badge orange">{slotSummary.flaggedCount} flagged held out</span>
                  )}
                  {slotSummary.publicReviews.length > 3 && (
                    <button
                      type="button"
                      className="mm-btn soft sm"
                      onClick={() => setShowAllReviews(prev => !prev)}
                    >
                      {showAllReviews ? 'Show Latest 3' : `View All Reviews (${slotSummary.publicReviews.length})`}
                    </button>
                  )}
                </div>
              </div>

              {slotSummary.publicReviews.length === 0 ? (
                <div className="mm-empty-box">
                  <Star size={28} />
                  <b>No verified reviews yet for today&apos;s {slotObj.label.toLowerCase()}</b>
                  <p>Be the first verified student in {activeProfile.hostelName} to rate this meal.</p>
                </div>
              ) : (
                <>
                  <div className="mm-review-grid">
                    {(showAllReviews ? slotSummary.publicReviews : slotSummary.publicReviews.slice(0, 3)).map(rev => (
                    <article className="mm-review-card" key={rev.id}>
                      <div className="mm-review-top">
                        <div>
                          <b>{rev.author}</b>
                          <small>{new Date(rev.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                        </div>
                        <span className={`mm-badge ${rev.overallRating >= 4 ? 'green' : rev.overallRating >= 3 ? 'yellow' : rev.overallRating >= 2 ? 'orange' : 'red'}`}>
                          <Star size={12} fill="currentColor" /> {rev.overallRating}.0
                        </span>
                      </div>
                      {rev.quickTags?.length > 0 && (
                        <div className="mm-chip-row">
                          {rev.quickTags.map(tag => <span className="mm-review-tag" key={tag}>{tag}</span>)}
                        </div>
                      )}
                      {rev.comment && <p className="mm-review-text">{rev.comment}</p>}
                      {rev.photoDataUrl && <img className="mm-review-photo" src={rev.photoDataUrl} alt="Student meal photo" />}
                      <div className="mm-review-foot">
                        {existingUserReview?.id === rev.id && canEditExisting && (
                          <button type="button" className="mm-link-btn" onClick={() => setRateModalOpen(true)}>Edit review</button>
                        )}
                        <button type="button" className="mm-report-btn" onClick={() => { onReportReview(rev.id); showToast('Review flagged for hostel moderation check.') }}>
                          <Flag size={12} /> Report
                        </button>
                      </div>
                    </article>
                  ))}
                  </div>
                  {slotSummary.publicReviews.length > 3 && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
                      <button
                        type="button"
                        className="mm-btn ghost sm"
                        onClick={() => setShowAllReviews(prev => !prev)}
                      >
                        {showAllReviews ? 'Show Latest 3 Reviews' : `View All Reviews (${slotSummary.publicReviews.length})`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {activeTab === 'alternatives' && (
          <div className="mm-alt-tab">
            <div className="mm-budget-strip">
              <div>
                <small>MONTHLY BUDGET</small>
                <b>₹{budgetProtection.totalBudget}</b>
              </div>
              <div>
                <small>SPENT SO FAR</small>
                <b>₹{budgetProtection.spent}</b>
              </div>
              <div>
                <small>RESERVE</small>
                <b className="mm-green-text">₹{budgetProtection.emergencyReserve}</b>
              </div>
              <div>
                <small>TODAY&apos;S LIMIT</small>
                <b className="mm-orange-text">₹{budgetProtection.dailyAvailable}</b>
              </div>
            </div>

            <div className="mm-alt-controls mm-card">
              <div className="mm-alt-filter-row" role="group" aria-label="Filter affordable meals">
                {ALTERNATIVE_FILTERS.map(filterName => (
                  <button
                    key={filterName}
                    type="button"
                    className={`mm-filter-pill ${altFilters.includes(filterName) ? 'selected' : ''}`}
                    onClick={() => toggleFilter(filterName)}
                  >
                    {altFilters.includes(filterName) && <Check size={13} />} {filterName}
                  </button>
                ))}
                {(altFilters.length > 0 || similarCategory) && (
                  <button type="button" className="mm-link-btn" onClick={() => { setAltFilters([]); setSimilarCategory('') }}>Clear all</button>
                )}
              </div>

              <div className="mm-alt-sort-row">
                <span>Sorted by final price (with fees &amp; coupons)</span>
                <select value={altSort} onChange={e => setAltSort(e.target.value)} aria-label="Sort recommendations">
                  <option value="payable_asc">Lowest Final Payable</option>
                  <option value="discount_desc">Highest Coupon Discount</option>
                  <option value="time_asc">Fastest Delivery</option>
                  <option value="rating_desc">Top Restaurant Rating</option>
                </select>
              </div>
            </div>

            {recommendations.length === 0 ? (
              <div className="mm-card mm-empty-box">
                <Flame size={34} />
                <h3>No live meals match these exact filters</h3>
                <p>
                  No catalog meal matches these filters. Lowest real total with FREEDEL is ~₹97–₹100.
                </p>
                <button type="button" className="mm-btn primary" onClick={() => { setAltFilters(['Under ₹100']); setSimilarCategory('') }}>
                  Meals Under ₹100
                </button>
              </div>
            ) : (
              <div className="mm-alt-grid">
                {recommendations.slice(0, 24).map(item => (
                  <article className="mm-alt-card" key={item.id}>
                    <div className="mm-alt-img">
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        onError={event => {
                          const fallback = getMessDishImage(item.name, selectedMealSlot)
                          if (event.currentTarget.src !== fallback) {
                            event.currentTarget.src = fallback
                          } else {
                            event.currentTarget.style.display = 'none'
                          }
                        }}
                      />
                      {item.bestCoupon && (
                        <span className="mm-alt-coupon">{item.bestCoupon.code} · Save ₹{item.discount}</span>
                      )}
                      {item.poolAvailable && (
                        <span className="mm-alt-pool-badge"><Users size={11} /> Pool Eligible</span>
                      )}
                    </div>
                    <div className="mm-alt-body">
                      <div className="mm-alt-title-row">
                        <span className={`mm-veg-dot ${item.veg ? 'veg' : 'nonveg'}`} />
                        <h4>{item.name}</h4>
                      </div>
                      <p className="mm-alt-rest">
                        {item.restaurantName} · <Star size={12} fill="currentColor" /> {item.restaurantRating} · {item.deliveryTime}
                      </p>

                      <div className="mm-price-breakdown">
                        <div>
                          <span>Menu Price: <s>{item.discount > 0 ? `₹${item.originalPrice + item.baseDeliveryFee}` : ''}</s> <b>₹{item.originalPrice}</b></span>
                          <span>Fees (Pkg ₹{item.packagingFee} + Plat ₹{item.platformFee} + GST ₹{item.gst})</span>
                        </div>
                        <div className="mm-final-price-box">
                          <small>FINAL PAYABLE</small>
                          <strong>₹{item.finalPayable}</strong>
                        </div>
                      </div>

                      <div className={`mm-budget-after ${item.fitsDailyBudget ? 'ok' : 'warn'}`}>
                        {item.fitsDailyBudget
                          ? `Remaining today after purchase: ₹${item.remainingDailyAfter}`
                          : `Exceeds today's ₹${budgetProtection.dailyAvailable} limit (₹${item.remainingMonthlyAfter} monthly left)`}
                      </div>

                      <div className="mm-alt-actions">
                        <button
                          type="button"
                          className="mm-btn primary sm"
                          onClick={() => {
                            onAddToCart(item, item.restaurantName, {
                              freeDelivery: item.baseDeliveryFee === 0,
                              autoCoupon: item.bestCoupon?.code || '',
                              packagingFee: item.packagingFee,
                              platformFee: item.platformFee,
                              gst: item.gst,
                              source: 'messmate',
                            })
                            showToast(`Added ${item.name} (₹${item.finalPayable} payable${item.bestCoupon ? ` with ${item.bestCoupon.code}` : ''}) to your Swiggy Cart.`)
                          }}
                        >
                          <ShoppingBag size={14} /> Add to Cart
                        </button>
                        <button
                          type="button"
                          className="mm-btn soft sm"
                          onClick={() => {
                            const matchingPool = activePoolsForMess.find(p => p.restaurantName === item.restaurantName)
                            setPoolModal({
                              mode: matchingPool ? 'join' : 'create',
                              pool: matchingPool || null,
                              initialDish: item,
                            })
                          }}
                        >
                          <Users size={14} /> Join Pool
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'pools' && (
          <div className="mm-pools-tab">
            <div className="mm-pools-hero mm-card">
              <div>
                <span className="mm-eyebrow">HOSTEL POOLING · {activeProfile.hostelName}</span>
                <h3>Split Delivery with Hostelmates</h3>
                <p>
                  Same restaurant · <b>{activeProfile.hostelGate}</b> · Own food, separate payment &amp; private OTP.
                </p>
              </div>
              <div className="mm-pools-hero-actions">
                <button type="button" className="mm-btn primary" onClick={() => setPoolModal({ mode: 'create' })}>
                  <Plus size={16} /> Create Pool
                </button>
                <button
                  type="button"
                  className="mm-btn soft"
                  onClick={() => document.querySelector('.mm-pools-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  <Users size={15} /> View All Pools ({activePoolsForMess.length})
                </button>
              </div>
            </div>

            {activePoolsForMess.length === 0 ? (
              <div className="mm-card mm-empty-box">
                <Users size={34} />
                <h3>No active pools right now</h3>
                <p>Start a pool for {activeProfile.hostelName} to split delivery fees.</p>
                <button type="button" className="mm-btn primary" onClick={() => setPoolModal({ mode: 'create' })}>Create Pool</button>
              </div>
            ) : (
              <div className="mm-pools-grid">
                {activePoolsForMess.map(pool => {
                  const confirmedOrders = (pool.orders || []).filter(o => o.status === 'confirmed')
                  const count = confirmedOrders.length
                  const target = pool.minOrdersForFullBenefit || 4
                  const needed = Math.max(0, target - count)
                  const unlocked = count >= target
                  const remainingMs = Math.max(0, new Date(pool.expiresAt).getTime() - now.getTime())
                  const isExpired = remainingMs === 0
                  const isAlmostFull = !unlocked && !isExpired && needed === 1
                  const userOrder = (pool.orders || []).find(o => o.isCurrentUser && o.status === 'confirmed')
                  const soloDelivery = Number.isFinite(Number(pool.baseDeliveryFee))
                    ? Math.max(0, Number(pool.baseDeliveryFee))
                    : DELIVERY_FEE
                  const currentDeliveryShare = soloDelivery === 0 ? 0 : (count > 0 ? Math.ceil(soloDelivery / count) : soloDelivery)
                  const estimatedSavings = Math.max(0, soloDelivery - currentDeliveryShare) + (unlocked ? 2 : 0)
                  const poolImg = pool.restaurantImage || getMessDishImage(pool.restaurantName, 'lunch')

                  return (
                    <article className={`mm-card mm-pool-card ${unlocked ? 'unlocked' : isAlmostFull ? 'almost-full' : ''}`} key={pool.id}>
                      <div className="mm-pool-top">
                        <div className="mm-pool-identity">
                          <div className="mm-pool-thumb">
                            <img
                              src={poolImg}
                              alt={pool.restaurantName}
                              loading="lazy"
                              onError={event => {
                                const fallback = getMessDishImage('', 'lunch')
                                if (event.currentTarget.src !== fallback) {
                                  event.currentTarget.src = fallback
                                } else {
                                  event.currentTarget.style.display = 'none'
                                }
                              }}
                            />
                          </div>
                          <div>
                            <span className={`mm-badge ${unlocked ? 'green' : isExpired ? 'red' : isAlmostFull ? 'orange' : 'neutral'}`}>
                              {unlocked
                                ? 'Full savings unlocked'
                                : isExpired
                                  ? `Expired · ${count}/${target}`
                                  : isAlmostFull
                                    ? 'Only 1 more student needed'
                                    : `${needed} more needed`}
                            </span>
                            <h4>{pool.restaurantName}</h4>
                            <small>{pool.hostelGate} · {pool.deliverySlot}</small>
                          </div>
                        </div>
                        <div className={`mm-pool-timer ${isExpired ? 'ended' : ''}`}>
                          <Timer size={14} />
                          <b>{formatCountdownMs(remainingMs)}</b>
                          <small>{isExpired ? 'ended' : 'left'}</small>
                        </div>
                      </div>

                      <div className="mm-pool-progress-meta">
                        <span><b>{count}/{target}</b> students joined</span>
                        <span className="mm-green-text">Save ₹{estimatedSavings}</span>
                      </div>
                      <div className="mm-bar-track">
                        <span
                          className={`mm-bar-fill ${unlocked ? 'green' : 'orange'}`}
                          style={{ width: `${Math.min(100, Math.round((count / target) * 100))}%` }}
                        />
                      </div>

                      <div className="mm-pool-stats">
                        <div><small>DELIVERY SHARE</small><b>₹{currentDeliveryShare} / student</b></div>
                        <div><small>SAVINGS</small><b className="mm-green-text">₹{estimatedSavings} vs solo</b></div>
                        <div><small>TIME LEFT</small><b>{formatCountdownMs(remainingMs)}</b></div>
                      </div>

                      <div className="mm-pool-members">
                        <small>ANONYMIZED PARTICIPANTS (PRIVACY PROTECTED)</small>
                        <div className="mm-chip-row">
                          {confirmedOrders.map(ord => (
                            <span className={`mm-member-pill ${ord.isCurrentUser ? 'you' : ''}`} key={ord.orderId}>
                              {ord.isCurrentUser ? 'You (Verified)' : ord.anonymizedLabel} · {ord.dishName}
                            </span>
                          ))}
                        </div>
                      </div>

                      {userOrder ? (
                        <div className="mm-user-pool-order">
                          <div className="mm-otp-box">
                            <div>
                              <small>YOUR PRIVATE COLLECTION OTP</small>
                              <strong>{userOrder.otp}</strong>
                            </div>
                            <div>
                              <small>YOUR INDIVIDUAL PAYMENT</small>
                              <b>{userOrder.dishName} · ₹{userOrder.finalPaid}</b>
                            </div>
                          </div>
                          {!unlocked && (
                            <div className="mm-incomplete-actions">
                              <p className="mm-muted-p">
                                {isExpired
                                  ? 'Pool window ended with fewer than 4 orders. Switch to individual delivery or cancel for a full simulated refund.'
                                  : 'Pool has fewer than 4 confirmed orders so far. You can wait, switch to individual delivery, or cancel for a full refund.'}
                              </p>
                              <div className="mm-btn-row">
                                <button
                                  type="button"
                                  className="mm-btn soft sm"
                                  onClick={() => setConfirmSwitchPool({ poolId: pool.id, order: userOrder })}
                                >
                                  Switch to Individual Delivery
                                </button>
                                <button
                                  type="button"
                                  className="mm-btn danger sm"
                                  onClick={() => {
                                    onCancelPoolOrder(pool.id, userOrder.orderId)
                                    showToast(`Pool order cancelled. ₹${userOrder.finalPaid} refunded to BudgetBuddy.`)
                                  }}
                                >
                                  Cancel &amp; Full Refund
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="mm-btn primary"
                          disabled={isExpired || count >= pool.maxPartnerCapacity}
                          onClick={() => setPoolModal({ mode: 'join', pool })}
                        >
                          {isExpired ? 'Pool Window Ended' : count >= pool.maxPartnerCapacity ? 'Pool Batch Full' : 'Choose Your Food & Join Pool'}
                        </button>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'analytics' && (
          <WeeklyAnalyticsView analytics={analytics} budgetProtection={budgetProtection} />
        )}

        {activeTab === 'profile' && (
          <>
            <MessMateProfilePanel
              key={`${profile.mode}-${messKey}-${budget?.amount}`}
              profile={profile}
              onSaveProfile={onSaveProfile}
              budget={budget}
              onUpdateBudget={setBudget}
              dishPreferences={dishPreferences}
              onRemoveDishPreference={onRemoveDishPreference}
            />
            <section className="mm-card mm-demo-settings-card">
              <div className="mm-card-head">
                <div>
                  <small>PROTOTYPE &amp; ANTI-FAKE CONTROLS</small>
                  <h4>Configurable Rules &amp; Demo Testing</h4>
                </div>
              </div>
              <div className="mm-form-grid-3">
                <label className="mm-toggle-row">
                  <span>Allow Rating Outside Meal Window (Demo Override)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.demoBypassWindow)}
                    onChange={e => onUpdateConfig({ ...config, demoBypassWindow: e.target.checked })}
                  />
                </label>
                <label className="mm-field">
                  <span>Review Edit Window (minutes)</span>
                  <input
                    type="number"
                    min="5"
                    max="240"
                    value={config.reviewEditWindowMinutes}
                    onChange={e => onUpdateConfig({ ...config, reviewEditWindowMinutes: Math.max(5, Number(e.target.value) || 60) })}
                  />
                </label>
                <label className="mm-field">
                  <span>Min Reviews Trigger</span>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={config.minReviewsForRecommendation}
                    onChange={e => onUpdateConfig({ ...config, minReviewsForRecommendation: Math.max(1, Number(e.target.value) || 10) })}
                  />
                </label>
              </div>
              <div className="mm-btn-row" style={{ marginTop: 12 }}>
                <button type="button" className="mm-btn soft sm" onClick={triggerSimulateBurstTest}>
                  <ShieldAlert size={15} /> Test Anti-Fake Burst Detection
                </button>
              </div>
            </section>
          </>
        )}

        {activeTab === 'management' && (
          <HostelManagementView
            profile={activeProfile}
            todayStr={todayStr}
            menus={effectiveState.menus}
            onUpdateMenu={onUpdateMenu}
            reviews={effectiveState.reviews}
            onModerateReview={onModerateReview}
            hygieneReports={hygieneReports}
            onUpdateHygieneStatus={onUpdateHygieneStatus}
            announcements={announcements}
            onPublishAnnouncement={onPublishAnnouncement}
            aiSummary={activeAiSummary}
            analytics={analytics}
            config={config}
          />
        )}
        </div>

        {activeTab !== 'management' && (
          <aside className="mm-budget-sidebar" aria-label="BudgetBuddy live summary">
            <div className="mm-card mm-bb-sidebar-card">
              <div className="mm-bb-sidebar-head">
                <img src="/budget-logo.png" alt="BudgetBuddy" />
                <div>
                  <small>BUDGETBUDDY</small>
                  <h4>Food Budget</h4>
                </div>
              </div>

              <div className="mm-bb-daily-hero">
                <small>Today&apos;s available limit</small>
                <strong>₹{budgetProtection.dailyAvailable}</strong>
                <span>{budgetProtection.daysRemaining} day{budgetProtection.daysRemaining === 1 ? '' : 's'} left in period</span>
              </div>

              <div className="mm-bb-progress-wrap">
                <div className="mm-bb-progress-head">
                  <span>Budget used</span>
                  <b>{budgetProtection.percentage}%</b>
                </div>
                <div
                  className="mm-bb-progress-track"
                  role="progressbar"
                  aria-label="Monthly budget used"
                  aria-valuenow={budgetProtection.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span
                    className={budgetProtection.percentage >= 85 ? 'red' : budgetProtection.percentage >= 60 ? 'yellow' : 'green'}
                    style={{ width: `${budgetProtection.percentage}%` }}
                  />
                </div>
              </div>

              <dl className="mm-bb-stat-list">
                <div>
                  <dt>Monthly budget</dt>
                  <dd>₹{budgetProtection.totalBudget}</dd>
                </div>
                <div>
                  <dt>Amount spent</dt>
                  <dd>₹{budgetProtection.spent}</dd>
                </div>
                <div>
                  <dt>Remaining balance</dt>
                  <dd className={budgetProtection.inEmergencyZone ? 'mm-red-text' : ''}>₹{budgetProtection.remaining}</dd>
                </div>
                <div>
                  <dt>Protected reserve</dt>
                  <dd className="mm-green-text">₹{budgetProtection.emergencyReserve}</dd>
                </div>
              </dl>

              {budgetProtection.inEmergencyZone && (
                <div className="mm-hygiene-separate-alert" style={{ marginTop: 0 }}>
                  <ShieldAlert size={14} />
                  <span>Emergency reserve active — prefer mess meals.</span>
                </div>
              )}

              <button
                type="button"
                className="mm-btn primary mm-bb-sidebar-cta"
                onClick={() => {
                  setAltFilters(['Within My Budget'])
                  setSimilarCategory('')
                  setActiveTab('alternatives')
                }}
              >
                <BadgePercent size={16} /> Find Meals Within My Budget
              </button>
            </div>

            <div className="mm-card mm-sidebar-pools-card">
              <div className="mm-sidebar-pools-head">
                <div>
                  <small>ACTIVE HOSTEL POOLS</small>
                  <h4>Pools ({activePoolsForMess.length})</h4>
                </div>
                <button type="button" className="mm-link-btn" onClick={() => setActiveTab('pools')}>
                  View All ›
                </button>
              </div>
              {activePoolsForMess.length === 0 ? (
                <p className="mm-muted-p">No active pools right now. Start one to split delivery fees.</p>
              ) : (
                <div className="mm-sidebar-pool-list">
                  {activePoolsForMess.slice(0, 2).map(pool => {
                    const count = (pool.orders || []).filter(o => o.status === 'confirmed').length
                    const target = pool.minOrdersForFullBenefit || 4
                    const remainingMs = Math.max(0, new Date(pool.expiresAt).getTime() - now.getTime())
                    const pct = Math.min(100, Math.round((count / target) * 100))
                    return (
                      <button
                        key={pool.id}
                        type="button"
                        className="mm-sidebar-pool-item"
                        onClick={() => setActiveTab('pools')}
                      >
                        <div className="mm-sidebar-pool-top">
                          <b>{pool.restaurantName}</b>
                          <span><Timer size={12} /> {formatCountdownMs(remainingMs)}</span>
                        </div>
                        <div className="mm-bar-track">
                          <span className={`mm-bar-fill ${count >= target ? 'green' : 'orange'}`} style={{ width: `${pct}%` }} />
                        </div>
                        <small>{count}/{target} students joined</small>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Confirm switch to individual delivery dialog */}
      {confirmSwitchPool && (
        <div className="mm-overlay" onMouseDown={() => setConfirmSwitchPool(null)}>
          <div className="mm-modal" onMouseDown={e => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <div className="mm-modal-head">
              <div><small>CONFIRM DELIVERY SWITCH</small><h3>Switch to Individual Delivery?</h3></div>
            </div>
            <div className="mm-modal-body">
              <p>
                Since the hostel pool currently has fewer than 4 orders, switching <b>{confirmSwitchPool.order.dishName}</b> to solo delivery applies the standard ₹49 delivery fee
                (extra ₹{Math.max(0, DELIVERY_FEE - confirmSwitchPool.order.deliveryShare)}).
              </p>
              <div className="mm-modal-actions">
                <button type="button" className="mm-btn ghost" onClick={() => setConfirmSwitchPool(null)}>Keep Waiting in Pool</button>
                <button
                  type="button"
                  className="mm-btn primary"
                  onClick={() => {
                    onSwitchPoolToIndividual(confirmSwitchPool.poolId, confirmSwitchPool.order.orderId)
                    setConfirmSwitchPool(null)
                    showToast('Switched order to individual delivery and updated BudgetBuddy.')
                  }}
                >
                  Confirm Individual Delivery
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modals */}
      {rateModalOpen && (
        <RateMealModal
          mealSlot={selectedMealSlot}
          menuDishes={currentMenuDishes}
          existingReview={canEditExisting ? existingUserReview : null}
          profile={activeProfile}
          onClose={() => setRateModalOpen(false)}
          onSubmit={handleRatingSubmit}
        />
      )}

      {hygieneModalOpen && (
        <HygieneReportModal
          mealSlot={selectedMealSlot}
          profile={activeProfile}
          onClose={() => setHygieneModalOpen(false)}
          onSubmit={payload => {
            onSubmitHygieneReport({ messKey, ...payload })
            setHygieneModalOpen(false)
            showToast('Confidential hygiene report submitted directly to Hostel Management.')
          }}
        />
      )}

      {poolModal && (
        <PoolCheckoutModal
          mode={poolModal.mode}
          pool={poolModal.pool}
          initialDish={poolModal.initialDish}
          menuItems={menuItems}
          restaurants={restaurants}
          profile={activeProfile}
          budgetProtection={budgetProtection}
          onClose={() => setPoolModal(null)}
          onConfirm={handlePoolCheckoutConfirm}
        />
      )}

      {notifDrawerOpen && (
        <NotificationsDrawer
          notifications={notifications}
          settings={notifSettings}
          onUpdateSettings={onUpdateNotifSettings}
          onMarkAllRead={onMarkAllNotificationsRead}
          onNavigateAction={(tabName, slotKey) => {
            setActiveTab(tabName)
            if (slotKey) setSelectedSlot(slotKey)
            if (tabName === 'today') {
              window.setTimeout(() => {
                document.querySelector('.mm-meal-hero-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }, 80)
            }
          }}
          onClose={() => setNotifDrawerOpen(false)}
        />
      )}
    </div>
  )
}
