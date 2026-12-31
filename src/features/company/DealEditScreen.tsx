import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import type { WholeDeal } from '@/api/companies'
import { Button, ChoiceChips, DatePicker, Notice, SettingRow, Text, TextArea, TextField } from '@/design-system'
import { type CompanySettings, dateOfDay, dayOfDate, type Deal, type DealInput, type DealLine, type Order, type Product, readAmount, writeAmount } from '@/domain/company'
import { Loaded } from '@/ui/Loaded'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useNow } from '@/ui/useNow'
import { useAction } from '../spaces/useAction'
import { Card, CompanyScreen, Muted } from './CompanyScreen'
import { refreshCompany, useCompany, useCompanySpace, useCustomer, useDeal, useOrderIn, useProducts } from './queries'
import { useNew } from './useNew'

/** With `id`, that one. Otherwise a new one of `customer`, with what is read in `message`. */
export function DealEditScreen({ id, customer: customerId, message }: { id?: string; customer?: string; message?: string }) {
  const router = useRouter()
  const { company: t } = useTexts()
  const company = useCompany()
  const products = useProducts()
  const deal = useDeal(id)
  const customer = useCustomer(id ? deal.data?.deal.customerId : customerId)
  const order = useOrderIn(customerId, message)
  const all = [company, products, customer, ...(id ? [deal] : []), ...(message ? [order] : [])]
  const missing = { icon: 'document', title: t.missing, message: t.missingHelp, label: t.links.deals, onPress: () => router.dismissTo('/company/deals') } as const
  const query = {
    data: company.data && products.data && customer.data && (!id || deal.data) && (!message || order.data !== undefined)
      ? { settings: company.data.settings, products: products.data, customer: customer.data }
      : undefined,
    error: all.find(({ error }) => error)?.error ?? null,
    isFetching: all.some(({ isFetching }) => isFetching),
    refetch: () => all.forEach((one) => void one.refetch()),
  }
  return (
    <CompanyScreen title={id ? t.form.edit : t.form.new} parent={customerId ? { pathname: '/company/customer/[id]', params: { id: customerId } } : '/company/deals'}>
      {customer.data && <Text variant="bodyStrong">{customer.data.name}</Text>}
      {message !== undefined && order.data !== undefined && <Notice tone="info" icon="note" title={order.data ? t.form.fromMessage : t.talk.noOrder} />}
      <Loaded query={query} failed={t.failed} missing={missing}>
        {(ready) => (
          <Form settings={ready.settings} products={ready.products} customerId={ready.customer.id} messageId={message ?? null} read={order.data ?? null} loaded={deal.data?.deal} />
        )}
      </Loaded>
    </CompanyScreen>
  )
}

interface WrittenLine {
  key: string
  productId: string | null
  description: string
  quantity: string
  price: string
}
interface FormProps {
  settings: CompanySettings
  products: Product[]
  customerId: string
  messageId: string | null
  read: Order | null
  loaded: Deal | undefined
}

function Form({ settings, products, customerId, messageId, read, loaded }: FormProps) {
  const router = useRouter()
  const client = useQueryClient()
  const { companies } = useServices()
  const { show } = useSnackbar()
  const { id: space } = useCompanySpace()
  const { company } = useTexts()
  const t = company.form
  const { run, working, problem } = useAction()
  /** As it was when this was opened. */
  const [current] = useState(loaded)
  const start = current ?? read
  const write = (line?: DealLine): WrittenLine => ({
    key: Crypto.randomUUID(), productId: line?.productId ?? null, description: line?.description ?? '',
    quantity: writeAmount(line?.quantity ?? null, company.decimal), price: writeAmount(line?.unitPrice ?? null, company.decimal),
  })
  const [lines, setLines] = useState(() => (start?.lines.length ? start.lines.map((line) => write(line)) : [write()]))
  const [currency, setCurrency] = useState(start?.currency ?? settings.currency)
  const [deliveryOn, setDeliveryOn] = useState(start?.deliveryOn ?? null)
  const [paymentOn, setPaymentOn] = useState(current?.paymentOn ?? null)
  const [note, setNote] = useState(current?.note ?? '')
  const [details, setDetails] = useState<Record<string, string>>(current?.details ?? {})
  const [checked, setChecked] = useState(false)
  const create = useNew<DealInput, WholeDeal>(
    (id, input) => companies.createDeal(space, id, { ...input, customerId, messageId }),
    (id, input, { deal }) => companies.editDeal(space, id, input, deal.updatedAt),
  )

  const amounts = (line: WrittenLine) => ({
    quantity: readAmount(line.quantity, 3, company.decimal),
    unitPrice: line.price.trim() ? readAmount(line.price, 4, company.decimal) : null,
  })
  const problemsOf = (line: WrittenLine) => {
    const { quantity, unitPrice } = amounts(line)
    return {
      ...(!line.description.trim() && { description: t.noWhat }),
      ...((!quantity || Number(quantity) === 0) && { quantity: t.wrongQuantity }),
      ...(line.price.trim() && unitPrice === null && { price: t.wrongPrice }),
    }
  }
  const wrongCurrency = !/^[A-Za-z]{3}$/.test(currency.trim())

  const save = () => {
    setChecked(true)
    if (wrongCurrency || lines.some((line) => Object.keys(problemsOf(line)).length > 0)) return
    const input: DealInput = {
      lines: lines.map((line) => ({ productId: line.productId, description: line.description.trim(), quantity: amounts(line).quantity ?? '', unitPrice: amounts(line).unitPrice })),
      currency: currency.trim().toUpperCase(), deliveryOn, paymentOn, note: note.trim() || null,
      // Only what the trade writes down now.
      details: Object.fromEntries(settings.fields.flatMap((name) => (details[name]?.trim() ? [[name, details[name].trim()]] : []))),
    }
    void run(
      async () => {
        const { deal } = current ? await companies.editDeal(space, current.id, input, current.updatedAt) : await create(input)
        await refreshCompany(client)
        show({ tone: 'success', message: company.saved }, { onNextScreen: true })
        if (current) router.back()
        else router.replace({ pathname: '/company/deal/[id]', params: { id: deal.id } })
      },
      { conflict: company.changed },
    )
  }
  const change = (key: string, changes: Partial<WrittenLine>) => setLines((all) => all.map((line) => (line.key === key ? { ...line, ...changes } : line)))
  return (
    <>
      {lines.map((line, index) => (
        <Line
          key={line.key}
          number={index + 1}
          line={line}
          problems={checked ? problemsOf(line) : {}}
          products={products}
          currency={currency.trim().toUpperCase()}
          disabled={working}
          onChange={(changes) => change(line.key, changes)}
          {...(lines.length > 1 && { onRemove: () => setLines((all) => all.filter(({ key }) => key !== line.key)) })}
        />
      ))}
      <Button variant="text" icon="plus" label={t.addLine} onPress={() => setLines((all) => [...all, write()])} disabled={working} />
      <TextField label={t.currency} value={currency} onChangeText={setCurrency} {...(checked && wrongCurrency && { error: t.wrongCurrency })} maxLength={3} autoCapitalize="characters" autoCorrect={false} disabled={working} />
      <Day add={t.delivery} label={t.deliveryDay} value={deliveryOn} onChange={setDeliveryOn} disabled={working} />
      <Day add={t.payment} label={t.paymentDay} value={paymentOn} onChange={setPaymentOn} disabled={working} />
      {settings.fields.map((name) => (
        <TextField key={name} label={name} value={details[name] ?? ''} onChangeText={(value) => setDetails((all) => ({ ...all, [name]: value }))} maxLength={200} disabled={working} />
      ))}
      <TextArea label={t.note} value={note} onChangeText={setNote} maxLength={2000} minHeight={72} disabled={working} />
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
      <Button label={current ? company.save : t.save} onPress={save} loading={working} />
    </>
  )
}

