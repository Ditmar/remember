import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  ActionTile,
  ActionTiles,
  AppHeader,
  Button,
  type ButtonVariant,
  Checkbox,
  ChecklistItem,
  ChecklistItemField,
  ChoiceChips,
  CodeField,
  type ColorName,
  ConfirmationDialog,
  DatePicker,
  type Destination,
  DetailChip,
  SuggestionCard,
  SuggestionChip,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  iconNames,
  type DayMark,
  MemoryCard,
  MonthCalendar,
  NavigationBar,
  Notice,
  PhotoThumbnail,
  QuickAccess,
  ReminderCard,
  RowGroup,
  Screen,
  SearchField,
  SearchResultCard,
  SegmentedControl,
  SettingRow,
  Skeleton,
  Snackbar,
  StatusChip,
  Switch,
  Text,
  TextArea,
  TextField,
  type TextVariant,
  type ThemePreference,
  TimePicker,
  useTheme,
  useThemePreference,
} from '@/design-system'
import { Example, Section } from './Example'
import samplePhoto from './sample-photo.png'

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]
const nothing = () => {}
const sampleToday = new Date(2026, 10, 9)
const sampleMarks = new Map<number, DayMark>([
  [new Date(2026, 10, 8).getTime(), 'overdue'],
  [sampleToday.getTime(), 'today'],
  [new Date(2026, 10, 12).getTime(), 'upcoming'],
])

/** Every component in every state. Focus and pressed are real: tap, or use the Tab key. */
export function Catalogue() {
  const router = useRouter()
  const { preference, setPreference } = useThemePreference()
  return (
    <Screen
      header={
        <View style={{ gap: 8 }}>
          <AppHeader variant="back" title="Component catalogue" onBack={() => router.replace('/')} />
          <SegmentedControl label="Theme" options={themeOptions} value={preference} onChange={setPreference} />
        </View>
      }
    >
      <Foundations />
      <Actions />
      <Fields />
      <Choices />
      <Chips />
      <Cards />
      <Navigation />
      <Feedback />
    </Screen>
  )
}

function Foundations() {
  const { colors, radii } = useTheme()
  const variants: TextVariant[] = [
    'display',
    'title',
    'dialogTitle',
    'section',
    'screenTitle',
    'body',
    'bodyMedium',
    'bodyStrong',
    'label',
    'small',
    'auxiliary',
    'auxiliaryMedium',
    'auxiliaryStrong',
  ]
  return (
    <>
      <Section title="Colours" use="Names say what a colour is for. Each one has a light and a dark value.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {(Object.keys(colors) as ColorName[]).map((name) => (
            <View key={name} style={{ width: 96, gap: 4 }}>
              <View
                style={{
                  height: 48,
                  borderRadius: radii.control,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors[name],
                }}
              />
              <Text variant="auxiliary">{name}</Text>
            </View>
          ))}
        </View>
      </Section>
      <Section title="Text" use="Inter, and it grows with the text size of the device.">
        <View style={{ gap: 12 }}>
          {variants.map((variant) => (
            <Text key={variant} variant={variant}>
              {variant}: your own words
            </Text>
          ))}
        </View>
      </Section>
      <Section title="Icons" use="Decorative: the control that holds them has the name.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {iconNames.map((name) => (
            <View key={name} style={{ width: 72, alignItems: 'center', gap: 4 }}>
              <Icon name={name} />
              <Text variant="auxiliary" color="muted">
                {name}
              </Text>
            </View>
          ))}
        </View>
      </Section>
    </>
  )
}

