const els = {
  select: document.getElementById('countrySelect'),
  time: document.getElementById('time'),
  seconds: document.getElementById('seconds'),
  date: document.getElementById('date'),
  timezone: document.getElementById('timezoneName'),
  offset: document.getElementById('utcOffset'),
  period: document.getElementById('period'),
  dayOfYear: document.getElementById('dayOfYear'),
  dayFill: document.getElementById('dayFill'),
  dayMarker: document.getElementById('dayMarker'),
  timeBtn: document.getElementById('timeBtn'),
  fmtBtn: document.getElementById('fmtBtn'),
  themeBtn: document.getElementById('themeBtn'),
  addBtn: document.getElementById('addBtn'),
  boardList: document.getElementById('boardList'),
  toast: document.getElementById('toast')
}

const store = {
  get (key, fallback) {
    try {
      const v = localStorage.getItem(key)
      return v === null ? fallback : JSON.parse(v)
    } catch {
      return fallback
    }
  },
  set (key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {}
  }
}

let timezone = els.select.value
let use24h = store.get('wc:use24h', true)
let theme = store.get('wc:theme', 'dark')
let cities = store.get('wc:cities', [])

function labelFor (tz) {
  const opt = [...els.select.options].find(o => o.value === tz)
  return opt ? opt.textContent : tz.split('/').pop().replace(/_/g, ' ')
}

function getParts (now, tz) {
  const parts = {}
  const fmt = new Intl.DateTimeFormat('id-ID', {
    timeZone: tz,
    hour12: false,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'longOffset'
  })
  for (const { type, value } of fmt.formatToParts(now)) parts[type] = value
  return parts
}

function formatOffset (raw) {
  const match = /([+-])(\d{2})[:.](\d{2})/.exec(raw || '')
  if (!match) return 'UTC±0'
  const [, sign, h, m] = match
  return `UTC${sign}${parseInt(h, 10)}${m !== '00' ? ':' + m : ''}`
}

function dayOfYear (parts) {
  const monthIndex = new Date(`${parts.month} 1, 2000`).getMonth()
  const utc = Date.UTC(+parts.year, monthIndex, +parts.day)
  const start = Date.UTC(+parts.year, 0, 0)
  return Math.round((utc - start) / 86400000)
}

function periodLabel (hour) {
  if (hour < 6) return 'Dini hari'
  if (hour < 12) return 'Pagi'
  if (hour < 15) return 'Siang'
  if (hour < 18) return 'Sore'
  return 'Malam'
}

function displayTime (parts) {
  const h = +parts.hour
  if (use24h) return { main: `${parts.hour}:${parts.minute}`, suffix: '' }
  const h12 = h % 12 || 12
  return { main: `${h12}:${parts.minute}`, suffix: h >= 12 ? 'PM' : 'AM' }
}

function toast (msg) {
  els.toast.textContent = msg
  els.toast.classList.add('toast--show')
  clearTimeout(toast._t)
  toast._t = setTimeout(() => els.toast.classList.remove('toast--show'), 1600)
}

function renderMain (now) {
  const parts = getParts(now, timezone)
  const hour = +parts.hour
  const { main, suffix } = displayTime(parts)

  els.time.textContent = main
  els.seconds.textContent = suffix ? `${parts.second} ${suffix}` : parts.second
  els.date.textContent = `${parts.weekday} · ${parts.day} ${parts.month} ${parts.year}`
  els.timezone.textContent = labelFor(timezone).split('·')[0].trim()
  els.offset.textContent = formatOffset(parts.timeZoneName)
  els.period.textContent = periodLabel(hour)
  els.dayOfYear.textContent = dayOfYear(parts)

  const progress =
    ((hour * 3600 + +parts.minute * 60 + +parts.second) / 86400) * 100
  els.dayFill.style.width = `${progress}%`
  els.dayMarker.style.left = `${progress}%`
}

function renderBoard (now) {
  if (!cities.length) {
    els.boardList.innerHTML = `<li class="board__empty">Belum ada kota. Klik "+ Tambah" untuk menyimpan zona aktif.</li>`
    return
  }

  els.boardList.innerHTML = ''
  for (const tz of cities) {
    const parts = getParts(now, tz)
    const { main, suffix } = displayTime(parts)
    const hour = +parts.hour
    const night = hour >= 18 || hour < 6

    const li = document.createElement('li')
    li.className = 'city'
    li.innerHTML = `
      <span class="city__dot" style="background:${
        night ? '#5b6b9a' : '#e0b64d'
      }"></span>
      <div>
        <div class="city__name">${labelFor(tz).split('·')[0].trim()}</div>
        <div class="city__sub">${formatOffset(
          parts.timeZoneName
        )} · ${periodLabel(hour)}</div>
      </div>
      <span class="city__time">${main}${suffix ? ' ' + suffix : ''}</span>
      <button class="city__remove" type="button" title="Hapus" data-tz="${tz}">×</button>
    `
    els.boardList.appendChild(li)
  }
}

function tick () {
  const now = new Date()
  renderMain(now)
  renderBoard(now)
}

els.select.addEventListener('change', () => {
  timezone = els.select.value
  tick()
})

els.fmtBtn.addEventListener('click', () => {
  use24h = !use24h
  els.fmtBtn.textContent = use24h ? '24h' : '12h'
  store.set('wc:use24h', use24h)
  tick()
})

els.timeBtn.addEventListener('click', () => {
  navigator.clipboard
    ?.writeText(`${els.time.textContent} — ${labelFor(timezone)}`)
    .catch(() => {})
  toast('Waktu disalin')
})

els.themeBtn.addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark'
  document.documentElement.setAttribute('data-theme', theme)
  store.set('wc:theme', theme)
})

els.addBtn.addEventListener('click', () => {
  if (cities.includes(timezone)) {
    toast('Kota sudah tersimpan')
    return
  }
  cities.push(timezone)
  store.set('wc:cities', cities)
  tick()
  toast(`${labelFor(timezone).split('·')[0].trim()} ditambahkan`)
})

els.boardList.addEventListener('click', e => {
  const btn = e.target.closest('.city__remove')
  if (!btn) return
  cities = cities.filter(tz => tz !== btn.dataset.tz)
  store.set('wc:cities', cities)
  tick()
})

document.documentElement.setAttribute('data-theme', theme)
els.fmtBtn.textContent = use24h ? '24h' : '12h'
tick()
setInterval(tick, 1000)
