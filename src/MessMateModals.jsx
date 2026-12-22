import { useState } from 'react'
import {
  Bell, Camera, Check, CheckCircle2, CircleAlert, KeyRound, Lock, ShieldAlert,
  Sparkles, Star, Users, X,
} from 'lucide-react'
import {
  MEAL_SLOTS,
  QUICK_FEEDBACK_TAGS,
  RATING_CATEGORIES,
  computeItemPricingBreakdown,
  getRestaurantForCategory,
} from './messmateLogic.js'

function StarRow({ value, onChange, label }) {
  return (
    <div className="mm-star-picker" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map(score => (
        <button
          key={score}
          type="button"
          className={`mm-star-btn ${score <= value ? 'filled' : ''}`}
          onClick={() => onChange(score)}
          aria-label={`${score} star${score > 1 ? 's' : ''}`}
        >
          <Star size={18} fill={score <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  )
}

export function RateMealModal({
  mealSlot,
  menuDishes = [],
  existingReview = null,
  profile,
  onClose,
  onSubmit,
}) {
  const slotObj = MEAL_SLOTS.find(s => s.key === mealSlot) || MEAL_SLOTS[1]
  const [overallRating, setOverallRating] = useState(existingReview?.overallRating || 4)
  const [categories, setCategories] = useState(() => {
    const base = {}
    for (const c of RATING_CATEGORIES) {
      base[c.key] = existingReview?.categories?.[c.key] || existingReview?.overallRating || 4
    }
    return base
  })
  const [dishRatings, setDishRatings] = useState(() => ({ ...(existingReview?.dishRatings || {}) }))
  const [quickTags, setQuickTags] = useState(() => [...(existingReview?.quickTags || [])])
  const [comment, setComment] = useState(existingReview?.comment || '')
  const [photoDataUrl, setPhotoDataUrl] = useState(existingReview?.photoDataUrl || '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const toggleTag = tag => {
    setQuickTags(prev => (prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag].slice(0, 6)))
  }

  const handlePhotoUpload = event => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 1500000) {
      setError('Please choose an image smaller than 1.5 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async event => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const result = await onSubmit({
        id: existingReview?.id,
        overallRating,
        categories,
        dishRatings,
        quickTags,
        comment: comment.trim().slice(0, 400),
        photoDataUrl,
      })
      if (!result?.ok) {
        setError(result?.error || 'Could not save your rating.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mm-overlay" onMouseDown={onClose}>
      <div className="mm-modal mm-modal-lg" onMouseDown={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Rate today's ${slotObj.label}`}>
        <div className="mm-modal-head">
          <div>
            <small>VERIFIED ANONYMOUS REVIEW · {profile.hostelBlock || 'HOSTEL'}</small>
            <h3>{existingReview ? `Edit your ${slotObj.label} review` : `Rate today's ${slotObj.label}`}</h3>
          </div>
          <button type="button" className="mm-icon-btn" onClick={onClose} aria-label="Close rating modal"><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="mm-modal-body">
          <div className="mm-privacy-note">
            <Lock size={14} />
            <span>Your account is verified internally ({profile.messName}), while public reviews appear anonymously as <b>Verified Hostel Member · {profile.hostelBlock || 'Hostel'}</b>.</span>
          </div>

          <div className="mm-overall-rating-box">
            <div>
              <b>Overall Meal Rating</b>
              <small>1 = Very Poor · 5 = Excellent</small>
            </div>
            <StarRow value={overallRating} onChange={setOverallRating} label="Overall meal rating" />
          </div>

          <div className="mm-cat-rating-grid">
            {RATING_CATEGORIES.map(cat => (
              <div className="mm-cat-rating-item" key={cat.key}>
                <span>{cat.label}</span>
                <StarRow
                  value={categories[cat.key]}
                  onChange={val => setCategories(prev => ({ ...prev, [cat.key]: val }))}
                  label={`${cat.label} rating`}
                />
              </div>
            ))}
          </div>

          {menuDishes.length > 0 && (
            <div className="mm-modal-section">
              <h4>Rate individual dishes (optional)</h4>
              <div className="mm-dish-rate-list">
                {menuDishes.map(dish => {
                  const name = typeof dish === 'string' ? dish : dish.name
                  const val = dishRatings[name] || 0
                  return (
                    <div className="mm-dish-rate-row" key={name}>
                      <span>{name}</span>
                      <StarRow
                        value={val}
                        onChange={score => setDishRatings(prev => ({ ...prev, [name]: score }))}
                        label={`Rate ${name}`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="mm-modal-section">
            <h4>Quick feedback</h4>
            <div className="mm-tag-grid">
              {QUICK_FEEDBACK_TAGS.map(tag => (
                <button
                  type="button"
                  key={tag}
                  className={`mm-tag-pill ${quickTags.includes(tag) ? 'selected' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {quickTags.includes(tag) && <Check size={13} />} {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="mm-modal-section">
            <label className="mm-field">
              <span>Written review (optional — never include phone/name)</span>
              <textarea
                rows={3}
                value={comment}
                maxLength={400}
                onChange={e => setComment(e.target.value)}
                placeholder="Share taste, temperature, freshness or portion details..."
              />
            </label>
          </div>

          <div className="mm-modal-section mm-photo-row">
            <label className="mm-photo-upload">
              <Camera size={16} />
              <span>{photoDataUrl ? 'Change food photo' : 'Attach food photo (optional)'}</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} />
            </label>
            {photoDataUrl && (
              <div className="mm-photo-preview">
                <img src={photoDataUrl} alt="Uploaded meal preview" />
                <button type="button" onClick={() => setPhotoDataUrl('')} aria-label="Remove photo"><X size={14} /></button>
              </div>
            )}
          </div>

          {error && <div className="mm-alert error" role="alert"><CircleAlert size={16} /> <span>{error}</span></div>}

          <div className="mm-modal-actions">
            <button type="button" className="mm-btn ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="mm-btn primary" disabled={submitting}>
              {submitting ? 'Submitting...' : existingReview ? 'Update Rating' : 'Submit Verified Rating'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function HygieneReportModal({ mealSlot, profile, onClose, onSubmit }) {
  const [selectedMeal, setSelectedMeal] = useState(mealSlot || 'lunch')
  const [category, setCategory] = useState('Food Temperature / Spoilage')
  const [severity, setSeverity] = useState('Medium')
  const [description, setDescription] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [error, setError] = useState('')

  const handlePhoto = event => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 1500000) {
      setError('Image must be under 1.5 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = event => {
    event.preventDefault()
    if (description.trim().length < 10) {
      setError('Please describe the hygiene concern in at least 10 characters.')
      return
    }
    onSubmit({
      mealType: selectedMeal,
      category,
      severity,
      description: description.trim().slice(0, 500),
      photoDataUrl,
    })
  }

  return (
    <div className="mm-overlay" onMouseDown={onClose}>
      <div className="mm-modal" onMouseDown={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Confidential Hygiene Concern Report">
        <div className="mm-modal-head">
          <div>
            <small>CONFIDENTIAL SAFETY CHANNEL · {profile.messName}</small>
            <h3>Report a Hygiene Concern</h3>
          </div>
          <button type="button" className="mm-icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="mm-modal-body">
          <div className="mm-privacy-note tone-warn">
            <ShieldAlert size={16} />
            <span>Separate from public star ratings. Your identity is kept strictly confidential and visible only to authorized hostel management.</span>
          </div>

          <div className="mm-form-grid-2">
            <label className="mm-field">
              <span>Meal Slot</span>
              <select value={selectedMeal} onChange={e => setSelectedMeal(e.target.value)}>
                {MEAL_SLOTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </label>
            <label className="mm-field">
              <span>Severity</span>
              <select value={severity} onChange={e => setSeverity(e.target.value)}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High · Urgent</option>
              </select>
            </label>
          </div>

          <label className="mm-field">
            <span>Concern Category</span>
            <select value={category} onChange={e => setCategory(e.target.value)}>
              <option value="Food Temperature / Spoilage">Food Temperature / Spoilage</option>
              <option value="Foreign Object / Contamination">Foreign Object / Contamination</option>
              <option value="Utensil & Counter Cleanliness">Utensil &amp; Counter Cleanliness</option>
              <option value="Drinking Water / Pest Issue">Drinking Water / Pest Issue</option>
              <option value="Staff Hygiene Practices">Staff Hygiene Practices</option>
            </select>
          </label>

          <label className="mm-field">
            <span>Observation details</span>
            <textarea
              rows={3}
              required
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe counter/dish location, time, and issue observed..."
            />
          </label>

          <div className="mm-modal-section mm-photo-row">
            <label className="mm-photo-upload">
              <Camera size={16} />
              <span>{photoDataUrl ? 'Change evidence photo' : 'Attach evidence photo (optional)'}</span>
              <input type="file" accept="image/*" onChange={handlePhoto} />
            </label>
            {photoDataUrl && (
              <div className="mm-photo-preview">
                <img src={photoDataUrl} alt="Hygiene evidence" />
                <button type="button" onClick={() => setPhotoDataUrl('')} aria-label="Remove"><X size={14} /></button>
              </div>
            )}
          </div>

          {error && <div className="mm-alert error" role="alert"><CircleAlert size={16} /> <span>{error}</span></div>}

          <div className="mm-modal-actions">
            <button type="button" className="mm-btn ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="mm-btn danger">Submit Confidential Report</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PoolCheckoutModal({
  mode = 'join', // 'join' | 'create'
  pool = null,
  initialDish = null,
  menuItems = [],
  restaurants = [],
  profile,
  budgetProtection,
  onClose,
  onConfirm,
}) {
  const safeRestaurants = Array.isArray(restaurants) ? restaurants : []
  const [selectedRestName, setSelectedRestName] = useState(
    pool?.restaurantName || initialDish?.restaurantName || safeRestaurants[3]?.name || 'Dosa Adda'
  )
  const selectedRestaurant = safeRestaurants.find(r => r.name === selectedRestName) ||
    getRestaurantForCategory(initialDish?.category || 'South Indian', safeRestaurants)

  const getDishesForRestaurant = rest => {
    const matchesVeg = item => (profile?.dietaryPreference === 'veg' ? item.veg : true)
    const exactCat = menuItems.filter(item => item.category === rest?.category && matchesVeg(item))
    if (exactCat.length >= 2) return exactCat.slice(0, 14)
    return menuItems.filter(item => (item.category === rest?.category || item.popular) && matchesVeg(item)).slice(0, 14)
  }

  const restaurantDishes = getDishesForRestaurant(selectedRestaurant)

  const [selectedDishId, setSelectedDishId] = useState(() => {
    if (initialDish && restaurantDishes.some(d => d.id === initialDish.id)) return initialDish.id
    return restaurantDishes[0]?.id || menuItems[0]?.id
  })
  const [gate, setGate] = useState(pool?.hostelGate || profile?.hostelGate || `${profile?.hostelName || 'Hostel'} Gate`)
  const [deliverySlot, setDeliverySlot] = useState(pool?.deliverySlot || 'Next 25 mins')
  const [paymentMethod, setPaymentMethod] = useState('UPI')
  const [error, setError] = useState('')

  const chosenDish = restaurantDishes.find(d => d.id === Number(selectedDishId)) || restaurantDishes[0] || menuItems[0]

  const handleRestaurantChange = restName => {
    setSelectedRestName(restName)
    const nextRest = safeRestaurants.find(r => r.name === restName) || safeRestaurants[0]
    const nextDishes = getDishesForRestaurant(nextRest)
    if (nextDishes.length) setSelectedDishId(nextDishes[0].id)
  }
  const currentConfirmed = (pool?.orders || []).filter(o => o.status === 'confirmed').length
  const projectedCount = mode === 'create' ? 1 : currentConfirmed + 1
  const pricing = computeItemPricingBreakdown(chosenDish, selectedRestaurant, { activePoolMembers: projectedCount })
  const soloDelivery = pricing.baseDeliveryFee
  const pooledDeliveryShare = soloDelivery > 0 ? Math.ceil(soloDelivery / projectedCount) : 0
  const unlockedFull = projectedCount >= 4
  const platformFee = unlockedFull ? 0 : pricing.platformFee
  const finalPayable = Math.max(0, pricing.originalPrice + pooledDeliveryShare + pricing.packagingFee + platformFee + pricing.gst)
  const soloTotal = pricing.originalPrice + soloDelivery + pricing.packagingFee + pricing.platformFee + pricing.gst
  const poolSavingsVsSolo = Math.max(0, soloTotal - finalPayable)
  const remainingAfter = Math.max(0, budgetProtection.remaining - finalPayable)
  const dipsIntoReserve = budgetProtection.remaining > 0 && remainingAfter < budgetProtection.emergencyReserve
  const exceedsDaily = finalPayable > budgetProtection.dailyAvailable

  const handleConfirm = () => {
    if (!chosenDish) {
      setError('Please pick a dish.')
      return
    }
    onConfirm({
      mode,
      poolId: pool?.id || null,
      restaurant: selectedRestaurant,
      dish: chosenDish,
      gate: gate.trim() || `${profile.hostelName} Gate`,
      deliverySlot,
      paymentMethod,
      pricing: {
        itemPrice: pricing.originalPrice,
        deliveryShare: pooledDeliveryShare,
        packagingFee: pricing.packagingFee,
        platformFee,
        gst: pricing.gst,
        discount: 0,
        finalPaid: finalPayable,
        poolSavingsVsSolo,
      },
    })
  }

  return (
    <div className="mm-overlay" onMouseDown={onClose}>
      <div className="mm-modal mm-modal-lg" onMouseDown={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Hostel Pool Order Checkout">
        <div className="mm-modal-head">
          <div>
            <small>{mode === 'create' ? 'START NEW HOSTEL POOL' : `JOIN POOL ${pool?.id}`}</small>
            <h3>{mode === 'create' ? 'Create Shared Hostel Delivery' : `Join ${selectedRestaurant.name} Pool`}</h3>
          </div>
          <button type="button" className="mm-icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <div className="mm-modal-body">
          <div className="mm-privacy-note">
            <Users size={15} />
            <span>
              {mode === 'create'
                ? 'Start a shared delivery for your hostel gate. Full pool discount unlocks when 4+ students confirm.'
                : `${currentConfirmed} student(s) confirmed. Joining makes ${projectedCount}/4 ${unlockedFull ? '— Full pooled delivery benefits unlocked!' : 'confirmed orders.'}`}
            </span>
          </div>

          {mode === 'create' && (
            <div className="mm-form-grid-2">
              <label className="mm-field">
                <span>Restaurant</span>
                <select value={selectedRestName} onChange={e => handleRestaurantChange(e.target.value)}>
                  {safeRestaurants.slice(0, 14).map(r => (
                    <option key={r.id} value={r.name}>{r.name} ({r.category})</option>
                  ))}
                </select>
              </label>
              <label className="mm-field">
                <span>Delivery Slot</span>
                <select value={deliverySlot} onChange={e => setDeliverySlot(e.target.value)}>
                  <option value="Next 25 mins">Next 25 mins (Express Pool)</option>
                  <option value="1:00 PM – 1:20 PM">1:00 PM – 1:20 PM</option>
                  <option value="8:15 PM – 8:35 PM">8:15 PM – 8:35 PM</option>
                  <option value="9:00 PM – 9:20 PM">9:00 PM – 9:20 PM</option>
                </select>
              </label>
            </div>
          )}

          <label className="mm-field">
            <span>Hostel Gate Collection Point</span>
            <input value={gate} onChange={e => setGate(e.target.value)} readOnly={mode === 'join'} />
          </label>

          <div className="mm-modal-section">
            <h4>Choose your own dish from {selectedRestaurant.name}</h4>
            <div className="mm-pool-dish-list">
              {restaurantDishes.map(dish => (
                <button
                  type="button"
                  key={dish.id}
                  className={`mm-pool-dish-opt ${Number(selectedDishId) === dish.id ? 'selected' : ''}`}
                  onClick={() => setSelectedDishId(dish.id)}
                >
                  <span className={`mm-veg-dot ${dish.veg ? 'veg' : 'nonveg'}`} />
                  <div>
                    <b>{dish.name}</b>
                    <small>{dish.desc}</small>
                  </div>
                  <strong>₹{dish.price}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="mm-bill-card">
            <h4>Individual Payment Breakdown</h4>
            <div><span>Dish price ({chosenDish?.name})</span><b>₹{pricing.originalPrice}</b></div>
            <div><span>Shared delivery ({projectedCount} student{projectedCount > 1 ? 's' : ''})</span><b>{pooledDeliveryShare === 0 ? 'FREE' : `₹${pooledDeliveryShare}`}</b></div>
            <div><span>Packaging fee</span><b>₹{pricing.packagingFee}</b></div>
            <div><span>Platform fee {unlockedFull ? '(waived at 4+ orders)' : ''}</span><b>₹{platformFee}</b></div>
            <div><span>GST (5%)</span><b>₹{pricing.gst}</b></div>
            <div className="mm-bill-total"><span>Your Individual Payable</span><b>₹{finalPayable}</b></div>
            {poolSavingsVsSolo > 0 && (
              <p className="mm-bill-saving"><Sparkles size={14} /> Saves ₹{poolSavingsVsSolo} in delivery/platform fees compared to a solo Swiggy order.</p>
            )}
          </div>

          {(exceedsDaily || dipsIntoReserve) && (
            <div className="mm-alert warn">
              <CircleAlert size={16} />
              <span>
                {dipsIntoReserve
                  ? `Budget protection warning: ₹${finalPayable} dips into your protected ₹${budgetProtection.emergencyReserve} month-end emergency reserve.`
                  : `₹${finalPayable} is above today's ₹${budgetProtection.dailyAvailable} daily safe limit (remaining after order: ₹${remainingAfter}).`}
              </span>
            </div>
          )}

          <div className="mm-modal-section">
            <h4>Individual Payment Method (Simulated)</h4>
            <div className="mm-pay-row">
              {['UPI', 'Card', 'Wallet'].map(m => (
                <button
                  type="button"
                  key={m}
                  className={`mm-pay-chip ${paymentMethod === m ? 'selected' : ''}`}
                  onClick={() => setPaymentMethod(m)}
                >
                  {paymentMethod === m && <Check size={14} />} {m}
                </button>
              ))}
            </div>
          </div>

          <div className="mm-privacy-note">
            <KeyRound size={14} />
            <span>You will receive your own private 4-digit OTP upon confirmation to collect only your food at {gate}.</span>
          </div>

          {error && <div className="mm-alert error"><CircleAlert size={16} /> <span>{error}</span></div>}

          <div className="mm-modal-actions">
            <button type="button" className="mm-btn ghost" onClick={onClose}>Cancel</button>
            <button type="button" className="mm-btn success" onClick={handleConfirm}>
              <CheckCircle2 size={16} /> Pay ₹{finalPayable} &amp; {mode === 'create' ? 'Start Pool' : 'Join Pool'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function NotificationsDrawer({
  notifications = [],
  settings,
  onUpdateSettings,
  onMarkAllRead,
  onNavigateAction,
  onClose,
}) {
  const [tab, setTab] = useState('feed')
  const prefLabels = [
    { key: 'todaysMenu', label: "Today's hostel menu alerts" },
    { key: 'ratingReminders', label: 'Meal rating reminders' },
    { key: 'lowRatedAlerts', label: 'Low-rated meal alerts' },
    { key: 'alternatives', label: 'Affordable alternatives' },
    { key: 'hostelPools', label: 'Available hostel pools' },
    { key: 'budgetWarnings', label: 'Monthly budget & reserve warnings' },
    { key: 'favouriteFood', label: 'Favourite dish availability' },
    { key: 'mealPredictions', label: 'Upcoming meal predictions' },
  ]

  return (
    <div className="mm-overlay mm-drawer-overlay" onMouseDown={onClose}>
      <aside className="mm-drawer" onMouseDown={e => e.stopPropagation()} aria-label="MessMate Notifications">
        <div className="mm-modal-head">
          <div>
            <small>SMART ALERTS</small>
            <h3><Bell size={18} /> Notifications</h3>
          </div>
          <button type="button" className="mm-icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <div className="mm-drawer-tabs">
          <button type="button" className={tab === 'feed' ? 'active' : ''} onClick={() => setTab('feed')}>Inbox ({notifications.filter(n => !n.read).length})</button>
          <button type="button" className={tab === 'prefs' ? 'active' : ''} onClick={() => setTab('prefs')}>Preferences &amp; Quiet Hours</button>
        </div>

        <div className="mm-drawer-body">
          {tab === 'feed' ? (
            <>
              {notifications.some(n => !n.read) && (
                <button type="button" className="mm-link-btn" onClick={onMarkAllRead}>Mark all as read</button>
              )}
              {notifications.length === 0 ? (
                <div className="mm-empty-box">
                  <Bell size={28} />
                  <b>All caught up</b>
                  <p>No duplicate or noisy alerts right now.</p>
                </div>
              ) : (
                <div className="mm-notif-list">
                  {notifications.map(item => (
                    <article key={item.id} className={`mm-notif-card ${item.read ? 'read' : 'unread'} tone-${item.tone || 'orange'}`}>
                      <div className="mm-notif-top">
                        <span>{item.categoryLabel}</span>
                        <small>{item.timeLabel}</small>
                      </div>
                      <b>{item.title}</b>
                      <p>{item.body}</p>
                      {item.actionTab && (
                        <button type="button" className="mm-btn soft sm" onClick={() => { onNavigateAction(item.actionTab, item.actionSlot); onClose() }}>
                          {item.actionLabel || 'Open'}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="mm-notif-prefs">
              <p className="mm-muted-p">Choose which MessMate &amp; BudgetBuddy alerts you want to receive:</p>
              {prefLabels.map(pref => (
                <label className="mm-toggle-row" key={pref.key}>
                  <span>{pref.label}</span>
                  <input
                    type="checkbox"
                    checked={settings.categories?.[pref.key] !== false}
                    onChange={e => onUpdateSettings({
                      ...settings,
                      categories: { ...settings.categories, [pref.key]: e.target.checked },
                    })}
                  />
                </label>
              ))}
              <div className="mm-quiet-hours">
                <label className="mm-toggle-row">
                  <span>Enable Quiet Hours</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.quietHoursEnabled)}
                    onChange={e => onUpdateSettings({ ...settings, quietHoursEnabled: e.target.checked })}
                  />
                </label>
                {settings.quietHoursEnabled && (
                  <div className="mm-form-grid-2">
                    <label className="mm-field">
                      <span>Quiet start</span>
                      <input type="time" value={settings.quietStart || '22:30'} onChange={e => onUpdateSettings({ ...settings, quietStart: e.target.value })} />
                    </label>
                    <label className="mm-field">
                      <span>Quiet end</span>
                      <input type="time" value={settings.quietEnd || '07:00'} onChange={e => onUpdateSettings({ ...settings, quietEnd: e.target.value })} />
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
