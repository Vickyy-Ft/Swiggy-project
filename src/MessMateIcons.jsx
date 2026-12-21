export function FoodTrayIcon({ size = 20, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.8" />
      <line x1="2.5" y1="11.2" x2="21.5" y2="11.2" />
      <line x1="9" y1="4.5" x2="9" y2="11.2" />
      <line x1="15.5" y1="4.5" x2="15.5" y2="11.2" />
      <path d="M6.5 15.4h7" />
      <circle cx="17.5" cy="15.4" r="1.4" />
    </svg>
  )
}

export function MessMateIllustration() {
  return (
    <svg
      className="mm-home-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="Hostel mess meal tray with live quality rating gauge"
    >
      <defs>
        <linearGradient id="mmTrayBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff5eb" />
          <stop offset="100%" stopColor="#ffe4c8" />
        </linearGradient>
        <linearGradient id="mmPlate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#f8f2eb" />
        </linearGradient>
      </defs>
      <rect x="10" y="14" width="340" height="162" rx="22" fill="url(#mmTrayBg)" />
      {/* Steel thali / mess tray */}
      <rect x="34" y="38" width="192" height="114" rx="16" fill="url(#mmPlate)" stroke="#e7ccb2" strokeWidth="2.5" />
      {/* Compartments */}
      <rect x="46" y="50" width="52" height="40" rx="8" fill="#fff2df" stroke="#f2c99e" strokeWidth="1.5" />
      <rect x="104" y="50" width="52" height="40" rx="8" fill="#fde9d9" stroke="#f2c99e" strokeWidth="1.5" />
      <rect x="162" y="50" width="52" height="40" rx="8" fill="#eaf7e4" stroke="#b9dfab" strokeWidth="1.5" />
      <rect x="46" y="98" width="110" height="42" rx="9" fill="#fffaf3" stroke="#f0d9c2" strokeWidth="1.5" />
      <circle cx="188" cy="119" r="20" fill="#fff" stroke="#f2c99e" strokeWidth="1.5" />
      {/* Food shapes */}
      <circle cx="72" cy="70" r="12" fill="#fc8019" opacity=".88" />
      <circle cx="130" cy="70" r="11" fill="#e65a28" opacity=".8" />
      <circle cx="188" cy="70" r="11" fill="#60b246" opacity=".82" />
      <ellipse cx="101" cy="119" rx="34" ry="12" fill="#ffe1be" />
      <circle cx="188" cy="119" r="12" fill="#f7f9fc" />
      {/* Live rating card badge */}
      <rect x="242" y="34" width="96" height="58" rx="14" fill="#ffffff" stroke="#f1d9c1" strokeWidth="1.5" />
      <circle cx="262" cy="54" r="9" fill="#24963f" />
      <path d="M262 49l1.5 3.2 3.5.5-2.5 2.4.6 3.5-3.1-1.7-3.1 1.7.6-3.5-2.5-2.4 3.5-.5z" fill="#fff" />
      <text x="277" y="58" fontSize="14" fontWeight="900" fill="#202124">Live</text>
      <text x="253" y="79" fontSize="10.5" fontWeight="700" fill="#686b78">Mess Score</text>
      {/* Budget shield badge */}
      <rect x="242" y="102" width="96" height="52" rx="14" fill="#ffffff" stroke="#d5ebd0" strokeWidth="1.5" />
      <circle cx="262" cy="128" r="10" fill="#eaf7ed" />
      <text x="262" y="132" textAnchor="middle" fontSize="12" fontWeight="900" fill="#24963f">₹</text>
      <text x="278" y="125" fontSize="11.5" fontWeight="800" fill="#202124">Budget</text>
      <text x="278" y="140" fontSize="10.5" fontWeight="700" fill="#24963f">Protected</text>
    </svg>
  )
}
