import { screen, waitFor, within } from '@testing-library/react-native'
import type { Role } from '@/domain/space'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'
import type { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { type FakeSpace, userId } from './fakeSpaces'
import { ANA, BEA, button, choose, newPhone, open, press, user, write } from './signedIn'

const t = en.company
const ORDER = 'Necesito 50 unidades de X a Bs 25 para el viernes'
const X = { productId: null, description: 'X', quantity: '50', unitPrice: '25' }
const read = { lines: [{ ...X, total: '1250.00' }], currency: 'BOB', total: '1250.00', deliveryOn: '2027-01-01' }

let api: FakeApi
let shop: FakeSpace
beforeEach(async () => {
  api = await newPhone({ companies: true })
})
afterEach(() => jest.useRealTimers())

const store = () => api.spaces.companies
const sent = (method: string, path: string | RegExp) => api.callsTo(method, path).map(({ body }) => body)
const clear = async (label: string) => user.clear((await screen.findAllByLabelText(label)).at(-1)!)
/** Opens the app in the company, with that role. */
async function work(role: Role = 'owner', words = en) {
  shop = api.spaces.add('Kantuta', { [ANA]: role, [BEA]: role === 'owner' ? 'seller' : 'owner' }, 'organization')
  await open(ANA, words)
  await choose('Kantuta')
  await button(words.company.links.customers)
}
const see = async (...links: (string | RegExp)[]) => {
  for (const link of links) await press(link)
}

describe('companies', () => {
  it('are nowhere while they are off, even for who is in one', async () => {
    api.flags.companies = false
    api.flags.households = true
    api.spaces.add('Kantuta', { [ANA]: 'owner' }, 'organization')
    api.spaces.add('Our place', { [ANA]: 'owner' })
    await open()
    await screen.findByRole('radio', { name: 'Our place' })
    expect(screen.queryByRole('radio', { name: 'Kantuta' })).toBeNull()
    await press('Settings')
    await press(new RegExp(en.spaces.settings))
    await screen.findByText(en.spaces.new)
    expect(screen.queryByText(en.spaces.kind)).toBeNull()
    expect(api.callsTo('GET', /company|follow-ups/)).toHaveLength(0)
  })

  it('open from the start when there is only one, and close the same way', async () => {
    shop = api.spaces.add('Kantuta', { [ANA]: 'owner' }, 'organization')
    await open()
    await screen.findByRole('radio', { name: 'Kantuta' })
    await press(en.home.company)
    await button(t.links.customers)
    expect(screen.getByRole('radio', { name: 'Kantuta' })).toBeChecked()
    expect(screen.getByRole('button', { name: en.home.company })).toBeSelected()
    await press(en.home.company)
    expect(await screen.findByRole('radio', { name: en.spaces.personal })).toBeChecked()
    expect(screen.queryByRole('button', { name: t.links.customers })).toBeNull()
  })

  it('are started from there when there is none', async () => {
    await open()
    await press(en.home.company)
    expect(await button(en.spaces.company.create)).toBeOnTheScreen()
  })

  it('are created like a household, choosing which one', async () => {
    api.flags.households = true
    await open()
    await press('Settings')
    await press(en.spaces.both.settings)
    await choose(en.spaces.kinds.organization)
    await write(en.spaces.company.name, 'Kantuta')
    await press(en.spaces.company.create)
    await screen.findByText(en.spaces.company.created)
    expect(sent('POST', '/spaces')).toEqual([{ id: expect.any(String), kind: 'organization', name: 'Kantuta', memberName: null }])
    // Its people can have any of the roles of a company.
    expect(await screen.findByRole('radio', { name: en.spaces.roles.seller })).toBeOnTheScreen()
    expect(await screen.findByText(en.spaces.company.leave)).toBeOnTheScreen()
  })

  it('go from a message to a sale, with who confirmed it', async () => {
    store().order = read
    await work()
    await see(t.links.customers, t.customers.add)
    await press(t.save)
    expect(await screen.findByText(t.customers.noName)).toBeOnTheScreen()
    await write(t.customers.name, 'Carlos')
    await write(t.customers.phone, '75732654')
    // The answer gets lost, and what was written changes before trying again.
    api.loseNextAnswer = true
    await press(t.save)
    await screen.findByText(t.cantDo)
    await write(t.customers.note, 'Pays late')
    await press(t.save)
    await screen.findByText(t.talk.none)
    expect([...store().customers.values()]).toEqual([expect.objectContaining({ name: 'Carlos', phone: '75732654', note: 'Pays late', responsibleId: userId(ANA) })])

    await write(t.talk.what, ORDER)
    await press(t.talk.add)
    await screen.findByText(t.talk.order)
    expect(await screen.findByText(`${t.deals.total}: Bs 1,250.00`)).toBeOnTheScreen()
    expect(sent('POST', /\/messages$/)).toEqual([{ id: expect.any(String), fromCustomer: true, text: ORDER }])
    expect(store().deals.size).toBe(0)

    await press(t.talk.makeOrder)
    await screen.findByText(t.form.fromMessage)
    expect(await screen.findByText('Friday, Jan 1, 2027')).toBeOnTheScreen()
    await press(t.form.save)
    await screen.findByText(t.deals.history)
    const [deal] = [...store().deals.values()]
    expect(deal).toMatchObject({ status: 'request', lines: [X], currency: 'BOB', deliveryOn: '2027-01-01', events: [{ messageId: [...store().messages.keys()][0] }] })

    await press(t.deals.go.quoted)
    await waitFor(() => expect(store().deals.get(deal!.id)?.status).toBe('quoted'))
    await press(t.deals.go.agreed)
    await press(t.deals.proof.save)
    expect(await screen.findByText(t.deals.proof.missing)).toBeOnTheScreen()
    expect(sent('POST', /\/status$/)).toHaveLength(1)
    await choose(ORDER)
    await press(t.deals.proof.save)
    await press(t.deals.go.delivered)
    expect(await screen.findByText(t.deals.unpaid)).toBeOnTheScreen()
    await press(t.deals.pay)
    expect(await screen.findByText(t.deals.paid)).toBeOnTheScreen()
    expect(sent('POST', /\/status$/).map(({ to, messageId }) => [to, messageId])).toEqual([['quoted', undefined], ['agreed', [...store().messages.keys()][0]], ['delivered', undefined]])
    expect(screen.getAllByText(t.deals.fromMessage)[1]).toBeOnTheScreen()
    // What was agreed is not changed.
    expect(screen.queryByRole('button', { name: t.deals.edit })).toBeNull()
  })

  it('write an order by hand with their products and what the trade writes down', async () => {
    store().settings.fields = ['Plate']
    const oil = store().addProduct('Oil change', '180.5')
    store().addProduct('Old service', '10', { archived: true })
    const id = store().addCustomer('Carlos')
    await work()
    await see(t.links.customers, 'Carlos', t.deals.add)
    await press(t.form.save)
    expect(await screen.findByText(t.form.noWhat)).toBeOnTheScreen()
    expect(screen.queryByRole('radio', { name: 'Old service' })).toBeNull()
    await choose('Oil change')
    await write(t.form.quantity, '2')
    await write('Plate', '1234-ABC')
    await press(t.form.save)
    await screen.findByText('Plate: 1234-ABC')
    expect(await screen.findByText(`${t.deals.total}: Bs 361.00`)).toBeOnTheScreen()
    expect(sent('POST', /\/deals\/[^/]+$/)).toEqual([{
      customerId: id, messageId: null, currency: 'BOB', deliveryOn: null, paymentOn: null, note: null, details: { Plate: '1234-ABC' },
      lines: [{ productId: oil, description: 'Oil change', quantity: '2', unitPrice: '180.5' }],
    }])
    await press(t.deals.edit)
    await clear(t.form.price)
    await write(t.form.price, '1,200')
    await press(t.save)
    expect(await screen.findByText(`${t.deals.total}: Bs 2,400.00`)).toBeOnTheScreen()
  })

  it('without a price an order cannot be quoted, and one that changed elsewhere is shown as it is', async () => {
    const id = store().addDeal(store().addCustomer('Carlos'), 'request', { ...X, unitPrice: null })
    const other = store().addDeal([...store().customers.keys()][0]!, 'quoted', X)
    await work()
    await see(t.links.deals)
    await user.press((await screen.findAllByRole('button', { name: 'Carlos' }))[1]!)
    await screen.findByText(`${t.deals.total}: ${t.deals.noTotal}`)
    expect(screen.queryByRole('button', { name: t.deals.go.quoted })).toBeNull()
    expect(store().deals.get(id)?.status).toBe('request')
    await press('Back')
    await user.press((await screen.findAllByRole('button', { name: 'Carlos' }))[0]!)
    await button(t.deals.go.lost)
    const seen = store().deals.get(other)!
    store().deals.set(other, { ...seen, updatedAt: '2026-12-28T13:00:00.000Z', note: 'Changed by Bea' })
    await press(t.deals.go.lost)
    expect(await screen.findByText('Changed by Bea')).toBeOnTheScreen()
    expect(store().deals.get(other)?.status).toBe('quoted')
  })

  it.each([
    ['viewer', [], [t.customers.add, t.links.report, t.links.settings]],
    ['member', [t.customers.add], [t.links.report, t.links.settings]],
    ['supervisor', [t.customers.add, t.links.report], [t.links.settings]],
    ['admin', [t.customers.add, t.links.report, t.links.settings], []],
  ] as const)('show a %s only what they can do', async (role, shown, hidden) => {
    store().addDeal(store().addCustomer('Carlos'), 'agreed', X)
    await work(role)
    await screen.findByText(t.links.followUpsHint(0))
    const home = [t.links.report, t.links.settings]
    for (const name of home.filter((one) => (shown as readonly string[]).includes(one))) expect(await button(name)).toBeOnTheScreen()
    for (const name of home.filter((one) => (hidden as readonly string[]).includes(one))) expect(screen.queryByRole('button', { name })).toBeNull()
    await press(t.links.customers)
    await button('Carlos')
    const adds = screen.queryAllByRole('button', { name: t.customers.add })
    expect(adds).toHaveLength((shown as readonly string[]).includes(t.customers.add) ? 1 : 0)
    await press('Back')
    await see(t.links.deals, 'Carlos')
    await screen.findByText(t.deals.history)
    // To say that it was delivered needs its own permission.
    expect(screen.queryAllByRole('button', { name: t.deals.go.delivered })).toHaveLength(role === 'supervisor' || role === 'admin' ? 1 : 0)
  })

  it('show a seller only their own customers', async () => {
    store().addCustomer('Carlos', ANA)
    store().addCustomer('Diana', BEA)
    await work('seller')
    await press(t.links.customers)
    expect(await button('Carlos')).toBeOnTheScreen()
    expect(screen.queryByText('Diana')).toBeNull()
    await press('Carlos')
    await press(t.customers.edit)
    // They cannot give them to another, nor delete them.
    await button(t.save)
    expect(screen.queryByLabelText(t.customers.responsible)).toBeNull()
    expect(screen.queryByRole('button', { name: t.customers.remove })).toBeNull()
  })

  it('change what a role can do, the departments and the deadlines', async () => {
    await work()
    await press(t.links.settings)
    const viewer = await screen.findByLabelText(en.spaces.changeRole(en.spaces.roles.viewer))
    await user.press(within(viewer).getByRole('checkbox', { name: t.settings.can.reports }))
    await waitFor(() => expect(store().permissions.viewer).toEqual(['see_all', 'reports']))
    await write(t.settings.fields, 'Plate, Size, Plate')
    await clear(t.settings.quoteDays)
    await write(t.settings.quoteDays, '0')
    await press(t.save)
    expect(await screen.findByText(t.settings.wrongNumber)).toBeOnTheScreen()
    await clear(t.settings.quoteDays)
    await write(t.settings.quoteDays, '5')
    await press(t.save)
    await screen.findByText(t.saved)
    expect(store().settings).toMatchObject({ fields: ['Plate', 'Size'], quoteDays: 5, deliveryDays: 2 })
    await write(t.settings.newDepartment, 'Sales')
    await press(t.settings.addDepartment)
    await button(t.settings.removeDepartment('Sales'))

    await press('Back')
    await press(t.links.team)
    await press(new RegExp(BEA))
    await user.press(within(await screen.findByLabelText(t.settings.department(BEA))).getByRole('radio', { name: 'Sales' }))
    await waitFor(() => expect(shop.members[1]?.departmentId).toBe(store().departments[0]?.id))
  })

  it('keep their products, with their price', async () => {
    await work()
    await see(t.links.products, t.products.add)
    await write(t.products.name, 'Banner')
    await write(t.products.price, 'cheap')
    await press(t.save)
    expect(await screen.findByText(t.form.wrongPrice)).toBeOnTheScreen()
    await clear(t.products.price)
    await write(t.products.price, '35.50')
    await press(t.save)
    expect(await screen.findByText('Bs 35.50')).toBeOnTheScreen()
    await press('Banner')
    await user.press(await screen.findByRole('switch', { name: t.products.archived }))
    await press(t.save)
    expect(await screen.findByText(`Bs 35.50 · ${t.products.archived}`)).toBeOnTheScreen()
  })

  it('show what needs attention and open it, and never write to anyone', async () => {
    const carlos = store().addCustomer('Carlos')
    const dealId = store().addDeal(carlos, 'agreed', X, { deliveryOn: '2026-12-29' })
    const about = { customerId: carlos, customerName: 'Carlos', responsibleId: null, dealId: null, memoryId: null, late: false }
    store().followUps = [
      { ...about, kind: 'payment', dealId, at: '2026-12-27T00:00:00.000Z', late: true },
      { ...about, kind: 'delivery', dealId, at: '2026-12-29T00:00:00.000Z' },
      { ...about, kind: 'unanswered', at: '2026-12-26T15:00:00.000Z' },
      { ...about, kind: 'something_new', at: '2026-12-26T15:00:00.000Z' },
    ]
    await work()
    expect(await screen.findByText(t.links.followUpsHint(3))).toBeOnTheScreen()
    await press(t.links.followUps)
    // Those of a day are of that day, whatever the zone.
    expect(await screen.findByText(`${t.followUps.kind.payment} · for Dec 27 · ${t.followUps.late}`)).toBeOnTheScreen()
    expect(screen.getByText(`${t.followUps.kind.delivery} · for Dec 29`)).toBeOnTheScreen()
    expect(screen.getByText(`${t.followUps.kind.unanswered} · since Dec 26`)).toBeOnTheScreen()
    await user.press(screen.getByText(new RegExp(t.followUps.kind.delivery)))
    await screen.findByText(t.deals.history)
    expect(api.calls.filter(({ method, path }) => method !== 'GET' && !path.startsWith('/auth') && !path.startsWith('/devices'))).toHaveLength(0)
  })

  it('promise something to a customer, and find it in their card', async () => {
    const carlos = store().addCustomer('Carlos')
    await work()
    await see(t.links.customers, 'Carlos', t.commitments.add)
    expect(await screen.findByText(t.about('Carlos'))).toBeOnTheScreen()
    await write(en.form.text, 'Send the samples')
    await press('Save memory')
    await waitFor(() => expect(sent('POST', '/memories')).toHaveLength(1))
    expect(sent('POST', '/memories')[0]).toMatchObject({ text: 'Send the samples', spaceId: shop.id, customerId: carlos, task: expect.anything() })
  })

  it('forget the customer if the memory goes to another place', async () => {
    store().addCustomer('Carlos')
    await work()
    await see(t.links.customers, 'Carlos', t.commitments.add)
    await write(en.form.text, 'Something mine')
    await user.press(within(await screen.findByLabelText(en.form.where.title)).getByRole('radio', { name: en.spaces.personal }))
    await press('Save memory')
    await waitFor(() => expect(sent('POST', '/memories')).toHaveLength(1))
    expect(sent('POST', '/memories')[0]).not.toHaveProperty('customerId')
    expect(sent('POST', '/memories')[0]).not.toHaveProperty('spaceId')
  })

  it('see what was sold, each currency on its own', async () => {
    store().report = {
      created: { request: 2, quoted: 1, agreed: 0, delivered: 3, lost: 1 },
      sold: [{ currency: 'BOB', total: '1250.00', count: 2 }, { currency: 'USD', total: '90.50', count: 1 }], toCollect: [],
      bySeller: [{ userId: userId(BEA), count: 3, sold: [{ currency: 'BOB', total: '1250.00', count: 2 }] }], byProduct: [],
    }
    await work()
    await press(t.links.report)
    expect(await screen.findByText('Bs 1,250.00 · 2 orders\n$us 90.50 · 1 order')).toBeOnTheScreen()
    expect(screen.getByText(BEA)).toBeOnTheScreen()
    await choose(t.report.last)
    await waitFor(() => expect(api.callsTo('GET', /\/report\?/).map(({ path }) => path.split('?')[1])).toEqual(['from=2026-12-01&to=2026-12-31', 'from=2026-11-01&to=2026-11-30']))
  })

  it('delete a customer only after asking', async () => {
    store().addCustomer('Carlos')
    await work()
    await see(t.links.customers, 'Carlos', t.customers.edit, t.customers.remove)
    expect(await screen.findByText(t.customers.removeMessage)).toBeOnTheScreen()
    expect(store().customers.size).toBe(1)
    await press(t.customers.remove)
    await screen.findByText(t.customers.none.title)
    expect(store().customers.size).toBe(0)
  })

  it('speak Spanish, with its amounts', async () => {
    locale.set(['es-BO'], { uses24hourClock: true, firstWeekday: 2 })
    store().order = read
    store().addCustomer('Carlos')
    await work('owner', es)
    await see(es.company.links.customers, 'Carlos')
    await write(es.company.talk.what, ORDER)
    await press(es.company.talk.add)
    expect(await screen.findByText('Total: Bs 1.250,00')).toBeOnTheScreen()
    await press(es.company.talk.makeOrder)
    await press(es.company.form.save)
    expect(await screen.findByText(es.company.deals.history)).toBeOnTheScreen()
  })
})

describe('the simulator', () => {
  const s = t.simulator
  const talk = async () => {
    api.flags.companySimulator = true
    store().addCustomer('Carlos', ANA)
    store().order = read
    await work()
    await see(new RegExp(t.links.customers), /^Carlos/, s.open)
    await screen.findByText(s.none)
  }

  it('is not offered while it is off', async () => {
    store().addCustomer('Carlos', ANA)
    await work()
    await see(new RegExp(t.links.customers), /^Carlos/)
    await screen.findByText(t.talk.title)
    expect(screen.queryByRole('button', { name: s.open })).toBeNull()
  })

  it('shows both sides: what is asked, the order, what is proposed and what the customer presses', async () => {
    await talk()
    expect(screen.getByText(s.test)).toBeOnTheScreen()
    await write(s.asCustomer, ORDER)
    await press(s.write)
    expect(await screen.findByText(ORDER)).toBeOnTheScreen()
    await choose(s.sides.company)
    expect(await screen.findByText(t.talk.order)).toBeOnTheScreen()
    await press(s.propose)
    expect(await screen.findByDisplayValue('Is it right?')).toBeOnTheScreen()
    // It is only a proposal: nothing is sent until the person does it.
    expect(sent('POST', /simulator\/replies$/)).toEqual([])
    await write(s.asCompany, ' Thanks')
    await press(s.answer)
    expect(await screen.findByText(new RegExp(s.delivery.sent))).toBeOnTheScreen()
    expect(sent('POST', /simulator\/replies$/)).toEqual([{ id: expect.any(String), text: 'Is it right? Thanks', buttons: ['Yes, it is right', 'I want to change it'] }])
    await choose(s.sides.customer)
    await press(s.read)
    expect(await screen.findByText(new RegExp(s.delivery.read))).toBeOnTheScreen()
    await press('Yes, it is right')
    await waitFor(() => expect(sent('POST', /simulator\/received$/)).toHaveLength(2))
    // A person still has to confirm the sale.
    expect(api.callsTo('POST', /\/deals/)).toEqual([])
    // Among what was really said, it is told apart.
    await press('Back')
    expect((await screen.findAllByText(new RegExp(s.mark))).length).toBe(3)
  })

  it('keeps a repeated message once, and does not answer a late one', async () => {
    await talk()
    await write(s.asCustomer, 'Hello')
    await choose(s.delays.day)
    await press(s.write)
    await screen.findByText('Hello')
    await press(s.repeat)
    expect(await screen.findByText(s.repeated)).toBeOnTheScreen()
    expect(screen.getAllByText('Hello')).toHaveLength(1)
    await choose(s.sides.company)
    expect(await screen.findByText(s.closed)).toBeOnTheScreen()
    expect(await button(s.answer)).toBeDisabled()
    await press(s.clear.open)
    await press(s.clear.confirm)
    expect(await screen.findByText(s.none)).toBeOnTheScreen()
  })
})
