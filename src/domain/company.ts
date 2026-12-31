import type { Role } from './space'

export const companyPermissions = ['see_all', 'sell', 'confirm', 'products', 'reports', 'delete'] as const
export type CompanyPermission = (typeof companyPermissions)[number]
/** Those whose permissions can be changed. */
export const configurableRoles = ['manager', 'supervisor', 'member', 'seller', 'viewer'] as const satisfies Role[]
export type ConfigurableRole = (typeof configurableRoles)[number]

export interface CompanySettings {
  /** Such as BOB. */
  currency: string
  timeZone: string
  region: string
  /** What this trade writes down of each order. */
  fields: string[]
  unansweredHours: number
  quoteDays: number
  deliveryDays: number
  silentDays: number
}
export const attentionSettings = ['unansweredHours', 'quoteDays', 'deliveryDays', 'silentDays'] as const satisfies (keyof CompanySettings)[]

export interface Company {
  settings: CompanySettings
  permissions: Record<ConfigurableRole, CompanyPermission[]>
  /** What this person can do. The API decides: here it only hides what would not work. */
  can: CompanyPermission[]
  departments: { id: string; name: string }[]
}

export interface Product {
  id: string
  name: string
  unitPrice: string | null
  currency: string
  archived: boolean
  updatedAt: string
}

export interface Customer {
  id: string
  name: string
  phone: string | null
  email: string | null
  note: string | null
  responsibleId: string | null
  updatedAt: string
  lastMessageAt: string | null
}

export interface CustomerMessage {
  id: string
  /** False: someone of the company said it. */
  fromCustomer: boolean
  text: string
  at: string
  recordedBy: string | null
  /** It was only to try: nobody said it. */
  isSimulated: boolean
}

/** One of a conversation that is only to try. */
export interface SimulatedMessage extends Omit<CustomerMessage, 'recordedBy' | 'isSimulated'> {
  /** How far one of the company got. */
  delivery: 'sent' | 'delivered' | 'read' | 'failed' | null
  /** What the customer can press. */
  buttons: string[]
}
export interface Simulation {
  /** The oldest first. */
  messages: SimulatedMessage[]
  /** Null if the customer never wrote. */
  openUntil: string | null
  limits: { text: number; textWithButtons: number }
}
export interface ProposedReply {
  text: string
  buttons: string[]
}

export const dealStatuses = ['request', 'quoted', 'agreed', 'delivered', 'lost'] as const
export type DealStatus = (typeof dealStatuses)[number]

export interface DealLine {
  productId: string | null
  description: string
  quantity: string
  unitPrice: string | null
}
export interface Order {
  lines: (DealLine & { total: string | null })[]
  currency: string
  /** Null while a price is missing. */
  total: string | null
  /** As 2027-01-08. */
  deliveryOn: string | null
}
export interface DealInput {
  lines: DealLine[]
  currency: string
  deliveryOn: string | null
  paymentOn: string | null
  note: string | null
  details: Record<string, string>
}
export interface Deal extends Order {
  id: string
  customerId: string
  customerName: string
  status: DealStatus
  next: DealStatus[]
  paymentOn: string | null
  note: string | null
  details: Record<string, string>
  createdAt: string
  updatedAt: string
  paidAt: string | null
}
export interface DealEvent {
  id: string
  kind: 'created' | 'status' | 'edited' | 'paid' | 'unpaid'
  to: DealStatus | null
  by: string | null
  at: string
  note: string | null
  messageId: string | null
}

export interface FollowUp {
  kind: 'unanswered' | 'delivery' | 'payment' | 'commitment' | 'quote' | 'silent'
  customerId: string
  customerName: string
  dealId: string | null
  memoryId: string | null
  at: string
  late: boolean
}

export interface Sum {
  currency: string
  total: string
  count: number
}
export interface Report {
  created: Record<DealStatus, number>
  sold: Sum[]
  toCollect: Sum[]
  bySeller: { userId: string | null; count: number; sold: Sum[] }[]
  byProduct: { description: string; count: number; sold: Sum[] }[]
}

/** What was agreed is not changed. */
export const isEditable = ({ status }: Pick<Deal, 'status'>): boolean => status === 'request' || status === 'quoted'

const signs: Record<string, string> = { BOB: 'Bs', USD: '$us', EUR: '€' }

/** "Bs 1.250,00" in Spanish, "Bs 1,250.00" in English. The amount is text all the way: no cent is lost. */
export function showMoney(amount: string, currency: string, decimal: string): string {
  // 35.5 is 35.50. Without cents they are not written.
  return `${signs[currency] ?? currency} ${showNumber(amount.replace(/(\.\d)$/, '$10'), decimal)}`
}
export function showNumber(amount: string, decimal: string): string {
  const [whole = '', cents] = amount.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, decimal === ',' ? '.' : ',')
  return cents ? `${grouped}${decimal}${cents}` : grouped
}

/** "1.250,50", "1,250.50" and "1250.5" as the API wants them. Null if it is no amount. "1,250" depends on the language. */
export function readAmount(written: string, decimals: number, decimal: string): string | null {
  const text = written.trim()
  const last = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','))
  const separator = text.charAt(last)
  const start = text.slice(0, Math.max(last, 0))
  const isThousands = /^[1-9]\d{0,2}([.,]\d{3})+$/.test(text) && (separator !== decimal || start.includes(separator))
  const whole = last < 0 || isThousands ? text : start
  if (!/^(\d+|\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+)$/.test(whole)) return null
  const amount = whole.replace(/[.,]/g, '') + (whole === text ? '' : `.${text.slice(last + 1)}`)
  return new RegExp(`^\\d{1,9}(\\.\\d{1,${decimals}})?$`).test(amount) ? amount : null
}
/** As it is written in a field. */
export const writeAmount = (amount: string | null, decimal: string): string => amount?.replace('.', decimal) ?? ''

/** Days are the ones of the company, as 2027-01-08: they have no time, so they never change with the zone. */
export const dateOfDay = (day: string): Date => {
  const [year = 0, month = 1, date = 1] = day.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, date)
}
export const dayOfDate = (date: Date): string =>
  [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
/** Whether the API gives a day, and not since when something waits. */
export const isDay = (at: string): boolean => at.endsWith('T00:00:00.000Z')
