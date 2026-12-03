if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) { reloading = true; window.location.reload() }
  })
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js')
      const notify = () => window.dispatchEvent(new Event('biteday-update'))
      if (registration.waiting) notify()
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) notify()
        })
      })
      const update = () => {
        if (navigator.onLine) registration.update().catch(exception => {
          window.dispatchEvent(new CustomEvent('biteday-pwa-error', { detail: `App update check failed: ${exception.message}` }))
        })
      }
      window.addEventListener('online', update)
      window.addEventListener('focus', update)
    } catch (exception) {
      window.dispatchEvent(new CustomEvent('biteday-pwa-error', { detail: `Offline app setup failed: ${exception.message}` }))
    }
  })
}
