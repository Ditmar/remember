import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import type { WholeDeal } from '@/api/companies'
import { Button, ChoiceChips, Notice, SettingRow, Text, TextField } from '@/design-system'
import { type CompanyPermission, type Deal, type DealEvent, type DealStatus, isEditable } from '@/domain/company'
import { hasCode } from '@/domain/errors'
import { Loaded } from '@/ui/Loaded'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useAction } from '../spaces/useAction'
import { Card, CompanyScreen, Muted, Title } from './CompanyScreen'
import { OrderLines } from './OrderLines'
import { refreshCompany, useCompany, useCompanySpace, useDeal, useMessages } from './queries'
import { useCompanyTexts } from './useCompanyTexts'

/** The step that usually comes next. */
const usual: Partial<Record<DealStatus, DealStatus>> = { request: 'quoted', quoted: 'agreed', agreed: 'delivered', lost: 'request' }
const isSure = (status: DealStatus) => status === 'agreed' || status === 'delivered'

/** One request, quote or order, with all that happened with it. */
export function DealScreen({ id }: { id: string }) {
  const router = useRouter()
  const { company: t } = useTexts()
  const query = useDeal(id)
  const can = useCompany().data?.can ?? []
  return (
    <CompanyScreen title={query.data?.deal.customerName ?? t.links.deals} parent="/company/deals">
      <Loaded
        query={query}
        failed={t.failed}
        missing={{ icon: 'document', title: t.missing, message: t.missingHelp, label: t.links.deals, onPress: () => router.dismissTo('/company/deals') }}
      >
        {({ deal, events }) => (
          <>
            <Content deal={deal} />
            <Steps key={deal.updatedAt} deal={deal} can={can} />
            <SettingRow icon="person" title={deal.customerName} helper={t.seeCustomer} onPress={() => router.push({ pathname: '/company/customer/[id]', params: { id: deal.customerId } })} />
            <Title>{t.deals.history}</Title>
            {events.map((event) => (
              <Event key={event.id} event={event} />
            ))}
          </>
        )}
      </Loaded>
    </CompanyScreen>
  )
}

function Content({ deal }: { deal: Deal }) {
  const { deals: t } = useTexts().company
  const { day } = useCompanyTexts()
  const { status, paymentOn, paidAt, details, note } = deal
  return (
    <Card>
      <Text variant="title">{t.status[status]}</Text>
      <OrderLines order={deal} />
      {paymentOn && <Text variant="small">{t.payment(day(paymentOn))}</Text>}
      {isSure(status) && <Text variant="label">{paidAt ? t.paid : t.unpaid}</Text>}
      {Object.entries(details).map(([name, what]) => (
        <Text key={name} variant="small">{`${name}: ${what}`}</Text>
      ))}
      {note && <Text variant="small">{note}</Text>}
    </Card>
  )
}

