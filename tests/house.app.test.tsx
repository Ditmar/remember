import { screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { dayOf, valueOfDay, valueToSay } from '@/domain/facts'
import { en } from '@/language/words/en'
import type { FakeApi } from './fakeApi'
import { fileLibrary } from './fakeDocuments'
import { photoLibrary } from './fakePhotos'
import { ANA, BEA, button, choose, newPhone, open, press, write } from './signedIn'

const t = en.house
let api: FakeApi

beforeEach(async () => {
  api = await newPhone({ households: true, documents: true, factReading: true })
})
afterEach(() => jest.useRealTimers())

const fact = (id: string, kind: string, value: string, status: 'extracted' | 'confirmed' = 'extracted') =>
  ({ id, kind, value, status, source: { type: 'document', page: 1, quote: null } }) as const
const washer = () =>
  api.add(ANA, {
    text: 'We bought the washing machine', item: 'Washing machine',
    documents: [{ id: 'doc', kind: 'document', name: 'invoice.pdf', pages: 2, seconds: null, url: 'https://files.test/doc', reading: { status: 'done', reason: null } }],
    facts: [fact('bought', 'purchase_date', '2026-01-03'), fact('months', 'warranty_months', '24', 'confirmed')],
    warranty: { until: '2028-01-03', certain: false, missing: null },
  })

it('lists the things of the house, with their warranty, papers and memories', async () => {
  const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never)
  washer()
  await open()
  await press(new RegExp(t.things))
  await press(/^Washing machine/)
  expect(await screen.findByText(t.warranty.until('Monday, Jan 3, 2028'))).toBeOnTheScreen()
  expect(screen.getByText(t.warranty.unsure)).toBeOnTheScreen()
  await press(/^invoice\.pdf/)
  expect(openUrl).toHaveBeenCalledWith('https://files.test/doc')
  // What is written from here is about the same thing.
  await press(t.add)
  expect(await screen.findByDisplayValue('Washing machine')).toBeOnTheScreen()
})

it('says that there is nothing yet, and shows the things of each space apart', async () => {
  const home = api.spaces.add('Home', { [ANA]: 'member', [BEA]: 'owner' })
  api.addTo(home, BEA, { text: 'The boiler is from Beach & Co', item: 'Boiler' })
  await open()
  await press(new RegExp(t.things))
  expect(await screen.findByText(t.empty.title)).toBeOnTheScreen()
  await choose('Home')
  expect(await button(/^Boiler/)).toBeOnTheScreen()
})

it('asks if what was read is right: it is confirmed, removed or said by hand', async () => {
  const { id } = washer()
  await open()
  await press(/We bought the washing machine/)
  expect(await screen.findByText(`${en.facts.from.document}, ${en.facts.page(1)} · ${en.facts.proposed}`)).toBeOnTheScreen()
  const bought = `${en.facts.names.purchase_date}: Saturday, Jan 3, 2026`
  await press(en.facts.confirm(bought))
  await waitFor(() => expect(api.memories.get(id)?.facts[0]?.status).toBe('confirmed'))
  await waitFor(() => expect(screen.queryByRole('button', { name: en.facts.confirm(bought) })).toBeNull())
  await press(en.facts.reject(`${en.facts.names.warranty_months}: 24`))
  await waitFor(() => expect(api.memories.get(id)?.facts.map(({ kind }) => kind)).toEqual(['purchase_date']))

  await press(en.facts.add)
  await choose(en.facts.names.warranty_months!)
  await write(en.facts.names.warranty_months!, 'two years')
  await press(en.facts.save)
  expect(await screen.findByText(en.facts.wrong)).toBeOnTheScreen()
  await choose(en.facts.names.store!)
  await write(en.facts.names.store!, 'Beach & Co')
  await press(en.facts.save)
  await waitFor(() => expect(api.memories.get(id)?.facts.at(-1)).toMatchObject({ kind: 'store', value: 'Beach & Co', status: 'confirmed' }))
})

