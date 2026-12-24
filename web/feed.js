// Live BTC/USDT spot data from Binance's public market-data hosts (no key).
const REST = 'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT'
const STREAM = 'wss://data-stream.binance.vision/ws/btcusdt@aggTrade'
export const WINDOW = 60
const KEEP = 300

export function createFeed({ onTrade, onStatus }) {
  const seconds = new Map() // unix second -> { buy, sell, price }
  const feed = { price: 0, minuteAverage: 0, ready: false, volume, priceAgo, range }
  let socket, retry = 0, lastMessage = 0, timer, generation = 0

  const now = () => Math.floor(Date.now() / 1000) + skew
  let skew = 0 // exchange clock minus ours, so a wrong local clock still works

  function volume(span) {
    const end = now()
    let buy = 0, sell = 0
    for (let s = end - span + 1; s <= end + 1; s++) {
      const b = seconds.get(s)
      if (b) buy += b.buy, sell += b.sell
    }
    return { buy, sell }
  }

  function priceAgo(span) {
    const target = now() - span
    for (let s = target; s > target - KEEP; s--) {
      const b = seconds.get(s)
      if (b?.price) return b.price
    }
    return seconds.size ? seconds.values().next().value.price : feed.price
  }

  function range() {
    let lo = Infinity, hi = 0
    for (const b of seconds.values()) if (b.price) lo = Math.min(lo, b.price), hi = Math.max(hi, b.price)
    return hi ? hi - lo : 0
  }

  async function history() {
    const get = async q => {
      const r = await fetch(REST + q, { signal: AbortSignal.timeout(10000) })
      if (!r.ok) throw Error('HTTP ' + r.status)
      return r.json()
    }
    const [fine, coarse] = await Promise.all([get('&interval=1s&limit=300'), get('&interval=1m&limit=60')])
    skew = Math.floor(fine.at(-1)[0] / 1000) - Math.floor(Date.now() / 1000)
    seconds.clear()
    for (const k of fine) {
      const buy = +k[9]
      seconds.set(Math.floor(k[0] / 1000), { buy, sell: Math.max(0, k[5] - buy), price: +k[4] })
    }
    const full = coarse.slice(0, -1)
    feed.minuteAverage = full.reduce((sum, k) => sum + +k[5], 0) / full.length
    feed.price = +fine.at(-1)[4]
  }

  function trade(m) {
    const s = Math.floor(m.T / 1000)
    const price = +m.p, amount = +m.q
    let b = seconds.get(s)
    if (!b) {
      seconds.set(s, b = { buy: 0, sell: 0, price })
      for (const old of seconds.keys()) {
        if (old >= s - KEEP) break
        seconds.delete(old)
      }
    }
    // m.m: the buyer was the maker, so a seller hit the bid.
    const side = m.m ? 'sell' : 'buy'
    b[side] += amount
    b.price = feed.price = price
    onTrade(side, amount, price)
  }

  async function connect() {
    const mine = ++generation
    clearTimeout(timer)
    socket?.close()
    try {
      await history()
      if (mine !== generation) return
      feed.ready = true
    } catch {
      if (mine === generation) again()
      return
    }
    const ws = socket = new WebSocket(STREAM)
    lastMessage = Date.now()
    ws.onmessage = e => {
      if (ws !== socket) return
      lastMessage = Date.now()
      if (retry || !feed.live) retry = 0, feed.live = true, onStatus('live')
      trade(JSON.parse(e.data))
    }
    ws.onclose = () => { if (mine === generation) again() }
  }

  function again() {
    generation++
    feed.live = false
    onStatus('retry')
    timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++))
  }

  // Binance drops sockets every 24 hours, and a dead network may never say so.
  setInterval(() => { if (feed.live && Date.now() - lastMessage > 20000) again() }, 5000)
  connect()
  return feed
}
