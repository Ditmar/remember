import { act, screen, userEvent } from '@testing-library/react-native'
import { type ReactElement, useState } from 'react'
import { Dimensions, Text } from 'react-native'
import {
  Button,
  Checkbox,
  ChoiceChips,
  ChecklistItem,
  ChecklistItemField,
  CodeField,
  ConfirmationDialog,
  DatePicker,
  type DayMark,
  DetailChip,
  SuggestionCard,
  SuggestionChip,
  IconButton,
  LocaleProvider,
  MemoryCard,
  NavigationBar,
  Notice,
  PhotoThumbnail,
  ReminderCard,
  SearchField,
  SearchResultCard,
  MonthCalendar,
  SegmentedControl,
  SettingRow,
  Snackbar,
  Switch,
  TextField,
  TimePicker,
  useTheme,
  useThemePreference,
} from '@/design-system'
import { textsFor } from '@/language/texts'
import { renderInApp } from './render'

const user = userEvent.setup()

describe('Button', () => {
  it('can be pressed', async () => {
    const onPress = jest.fn()
    await renderInApp(<Button label="Save memory" onPress={onPress} />)
    await user.press(screen.getByRole('button', { name: 'Save memory' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it.each(['disabled', 'loading'] as const)('ignores presses while %s, and says so', async (state) => {
    const onPress = jest.fn()
    await renderInApp(<Button label="Save memory" onPress={onPress} {...{ [state]: true }} />)
    const button = screen.getByRole('button', { name: 'Save memory' })
    await user.press(button)
    expect(onPress).not.toHaveBeenCalled()
    expect(button).toBeDisabled()
    if (state === 'loading') expect(button).toBeBusy()
  })
})

it('IconButton has a name', async () => {
  await renderInApp(<IconButton icon="camera" label="Add a photo" onPress={jest.fn()} />)
  expect(screen.getByRole('button', { name: 'Add a photo' })).toBeOnTheScreen()
})

describe('TextField', () => {
  it('has its label as its name, and lets people write', async () => {
    const onChangeText = jest.fn()
    await renderInApp(<TextField label="Email" onChangeText={onChangeText} />)
    await user.type(screen.getByLabelText('Email'), 'ana')
    expect(onChangeText).toHaveBeenLastCalledWith('ana')
  })

  it('shows the error instead of the help, as an alert', async () => {
    await renderInApp(<TextField label="Email" helper="We will send you a code." error="Check the address." />)
    expect(screen.getByRole('alert')).toHaveTextContent('Check the address.')
    expect(screen.queryByText('We will send you a code.')).toBeNull()
    expect(screen.getByLabelText('Email').props.accessibilityHint).toBe('Check the address.')
  })

  it('cannot be edited while disabled', async () => {
    const onChangeText = jest.fn()
    await renderInApp(<TextField label="Email" onChangeText={onChangeText} disabled />)
    await user.type(screen.getByLabelText('Email'), 'ana')
    expect(onChangeText).not.toHaveBeenCalled()
  })
})

describe('SearchField', () => {
  function Search({ onSubmit }: { onSubmit: () => void }) {
    const [value, setValue] = useState('ladder')
    return <SearchField value={value} onChangeText={setValue} onSubmit={onSubmit} />
  }
  it('searches and clears', async () => {
    const onSubmit = jest.fn()
    await renderInApp(<Search onSubmit={onSubmit} />)
    const field = screen.getByLabelText('Search your memories')
    await user.type(field, 's', { submitEditing: true })
    expect(onSubmit).toHaveBeenCalledTimes(1)
    await user.press(screen.getByRole('button', { name: 'Clear search' }))
    expect(field).toHaveDisplayValue('')
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
  })
})

describe('CodeField', () => {
  function Code({ onComplete }: { onComplete: (code: string) => void }) {
    const [value, setValue] = useState('')
    return <CodeField value={value} onChangeText={setValue} onComplete={onComplete} />
  }
  it('accepts typed digits and finishes once', async () => {
    const onComplete = jest.fn()
    await renderInApp(<Code onComplete={onComplete} />)
    await user.type(screen.getByLabelText('Access code'), '482163')
    expect(onComplete.mock.calls).toEqual([['482163']])
  })

  it('accepts a pasted code with spaces or words around it', async () => {
    const onComplete = jest.fn()
    await renderInApp(<Code onComplete={onComplete} />)
    await user.paste(screen.getByLabelText('Access code'), 'Your code: 482 163')
    expect(onComplete.mock.calls).toEqual([['482163']])
  })

  it('lets the phone fill in the code', async () => {
    await renderInApp(<Code onComplete={jest.fn()} />)
    const { props } = screen.getByLabelText('Access code')
    expect(props).toMatchObject({ autoComplete: 'one-time-code', textContentType: 'oneTimeCode', inputMode: 'numeric' })
    expect(props.maxLength).toBeUndefined()
  })
})

describe('choices', () => {
  it.each([
    ['switch', <Switch key="s" label="Reminders" value={false} onValueChange={jest.fn()} />],
    ['checkbox', <Checkbox key="c" label="Reminders" checked={false} onCheckedChange={jest.fn()} />],
    ['switch', <SettingRow key="r" title="Reminders" value={false} onValueChange={jest.fn()} />],
  ] as const)('a %s says its state and asks for the opposite one', async (role, control) => {
    await renderInApp(control)
    const element = screen.getByRole(role, { name: 'Reminders' })
    expect(element).not.toBeChecked()
    await user.press(element)
    const change = 'onCheckedChange' in control.props ? control.props.onCheckedChange : control.props.onValueChange
    expect(change).toHaveBeenCalledWith(true)
  })

  it('a setting row can also open something', async () => {
    const onPress = jest.fn()
    await renderInApp(<SettingRow title="Export my memories" onPress={onPress} />)
    await user.press(screen.getByRole('button', { name: 'Export my memories' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('a segmented control marks one option', async () => {
    const onChange = jest.fn()
    const options = [
      { value: 'recent', label: 'Recent' },
      { value: 'pending', label: 'Pending' },
    ] as const
    await renderInApp(<SegmentedControl label="Show" options={options} value="recent" onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'Recent' })).toBeChecked()
    await user.press(screen.getByRole('radio', { name: 'Pending' }))
    expect(onChange).toHaveBeenCalledWith('pending')
  })
})

it('DetailChip invites, edits and removes', async () => {
  const onPress = jest.fn()
  const onRemove = jest.fn()
  const view = await renderInApp(<DetailChip kind="person" onPress={onPress} />)
  expect(screen.getByRole('button', { name: 'Add person' })).toBeOnTheScreen()
  await view.unmount()
  await renderInApp(<DetailChip kind="person" value="Carlos" onPress={onPress} onRemove={onRemove} />)
  await user.press(screen.getByRole('button', { name: 'Person: Carlos' }))
  await user.press(screen.getByRole('button', { name: 'Remove person: Carlos' }))
  expect(onPress).toHaveBeenCalledTimes(1)
  expect(onRemove).toHaveBeenCalledTimes(1)
})

it('SuggestionChip is applied or dismissed only by the person, each with its own name', async () => {
  const onPress = jest.fn()
  const onDismiss = jest.fn()
  await renderInApp(
    <SuggestionChip
      icon="calendar"
      label="Add the date: Tomorrow · 3:30 PM"
      accessibilityLabel="You wrote “tomorrow at 3:30”. Add the date: Tomorrow · 3:30 PM"
      onPress={onPress}
      dismissLabel="Do not add this date"
      onDismiss={onDismiss}
    />,
  )
  await user.press(screen.getByRole('button', { name: /^You wrote/ }))
  await user.press(screen.getByRole('button', { name: 'Do not add this date' }))
  expect(onPress).toHaveBeenCalledTimes(1)
  expect(onDismiss).toHaveBeenCalledTimes(1)
})

describe('ChecklistItem', () => {
  it('is a checkbox with its words as its name, and says its state', async () => {
    const onCheckedChange = jest.fn()
    await renderInApp(
      <>
        <ChecklistItem text="Milk" checked={false} onCheckedChange={onCheckedChange} />
        <ChecklistItem text="Eggs" checked onCheckedChange={onCheckedChange} />
      </>,
    )
    expect(screen.getByRole('checkbox', { name: 'Eggs' })).toBeChecked()
    const milk = screen.getByRole('checkbox', { name: 'Milk' })
    expect(milk).not.toBeChecked()
    expect(milk).toHaveStyle({ minHeight: 48 })
    await user.press(milk)
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('can be written, checked off and removed, each with its name, and says what is wrong', async () => {
    const actions = { onChangeText: jest.fn(), onCheckedChange: jest.fn(), onRemove: jest.fn(), onSubmit: jest.fn() }
    const field = { label: 'Item 1', checkLabel: 'Done: Milk', removeLabel: 'Remove Milk', value: 'Milk', checked: false, ...actions }
    await renderInApp(<ChecklistItemField {...field} error="It is too long." />)
    expect(screen.getByRole('alert')).toHaveTextContent('It is too long.')
    await user.type(screen.getByLabelText('Item 1'), '!', { submitEditing: true })
    expect(actions.onChangeText).toHaveBeenCalled()
    expect(actions.onSubmit).toHaveBeenCalledTimes(1)
    await user.press(screen.getByRole('checkbox', { name: 'Done: Milk' }))
    expect(actions.onCheckedChange).toHaveBeenCalledWith(true)
    const remove = screen.getByRole('button', { name: 'Remove Milk' })
    expect(remove).toHaveStyle({ width: 48, height: 48 })
    await user.press(remove)
    expect(actions.onRemove).toHaveBeenCalledTimes(1)
  })

  it('cannot be used while disabled', async () => {
    const onRemove = jest.fn()
    await renderInApp(
      <ChecklistItemField label="Item 1" checkLabel="Done: Milk" removeLabel="Remove Milk" value="Milk" checked={false} onChangeText={jest.fn()} onCheckedChange={jest.fn()} onRemove={onRemove} disabled />,
    )
    expect(screen.getByRole('checkbox', { name: 'Done: Milk' })).toBeDisabled()
    await user.press(screen.getByRole('button', { name: 'Remove Milk' }))
    expect(onRemove).not.toHaveBeenCalled()
  })
})

it('SuggestionCard asks its question, and holds what can be corrected', async () => {
  const onDismiss = jest.fn()
  await renderInApp(
    <SuggestionCard icon="person" title="Save this contact too?" message="Your memory is already saved.">
      <TextField label="Name" defaultValue="Charly" />
      <Button label="Do not save a contact" onPress={onDismiss} />
    </SuggestionCard>,
  )
  expect(screen.getByRole('heading', { name: 'Save this contact too?' })).toBeOnTheScreen()
  expect(screen.getByLabelText('Name')).toHaveDisplayValue('Charly')
  await user.press(screen.getByRole('button', { name: 'Do not save a contact' }))
  expect(onDismiss).toHaveBeenCalledTimes(1)
})

it('ReminderCard opens and completes with separate controls, and says its state in words', async () => {
  const onPress = jest.fn()
  const onCompletedChange = jest.fn()
  await renderInApp(
    <ReminderCard
      text="Return the book"
      status="overdue"
      when="Nov 8, 9:00 AM"
      onPress={onPress}
      onCompletedChange={onCompletedChange}
    />,
  )
  await user.press(screen.getByRole('checkbox', { name: 'Done: Return the book' }))
  expect(onCompletedChange).toHaveBeenCalledWith(true)
  expect(onPress).not.toHaveBeenCalled()
  await user.press(screen.getByRole('button', { name: 'Return the book. Overdue · Nov 8, 9:00 AM' }))
  expect(onPress).toHaveBeenCalledTimes(1)
})

it('SearchResultCard shows the original words and highlights the answer', async () => {
  const text = 'I lent my ladder to Carlos on Sunday'
  await renderInApp(
    <SearchResultCard
      bestMatch
      text={text}
      highlights={[{ start: 20, end: 26 }]}
      savedOn="Nov 8"
      savedTime="6:20 PM"
      onPress={jest.fn()}
    />,
  )
  expect(screen.getByText(text)).toBeOnTheScreen()
  expect(screen.getByText('Carlos')).toHaveStyle({ color: '#125BC3' })
  expect(screen.getByRole('button')).toHaveAccessibleName(`Best match. ${text}. Saved on Nov 8, 6:20 PM`)
})

it('PhotoThumbnail is removed without opening it', async () => {
  const onPress = jest.fn()
  const onRemove = jest.fn()
  await renderInApp(<PhotoThumbnail source={{ uri: 'x' }} label="Photo 1 of 2" onPress={onPress} onRemove={onRemove} />)
  await user.press(screen.getByRole('button', { name: 'Remove Photo 1 of 2' }))
  expect(onRemove).toHaveBeenCalledTimes(1)
  expect(onPress).not.toHaveBeenCalled()
})

it('NavigationBar marks where you are, and saves', async () => {
  const onSelect = jest.fn()
  const onSave = jest.fn()
  await renderInApp(<NavigationBar current="home" onSelect={onSelect} onSave={onSave} />)
  expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected()
  expect(screen.getByRole('tab', { name: 'Search' })).not.toBeSelected()
  await user.press(screen.getByRole('tab', { name: 'Search' }))
  await user.press(screen.getByRole('tab', { name: 'Settings' }))
  await user.press(screen.getByRole('button', { name: 'Save a memory' }))
  expect(onSelect.mock.calls).toEqual([['search'], ['settings']])
  expect(onSave).toHaveBeenCalledTimes(1)
})

it('errors are alerts; other messages are only a status', async () => {
  await renderInApp(
    <>
      <Notice tone="error" title="We could not load your memories" />
      <Snackbar tone="success" message="Memory saved." />
    </>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('We could not load your memories')
  expect(screen.getByRole('status')).toHaveTextContent('Memory saved.')
})

describe('ConfirmationDialog', () => {
  const texts = { title: 'Delete this memory?', message: 'It will be deleted for good.', confirmLabel: 'Delete' }

  it('offers the safe option first', async () => {
    const onConfirm = jest.fn()
    const onCancel = jest.fn()
    await renderInApp(<ConfirmationDialog visible {...texts} onConfirm={onConfirm} onCancel={onCancel} />)
    const [first, second] = screen.getAllByRole('button')
    expect(first).toHaveAccessibleName('Cancel')
    await user.press(second!)
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await user.press(first!)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('cannot be cancelled or repeated while it is deleting', async () => {
    const onConfirm = jest.fn()
    const onCancel = jest.fn()
    await renderInApp(<ConfirmationDialog visible confirming {...texts} onConfirm={onConfirm} onCancel={onCancel} />)
    for (const button of screen.getAllByRole('button')) await user.press(button)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
  })
})

it('the theme can be changed, and starts with the one of the device', async () => {
  function Probe() {
    const { setPreference, preference } = useThemePreference()
    return <Text onPress={() => setPreference('dark')}>{`${preference}: ${useTheme().scheme}`}</Text>
  }
  await renderInApp(<Probe />, 'system')
  await user.press(screen.getByText('system: light'))
  expect(screen.getByText('dark: dark')).toBeOnTheScreen()
})

describe('with very large text', () => {
  const { window, screen: device } = { window: Dimensions.get('window'), screen: Dimensions.get('screen') }
  afterEach(() => act(() => Dimensions.set({ window, screen: device })))

  const setFontScale = (fontScale: number) =>
    act(() => Dimensions.set({ window: { ...window, fontScale }, screen: device }))

  it('stacks the options and shows more lines of a memory', async () => {
    await setFontScale(1)
    const options = [
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
      { value: 'system', label: 'System' },
    ] as const
    await renderInApp(
      <>
        <SegmentedControl label="Theme" options={options} value="light" onChange={jest.fn()} />
        <MemoryCard text="A long memory" savedAt="Nov 8" onPress={jest.fn()} />
      </>,
    )
    expect(screen.getByLabelText('Theme')).toHaveStyle({ flexDirection: 'row' })
    expect(screen.getByText('A long memory').props.numberOfLines).toBe(3)
    await setFontScale(2)
    expect(screen.getByLabelText('Theme')).toHaveStyle({ flexDirection: 'column' })
    expect(screen.getByText('A long memory').props.numberOfLines).toBe(6)
  })
})

describe('DatePicker', () => {
  const props = { visible: true, min: new Date(2026, 10, 9, 15), onCancel: jest.fn() }
  const day = (name: string) => screen.getByRole('radio', { name })

  it('gives the chosen day, and none that has passed', async () => {
    const onConfirm = jest.fn()
    await renderInApp(<DatePicker {...props} value={null} onConfirm={onConfirm} />)
    expect(screen.getByRole('button', { name: 'Use this date' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled()
    expect(day('Sunday, November 8, 2026')).toBeDisabled()
    expect(day('Monday, November 9, 2026')).toBeEnabled()
    await user.press(screen.getByRole('button', { name: 'Next month' }))
    await user.press(day('Tuesday, December 1, 2026'))
    await user.press(screen.getByRole('button', { name: 'Use this date' }))
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 1))
  })

  it('starts at the day it already has', async () => {
    await renderInApp(<DatePicker {...props} value={new Date(2027, 1, 28, 9)} onConfirm={jest.fn()} />)
    expect(day('Sunday, February 28, 2027')).toBeChecked()
    expect(screen.getAllByRole('radio')).toHaveLength(28)
  })
})

describe('TimePicker', () => {
  const choose = async (hours: number, minutes: number, ...presses: string[]) => {
    const onConfirm = jest.fn()
    await renderInApp(<TimePicker visible hours={hours} minutes={minutes} onConfirm={onConfirm} onCancel={jest.fn()} />)
    for (const name of presses) await user.press(screen.getByRole('radio', { name }))
    await user.press(screen.getByRole('button', { name: 'Use this time' }))
    return onConfirm.mock.calls[0]
  }

  it.each([
    ['midnight', ['Hour 12', 'Minutes 00', 'AM'], [0, 0]],
    ['noon', ['Hour 12', 'Minutes 00', 'PM'], [12, 0]],
    ['the afternoon, whatever the order', ['PM', 'Minutes 05', 'Hour 11'], [23, 5]],
  ])('knows %s', async (_, presses, expected) => {
    expect(await choose(9, 0, ...presses)).toEqual(expected)
  })

  it('keeps a minute that is not in the list', async () => {
    expect(await choose(14, 32, 'Hour 3')).toEqual([15, 32])
  })
})

describe('in the language of the app', () => {
  const spanish = textsFor('es', 'es-BO', { uses24hourClock: true, firstWeekday: 2 }).locale
  const inSpanish = (ui: ReactElement) => renderInApp(<LocaleProvider value={spanish}>{ui}</LocaleProvider>)

  it('writes the calendar in it, with the week starting on Monday', async () => {
    const onConfirm = jest.fn()
    await inSpanish(<DatePicker visible min={new Date(2026, 10, 9, 15)} value={null} onConfirm={onConfirm} onCancel={jest.fn()} />)
    expect(screen.getByText('Noviembre de 2026')).toBeOnTheScreen()
    const initials = screen.getAllByText(/^[DLMXJVS]$/, { includeHiddenElements: true })
    expect(initials.map((initial) => initial.props.children)).toEqual(['L', 'M', 'X', 'J', 'V', 'S', 'D'])
    // November 2026 starts on a Sunday: the last day of the first week.
    expect(screen.getAllByRole('radio')[0]).toHaveAccessibleName('Domingo, 1 de noviembre de 2026')
    await user.press(screen.getByRole('radio', { name: 'Martes, 10 de noviembre de 2026' }))
    await user.press(screen.getByRole('button', { name: 'Usar esta fecha' }))
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 10, 10))
  })

  it('shows a month with what each day has, from Monday', async () => {
    const onSelect = jest.fn()
    const onMonthChange = jest.fn()
    const today = new Date(2026, 10, 9, 15)
    const marks = new Map<number, DayMark>([[new Date(2026, 10, 8).getTime(), 'overdue']])
    await inSpanish(<MonthCalendar selected={today} today={today} marks={marks} onSelect={onSelect} onMonthChange={onMonthChange} />)
    expect(screen.getByRole('heading', { name: 'Noviembre' })).toBeOnTheScreen()
    const names = screen.getAllByText(/^(Lun|Mar|Mié|Jue|Vie|Sáb|Dom)$/, { includeHiddenElements: true })
    expect(names.map((name) => name.props.children)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'])
    expect(screen.getByRole('radio', { name: 'Lunes, 9 de noviembre de 2026. Hoy' })).toBeChecked()
    await user.press(screen.getByRole('radio', { name: 'Domingo, 8 de noviembre de 2026. Vencido' }))
    expect(onSelect).toHaveBeenCalledWith(new Date(2026, 10, 8))
    await user.press(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(onMonthChange).toHaveBeenCalledWith(new Date(2026, 11, 1))
  })

  it('uses the clock of the phone', async () => {
    const onConfirm = jest.fn()
    await inSpanish(<TimePicker visible hours={9} minutes={0} onConfirm={onConfirm} onCancel={jest.fn()} />)
    expect(screen.queryByRole('radio', { name: 'p. m.' })).toBeNull()
    await user.press(screen.getByRole('radio', { name: 'Hora 18' }))
    await user.press(screen.getByRole('radio', { name: 'Minutos 30' }))
    expect(screen.getByText('18:30')).toBeOnTheScreen()
    await user.press(screen.getByRole('button', { name: 'Usar esta hora' }))
    expect(onConfirm).toHaveBeenCalledWith(18, 30)
  })
})

describe('choice chips', () => {
  const options = [{ value: 'a', label: 'Everyone' }, { value: 'b', label: 'Only me' }]

  it('choose one, and say which one it is', async () => {
    const onChange = jest.fn()
    await renderInApp(<ChoiceChips label="Who sees it" options={options} value="a" onChange={onChange} />)
    expect(screen.getByLabelText('Who sees it')).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Everyone' })).toBeChecked()
    await user.press(screen.getByRole('radio', { name: 'Only me' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('choose several, one by one', async () => {
    const onToggle = jest.fn()
    await renderInApp(<ChoiceChips label="People" options={options} values={['b']} onToggle={onToggle} />)
    expect(screen.getByRole('checkbox', { name: 'Everyone' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Only me' })).toBeChecked()
    await user.press(screen.getByRole('checkbox', { name: 'Everyone' }))
    expect(onToggle).toHaveBeenCalledWith('a')
  })
})
