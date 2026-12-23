import { makeStyles } from '../theme/ThemeProvider'

/** The card shared by memories, reminders, results and empty states. */
export const useCardStyles = makeStyles(({ colors, radii, elevation }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.subtle,
  },
}))
