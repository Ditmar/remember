import {
  type Company, companyPermissions, type CompanySettings, type ConfigurableRole, configurableRoles, type Customer, type CustomerMessage, type Deal, type DealEvent,
  type DealInput, dealStatuses, type DealStatus, type FollowUp, type Order, type Product, type Report, type Sum,
} from '@/domain/company'
import type { SendAsUser } from './memories'
import { list, nullable, number, oneOf, record, string } from './parse'

export interface CustomerContent {
  name: string
  phone: string | null
  email: string | null
  note: string | null
  responsibleId?: string | null
}
export interface WholeDeal {
  deal: Deal
  events: DealEvent[]
}

/** What the API knows of an organization. `space`: always its id. */
export class CompaniesApi {
  constructor(private readonly send: SendAsUser) {}

  get(space: string, signal?: AbortSignal): Promise<Company> {
    return this.send({ method: 'GET', path: at(space, 'company'), signal, parse: company })
  }

  change(space: string, changes: { settings?: Partial<CompanySettings>; permissions?: Partial<Company['permissions']> }): Promise<Company> {
    return this.send({ method: 'PATCH', path: at(space, 'company'), body: changes, parse: company })
  }

  saveDepartment(space: string, id: string, name: string): Promise<void> {
    return this.send({ method: 'PUT', path: at(space, 'departments', id), body: { name }, parse: () => undefined })
  }

  removeDepartment(space: string, id: string): Promise<void> {
    return this.send({ method: 'DELETE', path: at(space, 'departments', id), parse: () => undefined })
  }

  products(space: string, signal?: AbortSignal): Promise<Product[]> {
    return this.send({ method: 'GET', path: at(space, 'products'), signal, parse: (body) => list(record(body).items, product) })
  }

  /** `seen`: null for a new one, that can be sent again with the same id. The same below. */
  saveProduct(space: string, id: string, content: Omit<Product, 'id' | 'updatedAt'>, seen: string | null): Promise<Product> {
    return this.send({ method: 'PUT', path: at(space, 'products', id), body: { ...content, ...(seen && { updatedAt: seen }) }, parse: product })
  }

  customers(space: string, { query, cursor }: { query: string; cursor: string | null }, signal?: AbortSignal): Promise<{ items: Customer[]; next: string | null; total: number }> {
    const search = new URLSearchParams({ ...(query && { q: query }), ...(cursor && { cursor }) }).toString()
    return this.send({
      method: 'GET', path: `${at(space, 'customers')}${search && `?${search}`}`, signal,
      parse: (body) => {
        const page = record(body)
        return { items: list(page.items, customer), next: nullable(page.next, string), total: number(page.total) }
      },
    })
  }

  customer(space: string, id: string, signal?: AbortSignal): Promise<Customer> {
    return this.send({ method: 'GET', path: at(space, 'customers', id), signal, parse: customer })
  }

  saveCustomer(space: string, id: string, content: CustomerContent, seen: string | null): Promise<Customer> {
    return this.send({ method: 'PUT', path: at(space, 'customers', id), body: { ...content, ...(seen && { updatedAt: seen }) }, parse: customer })
  }

  removeCustomer(space: string, id: string): Promise<void> {
    return this.send({ method: 'DELETE', path: at(space, 'customers', id), parse: () => undefined })
  }

  /** The newest first. */
  messages(space: string, customerId: string, signal?: AbortSignal): Promise<CustomerMessage[]> {
    return this.send({ method: 'GET', path: at(space, 'customers', customerId, 'messages'), signal, parse: (body) => list(record(body).items, message) })
  }

  /** Writes down what was said. Nothing is sent to the customer. `order`: what they seem to ask for. */
  record(space: string, customerId: string, said: { id: string; fromCustomer: boolean; text: string }): Promise<{ message: CustomerMessage; order: Order | null }> {
    return this.send({
      method: 'POST', path: at(space, 'customers', customerId, 'messages'), body: said,
      parse: (body) => ({ message: message(record(body).message), order: nullable(record(body).order, order) }),
    })
  }

  orderIn(space: string, customerId: string, messageId: string, signal?: AbortSignal): Promise<Order | null> {
    return this.send({
      method: 'GET', path: at(space, 'customers', customerId, 'messages', messageId, 'order'), signal, parse: (body) => nullable(record(body).order, order),
    })
  }

  deals(space: string, { customerId, statuses = [] }: { customerId?: string; statuses?: readonly DealStatus[] }, signal?: AbortSignal): Promise<Deal[]> {
    const search = new URLSearchParams([...(customerId ? [['customerId', customerId]] : []), ...statuses.map((status) => ['status', status])]).toString()
    return this.send({ method: 'GET', path: `${at(space, 'deals')}${search && `?${search}`}`, signal, parse: (body) => list(record(body).items, deal) })
  }

  deal(space: string, id: string, signal?: AbortSignal): Promise<WholeDeal> {
    return this.send({ method: 'GET', path: at(space, 'deals', id), signal, parse: whole })
  }

  createDeal(space: string, id: string, input: DealInput & { customerId: string; messageId: string | null }): Promise<WholeDeal> {
    return this.send({ method: 'POST', path: at(space, 'deals', id), body: { ...input }, parse: whole })
  }

  editDeal(space: string, id: string, input: DealInput, seen: string): Promise<WholeDeal> {
    return this.send({ method: 'PATCH', path: at(space, 'deals', id), body: { ...input, updatedAt: seen }, parse: whole })
  }

  setStatus(space: string, { id, updatedAt }: Deal, to: DealStatus, proof: { note?: string; messageId?: string } = {}): Promise<WholeDeal> {
    return this.send({ method: 'POST', path: at(space, 'deals', id, 'status'), body: { to, ...proof, updatedAt }, parse: whole })
  }

