/**
 * Scroll Restoration and Browser History Manager for Bespoke Ecommerce
 *
 * Provides:
 * - Route-specific scroll position caching in sessionStorage & history.state
 * - Exact pagination state persistence across route transitions
 * - Last browse context preservation before entering product details
 * - True layout-aware scroll restoration that waits for dynamic content/images to render
 *   (prevents jumping to bottom or start by verifying maxScroll before executing)
 * - Continuous stabilization checks to guard against layout shifts from lazy images
 * - Automatic restoration after browser back/forward and page refresh
 */

const STORAGE_PREFIX = 'bespoke_scroll:'
const PAGE_STORAGE_PREFIX = 'bespoke_page:'
const LAST_PRODUCT_KEY = 'bespoke_last_product_id'
const LAST_BROWSE_CONTEXT_KEY = 'bespoke_last_browse_context'

const requestFrame = (cb) => {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    return window.requestAnimationFrame(cb)
  }
  if (typeof requestAnimationFrame === 'function') {
    return requestAnimationFrame(cb)
  }
  return setTimeout(cb, 16)
}

const cancelFrame = (id) => {
  if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(id)
  } else if (typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(id)
  } else {
    clearTimeout(id)
  }
}

let isInitialized = false
let currentRouteKey = ''
let activeRestoration = null
let pendingRestoreY = null
let isPopNavigation = false
let activeObserver = null
let activeResizeObserver = null
let userInteracted = false
let navStartTime = 0

/**
 * Generate unique route key for a URL (pathname + search)
 */
export function getRouteKey(pathname, search) {
  if (typeof window === 'undefined') return '/'
  const p = pathname !== undefined ? pathname : window.location.pathname
  const s = search !== undefined ? search : window.location.search
  const cleanPath = (p || '/').replace(/\/+$/, '') || '/'
  return `${cleanPath}${s || ''}`
}

/**
 * Last Clicked Product Card Persistence
 */
export function saveLastClickedProduct(productId) {
  if (typeof window === 'undefined' || !productId) return
  try {
    sessionStorage.setItem(LAST_PRODUCT_KEY, String(productId))
  } catch (_) {}
}

export function getLastClickedProduct() {
  if (typeof window === 'undefined') return null
  try {
    return sessionStorage.getItem(LAST_PRODUCT_KEY)
  } catch (_) {}
  return null
}

export function clearLastClickedProduct() {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(LAST_PRODUCT_KEY)
  } catch (_) {}
}

/**
 * Last Browse Context (stores exact scroll coordinates before navigating into product)
 */
export function saveBrowseContext(extra = {}) {
  if (typeof window === 'undefined') return
  const currentKey = getRouteKey()
  const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0)
  const x = Math.max(0, window.scrollX || document.documentElement.scrollLeft || 0)

  let activePage = 1
  try {
    const params = new URLSearchParams(window.location.search)
    const p = parseInt(params.get('page') || '', 10)
    if (!isNaN(p) && p > 0) activePage = p
  } catch (_) {}

  try {
    sessionStorage.setItem(
      LAST_BROWSE_CONTEXT_KEY,
      JSON.stringify({
        routeKey: currentKey,
        pathname: window.location.pathname,
        search: window.location.search,
        scrollY: y,
        scrollX: x,
        page: activePage,
        timestamp: Date.now(),
        ...extra,
      })
    )
  } catch (_) {}
}

export function getLastBrowseContext() {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(LAST_BROWSE_CONTEXT_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      // Context valid for 30 minutes
      if (Date.now() - (parsed.timestamp || 0) < 30 * 60 * 1000) {
        return parsed
      }
    }
  } catch (_) {}
  return null
}

export function clearLastBrowseContext() {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(LAST_BROWSE_CONTEXT_KEY)
  } catch (_) {}
}

/**
 * Pagination State Persistence
 */
