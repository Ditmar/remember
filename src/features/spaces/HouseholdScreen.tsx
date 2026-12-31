import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { type ReactNode, useState } from 'react'
import { Share, View } from 'react-native'
import {
  AppHeader, Button, ChoiceChips, ConfirmationDialog, EmptyState, ErrorState, makeStyles, Notice, SettingRow, Skeleton, Text, TextField,
} from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import { canChange, canManage, type Household, type Member, nameOf, type Role, rolesOf } from '@/domain/space'
import { AppScreen } from '@/ui/AppScreen'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useNow } from '@/ui/useNow'
import { useCompany } from '../company/queries'
import { refreshSpaces, useHousehold } from './queries'
import { useAction } from './useAction'
import { useSpaceWords } from './useSpaceWords'

/** Who is in a household, and what the person can change there. */
export function HouseholdScreen({ id }: { id: string }) {
  const goBack = useGoBack('/households')
  const { house, errors, home } = useTexts()
  const { data, error, isFetching, refetch } = useHousehold(id)
  const t = useSpaceWords(data?.kind)
  const isGone = hasCode(error, 'not_found', 'invalid_input')
  return (
    <AppScreen header={<AppHeader variant="back" title={data?.name ?? t.settings} onBack={goBack} />}>
      {isGone ? (
        <EmptyState icon="home" title={house.missing} message={t.intro} action={{ label: t.title, onPress: goBack }} />
      ) : data ? (
        <>
          <People household={data} />
          {canManage(data) && <Invite household={data} />}
          <Names key={`${data.name} ${data.members.find(({ isYou }) => isYou)?.name}`} household={data} />
          <Leave household={data} />
        </>
      ) : error ? (
        <ErrorState title={t.failed} message={`${explain(error, errors)} ${home.safe}`} onRetry={() => void refetch()} retrying={isFetching} />
      ) : (
        <Skeleton />
      )}
    </AppScreen>
  )
}

const Title = ({ children }: { children: string }) => (
  <Text variant="section" heading={2}>
    {children}
  </Text>
)

function Card({ children }: { children: ReactNode }) {
  return <View style={useStyles().card}>{children}</View>
}

function People({ household }: { household: Household }) {
  const t = useSpaceWords(household.kind)
  return (
    <>
      <Title>{t.people}</Title>
      {household.members.map((member) => (
        <Person key={member.userId} member={member} household={household} />
      ))}
    </>
  )
}

function Person({ member, household }: { member: Member; household: Household }) {
  const client = useQueryClient()
  const { spaces } = useServices()
  const { show } = useSnackbar()
  const t = useSpaceWords(household.kind)
  const { run, working, problem, clear } = useAction()
  const [asking, setAsking] = useState(false)
  const [open, setOpen] = useState(false)
  const name = nameOf(member)
  const { company } = useTexts()
  const departments = useCompany(household.kind === 'organization' ? household.id : '').data?.departments ?? []
  const department = departments.find(({ id }) => id === member.departmentId)?.name
  const about = [member.name && member.email, t.roles[member.role], department, member.isYou && t.you].filter(Boolean).join(' · ')
  const isChangeable = canManage(household) && canChange(household.role, member.role)
  const roles = rolesOf(household.kind).filter((role) => canChange(household.role, role))

  const change = (changes: { role: Role } | { departmentId: string | null }) =>
    run(
      async () => {
        await spaces.editMember(household.id, member.userId, changes)
        await refreshSpaces(client)
      },
      { conflict: t.lastOwner },
    )
  const remove = () =>
    run(async () => {
      await spaces.removeMember(household.id, member.userId)
      setAsking(false)
      await refreshSpaces(client)
      show({ tone: 'success', message: t.removed })
    })

  if (!isChangeable) {
    return (
      <Card>
        <Text variant="label">{name}</Text>
        <Text variant="auxiliary" color="muted">
          {about}
        </Text>
      </Card>
    )
  }
  return (
    <>
      <SettingRow icon="person" title={name} helper={about} onPress={() => setOpen(!open)} />
      {open && (
        <Card>
          <ChoiceChips
            label={t.changeRole(name)}
            options={roles.map((role) => ({ value: role, label: t.roles[role] }))}
            value={member.role}
            onChange={(role) => void change({ role })}
            disabled={working}
          />
          {departments.length > 0 && (
            <>
              <Text variant="label">{company.settings.department(name)}</Text>
              <ChoiceChips
                label={company.settings.department(name)}
                options={[{ value: '', label: company.settings.noDepartment }, ...departments.map(({ id, name }) => ({ value: id, label: name }))]}
                value={member.departmentId ?? ''}
                onChange={(id) => void change({ departmentId: id || null })}
                disabled={working}
              />
            </>
          )}
          {problem !== undefined && !asking && <Notice tone="error" title={t.cantDo} message={problem} />}
          {!member.isYou && <Button variant="dangerText" label={t.remove} onPress={() => setAsking(true)} disabled={working} />}
        </Card>
      )}
      <ConfirmationDialog
        visible={asking}
        title={t.confirmRemove(name)}
        message={t.removeMessage}
        {...(problem !== undefined && { warning: problem })}
        confirmLabel={working ? t.working : t.remove}
        confirming={working}
        onConfirm={() => void remove()}
        onCancel={() => {
          setAsking(false)
          clear()
        }}
      />
    </>
  )
}

