import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { useGrouped } from '../../internal/grouped'
import { SwitchTrack } from '../../internal/SwitchTrack'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

interface Common {
  title: string
  helper?: string
  icon?: IconName
  disabled?: boolean
}
interface SwitchRow extends Common {
  value: boolean
  onValueChange: (value: boolean) => void
  onPress?: never
  danger?: never
}
interface LinkRow extends Common {
  onPress: () => void
  /** For something that cannot be undone. */
  danger?: boolean
  value?: never
  onValueChange?: never
}
export type SettingRowProps = SwitchRow | LinkRow

/** With `value` it is a switch; with `onPress` it opens something. The whole row can be pressed. */
export function SettingRow(props: SettingRowProps) {
  const { title, helper, disabled = false } = props
  const styles = useStyles()
  const grouped = useGrouped()
  const common = { 'aria-label': title, accessibilityHint: helper, 'aria-disabled': disabled, disabled, style: [styles.row, helper !== undefined && styles.withHelper, grouped && styles.grouped] }

  if (props.onValueChange) {
    const { value, onValueChange } = props
    return (
      <Touchable {...common} role="switch" aria-checked={value} onPress={() => onValueChange(!value)}>
        <Content {...props}>
          <SwitchTrack on={value} disabled={disabled} />
        </Content>
      </Touchable>
    )
  }
  return (
    <Touchable
      {...common}
      role="button"
      onPress={props.onPress}
      style={[common.style, props.danger && styles.danger]}
    >
      <Content {...props}>
        {!props.danger && <Icon name="chevron" color="muted" />}
      </Content>
    </Touchable>
  )
}

function Content({ title, helper, icon, disabled, danger, children }: Common & { danger?: boolean; children: ReactNode }) {
  const styles = useStyles()
  return (
    <>
      {icon && <Icon name={icon} color={disabled ? 'onDisabled' : danger ? 'danger' : 'primary'} />}
      <View style={styles.text}>
        <Text variant="label" color={disabled ? 'muted' : danger ? 'danger' : 'text'}>
          {title}
        </Text>
        {helper !== undefined && (
          <Text variant="auxiliary" color="muted">
            {helper}
          </Text>
        )}
      </View>
      {children}
    </>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.border,
  },
  danger: { minHeight: 56, backgroundColor: colors.dangerBg, borderColor: colors.dangerBg },
  withHelper: { minHeight: 72 },
  grouped: { borderWidth: 0 },
  text: { flex: 1, gap: spacing[4] },
}))
