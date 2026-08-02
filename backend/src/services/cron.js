// 简单 cron 解析器（支持标准 5 字段：分 时 日 月 周）

function parseCronField(field, min, max) {
  const set = new Set()
  if (field === '*') {
    for (let i = min; i <= max; i++) set.add(i)
    return set
  }
  const parts = field.split(',')
  for (const part of parts) {
    if (part.includes('/')) {
      let [range, step] = part.split('/')
      step = Number(step)
      const [s, e] = range.includes('-')
        ? range.split('-').map(Number)
        : range === '*'
          ? [min, max]
          : [Number(range), max]
      for (let i = s; i <= e; i += step) set.add(i)
    } else if (part.includes('-')) {
      const [s, e] = part.split('-').map(Number)
      for (let i = s; i <= e; i++) set.add(i)
    } else {
      set.add(Number(part))
    }
  }
  return set
}

function matchCron(cron, date) {
  const [min, hour, dom, mon, dow] = cron.trim().split(/\s+/)
  const m = parseCronField(min, 0, 59)
  const h = parseCronField(hour, 0, 23)
  const d = parseCronField(dom, 1, 31)
  const mo = parseCronField(mon, 1, 12)
  const dw = parseCronField(dow, 0, 7)
  return (
    m.has(date.getMinutes()) &&
    h.has(date.getHours()) &&
    d.has(date.getDate()) &&
    mo.has(date.getMonth() + 1) &&
    dw.has(date.getDay())
  )
}

export function getNextScheduledAt(cron, base = new Date()) {
  const d = new Date(base.getTime() + 60 * 1000)
  d.setSeconds(0)
  d.setMilliseconds(0)
  for (let i = 0; i < 366 * 24 * 60; i++) {
    if (matchCron(cron, d)) return new Date(d)
    d.setMinutes(d.getMinutes() + 1)
  }
  return null
}

export function formatDateTimeLocal(date) {
  const d = new Date(date)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`
}
