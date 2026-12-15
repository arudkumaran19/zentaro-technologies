const preloadedUrls = new Set<string>()

/**
 * Warm the browser image cache for interactive carousels, accordions, and
 * coverflow decks so switching panels renders immediately without fetch delay.
 */
export function preloadImages(urls: readonly string[]): void {
  if (typeof window === 'undefined') return
  for (const url of urls) {
    if (!url || preloadedUrls.has(url)) continue
    preloadedUrls.add(url)
    const img = new window.Image()
    img.decoding = 'async'
    img.src = url
  }
}
