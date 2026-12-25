// Reference desktop: 2560 physical pixels at 150% Windows display scaling.
// Keep horizontal geometry stable. The usable height varies with browser chrome.
(function () {
  const root = document.documentElement
  const desktop = matchMedia('(min-width: 761px) and (pointer: fine)')
  const print = matchMedia('print')
  const referenceWidth = 2560 / 1.5
  let ratio = devicePixelRatio
  let scale = 1
  // 调整桌面布局缩放。
  function fit() {
    const zoomChanged = ratio !== devicePixelRatio
    ratio = devicePixelRatio
    if (!desktop.matches || print.matches || !CSS.supports('zoom', '1')) {
      scale = 1
      root.style.removeProperty('zoom')
      root.style.removeProperty('--desktop-height')
      return
    }
    // Do not counteract a manual browser zoom action.
    if (!zoomChanged) scale = innerWidth / referenceWidth
    root.style.zoom = String(scale)
    root.style.setProperty('--desktop-height', innerHeight / scale + 'px')
  }
  fit()
  window.addEventListener('resize', fit)
  desktop.addEventListener('change', fit)
  print.addEventListener('change', fit)
})()
