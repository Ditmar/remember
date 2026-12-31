import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Button, ChoiceChips, Notice, SettingRow, Text, TextArea } from '@/design-system'
import type { Customer, CustomerMessage, Order } from '@/domain/company'
import { Loaded } from '@/ui/Loaded'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { TaskCard } from '../memories/TaskCard'
import { useCurrentSpace } from '../spaces/queries'
import { useAction } from '../spaces/useAction'
import { canWrite } from '@/domain/space'
import { Card, CompanyScreen, Muted, Title } from './CompanyScreen'
import { DealRow } from './DealRow'
import { OrderLines } from './OrderLines'
import { refreshCompany, useCommitments, useCompany, useCompanySpace, useCustomer, useDeals, useMessages } from './queries'
import { useCompanyTexts } from './useCompanyTexts'

/** One customer: who they are, their orders, what was promised to them and what was said. */
export function CustomerScreen({ id }: { id: string }) {
  const router = useRouter()
  const { company: t } = useTexts()
  const query = useCustomer(id)
  const canSell = useCompany().data?.can.includes('sell') ?? false
  const tries = useFlag('companySimulator')
  return (
    <CompanyScreen title={query.data?.name ?? t.links.customers} parent="/company/customers">
      <Loaded
        query={query}
        failed={t.failed}
        missing={{ icon: 'person', title: t.missing, message: t.missingHelp, label: t.links.customers, onPress: () => router.dismissTo('/company/customers') }}
      >
        {(customer) => (
          <>
            <Details customer={customer} canSell={canSell} />
            <Orders customerId={id} canSell={canSell} />
            <Commitments customerId={id} />
            <Title>{t.talk.title}</Title>
            {tries && <SettingRow icon="chat" title={t.simulator.open} helper={t.simulator.testHelp} onPress={() => router.push({ pathname: '/company/customer/[id]/simulator', params: { id } })} />}
            {canSell && <Record customerId={id} />}
            <Messages customerId={id} canSell={canSell} />
          </>
        )}
      </Loaded>
    </CompanyScreen>
  )
}

function Details({ customer: { id, phone, email, note, responsibleId }, canSell }: { customer: Customer; canSell: boolean }) {
  const router = useRouter()
  const { customers: t } = useTexts().company
  const { person } = useCompanyTexts()
  return (
    <Card>
      {phone && <Text selectable>{phone}</Text>}
      {email && <Text selectable>{email}</Text>}
      {note && <Text variant="small">{note}</Text>}
      <Muted>{`${t.responsible}: ${responsibleId ? person(responsibleId) : t.nobody}`}</Muted>
      {canSell && <Button variant="secondary" icon="edit" label={t.edit} onPress={() => router.push({ pathname: '/company/customer/[id]/edit', params: { id } })} />}
    </Card>
  )
}

function Orders({ customerId, canSell }: { customerId: string; canSell: boolean }) {
  const router = useRouter()
  const { deals: t, failed } = useTexts().company
  const query = useDeals({ customerId })
  return (
    <>
      <Title>{t.title}</Title>
      <Loaded query={query} failed={failed}>
        {(items) => (items.length === 0 ? <Muted>{t.none.title}</Muted> : items.map((deal) => <DealRow key={deal.id} deal={deal} inCustomer />))}
      </Loaded>
      {canSell && <Button variant="text" icon="plus" label={t.add} onPress={() => router.push({ pathname: '/company/deal/new', params: { customer: customerId } })} />}
    </>
  )
}

/** They are memories: they have their date and their reminder, and only those who can see them do. */
function Commitments({ customerId }: { customerId: string }) {
  const router = useRouter()
  const now = useNow()
  const { commitments: t, failed } = useTexts().company
  const { space } = useCurrentSpace()
  const query = useCommitments(customerId)
  return (
    <>
      <Title>{t.title}</Title>
      <Loaded query={query} failed={failed}>
        {(items) => {
          const pending = items.filter(({ task }) => task && !task.completedAt)
          return pending.length === 0 ? <Muted>{t.none}</Muted> : pending.map((memory) => <TaskCard key={memory.id} memory={memory} now={now} />)
        }}
      </Loaded>
      {space && canWrite(space) && (
        <Button variant="text" icon="plus" label={t.add} onPress={() => router.push({ pathname: '/memory/new', params: { customer: customerId } })} />
      )}
    </>
  )
}

