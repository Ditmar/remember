import { View } from 'react-native'
import { makeStyles, Text } from '@/design-system'
import { useTexts } from '@/ui/ServicesProvider'

interface AgendaCardProps {
  now: Date
  /** How many things there are to do. Null while it is not known. */
  due: { today: number; overdue: number } | null
}

/** What day it is, and how much there is to do. */
export function AgendaCard({ now, due }: AgendaCardProps) {
  const styles = useStyles()
  const { home, dates } = useTexts()
  const t = home.agenda
  const page = dates.formatPage(now)
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text variant="auxiliaryStrong" color="primaryOnTint" style={styles.label}>
          {t.label}
        </Text>
        <Text variant="title" heading={2}>
          {t.title}
        </Text>
        <View style={styles.chips}>
          {due && due.today > 0 && (
            <View style={[styles.chip, styles.today]}>
              <Text variant="auxiliaryStrong" color="warning">
                {t.today(due.today)}
              </Text>
            </View>
          )}
          {due && due.overdue > 0 && (
            <View style={[styles.chip, styles.overdue]}>
              <Text variant="auxiliaryStrong" color="dangerOnTint">
                {t.overdue(due.overdue)}
              </Text>
            </View>
          )}
          {due && due.today + due.overdue === 0 && (
            <View style={[styles.chip, styles.clear]}>
              <Text variant="auxiliaryStrong" color="success">
                {t.clear}
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.page} accessible aria-label={dates.formatFullDay(now, now)}>
        <Text variant="display" color="primary" maxFontSizeMultiplier={1.4}>
          {page.day}
        </Text>
        <Text variant="auxiliaryStrong" color="muted" maxFontSizeMultiplier={1.4}>
          {page.name}
        </Text>
      </View>
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: {
    minHeight: 112,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[16],
    backgroundColor: colors.tint,
    borderRadius: radii.navigation,
  },
  text: { flex: 1 },
  label: { textTransform: 'uppercase' },
  // Its height does not change when the chips arrive.
  chips: { minHeight: 25, flexDirection: 'row', flexWrap: 'wrap', gap: spacing[8], marginTop: spacing[8] },
  chip: { paddingVertical: spacing[4], paddingHorizontal: spacing[8], borderRadius: radii.control },
  today: { backgroundColor: colors.warningBg },
  overdue: { backgroundColor: colors.dangerBg },
  clear: { backgroundColor: colors.successBg },
  page: {
    minWidth: 71,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    backgroundColor: colors.surface,
    borderRadius: radii.row,
  },
}))
