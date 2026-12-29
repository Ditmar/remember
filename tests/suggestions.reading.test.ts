import { MemoriesApi } from '@/api/memories'
import { suggestionsIn } from '@/api/suggestions'
import { checkContact } from '@/domain/contact'
import { en } from '@/language/words/en'
import withoutThem from './fixtures/suggestions/respuesta-actual.json'
import abstention from './fixtures/suggestions/respuesta-abstencion.json'
import contact from './fixtures/suggestions/respuesta-contacto.json'
import withoutRegion from './fixtures/suggestions/respuesta-contacto-sin-region.json'
import checklist from './fixtures/suggestions/respuesta-lista.json'
import note from './fixtures/suggestions/respuesta-nota.json'
import unknownType from './fixtures/suggestions/respuesta-tipo-desconocido.json'

const action = contact.suggestions.actions[0]!
const list = checklist.suggestions.actions[0]!
const withActions = (...actions: unknown[]) => ({ suggestions: { ...contact.suggestions, actions } })

describe('reading what the API suggests', () => {
  it('starts with the number with its country, or as it was written', () => {
    expect(suggestionsIn(contact)).toEqual([
      { id: action.id, type: 'CREATE_CONTACT', name: 'Charly', phone: '+59175732654' },
    ])
    expect(suggestionsIn(withoutRegion)).toMatchObject([{ phone: '75732654' }])
  })

  it.each([
    ['an answer without them', withoutThem],
    ['a normal note', note],
    ['an abstention', abstention],
    ['an unknown type', unknownType],
    ['an unknown intent', { suggestions: { ...contact.suggestions, intent: 'BOOK_FLIGHT' } }],
    ['no intent', { suggestions: { ...contact.suggestions, intent: null } }],
    ['null', { suggestions: null }],
    ['a text', { suggestions: 'CREATE_CONTACT' }],
    ['a list in place of the object', { suggestions: [action] }],
    ['actions that are not a list', { suggestions: { ...contact.suggestions, actions: { 0: action } } }],
    ['actions that make no sense', withActions(null, 7, 'x', [], {})],
    ['a type that is not a text', withActions({ ...action, type: 3 })],
    ['a type with the name of something of JavaScript', withActions({ ...action, type: 'constructor' })],
    ['no id', withActions({ ...action, id: undefined })],
    ['no data', withActions({ ...action, data: null })],
    ['no name', withActions({ ...action, data: { ...action.data, name: ' ' } })],
    ['numbers that are not texts', withActions({ ...action, data: { name: 'Charly', phone: 75732654, phoneE164: null } })],
    ['no body', undefined],
  ])('finds nothing, and does not fail, with %s', (_, body) => {
    expect(suggestionsIn(body)).toEqual([])
  })

  it('gives the items of a list, with the ids of the API', () => {
    const { id, data } = list
    expect(suggestionsIn(checklist)).toEqual([{ id, type: 'CREATE_CHECKLIST', items: data.items }])
  })

  it.each([
    ['no items', []],
    ['items that are not a list', { 0: list.data.items[0] }],
    ['an item without words', [...list.data.items, { id: 'x', text: ' ' }]],
    ['an item without an id', [...list.data.items, { text: 'pan' }]],
    ['two items with the same id', [list.data.items[0], list.data.items[0]]],
    ['more items than a memory can have', Array.from({ length: 51 }, (_, index) => ({ id: `${index}`, text: 'pan' }))],
    ['an item that is too long', [{ id: 'x', text: 'x'.repeat(121) }]],
  ])('offers no list at all with %s', (_, items) => {
    expect(suggestionsIn({ suggestions: { ...checklist.suggestions, actions: [{ ...list, data: { items } }] } })).toEqual([])
  })

  it('leaves out an unknown action and keeps the others, even if it does not ask to confirm', () => {
    const { requiresConfirmation: _, ...unconfirmed } = action
    expect(suggestionsIn(withActions(unknownType.suggestions.actions[0], unconfirmed))).toHaveLength(1)
  })
})

describe('saving a new memory', () => {
  const content = { text: contact.text, person: null, place: null, item: null, task: null, checklist: [] }
  /** An empty list is not sent. */
  const { checklist: _, ...written } = content
  function api(suggesting?: { region: string | null } | null) {
    const sent: { method: string; body?: unknown }[] = []
    const memories = new MemoriesApi(
      async (request) => {
        sent.push(request)
        const changes = request.method === 'PATCH' ? (request.body as object) : {}
        return request.parse({ ...contact, ...changes })
      },
      () => 'es',
      () => suggesting ?? null,
    )
    return { memories, sent }
  }

  it('sends the same as always and reads nothing while they are off', async () => {
    const { memories, sent } = api(null)
    expect(await memories.create(contact.id, content)).toMatchObject({ suggestions: [] })
    expect(sent.map(({ body }) => body)).toEqual([{ id: contact.id, ...written, language: 'es' }])
    expect(Object.keys(sent[0]!.body as object)).toEqual(['id', 'text', 'person', 'place', 'item', 'task', 'language'])
  })

  it('says the region while they are on, if the phone knows it', async () => {
    const { memories, sent } = api({ region: 'BO' })
    const { saved, suggestions } = await memories.create(contact.id, content)
    expect(sent[0]!.body).toEqual({ id: contact.id, ...written, language: 'es', region: 'BO' })
    expect(suggestions).toHaveLength(1)
    // The memory goes to other screens, and never carries them.
    expect(saved).not.toHaveProperty('suggestions')

    const unknown = api({ region: null })
    await unknown.memories.create(contact.id, content)
    expect(unknown.sent[0]!.body).not.toHaveProperty('region')
  })

  it('keeps them when a detail is corrected, and forgets them with other words', async () => {
    const { memories, sent } = api({ region: 'BO' })
    expect((await memories.create(contact.id, { ...content, place: 'La Paz' })).suggestions).toHaveLength(1)
    expect(sent[1]!.body).toEqual({ place: 'La Paz', updatedAt: contact.updatedAt })
    expect((await memories.create(contact.id, { ...content, text: 'Otra cosa' })).suggestions).toEqual([])
    expect(sent[3]!.body).not.toHaveProperty('region')
  })
})

describe('checking a contact', () => {
  const words = { ...en.suggestions.contact.check, tooLong: en.form.check.tooLong }
  const check = (name: string, phone: string) => Object.keys(checkContact({ name, phone }, words))

  it.each(['+59175732654', '75732654', '0757 32654', '(202) 555-0147', '(+591) 757 32 654', '911', '202.555.0147'])(
    'accepts %s',
    (phone) => expect(check('Charly', phone)).toEqual([]),
  )

  it.each(['', '  ', '12', 'Charly', '75732654a', '7573+2654', '+', '1'.repeat(21)])('does not accept "%s"', (phone) =>
    expect(check('Charly', phone)).toEqual(['phone']),
  )

  it('needs a name that fits', () => {
    expect(check(' ', '75732654')).toEqual(['name'])
    expect(check('a'.repeat(121), '75732654')).toEqual(['name'])
    expect(check('a'.repeat(120), '75732654')).toEqual([])
  })
})
