import { type CompanyPermission, companyPermissions, type Deal, type DealEvent, type DealLine, type DealStatus, type Order } from '@/domain/company'
import type { Role } from '@/domain/space'

interface Who {
  space: string
  email: string
  role: Role
}
interface Answer {
  status: number
  body?: unknown
}
type Body = Record<string, any>

const error = (status: number, code: string, message: string, fields?: Record<string, string>): Answer => ({ status, body: { error: { code, message, ...(fields && { fields }) } } })
const ok = (value: unknown): Answer => ({ status: 200, body: value })
const missing = error(404, 'not_found', "We couldn't find that.")
const changed = error(409, 'conflict', 'It changed on another device. Open it again.')

const next: Record<DealStatus, DealStatus[]> = {
  request: ['quoted', 'agreed', 'lost'], quoted: ['request', 'agreed', 'lost'], agreed: ['delivered', 'quoted', 'lost'], delivered: ['agreed'], lost: ['request'],
}

/** What the API keeps of the companies, with the rules that the app depends on. The money and the dates of the real one are tried against the real one. */
export class FakeCompanies {
  readonly settings: Body = { currency: 'BOB', timeZone: 'America/La_Paz', region: 'BO', fields: [], unansweredHours: 24, quoteDays: 3, deliveryDays: 2, silentDays: 30 }
  readonly permissions: Record<string, CompanyPermission[]> = {
    manager: [...companyPermissions], supervisor: ['see_all', 'sell', 'confirm', 'reports'], member: ['see_all', 'sell'], seller: ['sell', 'confirm'], viewer: ['see_all'],
  }
  departments: { id: string; name: string }[] = []
  readonly products = new Map<string, Body>()
  readonly customers = new Map<string, Body>()
  readonly messages = new Map<string, Body & { customerId: string }>()
  readonly deals = new Map<string, Deal & { events: DealEvent[] }>()
  followUps: unknown[] = []
  report: unknown = null
  /** What is read in any message of a customer. */
  order: Order | null = null
  proposal = { text: 'Is it right?', buttons: ['Yes, it is right', 'I want to change it'] }
  private count = 0
  private clock = Date.parse('2026-12-28T12:00:00.000Z')

  addCustomer(name: string, responsible: string | null = null, more: Body = {}): string {
    const id = this.id()
    this.customers.set(id, { id, name, phone: null, email: null, note: null, responsibleId: responsible && `user-${responsible}`, createdAt: this.now(), updatedAt: this.now(), lastMessageAt: null, ...more })
    return id
  }
  addMessage(customerId: string, text: string, fromCustomer = true): string {
    const id = this.id()
    this.messages.set(id, { id, customerId, fromCustomer, text, at: this.now(), channel: 'manual', recordedBy: null })
    return id
  }
  /** The conversations that are only to try, with the window of 24 hours. */
  private simulate(customerId: string, method: string, what: string | undefined, body: Body): Answer {
    const said = [...this.messages.values()].filter((one) => one.customerId === customerId && one.channel === 'simulator').sort((a, b) => String(a.at).localeCompare(String(b.at)))
    const last = said.findLast(({ fromCustomer }) => fromCustomer)
    const openUntil = last ? new Date(Date.parse(String(last.at)) + 24 * 3_600_000).toISOString() : null
    const keep = (more: Body) => {
      const message = { customerId, channel: 'simulator', recordedBy: null, delivery: null, buttons: [], at: new Date().toISOString(), ...body, ...more } as Body & { customerId: string }
      this.messages.set(body.id, message)
      return message
    }
    if (method === 'DELETE') {
      for (const { id } of said) this.messages.delete(String(id))
      return { status: 204 }
    }
    if (what === 'received') {
      const known = this.messages.get(body.id)
      return ok({ message: known ?? keep({ fromCustomer: true }), isRepeated: known !== undefined, order: this.order })
    }
    if (what === 'replies') {
      return !openUntil || Date.parse(openUntil) <= Date.now() ? error(410, 'expired', 'More than 24 hours have passed.') : ok(keep({ fromCustomer: false, delivery: 'sent' }))
    }
    if (what === 'deliveries') return ok(Object.assign(this.messages.get(body.messageId)!, { delivery: body.delivery }))
    if (what === 'proposal') return ok({ ...this.proposal, madeBy: 'rules' })
    return ok({ items: said, openUntil, limits: { windowHours: 24, text: 4096, textWithButtons: 1024, buttons: 3, buttonText: 20 } })
  }
  addProduct(name: string, unitPrice: string | null, more: Body = {}): string {
    const id = this.id()
    this.products.set(id, { id, name, unitPrice, currency: 'BOB', archived: false, updatedAt: this.now(), ...more })
    return id
  }
  addDeal(customerId: string, status: DealStatus, line: DealLine, more: Partial<Deal> = {}): string {
    const id = this.id()
    this.keep(id, { customerId, lines: [line], currency: 'BOB', deliveryOn: null, paymentOn: null, note: null, details: {} }, status, { kind: 'created', to: 'request' }, more)
    return id
  }