/** Writes down what was said by another way. */
function Record({ customerId }: { customerId: string }) {
  const router = useRouter()
  const client = useQueryClient()
  const { companies } = useServices()
  const { id: space } = useCompanySpace()
  const { talk: t, cantDo } = useTexts().company
  const { run, working, problem } = useAction()
  const [who, setWho] = useState<'customer' | 'us'>('customer')
  const [text, setText] = useState('')
  const [empty, setEmpty] = useState(false)
  const [found, setFound] = useState<{ messageId: string; order: Order } | null>(null)
  /** The same one if it is tried again as it was, so that there are never two. */
  const sent = useRef<{ id: string; content: string } | null>(null)
  const add = () => {
    const said = { fromCustomer: who === 'customer', text: text.trim() }
    if (!said.text) return setEmpty(true)
    void run(async () => {
      const content = JSON.stringify(said)
      if (sent.current?.content !== content) sent.current = { id: Crypto.randomUUID(), content }
      const { message, order } = await companies.record(space, customerId, { id: sent.current.id, ...said })
      sent.current = null
      setText('')
      setFound(order && { messageId: message.id, order })
      await refreshCompany(client)
    })
  }
  return (
    <Card>
      <Muted>{t.hint}</Muted>
      <ChoiceChips
        label={t.who}
        options={[{ value: 'customer', label: t.customer }, { value: 'us', label: t.us }]}
        value={who}
        onChange={setWho}
        disabled={working}
      />
      <TextArea
        label={t.what}
        value={text}
        onChangeText={(value) => {
          setText(value)
          setEmpty(false)
        }}
        {...(empty && { error: t.noText })}
        maxLength={4000}
        minHeight={72}
        disabled={working}
      />
      {problem !== undefined && <Notice tone="error" title={cantDo} message={problem} />}
      <Button variant="secondary" label={t.add} onPress={add} loading={working} />
      {found && (
        <>
          <Notice tone="success" title={t.order} />
          <OrderLines order={found.order} />
          <Button
            label={t.makeOrder}
            onPress={() => {
              setFound(null)
              router.push({ pathname: '/company/deal/new', params: { customer: customerId, message: found.messageId } })
            }}
          />
        </>
      )}
    </Card>
  )
}

/** How many are shown before asking for the rest. */
const SHOWN = 8

function Messages({ customerId, canSell }: { customerId: string; canSell: boolean }) {
  const { talk: t, failed, customers } = useTexts().company
  const query = useMessages(customerId)
  const [all, setAll] = useState(false)
  return (
    <Loaded query={query} failed={failed}>
      {(items) => (
        <>
          {items.length === 0 && <Muted>{t.none}</Muted>}
          {items.slice(0, all ? undefined : SHOWN).map((message) => (
            <Message key={message.id} message={message} customerId={customerId} canSell={canSell} />
          ))}
          {!all && items.length > SHOWN && <Button variant="text" label={customers.more} onPress={() => setAll(true)} />}
        </>
      )}
    </Loaded>
  )
}

function Message({ message: { id, fromCustomer, text, at, recordedBy, isSimulated }, customerId, canSell }: { message: CustomerMessage; customerId: string; canSell: boolean }) {
  const router = useRouter()
  const { talk: t, simulator } = useTexts().company
  const { time, person } = useCompanyTexts()
  const by = recordedBy ? person(recordedBy) : t.someone
  return (
    <Card>
      <Text variant="auxiliaryStrong">{fromCustomer ? t.customer : t.us}</Text>
      <Text selectable>{text}</Text>
      <Text variant="auxiliary" color="muted">
        {[time(at), isSimulated ? simulator.mark : by && t.by(by)].filter(Boolean).join(' · ')}
      </Text>
      {fromCustomer && canSell && (
        <Button variant="text" label={t.read} onPress={() => router.push({ pathname: '/company/deal/new', params: { customer: customerId, message: id } })} />
      )}
    </Card>
  )
}
