import type { NextRequest } from 'next/server'
import { subscriptions, type SubscriptionItem } from '@/data/subscriptions'
import {
  getExpiringSubscriptions,
  getSubscriptionDaysUntilExpiry,
  getSubscriptionExpiry,
  MONTHLY_REMINDER_DAYS,
  SUBSCRIPTION_TIME_ZONE,
  YEARLY_REMINDER_DAYS,
} from '@/utils/subscriptions'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface TelegramResponse {
  ok: boolean
  description?: string
}

function formatReminderMessage(expiring: SubscriptionItem[], now: Date) {
  const date = new Intl.DateTimeFormat('zh-CN', {
    timeZone: SUBSCRIPTION_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  const message = [`🔔 订阅到期提醒 · ${date}`]
  const yearly = expiring.filter((item) => item.billingCycle === 'yearly')
  const monthly = expiring.filter((item) => item.billingCycle === 'monthly')

  if (yearly.length) {
    message.push('', `未来 ${YEARLY_REMINDER_DAYS} 天内有 ${yearly.length} 项订阅即将到期：`)
    for (const item of yearly) {
      const days = getSubscriptionDaysUntilExpiry(item, now)
      const remaining = days === 0 ? '今天到期' : `剩余 ${days} 天`
      message.push(`• ${item.name}：${item.expiry}（${remaining}，¥${item.yearly}/年）`)
    }
  }

  if (monthly.length) {
    message.push('', `${MONTHLY_REMINDER_DAYS} 天后有 ${monthly.length} 项月订阅即将到期：`)
    for (const item of monthly) {
      const expiry = getSubscriptionExpiry(item, now)
      message.push(
        `• ${item.name}：${expiry}（剩余 ${MONTHLY_REMINDER_DAYS} 天，¥${item.monthly}/月）`
      )
    }
  }

  return message.join('\n')
}

async function sendTelegramMessage(token: string, chatId: string, text: string) {
  let response: Response
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      cache: 'no-store',
    })
  } catch {
    throw new Error('无法连接 Telegram Bot API')
  }

  const result = (await response.json()) as TelegramResponse
  if (!response.ok || !result.ok) {
    throw new Error(result.description || 'Telegram 消息发送失败')
  }
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  const token = process.env.TG_TOKEN
  const chatId = process.env.TG_CHAT_ID
  if (!token || !chatId) {
    return Response.json(
      { success: false, error: 'TG_TOKEN 或 TG_CHAT_ID 未配置' },
      { status: 500 }
    )
  }

  const now = new Date()
  const expiring = getExpiringSubscriptions(subscriptions, YEARLY_REMINDER_DAYS, now)
  if (!expiring.length) {
    return Response.json({ success: true, sent: false, count: 0 })
  }

  try {
    await sendTelegramMessage(token, chatId, formatReminderMessage(expiring, now))
    return Response.json({
      success: true,
      sent: true,
      count: expiring.length,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Telegram 消息发送失败'
    return Response.json({ success: false, error: message }, { status: 502 })
  }
}
