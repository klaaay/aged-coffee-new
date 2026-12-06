import type { SubscriptionItem } from '@/data/subscriptions'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
export const SUBSCRIPTION_TIME_ZONE = 'Asia/Shanghai'
export const MONTHLY_REMINDER_DAYS = 7
export const YEARLY_REMINDER_DAYS = 30

const subscriptionDayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SUBSCRIPTION_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function dateOnlyToUtc(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function getSubscriptionDay(date = new Date()) {
  const parts = subscriptionDayFormat.formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day))
}

function monthlyExpiry(year: number, month: number, renewalDay: number) {
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return Date.UTC(year, month, Math.min(renewalDay, lastDay))
}

export function getSubscriptionExpiry(subscription: SubscriptionItem, now = new Date()) {
  if (subscription.billingCycle === 'yearly') return subscription.expiry
  if (subscription.nonRenewalExpiry) return subscription.nonRenewalExpiry

  const today = new Date(getSubscriptionDay(now))
  const year = today.getUTCFullYear()
  const month = today.getUTCMonth()
  const dueThisMonth = monthlyExpiry(year, month, subscription.renewalDay)
  const expiry =
    today.getTime() < dueThisMonth
      ? dueThisMonth
      : monthlyExpiry(year, month + 1, subscription.renewalDay)

  return new Date(expiry).toISOString().slice(0, 10)
}

export function getDaysUntilExpiry(expiry: string, now = new Date()) {
  return (dateOnlyToUtc(expiry) - getSubscriptionDay(now)) / MILLISECONDS_PER_DAY
}

export function getSubscriptionDaysUntilExpiry(subscription: SubscriptionItem, now = new Date()) {
  return getDaysUntilExpiry(getSubscriptionExpiry(subscription, now), now)
}

export function isSubscriptionActive(subscription: SubscriptionItem, now = new Date()) {
  return getSubscriptionDaysUntilExpiry(subscription, now) >= 0
}

export function sortSubscriptions(items: SubscriptionItem[], now = new Date()) {
  return [...items].sort((a, b) => {
    const aDays = getSubscriptionDaysUntilExpiry(a, now)
    const bDays = getSubscriptionDaysUntilExpiry(b, now)
    const aActive = aDays >= 0
    const bActive = bDays >= 0

    if (aActive !== bActive) return aActive ? -1 : 1
    return aDays - bDays
  })
}

export function getExpiringSubscriptions(
  items: SubscriptionItem[],
  withinDays = YEARLY_REMINDER_DAYS,
  now = new Date()
) {
  return sortSubscriptions(
    items.filter((item) => {
      const days = getSubscriptionDaysUntilExpiry(item, now)
      if (item.billingCycle === 'monthly') return days === MONTHLY_REMINDER_DAYS
      return days >= 0 && days <= withinDays
    }),
    now
  )
}

export function calculateSubscriptionTotals(items: SubscriptionItem[], now = new Date()) {
  return items.reduce(
    (totals, item) => {
      if (!isSubscriptionActive(item, now)) return totals
      totals[item.category] += item.monthly
      totals.total += item.monthly
      return totals
    },
    { productivity: 0, entertainment: 0, total: 0 }
  )
}
