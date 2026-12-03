import { useEffect, useId, useRef } from 'react'
import { ArrowRight, X } from 'lucide-react'

export function Button({ children, className = '', ...props }) {
  return <button type="button" className={`button ${className}`} {...props}>{children}</button>
}

export function Field({ label, hint, children, ...props }) {
  const id = useId()
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {children
      ? <select id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props}>{children}</select>
      : <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </div>
}

export function Modal({ title, subtitle, onClose, children, wide = false }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current.querySelector('button, input, select')?.focus()
    const keydown = event => {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab') return
      const elements = [...ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary')].filter(element => element.getClientRects().length > 0)
      const first = elements[0]
      const last = elements.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', keydown)
      previous?.focus()
    }
  }, [onClose])
  return <div className="modal-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
      <header className="modal-heading">
        <div><h2 id={id}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <Button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></Button>
      </header>
      {children}
    </section>
  </div>
}

export function Empty({ emoji = '🌱', title, children, action, onAction }) {
  return <div className="empty">
    <span className="empty-emoji" aria-hidden="true">{emoji}</span><h3>{title}</h3><p>{children}</p>
    {action && <Button onClick={onAction}>{action}<ArrowRight size={16} /></Button>}
  </div>
}

export function ErrorMessage({ children }) {
  return children ? <p className="form-error" role="alert">{children}</p> : null
}
