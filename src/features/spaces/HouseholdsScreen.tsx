import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { AppHeader, Button, ChoiceChips, ErrorState, Notice, RowGroup, SettingRow, Skeleton, Text, TextField } from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import type { ReceivedInvitation, SharedKind } from '@/domain/space'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { refreshSpaces, useCurrentSpace, useReceivedInvitations, useSpaces } from './queries'
import { useAction } from './useAction'
import { useSpaceWords } from './useSpaceWords'

/** The households and companies of the person, the invitations they got and how to start one. */
export function HouseholdsScreen() {
  const router = useRouter()
  const goBack = useGoBack('/settings')
  const { errors, home } = useTexts()
  const t = useSpaceWords()
  const list = useSpaces()
  const received = useReceivedInvitations()
  const { shared } = useCurrentSpace()
  const [name, setName] = useState('')
  const memberName = name.trim() || null
  return (
    <AppScreen header={<AppHeader variant="back" title={t.title} onBack={goBack} />}>
      <Text variant="small" color="muted">
        {t.intro}
      </Text>
      {received.data?.verified === false && <Notice tone="info" icon="person" title={t.unverified} message={errors.notVerified} />}
      {list.isPending ? (
        <Skeleton count={1} />
      ) : list.isError ? (
        <ErrorState title={t.failed} message={`${explain(list.error, errors)} ${home.safe}`} onRetry={() => void list.refetch()} retrying={list.isFetching} />
      ) : (
        <RowGroup>
          {shared.map((space) => (
            <SettingRow
              key={space.id}
              icon={space.kind === 'organization' ? 'briefcase' : 'homeFilled'}
              title={space.name ?? ''}
              helper={t.roles[space.role]}
              onPress={() => router.push({ pathname: '/household/[id]', params: { id: space.id } })}
            />
          ))}
        </RowGroup>
      )}
      {received.data?.verified && (
        <>
          <TextField
            label={t.yourName}
            placeholder={t.yourNamePlaceholder}
            helper={t.yourNameHint}
            value={name}
            onChangeText={setName}
            maxLength={60}
            autoCapitalize="words"
          />
          {received.data.items.map((invitation) => (
            <Invitation key={invitation.id} invitation={invitation} memberName={memberName} />
          ))}
          <NewHousehold memberName={memberName} />
        </>
      )}
    </AppScreen>
  )
}

function Invitation({ invitation: { id, spaceName, invitedBy }, memberName }: { invitation: ReceivedInvitation; memberName: string | null }) {
  const client = useQueryClient()
  const { spaces, currentSpace } = useServices()
  const { show } = useSnackbar()
  const { spaces: t } = useTexts()
  const { run, working, problem } = useAction()
  const accept = () =>
    run(async () => {
      const space = await spaces.accept(id, memberName)
      await refreshSpaces(client)
      currentSpace.choose(space.id)
      show({ tone: 'success', message: t.joined(spaceName) })
    })
  const decline = () =>
    run(async () => {
      await spaces.decline(id)
      await refreshSpaces(client)
    })
  return (
    <>
      <Notice tone="info" icon="people" title={t.invitation(spaceName, invitedBy)} />
      {problem !== undefined && <Notice tone="error" title={t.cantDo} message={problem} />}
      <Button label={t.accept(spaceName)} onPress={() => void accept()} loading={working} />
      <Button variant="text" label={t.decline(spaceName)} onPress={() => void decline()} disabled={working} />
    </>
  )
}

function NewHousehold({ memberName }: { memberName: string | null }) {
  const [households, companies] = [useFlag('households'), useFlag('companies')]
  const [kind, setKind] = useState<SharedKind>(households ? 'household' : 'organization')
  const router = useRouter()
  const client = useQueryClient()
  const { spaces, currentSpace } = useServices()
  const { show } = useSnackbar()
  const t = useSpaceWords(kind)
  const { run, working, problem } = useAction()
  const [name, setName] = useState('')
  const [empty, setEmpty] = useState(false)
  /** The same one until it arrives, so that trying again never makes two. */
  const id = useRef<string | null>(null)
  const create = () => {
    if (!name.trim()) return setEmpty(true)
    void run(async () => {
      id.current ??= Crypto.randomUUID()
      const space = await spaces.create(id.current, kind, name.trim(), memberName).catch((error: unknown) => {
        if (hasCode(error, 'conflict')) id.current = null
        throw error
      })
      id.current = null
      setName('')
      await refreshSpaces(client)
      currentSpace.choose(space.id)
      show({ tone: 'success', message: t.created }, { onNextScreen: true })
      router.push({ pathname: '/household/[id]', params: { id: space.id } })
    })
  }
  return (
    <>
      <Text variant="section" heading={2}>
        {households && companies ? t.kind : t.new}
      </Text>
      {households && companies && (
        <ChoiceChips
          label={t.kind}
          options={(['household', 'organization'] as const).map((value) => ({ value, label: t.kinds[value] }))}
          value={kind}
          onChange={(next) => {
            // It may be there already: the other one is another.
            id.current = null
            setKind(next)
          }}
          disabled={working}
        />
      )}
      <TextField
        label={t.name}
        placeholder={t.namePlaceholder}
        value={name}
        onChangeText={(value) => {
          setName(value)
          setEmpty(false)
        }}
        {...(empty && { error: t.noName })}
        maxLength={60}
        disabled={working}
      />
      {problem !== undefined && <Notice tone="error" title={t.cantDo} message={problem} />}
      <Button variant="secondary" icon="plus" label={t.create} onPress={create} loading={working} />
    </>
  )
}