it('sends the documents with the memory, and says which files it cannot take', async () => {
  await open()
  await press(en.system.navigation.saveMemory)
  await write(en.form.text, 'The manual of the oven')
  fileLibrary.state.chosen = { uri: 'file:///notes.txt', name: 'notes.txt', mimeType: 'text/plain' }
  await press(en.form.documents.add)
  expect(await screen.findByText(en.form.documents.failed.title)).toBeOnTheScreen()
  // Some phones do not say what it is.
  fileLibrary.state.chosen = { uri: 'file:///manual.pdf', name: 'Manual of the oven.pdf' }
  await press(en.form.documents.add)
  await screen.findByText('Manual of the oven.pdf')
  await press('Save memory')
  await screen.findByText('Memory saved. You can find it now.')
  const [call] = api.callsTo('PUT', /\/documents\//)
  expect(call?.file?.type).toBe('application/pdf')
  expect(new URLSearchParams(call?.path.split('?')[1]).get('name')).toBe('Manual of the oven.pdf')
  expect([...api.memories.values()][0]?.documents).toMatchObject([{ name: 'Manual of the oven.pdf' }])
})

it('keeps the text and tells it when a document is no longer in the phone', async () => {
  await open()
  await press(en.system.navigation.saveMemory)
  await write(en.form.text, 'The manual of the oven')
  fileLibrary.state.chosen = { uri: 'file:///manual.pdf', name: 'manual.pdf' }
  await press(en.form.documents.add)
  await screen.findByText('manual.pdf')
  photoLibrary.state.cleared.add('file:///manual.pdf')
  await press('Save memory')
  await waitFor(() => expect(api.memories.size).toBe(1))
  expect(api.callsTo('PUT', /\/documents\//)).toHaveLength(0)
})

it('says that a document could not be read and tries again', async () => {
  const { id } = api.add(ANA, {
    text: 'The invoice of the oven',
    documents: [{ id: 'doc', kind: 'document', name: 'invoice.pdf', pages: 1, seconds: null, url: 'https://files.test/doc', reading: { status: 'failed', reason: 'failed' } }],
  })
  await open()
  await press(/The invoice of the oven/)
  expect(await screen.findByText(en.files.problems.failed!)).toBeOnTheScreen()
  await press(en.files.again)
  await waitFor(() => expect(api.callsTo('POST', `/memories/${id}/files/doc/read`)).toHaveLength(1))
})

it('shows what is lent, and asks who has it', async () => {
  const ladder = api.add(ANA, { text: 'I lent the ladder', facts: [fact('loan', 'loan', 'ladder')] })
  api.loans = {
    open: [{ memoryId: ladder.id, factId: 'other', thing: 'drill', person: 'Carlos', direction: 'lent', since: '2026-12-20T12:00:00.000Z', certain: true }],
    questions: [{ memoryId: ladder.id, factId: 'loan', thing: 'ladder', person: null, about: 'person', options: ['Carlos', 'Marta'] }],
  }
  await open()
  await press(new RegExp(t.loans))
  expect(await screen.findByText('drill · Carlos')).toBeOnTheScreen()
  await screen.findByText(en.loans.who('ladder'))
  await choose('Marta')
  await waitFor(() => expect(api.callsTo('POST', `/memories/${ladder.id}/facts/loan/confirm`).map(({ body }) => body)).toEqual([{ person: 'Marta' }]))
})

it('understands the days and amounts that people write', () => {
  expect(valueOfDay(dayOf('2028-01-03'))).toBe('2028-01-03')
  expect(dayOf('2028-01-03')).toEqual(new Date(2028, 0, 3))
  expect(valueToSay('total', '1250,5 bob')).toBe('1250.5 BOB')
  expect(valueToSay('total', 'a lot')).toBeNull()
  expect(valueToSay('warranty_months', '0')).toBeNull()
  expect(valueToSay('warranty_months', ' 24 ')).toBe('24')
  expect(valueToSay('store', ' ')).toBeNull()
})
