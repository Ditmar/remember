import { act, fireEvent, screen } from '@testing-library/react-native'
import { Keyboard, Platform, StyleSheet, Text, type KeyboardEvent } from 'react-native'
import { Button, Screen } from '@/design-system'
import { renderInApp } from './render'

const WINDOW = 800

type Listener = (event: KeyboardEvent) => void

/** Android tells about the keyboard again when its suggestions appear, often before the screen is laid out. */
async function openKeyboard(heights: number[]) {
  const listeners = new Set<{ name: string; listener: Listener }>()
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    const entry = { name, listener: listener as Listener }
    listeners.add(entry)
    return { remove: () => listeners.delete(entry) } as unknown as ReturnType<typeof Keyboard.addListener>
  })
  const tell = (name: string, event: KeyboardEvent) =>
    act(async () => [...listeners].filter((entry) => entry.name === name).forEach((entry) => entry.listener(event)))
  await renderInApp(
    <Screen footer={<Button label="Save memory" onPress={() => {}} />} navigation={<Text>Navigation bar</Text>}>
      <Text>Something to write</Text>
    </Screen>,
  )
  const frame = () => screen.root!.children[0] as NonNullable<typeof screen.root>
  const layout = (height: number) =>
    fireEvent(frame(), 'layout', { persist() {}, nativeEvent: { layout: { x: 0, y: 0, width: 400, height } } })
  await act(async () => layout(WINDOW))
  for (const height of heights) {
    await tell('keyboardDidShow', {
      duration: 0,
      easing: 'keyboard',
      endCoordinates: { screenX: 0, screenY: WINDOW - height, width: 400, height },
    } as KeyboardEvent)
  }
  return {
    layout,
    close: () => tell('keyboardDidHide', {} as KeyboardEvent),
    /** Some phones count the keyboard as part of the safe area. */
    safeArea: (bottom: number) =>
      act(async () =>
        fireEvent(screen.root!, 'insetsChange', {
          nativeEvent: { insets: { top: 39, left: 0, right: 0, bottom }, frame: { x: 0, y: 0, width: 400, height: WINDOW } },
        }),
      ),
    /** The biggest margin that is kept at the bottom of any part of the screen. */
    margin: () => Math.max(...paddings(screen.toJSON())),
    /** What is left to see above the keyboard, given the height that the system gives to the screen. */
    visible(given: number) {
      const style = StyleSheet.flatten(frame().props.style) as { height?: number; paddingBottom?: number }
      return (style.height ?? given) - (style.paddingBottom ?? 0)
    },
  }
}

function paddings(node: unknown): number[] {
  if (Array.isArray(node)) return node.flatMap(paddings)
  if (!node || typeof node !== 'object') return []
  const { props, children } = node as { props: Record<string, never>; children: unknown }
  // The keyboard frame itself has the style that `visible` measures.
  const own = 'onLayout' in props ? [] : [props.style, props.contentContainerStyle]
  return [...own.map((style) => (StyleSheet.flatten(style) as { paddingBottom?: number })?.paddingBottom ?? 0), ...paddings(children)]
}

describe('Screen with the keyboard open, on Android', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android')
  })
  afterEach(() => jest.restoreAllMocks())

  it('leaves everything above the keyboard to the content', async () => {
    const { visible } = await openKeyboard([300])
    expect(visible(WINDOW)).toBe(500)
  })

  it('takes the keyboard into account once, even when it changes its height', async () => {
    const { visible } = await openKeyboard([300, 340])
    expect(visible(WINDOW)).toBe(460)
  })

  it('adds nothing when the system already made the screen smaller', async () => {
    const { layout, visible } = await openKeyboard([300])
    await act(async () => layout(500))
    expect(visible(500)).toBe(500)
  })

  it('does not count the keyboard again when the phone includes it in the safe area', async () => {
    const { safeArea, margin, close } = await openKeyboard([296])
    await safeArea(336)
    expect(margin()).toBeLessThanOrEqual(24)
    await safeArea(40)
    await close()
    expect(margin()).toBe(40)
  })

  it('hides the navigation bar and its space, and brings them back', async () => {
    const { close } = await openKeyboard([300])
    expect(screen.queryByText('Navigation bar')).toBeNull()
    await close()
    expect(screen.getByText('Navigation bar')).toBeTruthy()
  })
})
