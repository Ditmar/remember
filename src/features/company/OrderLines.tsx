import { View } from 'react-native'
import { makeStyles, Text } from '@/design-system'
import type { Order } from '@/domain/company'
import { useTexts } from '@/ui/ServicesProvider'
import { useCompanyTexts } from './useCompanyTexts'

/** What an order has and how much it is. */
export function OrderLines({ order }: { order: Order }) {
  const styles = useStyles()
  const { company: t } = useTexts()
  const { money, number, total, day } = useCompanyTexts()
  return (
    <>
      {order.lines.map(({ description, quantity, unitPrice, total: amount }, index) => (
        <View key={index} style={styles.line}>
          <Text variant="label" style={styles.what}>{`${number(quantity)} × ${description}`}</Text>
          <Text variant="small" color="muted">
            {unitPrice === null || amount === null ? t.deals.noTotal : `${money(unitPrice, order.currency)} → ${money(amount, order.currency)}`}
          </Text>
        </View>
      ))}
      <Text variant="bodyStrong">{`${t.deals.total}: ${total(order)}`}</Text>
      {order.deliveryOn && <Text variant="small">{t.deals.delivery(day(order.deliveryOn))}</Text>}
    </>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ line: { gap: spacing[4] }, what: { flexShrink: 1 } }))
