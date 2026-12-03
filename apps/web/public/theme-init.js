// Applies the saved (or system) theme before first paint to avoid a light flash.
// A file rather than an inline script, so the Content-Security-Policy needs no hash.
// Keep the storage key in sync with src/lib/theme.ts.
;(function () {
  var theme
  try {
    theme = localStorage.getItem('smartsafe-theme')
  } catch (error) {
    theme = null
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  document.documentElement.dataset.theme = theme
})()
