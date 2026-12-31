import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { Button, ChoiceChips, ConfirmationDialog, makeStyles, Notice, SegmentedControl, Text, TextArea } from '@/design-system'
import type { Simulation, SimulatedMessage } from '@/domain/company'
import { Loaded } from '@/ui/Loaded'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useAction } from '../spaces/useAction'
import { Card, CompanyScreen, Muted, Title } from './CompanyScreen'
import { OrderLines } from './OrderLines'
import { refreshCompany, useCompany, useCompanySpace, useCustomer, useOrderIn, useSimulation } from './queries'
import { useCompanyTexts } from './useCompanyTexts'

type Side = 'customer' | 'company'
const delays = { now: 0, hour: 1, day: 25 }

/** Only to try it: someone writes as the customer, and the company sees what it would see. Nothing is sent to anyone. */
export function SimulatorScreen({ id }: { id: string }) {
  const { company: words, errors } = useTexts()
  const t = words.simulator
  const isOn = useFlag('companySimulator')
  const name = useCustomer(id).data?.name ?? ''
  const canSell = useCompany().data?.can.includes('sell') ?? false
  const query = useSimulation(isOn ? id : undefined)
  const [side, setSide] = useState<Side>('customer')
  return (
    <CompanyScreen title={t.title(name)} parent={{ pathname: '/company/customer/[id]', params: { id } }}>
      <Notice tone="warning" title={t.test} message={isOn ? t.testHelp : errors.off} />
      {isOn && (
        <Loaded query={query} failed={words.failed}>
          {(simulation) => (
            <>
              <SegmentedControl label={t.side} options={(['customer', 'company'] as const).map((value) => ({ value, label: t.sides[value] }))} value={side} onChange={setSide} />
              {simulation.messages.length === 0 && <Muted>{t.none}</Muted>}
              {simulation.messages.map((message) => (
                <Said key={message.id} message={message} side={side} />
              ))}
              {canSell && (side === 'customer' ? <AsCustomer id={id} simulation={simulation} /> : <AsCompany id={id} simulation={simulation} />)}
              {canSell && simulation.messages.length > 0 && <Clear id={id} />}
            </>
          )}
        </Loaded>
      )}
    </CompanyScreen>
  )
}

function Said({ message: { fromCustomer, text, at, delivery, buttons }, side }: { message: SimulatedMessage; side: Side }) {
  const styles = useStyles()
  const { company } = useTexts()
  const t = company.simulator
  const { time } = useCompanyTexts()
  const isMine = fromCustomer === (side === 'customer')
  return (
    <View role="group" aria-label={fromCustomer ? company.talk.customer : company.talk.us} style={[styles.bubble, isMine ? styles.mine : styles.other]}>
      <Text selectable color={isMine ? 'primaryOnTint' : 'text'}>
        {text}
      </Text>
      {buttons.length > 0 && <Text variant="small" color={isMine ? 'primaryOnTint' : 'muted'}>{t.withButtons(buttons.join(' · '))}</Text>}
      <Text variant="auxiliary" color={isMine ? 'primaryOnTint' : 'muted'}>
        {[time(at), delivery && t.delivery[delivery]].filter(Boolean).join(' · ')}
      </Text>
    </View>
  )
}

function AsCustomer({ id, simulation: { messages } }: { id: string; simulation: Simulation }) {
  const { company: words } = useTexts()
  const t = words.simulator
  const { simulator } = useServices()
  const { id: space } = useCompanySpace()
  const client = useQueryClient()
  const { run, working, problem } = useAction()
  const [text, setText] = useState('')
  const [delay, setDelay] = useState<keyof typeof delays>('now')
  const [repeated, setRepeated] = useState(false)
  /** The same one if it is tried again as it was. */
  const sent = useRef<{ id: string; text: string } | null>(null)
  const mine = messages.findLast(({ fromCustomer }) => fromCustomer)
  const last = messages.at(-1)
  const unread = messages.filter(({ fromCustomer, delivery }) => !fromCustomer && delivery !== 'read')

  const say = (said: { id: string; text: string }, hours = 0) =>
    run(async () => {
      setRepeated(await simulator.receive(space, id, said, hours ? new Date(Date.now() - hours * 3_600_000) : null))
      await refreshCompany(client)
    })
  async function send() {
    const written = text.trim()
    if (!written) return
    if (sent.current?.text !== written) sent.current = { id: Crypto.randomUUID(), text: written }
    if (!(await say(sent.current, delays[delay]))) return
    sent.current = null
    setText('')
  }
  return (
    <Card>
      {last && !last.fromCustomer && last.buttons.map((button) => (
        <Button key={button} variant="secondary" label={button} onPress={() => void say({ id: Crypto.randomUUID(), text: button })} disabled={working} />
      ))}
      <TextArea label={t.asCustomer} value={text} onChangeText={setText} maxLength={4_096} minHeight={72} disabled={working} />
      <ChoiceChips label={t.when} options={(Object.keys(delays) as (keyof typeof delays)[]).map((value) => ({ value, label: t.delays[value] }))} value={delay} onChange={setDelay} disabled={working} />
      {problem !== undefined && <Notice tone="error" title={words.cantDo} message={problem} />}
      {repeated && <Notice tone="info" title={t.repeated} message={t.repeatedHelp} />}
      <Button label={t.write} onPress={() => void send()} loading={working} disabled={text.trim() === ''} />
      {mine && <Button variant="text" label={t.repeat} onPress={() => void say(mine)} disabled={working} />}
      {unread.length > 0 && (
        <Button
          variant="text"
          label={t.read}
          disabled={working}
          onPress={() => void run(async () => {
            for (const message of unread) await simulator.read(space, id, message.id)
            await refreshCompany(client)
          })}
        />
      )}
    </Card>
  )
}

