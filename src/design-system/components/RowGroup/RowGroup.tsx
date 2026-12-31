import { Children, Fragment, type ReactNode } from 'react'
import { View } from 'react-native'
import { Grouped } from '../../internal/grouped'
import { makeStyles } from '../../theme/ThemeProvider'

/** Rows that belong together, in one card with a line between them. Each child is one `SettingRow` or `ReminderCard`. */
export function RowGroup({ children }: { children: ReactNode }) {
  const styles = useStyles()
  // Without those that are not shown, such as `false`.
  const rows = Children.toArray(children)
  if (rows.length === 0) return null
  return (
    <Grouped value={true}>
      <View style={styles.group}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 && <View style={styles.divider} />}
            {row}
          </Fragment>
        ))}
      </View>
    </Grouped>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  group: { backgroundColor: colors.surface, borderRadius: radii.row, borderWidth: 1, borderColor: colors.border },
  divider: { height: 1, marginHorizontal: spacing[16], backgroundColor: colors.border },
}))
