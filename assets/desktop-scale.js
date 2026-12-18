// Preserve the design width on desktop, with a height cap for ultrawide screens.
(function () {
  const root = document.documentElement
  const desktop = matchMedia('(min-width: 761px) and (any-pointer: fine)')
  const print = matchMedia('print')
  let ratio = devicePixelRatio
  let scale = 1
  function fit() {
    const zoomChanged = ratio !== devicePixelRatio
    ratio = devicePixelRatio
    if (!desktop.matches || print.matches || !CSS.supports('zoom', '1')) {
      scale = 1
      root.style.removeProperty('zoom')
      root.style.removeProperty('--desktop-height')
      return
    }
    // Keep the user's own browser zoom when it changes.
    if (!zoomChanged) {
      scale = Math.max(.85, Math.min(innerWidth / 1440, innerHeight / 740))
    }
    root.style.zoom = String(scale)
    root.style.setProperty('--desktop-height', innerHeight / scale + 'px')
  }
  fit()
  window.addEventListener('resize', fit)
  desktop.addEventListener('change', fit)
  print.addEventListener('change', fit)
})()