function Actions() {
  const variants: { variant: ButtonVariant; name: string; label: string; busy: string }[] = [
    { variant: 'primary', name: 'Primary', label: 'Save memory', busy: 'Saving…' },
    { variant: 'secondary', name: 'Secondary', label: 'Edit memory', busy: 'Saving…' },
    { variant: 'text', name: 'Text', label: 'Resend code', busy: 'Sending…' },
    { variant: 'danger', name: 'Danger', label: 'Delete', busy: 'Deleting…' },
    { variant: 'dangerText', name: 'Danger text', label: 'Delete memory', busy: 'Deleting…' },
  ]
  return (
    <>
      <Section title="Button" use="One primary action per screen. The label says what happens.">
        {variants.map(({ variant, name, label, busy }) => (
          <Example key={variant} name={`${name}: default, disabled, loading`}>
            <Button variant={variant} label={label} onPress={nothing} />
            <Button variant={variant} label={label} onPress={nothing} disabled />
            <Button variant={variant} label={busy} onPress={nothing} loading />
          </Example>
        ))}
        <Example name="With icon">
          <Button icon="plus" label="Save memory" onPress={nothing} />
        </Example>
      </Section>
      <Section title="Icon button" use="Only for icons everyone knows. It always has a name.">
        {(['plain', 'tinted', 'surface', 'solid'] as const).map((variant) => (
          <Example key={variant} name={`${variant}: default, disabled`} row>
            <IconButton variant={variant} icon="camera" label="Add a photo" onPress={nothing} />
            <IconButton variant={variant} icon="camera" label="Add a photo" onPress={nothing} disabled />
          </Example>
        ))}
      </Section>
    </>
  )
}

function Fields() {
  const [email, setEmail] = useState('')
  const [memory, setMemory] = useState('')
  const [question, setQuestion] = useState('Who did I lend my ladder to?')
  const [code, setCode] = useState('48')
  const [wrongCode, setWrongCode] = useState('482163')
  return (
    <>
      <Section title="Text field" use="For short answers. The label is always visible.">
        <Example name="Default (tap for focus)">
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            helper="We will send you a 6-digit code."
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
          />
        </Example>
        <Example name="Filled">
          <TextField label="Person" defaultValue="Carlos" />
        </Example>
        <Example name="Error">
          <TextField label="Email" defaultValue="name@example" error="Check the address. It should look like name@example.com." />
        </Example>
        <Example name="Disabled">
          <TextField label="Email" defaultValue="name@example.com" disabled />
        </Example>
      </Section>
      <Section title="Text area" use="For the memory itself, in the person's own words.">
        <Example name="Default (tap for focus)">
          <TextArea
            label="Your memory · required"
            value={memory}
            onChangeText={setMemory}
            placeholder="What do you want to remember?"
            helper="For example: “I put the keys in the drawer”."
          />
        </Example>
        <Example name="With a button">
          <TextArea
            label="Your memory · required"
            placeholder="What do you want to remember?"
            action={<IconButton variant="tinted" icon="microphone" label="Say it" onPress={nothing} />}
          />
        </Example>
        <Example name="Error">
          <TextArea
            label="Your memory · required"
            placeholder="What do you want to remember?"
            error="Write something to save this memory."
          />
        </Example>
      </Section>
      <Section title="Search field" use="People ask in their own words.">
        <Example name="Filled (clear it to see it empty)">
          <SearchField value={question} onChangeText={setQuestion} onSubmit={nothing} />
        </Example>
      </Section>
      <Section title="Code field" use="The code from the email. It can be pasted or filled in by the phone.">
        <Example name="Default (tap for focus)">
          <CodeField value={code} onChangeText={setCode} />
        </Example>
        <Example name="Error">
          <CodeField
            value={wrongCode}
            onChangeText={setWrongCode}
            error="That code is not right. Check it or ask for a new one."
          />
        </Example>
        <Example name="Disabled">
          <CodeField value="482163" onChangeText={nothing} disabled />
        </Example>
      </Section>
    </>
  )
}