function AsCompany({ id, simulation: { messages, openUntil, limits } }: { id: string; simulation: Simulation }) {
  const router = useRouter()
  const now = useNow()
  const { company: words, language } = useTexts()
  const t = words.simulator
  const { time } = useCompanyTexts()
  const { simulator } = useServices()
  const { id: space } = useCompanySpace()
  const client = useQueryClient()
  const { run, working, problem } = useAction()
  const [text, setText] = useState('')
  const [buttons, setButtons] = useState<string[]>([])
  const sent = useRef<{ id: string; content: string } | null>(null)
  const last = messages.at(-1)
  const asked = last?.fromCustomer ? last : undefined
  const { data: order } = useOrderIn(asked && id, asked?.id)
  const isOpen = openUntil !== null && Date.parse(openUntil) > now.getTime()
  const most = buttons.length ? limits.textWithButtons : limits.text

  const send = () =>
    run(async () => {
      const content = JSON.stringify([text, buttons])
      if (sent.current?.content !== content) sent.current = { id: Crypto.randomUUID(), content }
      await simulator.reply(space, id, { id: sent.current.id, text: text.trim(), buttons })
      sent.current = null
      setText('')
      setButtons([])
      await refreshCompany(client)
    }, { expired: t.closedHelp })
  return (
    <>
      {asked && order && (
        <Card>
          <Title>{words.talk.order}</Title>
          <OrderLines order={order} />
          <Button variant="secondary" label={words.talk.makeOrder} onPress={() => router.push({ pathname: '/company/deal/new', params: { customer: id, message: asked.id } })} />
        </Card>
      )}
      <Card>
        {isOpen ? <Muted>{t.openUntil(time(openUntil))}</Muted> : <Notice tone="warning" title={t.closed} message={openUntil ? t.closedHelp : t.neverWrote} />}
        {asked && isOpen && (
          <Button
            variant="secondary"
            label={t.propose}
            disabled={working}
            onPress={() => void run(async () => {
              const proposal = await simulator.propose(space, id, language)
              setText(proposal.text)
              setButtons(proposal.buttons)
            })}
          />
        )}
        <TextArea label={t.asCompany} helper={t.reviewed} value={text} onChangeText={setText} maxLength={most} minHeight={220} disabled={working || !isOpen} />
        {buttons.length > 0 && (
          <>
            <Muted>{t.withButtons(buttons.join(' · '))}</Muted>
            <Button variant="text" label={t.noButtons} onPress={() => setButtons([])} disabled={working} />
          </>
        )}
        {problem !== undefined && <Notice tone="error" title={words.cantDo} message={problem} />}
        <Button label={t.answer} onPress={() => void send()} loading={working} disabled={!isOpen || text.trim() === ''} />
      </Card>
    </>
  )
}

function Clear({ id }: { id: string }) {
  const { company: words } = useTexts()
  const t = words.simulator.clear
  const { simulator } = useServices()
  const { id: space } = useCompanySpace()
  const client = useQueryClient()
  const { run, working, problem } = useAction()
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button variant="dangerText" label={t.open} onPress={() => setAsking(true)} />
      <ConfirmationDialog
        visible={asking}
        title={t.title}
        message={t.message}
        warning={problem}
        confirmLabel={t.confirm}
        confirming={working}
        onConfirm={() => void run(async () => {
          await simulator.clear(space, id)
          await refreshCompany(client)
        }).then((done) => done && setAsking(false))}
        onCancel={() => setAsking(false)}
      />
    </>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  bubble: { maxWidth: '88%', gap: spacing[4], paddingVertical: spacing[12], paddingHorizontal: spacing[16], borderRadius: radii.card },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.tint, borderBottomRightRadius: radii.badge },
  other: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: radii.badge },
}))