export function getSavedPage(key, defaultPage = 1) {
  if (typeof window === 'undefined') return defaultPage

  // 1. Check window.location.search (?page=2)
  try {
    const params = new URLSearchParams(window.location.search)
    const p = parseInt(params.get('page') || '', 10)
    if (!isNaN(p) && p > 0) return p
  } catch (_) {}

  // 2. Check window.history.state
  try {
    const hp = window.history.state?.[`page_${key}`] || window.history.state?.page
    if (typeof hp === 'number' && hp > 0) return hp
  } catch (_) {}

  // 3. Check sessionStorage
  try {
    const raw = sessionStorage.getItem(`${PAGE_STORAGE_PREFIX}${key}`)
    if (raw) {
      const parsed = parseInt(raw, 10)
      if (!isNaN(parsed) && parsed > 0) return parsed
    }
  } catch (_) {}

  // 4. Check last browse context when returning from product details
  try {
    const lastContext = getLastBrowseContext()
    if (lastContext) {
      if (typeof lastContext[`page_${key}`] === 'number' && lastContext[`page_${key}`] > 0) {
        return lastContext[`page_${key}`]
      }
      if (typeof lastContext.page === 'number' && lastContext.page > 0) {
        const contextPath = (lastContext.pathname || lastContext.routeKey || '').split('?')[0]
        const currentPath = window.location.pathname.split('?')[0]
        if (contextPath === currentPath || contextPath.replace(/\/+$/, '') === currentPath.replace(/\/+$/, '')) {
          return lastContext.page
        }
      }
    }
  } catch (_) {}

  return defaultPage
}

export function saveCurrentPage(key, pageNum) {
  if (typeof window === 'undefined' || !key || !pageNum || pageNum < 1) return

  try {
    sessionStorage.setItem(`${PAGE_STORAGE_PREFIX}${key}`, String(pageNum))
  } catch (_) {}

  try {
    if (window.history && window.history.replaceState) {
      const url = new URL(window.location.href)
      if (pageNum > 1) {
        url.searchParams.set('page', String(pageNum))
      } else {
        url.searchParams.delete('page')
      }
      window.history.replaceState(
        {
          ...(window.history.state || {}),
          page: pageNum,
          [`page_${key}`]: pageNum,
        },
        '',
        url.pathname + url.search
      )
    }
  } catch (_) {}
}

export function clearSavedPage(key) {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(`${PAGE_STORAGE_PREFIX}${key}`)
    if (window.history && window.history.replaceState) {
      const url = new URL(window.location.href)
      url.searchParams.delete('page')
      window.history.replaceState(
        {
          ...(window.history.state || {}),
          page: 1,
          [`page_${key}`]: 1,
        },
        '',
        url.pathname + url.search
      )
    }
  } catch (_) {}
}

/**
 * Retrieve saved scroll position from sessionStorage, history.state, or browse context
 */