interface LineProps {
  number: number
  line: WrittenLine
  problems: { description?: string; quantity?: string; price?: string }
  products: Product[]
  currency: string
  disabled: boolean
  onChange: (changes: Partial<WrittenLine>) => void
  onRemove?: () => void
}

/** How many products are offered at once. */
const OFFERED = 6

function Line({ number, line, problems, products, currency, disabled, onChange, onRemove }: LineProps) {
  const { form: t, decimal } = useTexts().company
  const written = line.description.trim().toLowerCase()
  const offered = line.productId ? [] : products.filter(({ archived, name }) => !archived && name.toLowerCase().includes(written)).slice(0, OFFERED)
  const choose = (id: string) => {
    const product = products.find((one) => one.id === id)
    if (!product) return
    // A price in another currency is not this one.
    const price = product.unitPrice !== null && product.currency === currency ? { price: writeAmount(product.unitPrice, decimal) } : {}
    onChange({ productId: id, description: product.name, ...price })
  }
  return (
    <Card>
      <Text variant="label" heading={3}>
        {t.line(number)}
      </Text>
      <TextField
        label={t.what}
        value={line.description}
        onChangeText={(description) => onChange({ description, productId: null })}
        {...(problems.description && { error: problems.description })}
        maxLength={120}
        disabled={disabled}
      />
      {offered.length > 0 && (
        <ChoiceChips label={t.choose} options={offered.map(({ id, name }) => ({ value: id, label: name }))} value={null} onChange={choose} disabled={disabled} />
      )}
      <TextField label={t.quantity} value={line.quantity} onChangeText={(quantity) => onChange({ quantity })} {...(problems.quantity && { error: problems.quantity })} inputMode="decimal" maxLength={16} disabled={disabled} />
      <TextField label={t.price} value={line.price} onChangeText={(price) => onChange({ price })} {...(problems.price && { error: problems.price })} inputMode="decimal" maxLength={18} disabled={disabled} />
      {onRemove && <Button variant="dangerText" label={t.removeLine(number)} onPress={onRemove} disabled={disabled} />}
    </Card>
  )
}

function Day({ add, label, value, onChange, disabled }: { add: string; label: string; value: string | null; onChange: (day: string | null) => void; disabled: boolean }) {
  const now = useNow()
  const { company, dates } = useTexts()
  const [choosing, setChoosing] = useState(false)
  return (
    <>
      {value ? (
        <>
          <Muted>{label}</Muted>
          <SettingRow icon="calendar" title={dates.formatLongDay(dateOfDay(value))} helper={company.form.change} onPress={() => setChoosing(true)} disabled={disabled} />
          <Button variant="text" label={company.form.removeDay(label)} onPress={() => onChange(null)} disabled={disabled} />
        </>
      ) : (
        <Button variant="secondary" icon="calendar" label={add} onPress={() => setChoosing(true)} disabled={disabled} />
      )}
      <DatePicker
        visible={choosing}
        title={label}
        value={value ? dateOfDay(value) : null}
        min={now}
        onConfirm={(day) => {
          setChoosing(false)
          onChange(dayOfDate(day))
        }}
        onCancel={() => setChoosing(false)}
      />
    </>
  )
}
