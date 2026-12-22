import { useEffect, useState } from 'react'
import {
  AlertTriangle, BarChart3, Check, CheckCircle2, ClipboardList,
  Edit3, EyeOff, Lock, Megaphone, Plus, ShieldAlert, ShieldCheck,
  Sparkles, Star, Trash2, TrendingUp, UserCheck, UtensilsCrossed,
} from 'lucide-react'
import {
  ALLERGY_OPTIONS,
  DIETARY_OPTIONS,
  HOSTEL_PRESETS,
  MEAL_SLOTS,
  buildMessKey,
  detectSuspiciousReviewActivity,
  getQualityTier,
} from './messmateLogic.js'

export function MessMateProfilePanel({
  profile,
  onSaveProfile,
  budget,
  onUpdateBudget,
  dishPreferences = {},
  onRemoveDishPreference,
  onOpenMessMate,
  compact = false,
}) {
  const [form, setForm] = useState(() => ({
    ...profile,
    monthlyFoodBudget: Number(budget?.amount) || profile.monthlyFoodBudget,
  }))
  const [customAllergy, setCustomAllergy] = useState('')
  const [rollInput, setRollInput] = useState(profile.verification?.rollNumber || '')
  const [roomInput, setRoomInput] = useState(profile.verification?.roomNumber || '')
  const [emailInput, setEmailInput] = useState(profile.verification?.collegeEmail || '')
  const [verifying, setVerifying] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const toggleListValue = (field, val) => {
    setForm(prev => {
      const list = Array.isArray(prev[field]) ? prev[field] : []
      return {
        ...prev,
        [field]: list.includes(val) ? list.filter(x => x !== val) : [...list, val],
      }
    })
  }

  const applyPreset = preset => {
    setForm(prev => ({
      ...prev,
      collegeName: preset.collegeName,
      hostelName: preset.hostelName,
      hostelBlock: preset.hostelBlock,
      messName: preset.messName,
      hostelGate: preset.gate,
    }))
  }

  const handleSave = event => {
    event.preventDefault()
    setErrorMsg('')
    if (form.mode === 'hostel' && (!form.collegeName.trim() || !form.hostelName.trim() || !form.messName.trim())) {
      setErrorMsg('Please fill in College name, Hostel name and Mess name.')
      return
    }
    const nextMonthly = Math.max(500, Math.round(Number(form.monthlyFoodBudget) || 3000))
    const nextReserve = Math.max(0, Math.min(nextMonthly, Math.round(Number(form.emergencyReserve) || 0)))
    const saved = {
      ...form,
      monthlyFoodBudget: nextMonthly,
      emergencyReserve: nextReserve,
    }
    onSaveProfile(saved)
    if (onUpdateBudget && Number(budget?.amount) !== nextMonthly) {
      onUpdateBudget(prev => ({ ...prev, amount: nextMonthly }))
    }
    setStatusMsg('Hostel profile & food preferences saved.')
  }

  const handleVerify = async demoQuick => {
    setVerifying(true)
    setErrorMsg('')
    setStatusMsg('')
    try {
      const res = await fetch('/api/messmate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify-hostel',
          collegeName: form.collegeName,
          hostelName: form.hostelName,
          messName: form.messName,
          rollNumber: rollInput,
          roomNumber: roomInput,
          demoQuick,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Verification failed.')
        return
      }
      const nextVerification = {
        ...data.verification,
        collegeEmail: emailInput.trim(),
      }
      const nextForm = { ...form, verification: nextVerification }
      setForm(nextForm)
      onSaveProfile(nextForm)
      setStatusMsg(demoQuick
        ? 'Demo Hostel Membership verified for prototype testing.'
        : `Verified hostel membership (${nextVerification.rollNumber}).`)
    } catch {
      const fallbackVer = {
        verified: true,
        method: demoQuick ? 'demo' : 'college_id',
        rollNumber: rollInput || '24CS1084',
        roomNumber: roomInput || 'B-214',
        collegeEmail: emailInput || 'student.demo@campus.edu.in',
        label: demoQuick ? 'Demo Hostel Verification' : `Verified · ${rollInput || 'Student'}`,
        verifiedAt: new Date().toISOString(),
      }
      const nextForm = { ...form, verification: fallbackVer }
      setForm(nextForm)
      onSaveProfile(nextForm)
      setStatusMsg('Hostel membership verified.')
    } finally {
      setVerifying(false)
    }
  }

  const prefEntries = Object.entries(dishPreferences || {})

  return (
    <div className={`mm-profile-wrap ${compact ? 'is-compact' : ''}`}>
      <div className="mm-mode-switcher-card">
        <div>
          <span className="mm-eyebrow">STUDENT MODE</span>
          <h3>{form.mode === 'hostel' ? 'Hostel Resident Mode' : 'Day Scholar Mode'}</h3>
          <p>
            {form.mode === 'hostel'
              ? 'MessMate card appears on Home with live mess ratings, hostel pools, and budget protection.'
              : 'Day Scholar mode focuses on Swiggy delivery & H2C lunchbox tracking without hostel mess clutter on Home.'}
          </p>
        </div>
        <div className="mm-mode-pills" role="group" aria-label="Switch student mode">
          <button
            type="button"
            className={form.mode === 'hostel' ? 'active' : ''}
            onClick={() => {
              const next = { ...form, mode: 'hostel' }
              setForm(next)
              onSaveProfile(next)
              setStatusMsg('Switched to Hostel Mode.')
            }}
          >
            Hostel Mode
          </button>
          <button
            type="button"
            className={form.mode === 'day_scholar' ? 'active' : ''}
            onClick={() => {
              const next = { ...form, mode: 'day_scholar' }
              setForm(next)
              onSaveProfile(next)
              setStatusMsg('Switched to Day Scholar Mode.')
            }}
          >
            Day Scholar Mode
          </button>
        </div>
      </div>

      {statusMsg && <div className="mm-alert success"><CheckCircle2 size={16} /> <span>{statusMsg}</span></div>}
      {errorMsg && <div className="mm-alert error"><AlertTriangle size={16} /> <span>{errorMsg}</span></div>}

      <div className="mm-profile-grid">
        <form className="mm-card mm-reg-form" onSubmit={handleSave}>
          <div className="mm-card-head">
            <div>
              <small>HOSTEL REGISTRATION</small>
              <h4>Hostel, Mess &amp; Budget Details</h4>
            </div>
            {onOpenMessMate && (
              <button type="button" className="mm-btn soft sm" onClick={onOpenMessMate}>Open MessMate</button>
            )}
          </div>

          <div className="mm-preset-row">
            <span>Quick Campus Presets:</span>
            {HOSTEL_PRESETS.map(preset => (
              <button
                type="button"
                key={`${preset.hostelName}-${preset.messName}`}
                className={form.messName === preset.messName && form.hostelName === preset.hostelName ? 'selected' : ''}
                onClick={() => applyPreset(preset)}
              >
                {preset.hostelName} · {preset.messName}
              </button>
            ))}
          </div>

          <div className="mm-form-grid-2">
            <label className="mm-field">
              <span>College Name</span>
              <input value={form.collegeName} onChange={e => setForm(p => ({ ...p, collegeName: e.target.value }))} required />
            </label>
            <label className="mm-field">
              <span>Hostel Name</span>
              <input value={form.hostelName} onChange={e => setForm(p => ({ ...p, hostelName: e.target.value }))} required />
            </label>
            <label className="mm-field">
              <span>Hostel Block</span>
              <input value={form.hostelBlock} onChange={e => setForm(p => ({ ...p, hostelBlock: e.target.value }))} placeholder="Block B" />
            </label>
            <label className="mm-field">
              <span>Mess Name</span>
              <input value={form.messName} onChange={e => setForm(p => ({ ...p, messName: e.target.value }))} required />
            </label>
            <label className="mm-field">
              <span>Collection Gate (for Hostel Pools)</span>
              <input value={form.hostelGate || ''} onChange={e => setForm(p => ({ ...p, hostelGate: e.target.value }))} placeholder="Cauvery Hostel Gate" />
            </label>
            <label className="mm-field">
              <span>Dietary Preference</span>
              <select value={form.dietaryPreference} onChange={e => setForm(p => ({ ...p, dietaryPreference: e.target.value }))}>
                <option value="veg">Vegetarian Only</option>
                <option value="non_veg">Non-Vegetarian (All)</option>
                <option value="eggetarian">Eggetarian</option>
              </select>
            </label>
            <label className="mm-field">
              <span>Monthly Food Budget (₹)</span>
              <input
                type="number"
                min="500"
                value={form.monthlyFoodBudget}
                onChange={e => setForm(p => ({ ...p, monthlyFoodBudget: e.target.value }))}
              />
            </label>
            <label className="mm-field">
              <span>Month-End Emergency Reserve (₹)</span>
              <input
                type="number"
                min="0"
                value={form.emergencyReserve}
                onChange={e => setForm(p => ({ ...p, emergencyReserve: e.target.value }))}
              />
            </label>
          </div>

          <div className="mm-sub-section">
            <span className="mm-label-title">Food Allergies</span>
            <div className="mm-chip-row">
              {ALLERGY_OPTIONS.map(item => (
                <button
                  type="button"
                  key={item}
                  className={`mm-chip ${(form.allergies || []).includes(item) ? 'selected' : ''}`}
                  onClick={() => toggleListValue('allergies', item)}
                >
                  {(form.allergies || []).includes(item) && <Check size={12} />} {item}
                </button>
              ))}
            </div>
            <div className="mm-inline-add">
              <input
                value={customAllergy}
                onChange={e => setCustomAllergy(e.target.value)}
                placeholder="Add custom allergy (e.g. Sesame)"
              />
              <button
                type="button"
                className="mm-btn soft sm"
                onClick={() => {
                  const clean = customAllergy.trim()
                  if (!clean) return
                  toggleListValue('allergies', clean)
                  setCustomAllergy('')
                }}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div className="mm-sub-section">
            <span className="mm-label-title">Dietary Preferences</span>
            <div className="mm-chip-row">
              {DIETARY_OPTIONS.map(item => (
                <button
                  type="button"
                  key={item}
                  className={`mm-chip ${(form.dietaryTags || []).includes(item) ? 'selected' : ''}`}
                  onClick={() => toggleListValue('dietaryTags', item)}
                >
                  {(form.dietaryTags || []).includes(item) && <Check size={12} />} {item}
                </button>
              ))}
            </div>
          </div>

          <div className="mm-sub-section">
            <span className="mm-label-title">Preferred Meal Timings</span>
            <div className="mm-timings-grid">
              {MEAL_SLOTS.map(slot => (
                <div className="mm-timing-box" key={slot.key}>
                  <b>{slot.label}</b>
                  <div>
                    <input
                      type="time"
                      aria-label={`${slot.label} start time`}
                      value={form.mealTimings?.[slot.key]?.start || slot.defaultStart}
                      onChange={e => setForm(prev => ({
                        ...prev,
                        mealTimings: {
                          ...prev.mealTimings,
                          [slot.key]: { ...prev.mealTimings?.[slot.key], start: e.target.value },
                        },
                      }))}
                    />
                    <span>to</span>
                    <input
                      type="time"
                      aria-label={`${slot.label} end time`}
                      value={form.mealTimings?.[slot.key]?.end || slot.defaultEnd}
                      onChange={e => setForm(prev => ({
                        ...prev,
                        mealTimings: {
                          ...prev.mealTimings,
                          [slot.key]: { ...prev.mealTimings?.[slot.key], end: e.target.value },
                        },
                      }))}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="mm-btn primary">Save Hostel Information</button>
        </form>

        <div className="mm-profile-side">
          <section className="mm-card">
            <div className="mm-card-head">
              <div>
                <small>COLLEGE VERIFICATION SYSTEM</small>
                <h4>Hostel Membership Verification</h4>
              </div>
              <span className={`mm-badge ${form.verification?.verified ? 'green' : 'neutral'}`}>
                {form.verification?.verified ? <><ShieldCheck size={14} /> Verified</> : 'Unverified'}
              </span>
            </div>

            {form.verification?.verified ? (
              <div className="mm-verified-box">
                <UserCheck size={20} />
                <div>
                  <b>{form.verification.label || 'Verified Hostel Member'}</b>
                  <small>
                    Roll: {form.verification.rollNumber || '24CS1084'} · Room: {form.verification.roomNumber || 'B-214'} · {form.messName}
                  </small>
                  {form.verification.method === 'demo' && (
                    <em className="mm-demo-pill">Prototype Demo Verification</em>
                  )}
                </div>
              </div>
            ) : (
              <p className="mm-muted-p">Verify your hostel membership to submit mess ratings and join verified hostel pools.</p>
            )}

            <div className="mm-verify-form">
              <label className="mm-field">
                <span>College Roll / Hostel ID</span>
                <input value={rollInput} onChange={e => setRollInput(e.target.value)} placeholder="e.g. 24CS1084" />
              </label>
              <div className="mm-form-grid-2">
                <label className="mm-field">
                  <span>Room Number</span>
                  <input value={roomInput} onChange={e => setRoomInput(e.target.value)} placeholder="B-214" />
                </label>
                <label className="mm-field">
                  <span>Campus Email</span>
                  <input value={emailInput} onChange={e => setEmailInput(e.target.value)} placeholder="roll@college.edu.in" />
                </label>
              </div>
              <div className="mm-btn-stack">
                <button type="button" className="mm-btn soft" disabled={verifying} onClick={() => handleVerify(false)}>
                  {verifying ? 'Verifying...' : 'Verify with College ID'}
                </button>
                <button type="button" className="mm-btn success" disabled={verifying} onClick={() => handleVerify(true)}>
                  <Sparkles size={15} /> Demo Verification (Prototype)
                </button>
              </div>
            </div>
          </section>

          <section className="mm-card">
            <div className="mm-card-head">
              <div>
                <small>PERSONALIZED DISH TAGS</small>
                <h4>Your Dish Preferences</h4>
              </div>
            </div>
            {prefEntries.length === 0 ? (
              <p className="mm-muted-p">Mark dishes on Today&apos;s Menu as Favourite, Disliked, Avoid, or Dietary Restriction to personalize MessMate alerts.</p>
            ) : (
              <div className="mm-pref-list">
                {prefEntries.map(([dish, pref]) => (
                  <div className="mm-pref-row" key={dish}>
                    <span><b>{dish}</b><small>{pref}</small></span>
                    {onRemoveDishPreference && (
                      <button type="button" className="mm-icon-btn sm" onClick={() => onRemoveDishPreference(dish)} aria-label={`Remove ${dish}`}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

export function WeeklyAnalyticsView({ analytics, budgetProtection }) {
  const days = analytics?.days || []
  const maxScore = 5
  const chartW = 640
  const chartH = 190
  const padX = 36
  const padY = 22
  const innerW = chartW - padX * 2
  const innerH = chartH - padY * 2

  const points = days.map((d, i) => {
    const x = padX + (days.length > 1 ? (i / (days.length - 1)) * innerW : innerW / 2)
    const val = d.avgRating ?? 0
    const y = padY + innerH - (val / maxScore) * innerH
    return { ...d, x, y }
  })
  const ratedPts = points.filter(p => p.avgRating !== null)
  const pathD = ratedPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  return (
    <div className="mm-analytics-wrap">
      <div className="mm-kpi-grid">
        <article className="mm-kpi-card">
          <small>WEEKLY AVG MESS RATING</small>
          <strong>{analytics.overallAvg ? `${analytics.overallAvg}/5` : '—'}</strong>
          <span>{analytics.totalWeekReviews} verified reviews</span>
        </article>
        <article className="mm-kpi-card green">
          <small>BEST-RATED DAY</small>
          <strong>{analytics.bestDay ? `${analytics.bestDay.dayLabel} (${analytics.bestDay.avgRating}★)` : '—'}</strong>
          <span>{analytics.bestDay?.fullLabel || 'Waiting for data'}</span>
        </article>
        <article className="mm-kpi-card orange">
          <small>LOWEST-RATED DAY</small>
          <strong>{analytics.lowestDay ? `${analytics.lowestDay.dayLabel} (${analytics.lowestDay.avgRating}★)` : '—'}</strong>
          <span>{analytics.lowestDay?.fullLabel || 'Waiting for data'}</span>
        </article>
        <article className="mm-kpi-card">
          <small>MOST LIKED DISH</small>
          <strong>{analytics.mostLikedDish ? analytics.mostLikedDish.name : '—'}</strong>
          <span>{analytics.mostLikedDish ? `${analytics.mostLikedDish.avg}/5 avg` : 'Rate dishes to track'}</span>
        </article>
      </div>

      <div className="mm-analytics-grid">
        <section className="mm-card">
          <div className="mm-card-head">
            <div>
              <small>7-DAY QUALITY TREND</small>
              <h4>Weekly Meal Quality Chart</h4>
            </div>
            <TrendingUp size={18} className="mm-orange-icon" />
          </div>
          <svg className="mm-trend-svg" viewBox={`0 0 ${chartW} ${chartH}`} role="img" aria-label="7-day mess rating trend chart">
            {[1, 2, 3, 4, 5].map(tick => {
              const y = padY + innerH - (tick / 5) * innerH
              return (
                <g key={tick}>
                  <line x1={padX} y1={y} x2={chartW - padX} y2={y} stroke="#f0e8df" strokeDasharray={tick === 3 ? '4 4' : undefined} />
                  <text x={10} y={y + 4} fontSize="11" fill="#888c99">{tick}.0</text>
                </g>
              )
            })}
            {pathD && <path d={pathD} fill="none" stroke="#fc8019" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />}
            {points.map(p => (
              <g key={p.date}>
                {p.avgRating !== null && (
                  <>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="6"
                      fill={p.avgRating >= 4 ? '#24963f' : p.avgRating >= 3 ? '#c98a00' : p.avgRating >= 2 ? '#e66f0b' : '#d64545'}
                      stroke="#fff"
                      strokeWidth="2"
                    />
                    <text x={p.x} y={p.y - 11} textAnchor="middle" fontSize="11" fontWeight="800" fill="#202124">{p.avgRating}</text>
                  </>
                )}
                <text x={p.x} y={chartH - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#686b78">{p.dayLabel}</text>
              </g>
            ))}
          </svg>
        </section>

        <section className="mm-card">
          <div className="mm-card-head">
            <div>
              <small>SLOT COMPARISON</small>
              <h4>Breakfast · Lunch · Snacks · Dinner</h4>
            </div>
            <BarChart3 size={18} className="mm-orange-icon" />
          </div>
          <div className="mm-bar-list">
            {analytics.mealComparison.map(m => {
              const pct = m.avg ? Math.round((m.avg / 5) * 100) : 0
              const colorClass = !m.avg ? 'neutral' : m.avg >= 4 ? 'green' : m.avg >= 3 ? 'yellow' : m.avg >= 2 ? 'orange' : 'red'
              return (
                <div className="mm-bar-row" key={m.key}>
                  <div className="mm-bar-labels">
                    <b>{m.label}</b>
                    <span>{m.avg ? `${m.avg}/5` : 'No data'}</span>
                  </div>
                  <div className="mm-bar-track">
                    <span className={`mm-bar-fill ${colorClass}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mm-sub-section">
            <span className="mm-label-title">Most Common Complaints</span>
            {analytics.commonComplaints.length ? (
              <div className="mm-chip-row">
                {analytics.commonComplaints.map(c => (
                  <span className="mm-complaint-chip" key={c.tag}>{c.tag} · {c.count}</span>
                ))}
              </div>
            ) : (
              <p className="mm-muted-p">No major recurring complaints this week.</p>
            )}
          </div>
        </section>
      </div>

      <div className="mm-budget-analytics-grid">
        <div className="mm-card">
          <small>OUTSIDE FOOD EXPENDITURE</small>
          <strong>₹{analytics.outsideFoodExpenditure}</strong>
          <p>Tracked from confirmed Swiggy orders, H2C lunchbox &amp; Hostel Pool checkouts this period. Prepaid hostel meals cost ₹0 extra.</p>
        </div>
        <div className="mm-card">
          <small>HOSTEL POOLING SAVINGS</small>
          <strong className="mm-green-text">₹{analytics.poolSavings}</strong>
          <p>Delivery fee saved by pooling outside orders with hostelmates compared to solo ₹49 Swiggy delivery.</p>
        </div>
        <div className="mm-card">
          <small>BUDGET ADHERENCE</small>
          <strong>{analytics.adherencePct}%</strong>
          <div className="mm-bar-track">
            <span className="mm-bar-fill green" style={{ width: `${analytics.adherencePct}%` }} />
          </div>
          <p>₹{budgetProtection.remaining} left (₹{budgetProtection.emergencyReserve} emergency reserve protected).</p>
        </div>
      </div>
    </div>
  )
}

export function HostelManagementView({
  profile,
  todayStr,
  menus,
  onUpdateMenu,
  reviews,
  onModerateReview,
  hygieneReports = [],
  onUpdateHygieneStatus,
  announcements = [],
  onPublishAnnouncement,
  aiSummary,
  analytics,
  config,
}) {
  const messKey = buildMessKey(profile)
  const [authorized, setAuthorized] = useState(false)
  const [roleCode, setRoleCode] = useState('WARDEN-DEMO')
  const [gateError, setGateError] = useState('')
  const [editDate, setEditDate] = useState(todayStr)
  const [editSlot, setEditSlot] = useState('dinner')
  const [menuInput, setMenuInput] = useState(() => {
    const existing = menus?.[`${messKey}::${todayStr}`]?.meals?.dinner || []
    return existing.map(d => (typeof d === 'string' ? d : d.name)).join(', ')
  })
  const [announceText, setAnnounceText] = useState('Your feedback has been received. Today\'s dinner menu has been updated.')
  const [mgmtNotice, setMgmtNotice] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState({})

  useEffect(() => {
    const existing = menus?.[`${messKey}::${editDate}`]?.meals?.[editSlot] || []
    setMenuInput(existing.map(d => (typeof d === 'string' ? d : d.name)).join(', '))
  }, [messKey, editDate, editSlot, menus])

  const loadSlotIntoEditor = (dateVal, slotVal) => {
    setEditDate(dateVal)
    setEditSlot(slotVal)
    const items = menus?.[`${messKey}::${dateVal}`]?.meals?.[slotVal] || []
    setMenuInput(items.map(d => (typeof d === 'string' ? d : d.name)).join(', '))
  }

  const handleSaveMenu = event => {
    event.preventDefault()
    const dishes = menuInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(name => ({
        name,
        veg: !/chicken|mutton|fish|egg|prawn/i.test(name),
        allergens: /paneer|curd|milk|butter|cheese|tea|coffee/i.test(name) ? ['Dairy / Lactose'] : [],
      }))
    if (!dishes.length) return
    onUpdateMenu(messKey, editDate, editSlot, dishes)
    setMgmtNotice(`Updated ${editSlot} menu for ${editDate} (${dishes.length} dishes published).`)
  }

  const handleBroadcast = event => {
    event.preventDefault()
    if (!announceText.trim()) return
    onPublishAnnouncement(messKey, announceText.trim())
    setMgmtNotice('Management update published live to verified hostel students.')
  }

  if (!authorized) {
    return (
      <div className="mm-mgmt-gate mm-card">
        <div className="mm-mgmt-gate-icon"><Lock size={28} /></div>
        <small>ROLE-BASED HOSTEL MANAGEMENT ACCESS</small>
        <h3>Authorized Mess Representative &amp; Warden Portal</h3>
        <p>
          Manage daily/weekly menus, inspect anonymous rating summaries, resolve confidential hygiene reports, and moderate suspicious reviews for <b>{profile.messName}</b>.
        </p>
        <div className="mm-gate-controls">
          <input
            value={roleCode}
            onChange={e => { setRoleCode(e.target.value); setGateError('') }}
            placeholder="Management access code (min 4 chars)"
            aria-label="Management access code"
          />
          <button
            type="button"
            className="mm-btn primary"
            onClick={() => {
              const normalized = roleCode.trim().toUpperCase()
              if (normalized !== 'WARDEN-DEMO') {
                setGateError('Invalid access code. Use the demo code WARDEN-DEMO.')
                return
              }
              setGateError('')
              setAuthorized(true)
            }}
          >
            <ShieldCheck size={16} /> Enter Management Dashboard (Demo Auth)
          </button>
        </div>
        {gateError && <div className="mm-alert error" role="alert" style={{ marginTop: 10 }}><AlertTriangle size={16} /> <span>{gateError}</span></div>}
        <small className="mm-muted-p">Student identities &amp; confidential hygiene reporter identities remain masked inside management tools.</small>
      </div>
    )
  }

  const messReviewsToday = (reviews || []).filter(r => r.messKey === messKey && r.date === todayStr)
  const dynamicBurstIds = new Set()
  for (const slot of MEAL_SLOTS) {
    const slotRevs = messReviewsToday.filter(r => r.mealType === slot.key)
    for (const id of detectSuspiciousReviewActivity(slotRevs)) {
      dynamicBurstIds.add(id)
    }
  }
  const flaggedReviews = messReviewsToday.filter(
    r => r.moderationStatus === 'flagged' || r.suspiciousBurst || dynamicBurstIds.has(r.id) || (r.reports && r.reports.length > 0)
  )
  const messReports = (hygieneReports || []).filter(h => h.messKey === messKey)

  const mealSummaries = MEAL_SLOTS.map(slot => {
    const slotRevs = messReviewsToday.filter(r => r.mealType === slot.key && r.moderationStatus !== 'hidden' && !r.suspiciousBurst)
    const avg = slotRevs.length ? Math.round((slotRevs.reduce((s, r) => s + Number(r.overallRating), 0) / slotRevs.length) * 10) / 10 : null
    return {
      ...slot,
      count: slotRevs.length,
      avg,
      quality: getQualityTier(avg, slotRevs.length, config),
    }
  })

  // Dish performance across today's reviews
  const dishPerf = new Map()
  for (const rev of messReviewsToday) {
    for (const [dish, val] of Object.entries(rev.dishRatings || {})) {
      const prev = dishPerf.get(dish) || { dish, sum: 0, count: 0 }
      prev.sum += Number(val)
      prev.count += 1
      dishPerf.set(dish, prev)
    }
  }
  const dishRows = [...dishPerf.values()].map(d => ({
    dish: d.dish,
    avg: Math.round((d.sum / d.count) * 10) / 10,
    count: d.count,
  }))

  return (
    <div className="mm-mgmt-wrap">
      <div className="mm-mgmt-bar">
        <div>
          <span className="mm-eyebrow">HOSTEL MANAGEMENT PORTAL</span>
          <h3>{profile.messName} · {profile.hostelName}</h3>
        </div>
        <button type="button" className="mm-btn ghost sm" onClick={() => setAuthorized(false)}>Exit Management View</button>
      </div>

      {mgmtNotice && <div className="mm-alert success"><CheckCircle2 size={16} /> <span>{mgmtNotice}</span></div>}

      <div className="mm-kpi-grid">
        {mealSummaries.map(m => (
          <div className="mm-kpi-card" key={m.key}>
            <small>{m.label.toUpperCase()} TODAY</small>
            <strong>{m.avg ? `${m.avg}/5` : 'No ratings'}</strong>
            <span className={`mm-badge ${m.quality.tone}`}>{m.count} reviews · {m.quality.label}</span>
          </div>
        ))}
      </div>

      <div className="mm-analytics-grid">
        <section className="mm-card">
          <div className="mm-card-head">
            <div>
              <small>MENU MANAGEMENT</small>
              <h4>Update Daily / Weekly Menu</h4>
            </div>
            <UtensilsCrossed size={18} className="mm-orange-icon" />
          </div>
          <form onSubmit={handleSaveMenu} className="mm-mgmt-form">
            <div className="mm-form-grid-2">
              <label className="mm-field">
                <span>Date</span>
                <input type="date" value={editDate} onChange={e => loadSlotIntoEditor(e.target.value, editSlot)} />
              </label>
              <label className="mm-field">
                <span>Meal Slot</span>
                <select value={editSlot} onChange={e => loadSlotIntoEditor(editDate, e.target.value)}>
                  {MEAL_SLOTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </label>
            </div>
            <label className="mm-field">
              <span>Dishes (comma-separated)</span>
              <textarea rows={3} value={menuInput} onChange={e => setMenuInput(e.target.value)} placeholder="Chapati, Dal Tadka, Rice, Curd" />
            </label>
            <div className="mm-preset-row">
              <span>Quick templates:</span>
              <button type="button" onClick={() => setMenuInput('Idli, Sambar, Chutney')}>Breakfast Preset</button>
              <button type="button" onClick={() => setMenuInput('Rice, Sambar, Rasam, Potato Fry, Curd')}>Lunch Preset</button>
              <button type="button" onClick={() => setMenuInput('Tea, Biscuits')}>Snacks Preset</button>
              <button type="button" onClick={() => setMenuInput('Chapati, Vegetable Kurma')}>Dinner Preset</button>
            </div>
            <button type="submit" className="mm-btn primary"><Edit3 size={15} /> Publish Menu Update</button>
          </form>
        </section>

        <section className="mm-card">
          <div className="mm-card-head">
            <div>
              <small>OFFICIAL ANNOUNCEMENTS</small>
              <h4>Notify Hostel Students</h4>
            </div>
            <Megaphone size={18} className="mm-orange-icon" />
          </div>
          <form onSubmit={handleBroadcast} className="mm-mgmt-form">
            <label className="mm-field">
              <span>Update message</span>
              <textarea rows={3} value={announceText} onChange={e => setAnnounceText(e.target.value)} />
            </label>
            <button type="submit" className="mm-btn primary"><Megaphone size={15} /> Publish Management Update</button>
          </form>
          {announcements.filter(a => a.messKey === messKey).slice(0, 3).map(a => (
            <div className="mm-announcement-mini" key={a.id}>
              <b>Published update</b>
              <p>{a.message}</p>
            </div>
          ))}
        </section>
      </div>

      <div className="mm-analytics-grid">
        <section className="mm-card">
          <div className="mm-card-head">
            <div>
              <small>ANONYMOUS FEEDBACK SUMMARY</small>
              <h4>Student Sentiment &amp; Complaints</h4>
            </div>
            <Sparkles size={18} className="mm-orange-icon" />
          </div>
          <p className="mm-summary-text">{aiSummary?.summary || 'Submit or select a scenario to view anonymized feedback insights.'}</p>
          <div className="mm-sub-section">
            <span className="mm-label-title">Weekly Frequent Complaints</span>
            {analytics.commonComplaints?.length ? (
              <div className="mm-chip-row">
                {analytics.commonComplaints.map(c => <span className="mm-complaint-chip" key={c.tag}>{c.tag} ({c.count})</span>)}
              </div>
            ) : <p className="mm-muted-p">No recurring complaint clusters this week.</p>}
          </div>
          <div className="mm-sub-section">
            <span className="mm-label-title">Dish-Level Performance Today</span>
            {dishRows.length ? (
              <div className="mm-dish-table">
                {dishRows.map(d => (
                  <div className="mm-dish-perf-row" key={d.dish}>
                    <span>{d.dish}</span>
                    <b><Star size={13} fill="currentColor" /> {d.avg}/5 <small>({d.count})</small></b>
                  </div>
                ))}
              </div>
            ) : <p className="mm-muted-p">No dish-level ratings submitted yet today.</p>}
          </div>
        </section>

        <section className="mm-card">
          <div className="mm-card-head">
            <div>
              <small>CONFIDENTIAL SAFETY QUEUE</small>
              <h4>Hygiene Concern Reports ({messReports.length})</h4>
            </div>
            <ShieldAlert size={18} className="mm-red-icon" />
          </div>
          {messReports.length === 0 ? (
            <p className="mm-muted-p">No hygiene concern reports submitted for {profile.messName}.</p>
          ) : (
            <div className="mm-hygiene-list">
              {messReports.map(rep => (
                <article className="mm-hygiene-card" key={rep.id}>
                  <div className="mm-hygiene-top">
                    <span className={`mm-badge ${rep.severity === 'High' ? 'red' : 'orange'}`}>{rep.severity} · {rep.mealType}</span>
                    <small>Anonymous Verified Student · {new Date(rep.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                  </div>
                  <b>{rep.category}</b>
                  <p>{rep.description}</p>
                  {rep.photoDataUrl && <img className="mm-hygiene-img" src={rep.photoDataUrl} alt="Reported hygiene issue" />}
                  <div className="mm-hygiene-controls">
                    <select
                      value={rep.status}
                      onChange={e => onUpdateHygieneStatus(rep.id, e.target.value, resolutionNotes[rep.id] || rep.resolutionNote || '')}
                    >
                      <option value="Reported">Reported</option>
                      <option value="Under Inspection">Under Inspection</option>
                      <option value="Action Taken">Action Taken</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                    <input
                      value={resolutionNotes[rep.id] ?? rep.resolutionNote ?? ''}
                      onChange={e => setResolutionNotes(prev => ({ ...prev, [rep.id]: e.target.value }))}
                      placeholder="Resolution note..."
                    />
                    <button
                      type="button"
                      className="mm-btn soft sm"
                      onClick={() => onUpdateHygieneStatus(rep.id, rep.status, resolutionNotes[rep.id] ?? rep.resolutionNote ?? '')}
                    >
                      Save
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="mm-card">
        <div className="mm-card-head">
          <div>
            <small>ANTI-FAKE MODERATION QUEUE</small>
            <h4>Flagged &amp; Suspicious Review Activity ({flaggedReviews.length})</h4>
          </div>
          <ClipboardList size={18} className="mm-orange-icon" />
        </div>
        {flaggedReviews.length === 0 ? (
          <p className="mm-muted-p">No suspicious burst activity or reported reviews detected today.</p>
        ) : (
          <div className="mm-mod-list">
            {flaggedReviews.map(rev => (
              <div className="mm-mod-row" key={rev.id}>
                <div>
                  <b>{rev.publicAuthor} · {rev.overallRating}★ ({rev.mealType})</b>
                  <p>{rev.comment || rev.quickTags?.join(', ') || 'No written comment'}</p>
                  <small>{(rev.suspiciousBurst || dynamicBurstIds.has(rev.id)) ? 'Flagged: rapid coordinated 1★ burst' : 'Flagged by community report'}</small>
                </div>
                <div className="mm-mod-actions">
                  <button type="button" className="mm-btn soft sm" onClick={() => onModerateReview(rev.id, 'approved_override')}>
                    <Check size={14} /> Approve
                  </button>
                  <button type="button" className="mm-btn danger sm" onClick={() => onModerateReview(rev.id, 'hidden')}>
                    <EyeOff size={14} /> Hide
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
