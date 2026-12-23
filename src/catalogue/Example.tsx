import type { ReactNode } from 'react'
import { View } from 'react-native'
import { makeStyles, Text } from '@/design-system'

export function Section({ title, use, children }: { title: string; use: string; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text variant="section" heading={2}>
          {title}
        </Text>
        <Text variant="small" color="muted">
          {use}
        </Text>
      </View>
      {children}
    </View>
  )
}

export function Example({ name, row = false, children }: { name: string; row?: boolean; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.example}>
      <Text variant="auxiliary" color="muted">
        {name}
      </Text>
      <View style={row ? styles.row : styles.column}>{children}</View>
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  section: {
    gap: spacing[20],
    paddingTop: spacing[24],
    marginTop: spacing[8],
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  heading: { gap: spacing[4] },
  example: { gap: spacing[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[12] },
  column: { gap: spacing[12] },
}))
