// Fast screens get every second, third or fourth refresh, so motion stays
// evenly spaced at 60 to 119 frames a second and the GPU rests in between.
export function createPacer() {
  const gaps = []
  let last = 0, drawn = 0, spacing = 0
  // Call once per animation frame; true means draw this one.
  return now => {
    if (last && now > last) gaps.push(now - last)
    last = now
    if (gaps.length >= 60) {
      // A low percentile sees the screen's own rate even when frames run late.
      const refresh = gaps.sort((a, b) => a - b)[12]
      const every = Math.min(4, Math.max(1, Math.floor(1000 / 60 / refresh + 0.1)))
      // Half a refresh of slack absorbs timer jitter; a late frame draws at once.
      spacing = every > 1 ? (every - 0.5) * refresh : 0
      gaps.length = 0
    }
    if (now - drawn < spacing) return false
    drawn = now
    return true
  }
}