function Invite({ household }: { household: Household }) {
  const now = useNow()
  const client = useQueryClient()
  const { spaces } = useServices()
  const { dates } = useTexts()
  const t = useSpaceWords(household.kind)
  const { run, working, problem } = useAction()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('member')
  const [wrong, setWrong] = useState(false)
  const [invited, setInvited] = useState<string | null>(null)
  const roles = rolesOf(household.kind).filter((one) => one !== 'owner' && canChange(household.role, one))
  const refresh = () => refreshSpaces(client)
  const tell = (to: string) => void Share.share({ message: t.message(household.name ?? '', to) }).catch(() => {})

  function invite() {
    const to = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(to)) return setWrong(true)
    void run(
      async () => {
        await spaces.invite(household.id, to, role)
        setEmail('')
        setInvited(to)
        await refresh()
      },
      { conflict: t.already },
    )
  }
  return (
    <>
      <Title>{t.invite}</Title>
      <TextField
        label={t.email}
        helper={t.inviteHint}
        value={email}
        onChangeText={(value) => {
          setEmail(value)
          setWrong(false)
          setInvited(null)
        }}
        {...(wrong && { error: t.wrongEmail })}
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        disabled={working}
      />
      <ChoiceChips label={t.changeRole(email.trim() || t.email)} options={roles.map((one) => ({ value: one, label: t.roles[one] }))} value={role} onChange={setRole} disabled={working} />
      {problem !== undefined && <Notice tone="error" title={t.cantDo} message={problem} />}
      <Button label={t.sendInvitation} onPress={invite} loading={working} />
      {invited && (
        <>
          <Notice tone="success" title={t.invitedNow(invited)} />
          <Button variant="secondary" label={t.tell} onPress={() => tell(invited)} />
        </>
      )}
      {household.invitations.length > 0 && (
        <>
          <Text variant="label">{t.waiting}</Text>
          {household.invitations.map((one) => (
            <Card key={one.id}>
              <Text variant="label">{one.email}</Text>
              <Text variant="auxiliary" color="muted">
                {`${t.roles[one.role]} · ${t.until(dates.formatDay(new Date(one.expiresAt), now))}`}
              </Text>
              <Button
                variant="dangerText"
                label={t.cancelInvitation(one.email)}
                onPress={() =>
                  void run(async () => {
                    await spaces.uninvite(household.id, one.id)
                    await refresh()
                  })
                }
                disabled={working}
              />
            </Card>
          ))}
        </>
      )}
    </>
  )
}

/** The one of the household, for those who can, and one's own. */
function Names({ household }: { household: Household }) {
  const client = useQueryClient()
  const { spaces } = useServices()
  const { show } = useSnackbar()
  const t = useSpaceWords(household.kind)
  const { run, working, problem } = useAction()
  const me = household.members.find(({ isYou }) => isYou)
  const [name, setName] = useState(household.name ?? '')
  const [mine, setMine] = useState(me?.name ?? '')
  const isNew = name.trim() !== household.name
  const isMineNew = mine.trim() !== (me?.name ?? '')
  const save = () =>
    run(async () => {
      if (isNew && canManage(household)) await spaces.rename(household.id, name.trim())
      if (isMineNew && me) await spaces.editMember(household.id, me.userId, { name: mine.trim() || null })
      show({ tone: 'success', message: t.saved })
      await refreshSpaces(client)
    })
  return (
    <>
      <Title>{t.rename}</Title>
      {canManage(household) && <TextField label={t.name} value={name} onChangeText={setName} {...(!name.trim() && { error: t.noName })} maxLength={60} disabled={working} />}
      <TextField label={t.yourName} placeholder={t.yourNamePlaceholder} helper={t.yourNameHint} value={mine} onChangeText={setMine} maxLength={60} disabled={working} />
      {problem !== undefined && <Notice tone="error" title={t.cantDo} message={problem} />}
      {(isNew || isMineNew) && name.trim() !== '' && <Button variant="secondary" label={t.save} onPress={() => void save()} loading={working} />}
    </>
  )
}

function Leave({ household }: { household: Household }) {
  const router = useRouter()
  const client = useQueryClient()
  const { spaces } = useServices()
  const { show } = useSnackbar()
  const t = useSpaceWords(household.kind)
  const { run, working, problem, clear } = useAction()
  const [asking, setAsking] = useState(false)
  const me = household.members.find(({ isYou }) => isYou)
  const leave = () =>
    run(async () => {
      if (me) await spaces.removeMember(household.id, me.userId)
      setAsking(false)
      show({ tone: 'success', message: t.left }, { onNextScreen: true })
      router.dismissTo('/households')
      await refreshSpaces(client)
    })
  return (
    <>
      <SettingRow danger icon="signOut" title={t.leave} onPress={() => setAsking(true)} />
      <ConfirmationDialog
        visible={asking}
        title={t.confirmLeave}
        message={household.members.length > 1 ? t.leaveMessage : t.lastMessage}
        warning={problem ?? t.noUndo}
        confirmLabel={working ? t.working : t.leave}
        confirming={working}
        onConfirm={() => void leave()}
        onCancel={() => {
          setAsking(false)
          clear()
        }}
      />
    </>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: { gap: spacing[8], padding: spacing[16], backgroundColor: colors.surface, borderRadius: radii.row, borderWidth: 1, borderColor: colors.border },
}))