  /** Null for what is not of a company. */
  answer({ space: _, email, role }: Who, method: string, path: string, body: Body): Answer | null {
    const [pathname = '', search] = path.split('?')
    const [, , , part = '', id = '', inner, innerId] = pathname.split('/')
    const query = new URLSearchParams(search)
    const can = role === 'owner' || role === 'admin' ? companyPermissions : (this.permissions[role] ?? [])
    const sees = (customerId: string) => can.includes('see_all') || this.customers.get(customerId)?.responsibleId === `user-${email}`
    const need = (permission: CompanyPermission) => (can.includes(permission) ? null : error(403, 'forbidden', "You can't do that in this company."))
    const by = `user-${email}`

    switch (part) {
      case 'company': {
        if (method === 'PATCH') {
          if (role !== 'owner' && role !== 'admin') return error(403, 'forbidden', 'You cannot.')
          Object.assign(this.settings, body.settings)
          Object.assign(this.permissions, body.permissions)
        }
        return ok({ settings: this.settings, permissions: this.permissions, can, departments: this.departments })
      }
      case 'departments': {
        this.departments = this.departments.filter((one) => one.id !== id)
        if (method === 'PUT') this.departments.push({ id, name: body.name })
        return { status: 204 }
      }
      case 'products': {
        if (method === 'GET') return ok({ items: [...this.products.values()] })
        return need('products') ?? this.put(this.products, id, body)
      }
      case 'customers': {
        const customer = this.customers.get(id)
        if (!id) {
          const wanted = query.get('q')?.toLowerCase() ?? ''
          const items = [...this.customers.values()].filter((one) => sees(one.id) && one.name.toLowerCase().includes(wanted))
          return ok({ items, next: null, total: items.length })
        }
        if (method === 'PUT') {
          if (body.updatedAt && (!customer || !sees(id))) return missing
          if (body.phone && [...this.customers.values()].some((one) => one.id !== id && one.phone === body.phone)) return error(409, 'conflict', 'Another customer has that phone.', { phone: 'Another customer has it.' })
          return need('sell') ?? this.put(this.customers, id, { createdAt: this.now(), lastMessageAt: null, responsibleId: customer?.responsibleId ?? by, ...body })
        }
        if (!customer || !sees(id)) return missing
        if (inner === 'simulator') return this.simulate(id, method, innerId, body)
        if (method === 'DELETE') {
          const refused = need('delete')
          if (!refused) this.customers.delete(id)
          return refused ?? { status: 204 }
        }
        if (inner !== 'messages') return ok(customer)
        if (innerId) return ok({ order: this.messages.get(innerId)?.fromCustomer ? this.order : null })
        if (method === 'GET') return ok({ items: [...this.messages.values()].filter((one) => one.customerId === id).reverse() })
        const refused = need('sell')
        if (refused) return refused
        const said = this.messages.get(body.id) ?? { ...body, customerId: id, at: this.now(), channel: 'manual', recordedBy: by }
        this.messages.set(body.id, said)
        customer.lastMessageAt = said.at
        return ok({ message: said, order: said.fromCustomer ? this.order : null })
      }
      case 'deals': {
        if (!id) {
          const statuses = query.getAll('status')
          const wanted = query.get('customerId')
          return ok({ items: [...this.deals.values()].filter((one) => sees(one.customerId) && (!statuses.length || statuses.includes(one.status)) && (!wanted || one.customerId === wanted)).reverse() })
        }
        const deal = this.deals.get(id)
        const show = () => {
          const { events, ...one } = this.deals.get(id)!
          return ok({ deal: one, events })
        }
        if (method === 'POST' && !inner) {
          const refused = need('sell')
          if (refused) return refused
          if (!deal) {
            const { messageId, ...input } = body
            this.keep(id, input, 'request', { kind: 'created', to: 'request', by, messageId })
          }
          return show()
        }
        if (!deal || !sees(deal.customerId)) return missing
        if (method === 'GET') return show()
        if (body.updatedAt !== deal.updatedAt) return changed
        if (method === 'PATCH') {
          const { updatedAt: __, ...input } = body
          this.keep(id, { ...deal, ...input }, deal.status, { kind: 'edited', by }, { paidAt: deal.paidAt })
          return need('sell') ?? show()
        }
        if (inner === 'payment') {
          this.keep(id, deal, deal.status, { kind: body.paid ? 'paid' : 'unpaid', by }, { paidAt: body.paid ? this.now() : null })
          return show()
        }
        const to = body.to as DealStatus
        if (!deal.next.includes(to)) return error(409, 'conflict', "It can't go there from where it is.")
        if (to === 'agreed' && deal.status !== 'delivered' && !body.note && !body.messageId) return error(400, 'invalid_input', 'Say how the customer confirmed it.')
        this.keep(id, deal, to, { kind: 'status', to, by, note: body.note ?? null, messageId: body.messageId ?? null }, { paidAt: deal.paidAt })
        return show()
      }
      case 'follow-ups':
        return ok({ items: this.followUps })
      case 'report':
        return need('reports') ?? ok(this.report)
      default:
        return null
    }
  }

