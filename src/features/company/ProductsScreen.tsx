import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, EmptyState, Notice, SettingRow, Text, TextField } from '@/design-system'
import { type Product, readAmount, writeAmount } from '@/domain/company'
import { Loaded } from '@/ui/Loaded'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useAction } from '../spaces/useAction'
import { Card, CompanyScreen, Muted, Title } from './CompanyScreen'
import { refreshCompany, useCompany, useCompanySpace, useProducts } from './queries'
import { useCompanyTexts } from './useCompanyTexts'
import { useNew } from './useNew'

const NEW = 'new'

export function ProductsScreen() {
  const { company } = useTexts()
  const t = company.products
  const { money } = useCompanyTexts()
  const query = useProducts()
  const settings = useCompany().data
  const canChange = settings?.can.includes('products')
  /** The one that is being changed. */
  const [open, setOpen] = useState<string | null>(null)
  const about = ({ unitPrice, currency, archived }: Product) => [unitPrice === null ? t.noPrice : money(unitPrice, currency), archived && t.archived].filter(Boolean).join(' · ')
  return (
    <CompanyScreen title={company.links.products} footer={canChange && open !== NEW && <Button icon="plus" label={t.add} onPress={() => setOpen(NEW)} />}>
      {open === NEW && settings && <Form currency={settings.settings.currency} onDone={() => setOpen(null)} />}
      <Loaded query={query} failed={company.failed}>
        {(items) => (
          <>
            {items.length === 0 && open !== NEW && <EmptyState icon="item" title={t.none.title} message={t.none.message} />}
            {items.map((product) =>
              !canChange ? (
                <Card key={product.id}>
                  <Text variant="label">{product.name}</Text>
                  <Muted>{about(product)}</Muted>
                </Card>
              ) : open === product.id ? (
                <Form key={product.id} loaded={product} currency={product.currency} onDone={() => setOpen(null)} />
              ) : (
                <SettingRow key={product.id} icon="item" title={product.name} helper={about(product)} onPress={() => setOpen(product.id)} />
              ),
            )}
          </>
        )}
      </Loaded>
    </CompanyScreen>
  )
}

type Content = Pick<Product, 'name' | 'unitPrice' | 'currency' | 'archived'>

function Form({ loaded, currency: usual, onDone }: { loaded?: Product; currency: string; onDone: () => void }) {
  const client = useQueryClient()
  const { companies } = useServices()
  const { show } = useSnackbar()
  const { id: space } = useCompanySpace()
  const { company } = useTexts()
  const t = company.products
  const { run, working, problem } = useAction()
  const [current] = useState(loaded)
  const [name, setName] = useState(current?.name ?? '')
  const [price, setPrice] = useState(writeAmount(current?.unitPrice ?? null, company.decimal))
  const [currency, setCurrency] = useState(usual)
  const [archived, setArchived] = useState(current?.archived ?? false)
  const [checked, setChecked] = useState(false)
  const create = useNew<Content, Product>(
    (id, content) => companies.saveProduct(space, id, content, null),
    (id, content, saved) => companies.saveProduct(space, id, content, saved.updatedAt),
  )
  const unitPrice = price.trim() ? readAmount(price, 4, company.decimal) : null
  const wrong = { name: !name.trim(), price: price.trim() !== '' && unitPrice === null, currency: !/^[A-Za-z]{3}$/.test(currency.trim()) }
  const save = () => {
    setChecked(true)
    if (wrong.name || wrong.price || wrong.currency) return
    const content = { name: name.trim(), unitPrice, currency: currency.trim().toUpperCase(), archived }
    void run(
      async () => {
        await (current ? companies.saveProduct(space, current.id, content, current.updatedAt) : create(content))
        await refreshCompany(client)
        show({ tone: 'success', message: company.saved })
        onDone()
      },
      { conflict: company.changed },
    )
  }
  return (
    <Card>
      <Title>{current ? t.edit : t.add}</Title>
      <TextField label={t.name} value={name} onChangeText={setName} {...(checked && wrong.name && { error: company.customers.noName })} maxLength={120} disabled={working} />
      <TextField label={t.price} value={price} onChangeText={setPrice} {...(checked && wrong.price && { error: company.form.wrongPrice })} inputMode="decimal" maxLength={18} disabled={working} />
      <TextField label={company.form.currency} value={currency} onChangeText={setCurrency} {...(checked && wrong.currency && { error: company.form.wrongCurrency })} maxLength={3} autoCapitalize="characters" autoCorrect={false} disabled={working} />
      {current && <SettingRow title={t.archived} helper={t.archivedHint} value={archived} onValueChange={setArchived} disabled={working} />}
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
      <Button label={company.save} onPress={save} loading={working} />
      <Button variant="text" label={company.back} onPress={onDone} disabled={working} />
    </Card>
  )
}
