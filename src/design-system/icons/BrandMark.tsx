import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { makeStyles } from '../theme/ThemeProvider'
import { brand } from '../tokens'
import { elephant } from './elephant'

/** The elephant of Recuerda. Decorative: the name is always next to it. */
export function BrandMark() {
  const styles = useStyles()
  const { width, height, parts } = elephant
  return (
    <View style={styles.mark}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden>
        {parts.map(({ color, d }, index) => (
          <Path key={index} d={d} fill={brand[color]} />
        ))}
      </Svg>
    </View>
  )
}

const useStyles = makeStyles(({ radii }) => ({
  mark: {
    width: 50,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.note,
    backgroundColor: brand.background,
  },
}))