  private put(all: Map<string, Body>, id: string, { updatedAt, ...content }: Body): Answer {
    const current = all.get(id)
    if (updatedAt && current?.updatedAt !== updatedAt) return changed
    if (updatedAt || !current) all.set(id, { ...current, ...content, id, updatedAt: this.now() })
    return { status: 200, body: all.get(id) }
  }

  private keep(id: string, { events: _, ...input }: Body, status: DealStatus, event: Partial<DealEvent>, more: Partial<Deal> = {}): void {
    const at = this.now()
    const lines = (input.lines as DealLine[]).map((line) => ({ ...line, total: line.unitPrice === null ? null : (Number(line.quantity) * Number(line.unitPrice)).toFixed(2) }))
    const total = lines.every((line) => line.total !== null) ? lines.reduce((sum, line) => sum + Number(line.total), 0).toFixed(2) : null
    const before = this.deals.get(id)
    this.deals.set(id, {
      ...(input as Deal), id, lines, total, status, next: next[status], customerName: this.customers.get(input.customerId)?.name, createdAt: before?.createdAt ?? at, updatedAt: at, paidAt: null, ...more,
      events: [...(before?.events ?? []), { id: `event-${++this.count}`, kind: 'edited', to: null, by: null, at, note: null, messageId: null, ...event }],
    })
  }

  private id(): string {
    return `00000000-0000-4000-a000-${String(++this.count).padStart(12, '0')}`
  }
  private now(): string {
    this.clock += 1000
    return new Date(this.clock).toISOString()
  }
}