export function getSavedScrollPosition(routeKey = getRouteKey()) {
  if (typeof window === 'undefined') return null

  // 1. Try history.state first
  if (window.history.state && typeof window.history.state.scrollY === 'number' && window.history.state.scrollY > 0) {
    const stateKey = window.history.state.routeKey
    if (
      !stateKey ||
      stateKey === routeKey ||
      stateKey.split('?')[0] === routeKey.split('?')[0]
    ) {
      return {
        x: window.history.state.scrollX || 0,
        y: window.history.state.scrollY,
      }
    }
  }

  // 2. Try last browse context (guarantees pixel-perfect position when returning from product)
  const lastContext = getLastBrowseContext()
  if (lastContext && typeof lastContext.scrollY === 'number' && lastContext.scrollY > 0) {
    const contextPath = lastContext.pathname || lastContext.routeKey?.split('?')[0] || ''
    const currentPath = (routeKey || window.location.pathname).split('?')[0] || ''
    if (
      contextPath === currentPath ||
      (contextPath === '/' && (currentPath === '' || currentPath === '/')) ||
      contextPath.replace(/\/+$/, '') === currentPath.replace(/\/+$/, '')
    ) {
      return {
        x: lastContext.scrollX || 0,
        y: lastContext.scrollY,
      }
    }
  }

  // 3. Try sessionStorage with exact key and base path fallback
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${routeKey}`)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (typeof parsed?.y === 'number' && parsed.y > 0) {
        return parsed
      }
    }

    const basePath = routeKey.split('?')[0]
    if (basePath && basePath !== routeKey) {
      const baseRaw = sessionStorage.getItem(`${STORAGE_PREFIX}${basePath}`)
      if (baseRaw) {
        const parsed = JSON.parse(baseRaw)
        if (typeof parsed?.y === 'number' && parsed.y > 0) {
          return parsed
        }
      }
    }

    const currentKey = getRouteKey()
    if (currentKey !== routeKey) {
      const curRaw = sessionStorage.getItem(`${STORAGE_PREFIX}${currentKey}`)
      if (curRaw) {
        const parsed = JSON.parse(curRaw)
        if (typeof parsed?.y === 'number' && parsed.y > 0) {
          return parsed
        }
      }
    }
  } catch (_) {}

  return null
}

/**
 * Commit current scroll position to sessionStorage and history.state
 */
export function saveCurrentScrollPosition(routeKey = getRouteKey()) {
  if (typeof window === 'undefined') return

  const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0)
  const x = Math.max(0, window.scrollX || document.documentElement.scrollLeft || 0)

  // Save to sessionStorage
  try {
    sessionStorage.setItem(
      `${STORAGE_PREFIX}${routeKey}`,
      JSON.stringify({ x, y, timestamp: Date.now() })
    )
  } catch (_) {}

  // Update current history entry with scroll position without adding a new entry
  if (window.history && window.history.replaceState && window.history.state) {
    try {
      window.history.replaceState(
        {
          ...window.history.state,
          routeKey,
          scrollX: x,
          scrollY: y,
        },
        '',
        window.location.href
      )
    } catch (_) {}
  }
}

/**
 * Layout-aware scroll restoration
 *
 * CRITICAL FIXES:
 * - Prevents clamping to the bottom: only scrolls once the document is tall enough to reach targetY.
 * - Prevents jumping to the top: waits for async content/images without early timeout.
 * - Monitors for layout shifts: ensures that newly loaded banners/cards do not push the viewport away.
 * - Protects against false interaction cancels during navigation transitions.
 */
export function attemptScrollRestoration(targetY, targetX = 0, onComplete) {
  if (typeof window === 'undefined') return

  // Cancel any ongoing restoration
  if (activeRestoration) {
    cancelFrame(activeRestoration)
    activeRestoration = null
  }
  if (activeObserver) {
    activeObserver.disconnect()
    activeObserver = null
  }
  if (activeResizeObserver) {
    activeResizeObserver.disconnect()
    activeResizeObserver = null
  }

  // If restoring to the top, execute immediately
  if (targetY <= 0) {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    pendingRestoreY = null
    if (onComplete) onComplete()
    return
  }

  pendingRestoreY = targetY
  userInteracted = false
  navStartTime = Date.now()

  let attempts = 0
  let stableFrames = 0
  let lastHeight = 0
  const MAX_ATTEMPTS = 360 // ~6 seconds across RAF to accommodate slow network/images

  function cleanup() {
    activeRestoration = null
    pendingRestoreY = null
    if (activeObserver) {
      activeObserver.disconnect()
      activeObserver = null
    }
    if (activeResizeObserver) {
      activeResizeObserver.disconnect()
      activeResizeObserver = null
    }
  }

  const checkAndScroll = () => {
    // If the user genuinely and intentionally scrolled away, cease automated scroll
    if (userInteracted) {
      cleanup()
      return
    }

    const docHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
      window.innerHeight
    )
    const maxScroll = Math.max(0, docHeight - window.innerHeight)

    // Check if target product element exists in DOM
    const lastProdId = getLastClickedProduct()
    let prodElem = null
    if (lastProdId) {
      prodElem =
        document.getElementById(`product-${lastProdId}`) ||
        document.getElementById(lastProdId) ||
        document.querySelector(`[data-product-id="${lastProdId}"]`) ||
        document.querySelector(`[data-designer-id="${lastProdId}"]`) ||
        document.querySelector(`[data-shop-id="${lastProdId}"]`)
    }

    // Determine if the document has expanded enough to reach targetY without clamping to bottom
    const canReachTarget = maxScroll >= targetY - 20

    if (canReachTarget) {
      // Document is tall enough! Scroll to the exact target position
      window.scrollTo({ top: targetY, left: targetX, behavior: 'instant' })
      const currentY = window.scrollY || document.documentElement.scrollTop || 0

      // Check if we are positioned right at target
      if (Math.abs(currentY - targetY) <= 25) {
        if (docHeight === lastHeight) {
          stableFrames++
        } else {
          stableFrames = 0
          lastHeight = docHeight
        }

        // Layout has remained stable at target position for 16 consecutive frames (~250ms)
        if (stableFrames >= 16) {
          if (prodElem) clearLastClickedProduct()
          cleanup()
          if (onComplete) onComplete()
          return
        }
      } else {
        stableFrames = 0
        lastHeight = docHeight
      }
    } else {
      // Document is still expanding (cards, banners, images loading)
      // DO NOT scroll to maxScroll here, because that would clamp the user to the temporary bottom!
      // If the target product element is already present, track its relative offset
      if (prodElem && attempts > 15) {
        const rect = prodElem.getBoundingClientRect()
        const elemTop = (window.scrollY || 0) + rect.top
        if (elemTop > 200 && maxScroll >= elemTop - 200) {
          window.scrollTo({ top: Math.max(0, elemTop - 120), left: targetX, behavior: 'instant' })
        }
      }
      lastHeight = docHeight
      stableFrames = 0
    }

    attempts++
    if (attempts < MAX_ATTEMPTS) {
      activeRestoration = requestFrame(checkAndScroll)
    } else {
      // Timeout reached: perform final best-effort position alignment
      if (maxScroll >= targetY - 50) {
        window.scrollTo({ top: targetY, left: targetX, behavior: 'instant' })
      } else if (prodElem) {
        prodElem.scrollIntoView({ block: 'center', behavior: 'instant' })
        clearLastClickedProduct()
      } else if (maxScroll > 0) {
        window.scrollTo({ top: Math.min(targetY, maxScroll), left: targetX, behavior: 'instant' })
      }
      cleanup()
      if (onComplete) onComplete()
    }
  }

  // Setup MutationObserver on document body to immediately catch new elements inserted into DOM
  if (typeof MutationObserver !== 'undefined' && document.body) {
    try {
      activeObserver = new MutationObserver(() => {
        if (!userInteracted && pendingRestoreY !== null) {
          checkAndScroll()
        }
      })
      activeObserver.observe(document.body, { childList: true, subtree: true })
    } catch (_) {}
  }

  // Setup ResizeObserver to catch layout expansions as images finish loading
  if (typeof ResizeObserver !== 'undefined' && document.body) {
    try {
      activeResizeObserver = new ResizeObserver(() => {
        if (!userInteracted && pendingRestoreY !== null) {
          checkAndScroll()
        }
      })
      activeResizeObserver.observe(document.body)
    } catch (_) {}
  }

  activeRestoration = requestFrame(checkAndScroll)
}

/**
 * Notify the manager that content on the current page has finished rendering/fetching
 * Accelerates scroll restoration as soon as API data or product lists land.
 */
export function notifyContentReady(routeKey) {
  const currentKey = getRouteKey()
  const activeKey = routeKey || currentKey
  const saved = getSavedScrollPosition(activeKey) || getSavedScrollPosition(currentKey)
  const target = pendingRestoreY !== null && pendingRestoreY > 0 ? pendingRestoreY : saved?.y

  if (target && target > 0) {
    attemptScrollRestoration(target, saved?.x || 0, () => {
      pendingRestoreY = null
    })
  } else {
    // If no explicit targetY, check if target product is present
    const lastProdId = getLastClickedProduct()
    if (lastProdId) {
      const prodElem =
        document.getElementById(`product-${lastProdId}`) ||
        document.getElementById(lastProdId) ||
        document.querySelector(`[data-product-id="${lastProdId}"]`) ||
        document.querySelector(`[data-designer-id="${lastProdId}"]`) ||
        document.querySelector(`[data-shop-id="${lastProdId}"]`)
      if (prodElem) {
        prodElem.scrollIntoView({ block: 'center', behavior: 'instant' })
        clearLastClickedProduct()
      }
    }
  }
}

/**
 * Handle route transition before navigating
 * Call this right before pushState / navigateTo to record source position and prepare target
 */
export function prepareNavigation(fromUrl, toUrl, isReplace = false, preserveTargetScroll = false) {
  const fromKey = fromUrl || getRouteKey()
  const toKey = toUrl ? getRouteKey(toUrl.split('?')[0], toUrl.includes('?') ? '?' + toUrl.split('?')[1] : '') : ''

  // 1. Save scroll position of the page we are departing
  saveCurrentScrollPosition(fromKey)
  saveBrowseContext({ departingUrl: fromKey, targetUrl: toKey })

  // 2. Mark this as a new intentional navigation (not Back/Forward)
  isPopNavigation = false

  if (!preserveTargetScroll) {
    pendingRestoreY = 0
    // Clear old saved position for new intentional navigation
    if (!isReplace && toKey && toKey !== fromKey) {
      try {
        sessionStorage.removeItem(`${STORAGE_PREFIX}${toKey}`)
      } catch (_) {}
    }
  }
}

/**
 * Handle popstate (Back/Forward browser buttons)
 */
export function handlePopStateNavigation(targetUrl) {
  const targetKey = targetUrl || getRouteKey()
  isPopNavigation = true
  userInteracted = false
  navStartTime = Date.now()

  const saved = getSavedScrollPosition(targetKey)
  if (saved && saved.y > 0) {
    pendingRestoreY = saved.y
    attemptScrollRestoration(saved.y, saved.x || 0)
  } else {
    // Fall back to browse context
    const lastContext = getLastBrowseContext()
    if (lastContext && lastContext.scrollY > 0) {
      pendingRestoreY = lastContext.scrollY
      attemptScrollRestoration(lastContext.scrollY, lastContext.scrollX || 0)
    } else {
      pendingRestoreY = 0
    }
  }
}

/**
 * Initialize scroll restoration system
 */
export function initScrollRestoration() {
  if (isInitialized || typeof window === 'undefined') return
  isInitialized = true

  // Set browser to manual scroll restoration so it doesn't fight our layout-aware logic
  if ('scrollRestoration' in window.history) {
    try {
      window.history.scrollRestoration = 'manual'
    } catch (_) {}
  }

  currentRouteKey = getRouteKey()

  // Track user genuine manual interaction
  const onUserInteraction = (e) => {
    // Ignore micro-gestures or momentum during page transitions (first 300ms)
    if (Date.now() - navStartTime < 300) return
    if (pendingRestoreY === null) return
    if (e.type === 'wheel' && Math.abs(e.deltaY) < 15) return
    userInteracted = true
  }
  window.addEventListener('wheel', onUserInteraction, { passive: true })
  window.addEventListener('touchmove', onUserInteraction, { passive: true })

  // Throttled scroll listener to continuously capture user scroll
  let ticking = false
  const onScroll = () => {
    if (!ticking) {
      requestFrame(() => {
        const key = getRouteKey()
        saveCurrentScrollPosition(key)
        ticking = false
      })
      ticking = true
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true })

  // Save on pagehide and beforeunload (survives tab close or reload)
  const onPageUnload = () => {
    saveCurrentScrollPosition(getRouteKey())
  }
  window.addEventListener('pagehide', onPageUnload)
  window.addEventListener('beforeunload', onPageUnload)

  // Check if current load is a browser REFRESH / RELOAD
  let isReload = false
  try {
    const navEntries = performance.getEntriesByType('navigation')
    if (navEntries.length > 0 && navEntries[0].type === 'reload') {
      isReload = true
    }
  } catch (_) {}

  // If reload or if initial route has saved position, restore it
  const savedInitial = getSavedScrollPosition(currentRouteKey)
  if (savedInitial && savedInitial.y > 0 && (isReload || window.history.state?.scrollY)) {
    isPopNavigation = true
    pendingRestoreY = savedInitial.y
    attemptScrollRestoration(savedInitial.y, savedInitial.x || 0)
  }

  return () => {
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pagehide', onPageUnload)
    window.removeEventListener('beforeunload', onPageUnload)
    window.removeEventListener('wheel', onUserInteraction)
    window.removeEventListener('touchmove', onUserInteraction)
  }
}