function Choices() {
  const [place, setPlace] = useState('mine')
  const [people, setPeople] = useState<string[]>(['ana'])
  const [on, setOn] = useState(true)
  const [checked, setChecked] = useState(false)
  const [reminder, setReminder] = useState(false)
  const [milk, setMilk] = useState({ text: 'Milk', checked: false })
  const itemField = {
    label: 'Item 1',
    placeholder: 'For example, milk',
    checkLabel: 'Done: Milk',
    removeLabel: 'Remove Milk',
    checked: false,
    onChangeText: nothing,
    onCheckedChange: nothing,
    onRemove: nothing,
  }
  const [view, setView] = useState<'recent' | 'pending'>('recent')
  const [day, setDay] = useState(sampleToday)
  const [today] = useState(() => new Date())
  const [due, setDue] = useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3, 14, 30))
  const [choosing, setChoosing] = useState<'date' | 'time' | null>(null)
  return (
    <>
      <Section title="Switch and checkbox" use="A switch applies at once. A checkbox marks something as done.">
        <Example name="Switch: live, off, on and off disabled" row>
          <Switch label="Reminders" value={on} onValueChange={setOn} />
          <Switch label="Reminders" value={false} onValueChange={nothing} />
          <Switch label="Reminders" value onValueChange={nothing} disabled />
          <Switch label="Reminders" value={false} onValueChange={nothing} disabled />
        </Example>
        <Example name="Checkbox: live, on, on and off disabled" row>
          <Checkbox label="Done" checked={checked} onCheckedChange={setChecked} />
          <Checkbox label="Done" checked onCheckedChange={nothing} />
          <Checkbox label="Done" checked onCheckedChange={nothing} disabled />
          <Checkbox label="Done" checked={false} onCheckedChange={nothing} disabled />
        </Example>
      </Section>
      <Section title="Checklist item" use="One thing of a list. The whole row checks it off; the field is only for writing the list.">
        <Example name="To check off: live, done, long">
          <ChecklistItem
            text="Milk"
            checked={milk.checked}
            onCheckedChange={(checked) => setMilk({ ...milk, checked })}
          />
          <ChecklistItem text="Eggs" checked onCheckedChange={nothing} />
          <ChecklistItem
            text="Two kilos of brown sugar, the one from the shop on the corner and not the other one"
            checked={false}
            onCheckedChange={nothing}
          />
        </Example>
        <Example name="To write: live, empty, wrong, disabled">
          <ChecklistItemField
            {...itemField}
            value={milk.text}
            onChangeText={(text) => setMilk({ ...milk, text })}
            checked={milk.checked}
            onCheckedChange={(checked) => setMilk({ ...milk, checked })}
          />
          <ChecklistItemField {...itemField} value="" />
          <ChecklistItemField {...itemField} value="Milk" error="It is too long. Remove 3 characters." />
          <ChecklistItemField {...itemField} value="Milk" disabled />
        </Example>
      </Section>
      <Section title="Setting row" use="The whole row can be pressed.">
        <Example name="Switch, disabled switch, link, link with icon">
          <SettingRow
            title="Mark as pending"
            helper="Turn it on for something you have to do. You can add a date."
            value={reminder}
            onValueChange={setReminder}
          />
          <SettingRow title="Mark as pending" helper="Not available yet." value={false} onValueChange={nothing} disabled />
          <SettingRow title="Gallery" helper="Choose from your photos" onPress={nothing} />
          <SettingRow icon="export" title="Export my memories" onPress={nothing} />
          <SettingRow danger icon="trash" title="Delete my account" onPress={nothing} />
        </Example>
      </Section>
      <Section title="Date and time" use="The same on every device. The day comes first, and then the time.">
        <Example name="Tap to open">
          <SettingRow
            icon="calendar"
            title={due.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            helper="Date. Tap to change it."
            onPress={() => setChoosing('date')}
          />
          <SettingRow
            icon="clock"
            title={due.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
            helper="Time. Tap to change it."
            onPress={() => setChoosing('time')}
          />
        </Example>
        <DatePicker
          visible={choosing === 'date'}
          value={due}
          min={today}
          onConfirm={(day) => {
            setDue(new Date(day.getFullYear(), day.getMonth(), day.getDate(), due.getHours(), due.getMinutes()))
            setChoosing(null)
          }}
          onCancel={() => setChoosing(null)}
        />
        <TimePicker
          visible={choosing === 'time'}
          hours={due.getHours()}
          minutes={due.getMinutes()}
          onConfirm={(hours, minutes) => {
            setDue(new Date(due.getFullYear(), due.getMonth(), due.getDate(), hours, minutes))
            setChoosing(null)
          }}
          onCancel={() => setChoosing(null)}
        />
      </Section>
      <Section title="Choice chips" use="Options that people wrote: their households, or the people in one.">
        <Example name="One">
          <ChoiceChips
            label="Where"
            options={[{ value: 'mine', label: 'Personal' }, { value: 'home', label: 'Home' }, { value: 'lake', label: 'The house by the lake' }]}
            value={place}
            onChange={setPlace}
          />
        </Example>
        <Example name="Several">
          <ChoiceChips
            label="Who"
            options={[{ value: 'ana', label: 'Ana' }, { value: 'luis', label: 'Luis' }]}
            values={people}
            onToggle={(one) => setPeople(people.includes(one) ? people.filter((other) => other !== one) : [...people, one])}
          />
        </Example>
      </Section>
      <Section title="Segmented control" use="Two or three options, one of them always chosen.">
        <Example name="Two options">
          <SegmentedControl
            label="Show"
            options={[
              { value: 'recent', label: 'Recent' },
              { value: 'pending', label: 'Pending' },
            ]}
            value={view}
            onChange={setView}
          />
        </Example>
        <Example name="Large, for what the whole screen shows">
          <SegmentedControl
            size="large"
            label="Show, large"
            options={[
              { value: 'recent', label: 'Recent' },
              { value: 'pending', label: 'Pending' },
            ]}
            value={view}
            onChange={setView}
          />
        </Example>
        <Example name="Small, beside a label">
          <SegmentedControl
            size="small"
            label="Show, small"
            options={[
              { value: 'recent', label: 'Recent' },
              { value: 'pending', label: 'Pending' },
            ]}
            value={view}
            onChange={setView}
          />
        </Example>
      </Section>
      <Section title="Month calendar" use="Which days have something. To choose a date, use the date picker.">
        <Example name="Overdue, today and upcoming">
          <MonthCalendar
            selected={day}
            today={sampleToday}
            marks={sampleMarks}
            summary="3 with a date"
            onSelect={setDay}
            onMonthChange={setDay}
          />
        </Example>
      </Section>
    </>
  )
}

function Chips() {
  const kinds = [
    { kind: 'photo', value: '2 photos' },
    { kind: 'person', value: 'Carlos' },
    { kind: 'place', value: 'Garage' },
    { kind: 'item', value: 'Ladder' },
  ] as const
  return (
    <>
      <Section
        title="Suggestion chip"
        use="What the app guessed from the words of the person. It is applied only if they press it."
      >
        <Example name="A date that was written">
          <SuggestionChip
            icon="calendar"
            label="Add the date: Tomorrow · 3:30 PM"
            onPress={nothing}
            dismissLabel="Do not add this date"
            onDismiss={nothing}
          />
        </Example>
        <Example name="Disabled, while saving">
          <SuggestionChip
            icon="calendar"
            label="Add the date: Tomorrow, Mon, Dec 28"
            onPress={nothing}
            dismissLabel="Do not add this date"
            onDismiss={nothing}
            disabled
          />
        </Example>
      </Section>
      <Section
        title="Suggestion card"
        use="What the app offers to do after saving. It can be corrected, and dismissing it takes one tap."
      >
        <Example name="With fields to correct">
          <SuggestionCard
            icon="person"
            title="Save this contact too?"
            message="Your memory is already saved. Check this before going on."
          >
            <TextField label="Name" defaultValue="Charly" />
            <TextField label="Phone" defaultValue="+59175732654" />
            <Button label="Save contact" onPress={nothing} />
            <Button variant="text" label="Do not save a contact" onPress={nothing} />
          </SuggestionCard>
        </Example>
      </Section>
      <Section title="Detail chip" use="Details that people add by hand. The app never fills them in.">
        <Example name="Empty" row>
          {kinds.map(({ kind }) => (
            <DetailChip key={kind} kind={kind} onPress={nothing} />
          ))}
        </Example>
        <Example name="Empty, sharing a row" row>
          {kinds.map(({ kind }) => (
            <DetailChip key={kind} kind={kind} onPress={nothing} fill />
          ))}
        </Example>
        <Example name="Filled" row>
          {kinds.map(({ kind, value }) => (
            <DetailChip key={kind} kind={kind} value={value} onPress={nothing} onRemove={nothing} />
          ))}
        </Example>
        <Example name="Read only" row>
          {kinds.map(({ kind, value }) => (
            <DetailChip key={kind} kind={kind} value={value} />
          ))}
        </Example>
      </Section>
      <Section title="Status chip" use="Always an icon and a word, never only a colour.">
        <Example name="All" row>
          <StatusChip status="pending" />
          <StatusChip status="overdue" />
          <StatusChip status="completed" />
          <StatusChip status="scheduled" />
        </Example>
      </Section>
    </>
  )
}

function Cards() {
  const [done, setDone] = useState(false)
  const suit = 'Pick up my suit from the dry cleaner'
  return (
    <>
      <Section title="Memory card" use="A saved memory in a list, with its original words.">
        <Example name="Without and with photo">
          <MemoryCard text="I lent my ladder to Carlos on Sunday" savedAt="Nov 8 · 6:20 PM" onPress={nothing} />
          <MemoryCard
            text="I lent my ladder to Carlos on Sunday"
            savedAt="Nov 8 · 6:20 PM"
            photo={samplePhoto}
            onPress={nothing}
          />
        </Example>
      </Section>
      <Section title="Reminder card" use="A memory with something to do.">
        <Example name="With icon: pending, later, overdue, completed">
          <ReminderCard text={suit} status="pending" when="Today · 2:30 PM" onPress={nothing} />
          <ReminderCard text={suit} status="pending" when="Thu, Nov 12 · 2:30 PM" later onPress={nothing} />
          <ReminderCard text={suit} status="overdue" when="Nov 8, 9:00 AM" onPress={nothing} />
          <ReminderCard text={suit} status="completed" when="Nov 9, 3:10 PM" onPress={nothing} />
        </Example>
        <Example name="With checkbox: live, overdue, completed">
          <ReminderCard
            text={suit}
            status={done ? 'completed' : 'pending'}
            when={done ? 'Nov 9, 3:10 PM' : 'Today · 2:30 PM'}
            onPress={nothing}
            onCompletedChange={setDone}
          />
          <ReminderCard text={suit} status="overdue" when="Nov 8, 9:00 AM" onPress={nothing} onCompletedChange={nothing} />
          <ReminderCard text={suit} status="completed" when="Nov 9, 3:10 PM" onPress={nothing} onCompletedChange={nothing} />
        </Example>
      </Section>
      <Section title="Search result card" use="The memory that was found, with the person or place highlighted.">
        <Example name="Best match">
          <SearchResultCard
            bestMatch
            text="I lent my ladder to Carlos on Sunday"
            highlights={[{ start: 20, end: 26 }]}
            date="Sunday, Nov 8"
            savedOn="Nov 8"
            savedTime="6:20 PM"
            photo={samplePhoto}
            onPress={nothing}
          />
        </Example>
        <Example name="Other, with and without photo">
          <SearchResultCard
            text="The folding ladder is in the garage"
            highlights={[{ start: 29, end: 35 }]}
            savedOn="Nov 8"
            savedTime="6:20 PM"
            photo={samplePhoto}
            onPress={nothing}
          />
          <SearchResultCard text="Bought a new ladder" savedOn="Nov 2" savedTime="9:05 AM" onPress={nothing} />
        </Example>
      </Section>
      <Section title="Photo thumbnail" use="A photo of a memory. It is never interpreted.">
        <Example name="Default and removable">
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <PhotoThumbnail source={samplePhoto} label="Photo 1 of 2" onPress={nothing} style={{ flex: 1 }} />
            <PhotoThumbnail source={samplePhoto} label="Photo 2 of 2" onRemove={nothing} style={{ flex: 1 }} />
          </View>
        </Example>
      </Section>
    </>
  )
}

function Navigation() {
  const [current, setCurrent] = useState<Destination>('home')
  return (
    <>
      <Section title="App header" use="Where people are, and the way back.">
        <Example name="Home, title, back">
          <AppHeader variant="home" onOpenSettings={nothing} />
          <AppHeader variant="title" title="My memories" />
          <AppHeader variant="back" title="New memory" onBack={nothing} />
        </Example>
      </Section>
      <Section title="Navigation bar" use="Saving is always one tap away.">
        <Example name="Tap to change">
          <NavigationBar current={current} onSelect={setCurrent} onSave={nothing} />
        </Example>
      </Section>
      <Section title="Action tiles" use="The two things people come to do. Only on the first screen.">
        <ActionTiles>
          <ActionTile main icon="microphoneFilled" title="Save" helper="Add a memory" onPress={nothing} />
          <ActionTile icon="searchBold" title="Ask" helper="Find what you saved" onPress={nothing} />
        </ActionTiles>
      </Section>
      <Section title="Quick access" use="Up to four places that people go to often.">
        <QuickAccess
          label="Shortcuts"
          items={[
            { icon: 'homeFilled', label: 'My home', onPress: nothing, selected: true },
            { icon: 'briefcase', label: 'My company', onPress: nothing },
            { icon: 'bellFilled', label: 'Pending', onPress: nothing },
            { icon: 'star', label: 'Recent', onPress: nothing },
          ]}
        />
      </Section>
      <Section title="Row group" use="Rows that belong together, in one card.">
        <RowGroup>
          <SettingRow icon="export" title="Export my memories" onPress={nothing} />
          <SettingRow icon="signOut" title="Sign out" onPress={nothing} />
        </RowGroup>
      </Section>
    </>
  )
}

function Feedback() {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Section title="Empty state" use="Says what to do next.">
        <Example name="No memories, no results">
          <EmptyState
            title="Your memory starts here"
            message="Save your first memory. You will find it later by asking about it."
            action={{ label: 'Save my first memory', onPress: nothing }}
          />
          <EmptyState
            icon="search"
            title="No matches found"
            message="Try other words, or save it now to find it later."
            action={{ label: 'Save this memory', onPress: nothing }}
          />
        </Example>
      </Section>
      <Section title="Error state" use="Says what is safe and what to do.">
        <ErrorState
          title="We could not load your memories"
          message="Check your connection and try again. Your memories are safe."
          onRetry={nothing}
        />
      </Section>
      <Section title="Loading" use="A message for a search, the shape of the list for a list.">
        <Notice tone="loading" title="Searching your memories…" message="One moment. Your question is still here." />
        <Skeleton />
      </Section>
      <Section title="Notice" use="A message that belongs to the screen.">
        <Notice tone="info" icon="camera" title="Add a photo" message="Choose how to attach it to the memory." />
        <Notice tone="success" title="Reminder completed" message="You can mark it as pending again." />
        <Notice tone="warning" title="Limited search" message="Searching by meaning is not available right now." />
      </Section>
      <Section title="Snackbar" use="The result of what the person just did.">
        <Snackbar tone="success" message="Memory saved. You can find it now." />
        <Snackbar tone="error" message="We could not save it. Your text is still here." />
        <Snackbar tone="warning" message="Notifications are off. You will not get reminders." />
        <Snackbar tone="success" message="Reminder completed." action={{ label: 'Undo', onPress: nothing }} />
      </Section>
      <Section title="Confirmation dialog" use="Only for what cannot be undone. The safe option comes first.">
        <Button variant="dangerText" label="Delete memory" onPress={() => setAsking(true)} />
        <ConfirmationDialog
          visible={asking}
          title="Delete this memory?"
          message="This memory and its photos will be deleted for good."
          warning="You cannot undo this."
          confirmLabel="Delete"
          onConfirm={() => setAsking(false)}
          onCancel={() => setAsking(false)}
        />
      </Section>
    </>
  )
}