  setPaid(space: string, { id, updatedAt }: Deal, paid: boolean): Promise<WholeDeal> {
    return this.send({ method: 'POST', path: at(space, 'deals', id, 'payment'), body: { paid, updatedAt }, parse: whole })
  }

  followUps(space: string, signal?: AbortSignal): Promise<FollowUp[]> {
    return this.send({ method: 'GET', path: at(space, 'follow-ups'), signal, parse: (body) => list(record(body).items, followUp).filter((one) => one !== null) })
  }

  /** Days of the company, both included. */
  report(space: string, from: string, to: string, signal?: AbortSignal): Promise<Report> {
    return this.send({ method: 'GET', path: `${at(space, 'report')}?${new URLSearchParams({ from, to })}`, signal, parse: report })
  }
}

const at = (space: string, ...parts: string[]) => `/spaces/${[space, ...parts].map(encodeURIComponent).join('/')}`
const text = (value: unknown) => nullable(value ?? null, string)
const status = oneOf(...dealStatuses)
/** Those that this version doesn't know are ignored. */
const permissions = (value: unknown) => list(value, string).flatMap((one) => companyPermissions.find((known) => known === one) ?? [])

function company(value: unknown): Company {
  const data = record(value)
  const settings = record(data.settings)
  const table = record(data.permissions)
  return {
    settings: {
      currency: string(settings.currency), timeZone: string(settings.timeZone), region: string(settings.region), fields: list(settings.fields, string),
      unansweredHours: number(settings.unansweredHours), quoteDays: number(settings.quoteDays), deliveryDays: number(settings.deliveryDays), silentDays: number(settings.silentDays),
    },
    permissions: Object.fromEntries(configurableRoles.map((role) => [role, permissions(table[role])])) as Record<ConfigurableRole, Company['can']>,
    can: permissions(data.can),
    departments: list(data.departments, (one) => ({ id: string(record(one).id), name: string(record(one).name) })),
  }
}

function product(value: unknown): Product {
  const { id, name, unitPrice, currency, archived, updatedAt } = record(value)
  return { id: string(id), name: string(name), unitPrice: text(unitPrice), currency: string(currency), archived: archived === true, updatedAt: string(updatedAt) }
}

function customer(value: unknown): Customer {
  const data = record(value)
  return {
    id: string(data.id), name: string(data.name), phone: text(data.phone), email: text(data.email), note: text(data.note),
    responsibleId: text(data.responsibleId), updatedAt: string(data.updatedAt), lastMessageAt: text(data.lastMessageAt),
  }
}

function message(value: unknown): CustomerMessage {
  const data = record(value)
  return { id: string(data.id), fromCustomer: data.fromCustomer === true, text: string(data.text), at: string(data.at), recordedBy: text(data.recordedBy), isSimulated: data.channel === 'simulator' }
}

function order(value: unknown): Order {
  const data = record(value)
  return {
    currency: string(data.currency), total: text(data.total), deliveryOn: text(data.deliveryOn),
    lines: list(data.lines, (one) => {
      const line = record(one)
      return { productId: text(line.productId), description: string(line.description), quantity: string(line.quantity), unitPrice: text(line.unitPrice), total: text(line.total) }
    }),
  }
}

function deal(value: unknown): Deal {
  const data = record(value)
  return {
    ...order(value), id: string(data.id), customerId: string(data.customerId), customerName: string(data.customerName),
    status: status(data.status), next: list(data.next, status), paymentOn: text(data.paymentOn), note: text(data.note),
    details: Object.fromEntries(Object.entries(record(data.details)).map(([name, what]) => [name, string(what)])),
    createdAt: string(data.createdAt), updatedAt: string(data.updatedAt), paidAt: text(data.paidAt),
  }
}

function whole(value: unknown): WholeDeal {
  const data = record(value)
  return {
    deal: deal(data.deal),
    events: list(data.events, (one) => {
      const event = record(one)
      return {
        id: string(event.id), kind: oneOf('created', 'status', 'edited', 'paid', 'unpaid')(event.kind), to: nullable(event.to, status),
        by: text(event.by), at: string(event.at), note: text(event.note), messageId: text(event.messageId),
      }
    }),
  }
}

const kinds = ['unanswered', 'delivery', 'payment', 'commitment', 'quote', 'silent'] as const satisfies FollowUp['kind'][]
/** Null for a kind that this version doesn't know. */
function followUp(value: unknown): FollowUp | null {
  const data = record(value)
  const kind = kinds.find((one) => one === data.kind)
  return kind
    ? {
        kind, customerId: string(data.customerId), customerName: string(data.customerName), dealId: text(data.dealId), memoryId: text(data.memoryId),
        at: string(data.at), late: data.late === true,
      }
    : null
}

const sum = (value: unknown): Sum => {
  const { currency, total, count } = record(value)
  return { currency: string(currency), total: string(total), count: number(count) }
}
function report(value: unknown): Report {
  const data = record(value)
  const created = record(data.created)
  return {
    created: Object.fromEntries(dealStatuses.map((one) => [one, number(created[one])])) as Report['created'],
    sold: list(data.sold, sum), toCollect: list(data.toCollect, sum),
    bySeller: list(data.bySeller, (one) => ({ userId: text(record(one).userId), count: number(record(one).count), sold: list(record(one).sold, sum) })),
    byProduct: list(data.byProduct, (one) => ({ description: string(record(one).description), count: number(record(one).count), sold: list(record(one).sold, sum) })),
  }
}
