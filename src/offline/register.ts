/** Saves the app for offline use, after the page itself has finished loading. */
export function registerOffline() {
  // Development always uses fresh files.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    // Without it the app still works, it just needs a connection.
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
