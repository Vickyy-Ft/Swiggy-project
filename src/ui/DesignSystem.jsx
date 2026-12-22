/**
 * Unified Swiggy Student Design System primitives.
 * Tokens are defined in src/index.css.
 */

export function Container({ className = '', children, ...props }) {
  return (
    <div className={`ui-container ${className}`.trim()} {...props}>
      {children}
    </div>
  )
}

export function Card({ className = '', interactive = false, children, ...props }) {
  return (
    <div className={`ui-card ${interactive ? 'is-interactive' : ''} ${className}`.trim()} {...props}>
      {children}
    </div>
  )
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`ui-btn ui-btn-${variant} ui-btn-${size} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}

export function Badge({ tone = 'neutral', className = '', children, ...props }) {
  return (
    <span className={`ui-badge ui-badge-${tone} ${className}`.trim()} {...props}>
      {children}
    </span>
  )
}

export function SectionHeader({ eyebrow, title, subtitle, action, className = '' }) {
  return (
    <div className={`ui-section-header ${className}`.trim()}>
      <div>
        {eyebrow && <span className="ui-eyebrow">{eyebrow}</span>}
        {title && <h2 className="ui-section-title">{title}</h2>}
        {subtitle && <p className="ui-section-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="ui-section-action">{action}</div>}
    </div>
  )
}
