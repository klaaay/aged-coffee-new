'use client'

import { Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useSyncExternalStore } from 'react'
import { subscriptions, type SubscriptionItem } from '@/data/subscriptions'
import {
  calculateSubscriptionTotals,
  getSubscriptionDay,
  getSubscriptionDaysUntilExpiry,
  getSubscriptionExpiry,
  isSubscriptionActive,
  MONTHLY_REMINDER_DAYS,
  sortSubscriptions,
  YEARLY_REMINDER_DAYS,
} from '@/utils/subscriptions'
import { useTranslation } from './LanguageProvider'

function subscribeToSubscriptionDay(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000)
  return () => window.clearInterval(timer)
}

export const Subscription = () => {
  const { t } = useTranslation()
  // 静态页面在浏览器中读取当天日期，避免使用构建时的到期数据。
  const day = useSyncExternalStore(subscribeToSubscriptionDay, getSubscriptionDay, () => null)
  if (day === null) return null

  const now = new Date(day)
  const sortedSubscriptions = sortSubscriptions(subscriptions, now)
  const totals = calculateSubscriptionTotals(subscriptions, now)

  const columns: ColumnsType<SubscriptionItem> = [
    { title: t('subscription.name'), dataIndex: 'name', key: 'name', fixed: 'left', width: 160 },
    {
      title: t('subscription.billingCycle'),
      key: 'billingCycle',
      render: (_, record) => (
        <>
          <Tag color={record.billingCycle === 'monthly' ? 'orange' : 'green'}>
            {t(`subscription.cycle.${record.billingCycle}`)}
          </Tag>
          {record.billingCycle === 'monthly' && record.nonRenewalExpiry && (
            <Tag>{t('subscription.nonRenewal')}</Tag>
          )}
        </>
      ),
    },
    {
      title: t('subscription.plan'),
      key: 'plan',
      render: (_, record) =>
        t('subscription.yearMonth', { yearly: record.yearly, monthly: record.monthly }),
    },
    {
      title: t('subscription.expiry'),
      key: 'expiry',
      render: (_, record) => getSubscriptionExpiry(record, now),
    },
    {
      title: t('subscription.daysLeft'),
      key: 'daysLeft',
      render: (_, record) => {
        const days = getSubscriptionDaysUntilExpiry(record, now)
        if (days < 0) return <Tag>{t('subscription.expired')}</Tag>
        if (days === 0) return <Tag color="red">{t('subscription.expiresToday')}</Tag>
        const warningDays =
          record.billingCycle === 'monthly' ? MONTHLY_REMINDER_DAYS : YEARLY_REMINDER_DAYS
        return (
          <Tag color={days <= warningDays ? 'orange' : 'green'}>
            {t('subscription.days', { days })}
          </Tag>
        )
      },
    },
    {
      title: t('subscription.type'),
      key: 'category',
      render: (_, record) => (
        <Tag color={record.category === 'productivity' ? 'blue' : 'purple'}>
          {t(`subscription.category.${record.category}`)}
        </Tag>
      ),
    },
    { title: t('subscription.notes'), dataIndex: 'extra', key: 'extra' },
  ]

  return (
    <div className="space-y-6">
      <Table<SubscriptionItem>
        columns={columns}
        dataSource={sortedSubscriptions}
        rowKey="name"
        pagination={false}
        scroll={{ x: 'max-content' }}
        rowClassName={(record) =>
          isSubscriptionActive(record, now) ? '' : 'line-through opacity-60'
        }
      />

      <div className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
        <p>{t('subscription.efficiencyTotal', { total: totals.productivity.toFixed(2) })}</p>
        <p>
          {t('subscription.entertainmentTotal', {
            total: totals.entertainment.toFixed(2),
          })}
        </p>
        <p className="font-semibold text-gray-900 dark:text-gray-100">
          {t('subscription.total', { total: totals.total.toFixed(2) })}
        </p>
      </div>
    </div>
  )
}