function Steps({ deal, can }: { deal: Deal; can: readonly CompanyPermission[] }) {
  const router = useRouter()
  const client = useQueryClient()
  const { companies } = useServices()
  const { id: space } = useCompanySpace()
  const { company } = useTexts()
  const t = company.deals
  const { run, working, problem } = useAction()
  const [proving, setProving] = useState(false)
  const { status, next, paidAt, total } = deal

  const change = (action: () => Promise<WholeDeal>) =>
    void run(
      async () => {
        try {
          await action()
        } catch (error) {
          // To show it as it is now.
          if (hasCode(error, 'conflict')) await refreshCompany(client)
          throw error
        }
        await refreshCompany(client)
      },
      { conflict: company.changedHere },
    )
  const go = (to: DealStatus) => {
    if (to === 'agreed' && status !== 'delivered') return setProving(true)
    change(() => companies.setStatus(space, deal, to))
  }
  const steps = next.filter((to) => can.includes(isSure(to) || isSure(status) ? 'confirm' : 'sell') && (to !== 'quoted' || total !== null))
  // The usual one first, and the one that ends it last.
  const rank = (to: DealStatus) => (to === usual[status] ? 0 : to === 'lost' ? 2 : 1)
  steps.sort((a, b) => rank(a) - rank(b))
  const labelOf = (to: DealStatus) => (status === 'agreed' && to === 'quoted' ? t.back.quoted : status === 'delivered' && to === 'agreed' ? t.back.agreed : t.go[to])
  if (proving) {
    return (
      <Proof
        deal={deal}
        working={working}
        problem={problem}
        onConfirm={(proof) => change(() => companies.setStatus(space, deal, 'agreed', proof))}
        onCancel={() => setProving(false)}
      />
    )
  }
  return (
    <>
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
      {steps.map((to) => (
        <Button key={to} variant={to === usual[status] ? 'primary' : to === 'lost' ? 'dangerText' : 'text'} label={labelOf(to)} onPress={() => go(to)} disabled={working} />
      ))}
      {can.includes('confirm') && (isSure(status) || paidAt) && (
        <Button variant={paidAt ? 'text' : 'secondary'} label={paidAt ? t.unpay : t.pay} onPress={() => change(() => companies.setPaid(space, deal, !paidAt))} disabled={working} />
      )}
      {can.includes('sell') && isEditable(deal) && (
        <Button variant="secondary" icon="edit" label={t.edit} onPress={() => router.push({ pathname: '/company/deal/[id]/edit', params: { id: deal.id } })} disabled={working} />
      )}
    </>
  )
}

interface ProofProps {
  deal: Deal
  working: boolean
  problem: string | undefined
  onConfirm: (proof: { note?: string; messageId?: string }) => void
  onCancel: () => void
}

/** A sale needs to say how the customer confirmed it. */
function Proof({ deal: { customerId }, working, problem, onConfirm, onCancel }: ProofProps) {
  const { company } = useTexts()
  const t = company.deals.proof
  const theirs = useMessages(customerId).data?.filter(({ fromCustomer }) => fromCustomer).slice(0, 5) ?? []
  const [note, setNote] = useState('')
  const [messageId, setMessageId] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const confirm = () => {
    if (!note.trim() && !messageId) return setMissing(true)
    onConfirm({ ...(note.trim() && { note: note.trim() }), ...(messageId && { messageId }) })
  }
  return (
    <Card>
      <Title>{t.title}</Title>
      <Muted>{t.help}</Muted>
      <TextField
        label={t.title}
        placeholder={t.note}
        value={note}
        onChangeText={(value) => {
          setNote(value)
          setMissing(false)
        }}
        {...(missing && { error: t.missing })}
        maxLength={500}
        disabled={working}
      />
      {theirs.length > 0 && (
        <>
          <Text variant="label">{t.orMessage}</Text>
          <ChoiceChips
            label={t.orMessage}
            options={theirs.map(({ id, text }) => ({ value: id, label: text.length > 90 ? `${text.slice(0, 90)}…` : text }))}
            value={messageId}
            onChange={(id) => {
              setMessageId(id === messageId ? null : id)
              setMissing(false)
            }}
            disabled={working}
          />
        </>
      )}
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
      <Button label={t.save} onPress={confirm} loading={working} />
      <Button variant="text" label={t.cancel} onPress={onCancel} disabled={working} />
    </Card>
  )
}

function Event({ event: { kind, to, by, at, note, messageId } }: { event: DealEvent }) {
  const { deals: t, talk } = useTexts().company
  const { person, time } = useCompanyTexts()
  const what = kind === 'status' && to ? t.status[to] : t.event[kind === 'status' ? 'edited' : kind]
  return (
    <Card>
      <Text variant="label">{what}</Text>
      {(note !== null || messageId !== null) && <Text variant="small">{[note, messageId && t.fromMessage].filter(Boolean).join(' · ')}</Text>}
      <Text variant="auxiliary" color="muted">
        {[by ? person(by) : talk.someone, time(at)].filter(Boolean).join(' · ')}
      </Text>
    </Card>
  )
}
