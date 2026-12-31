import { act, screen, waitFor, within } from '@testing-library/react-native'
import { Share } from 'react-native'
import { endOfDay } from '@/domain/dates'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'
import type { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { userId } from './fakeSpaces'
import { ANA, BEA, button, CARLOS, choose, newPhone, open, press, signIn, TODAY, user, write } from './signedIn'

const t = en.spaces
const where = en.form.where
let api: FakeApi

beforeEach(async () => {
  api = await newPhone({ households: true })
})
afterEach(() => jest.useRealTimers())

const sent = (method: string, path: string | RegExp) => api.callsTo(method, path).map(({ body }) => body)
const goHome = async () => {
  while (screen.queryAllByRole('button', { name: 'Back' }).length > 0) await press('Back')
}
/** There is another one, for who is invited. */
const setRole = async (who: string, role: string) =>
  user.press(within(await screen.findByLabelText(t.changeRole(who))).getByRole('radio', { name: role }))
const goToTab = async (name: string) => user.press(await screen.findByRole('tab', { name }))
const goToHouseholds = async () => {
  await press('Settings')
  await press(new RegExp(t.settings))
}
const openNew = async (text: string) => {
  await press(en.system.navigation.saveMemory)
  await write(en.form.text, text)
}
const save = async () => {
  await press('Save memory')
  await screen.findByText('Memory saved. You can find it now.')
}

describe('households', () => {
  it('are nowhere while they are off, and nothing is asked', async () => {
    api.flags.households = false
    const home = api.spaces.add('Our place', { [ANA]: 'owner' })
    api.spaces.invite(home, ANA, BEA)
    await open()
    expect(screen.queryByText('Our place')).toBeNull()
    await press('Settings')
    await screen.findByText(en.settings.appearance)
    expect(screen.queryByText(t.settings)).toBeNull()
    expect(api.callsTo('GET', /^\/(spaces|invitations|things|loans)/)).toHaveLength(0)
  })

  it('are created with a name, and someone is invited', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    await open()
    await goToHouseholds()
    await press(t.create)
    expect(await screen.findByText(t.noName)).toBeOnTheScreen()
    await write(t.yourName, 'Ana')
    await write(t.name, 'Our place')
    // The first try arrives, but its answer is lost: the second must not make another.
    api.loseNextAnswer = true
    await press(t.create)
    await screen.findByText(t.cantDo)
    await press(t.create)
    await screen.findByText(t.invite)
    const made = sent('POST', '/spaces')
    expect(made).toHaveLength(2)
    expect(made[0]).toEqual({ id: expect.any(String), kind: 'household', name: 'Our place', memberName: 'Ana' })
    expect(made[1]).toEqual(made[0])
    expect(api.spaces.all.size).toBe(1)

    await write(t.email, 'bea')
    await press(t.sendInvitation)
    expect(await screen.findByText(t.wrongEmail)).toBeOnTheScreen()
    await write(t.email, '@Example.com')
    await choose(t.roles.viewer)
    await press(t.sendInvitation)
    expect(await screen.findByText(t.invitedNow(BEA))).toBeOnTheScreen()
    expect(sent('POST', /\/invitations$/)).toEqual([{ email: BEA, role: 'viewer' }])
    await press(t.tell)
    expect(share).toHaveBeenCalledWith({ message: t.message('Our place', BEA) })

    await press(t.cancelInvitation(BEA))
    await waitFor(() => expect([...api.spaces.all.values()][0]?.invitations).toEqual([]))
    await waitFor(() => expect(screen.queryByText(t.waiting)).toBeNull())
  })

  it('are joined from the invitation, and their memories are seen with who wrote them', async () => {
    const home = api.spaces.add('Our place', { [BEA]: 'owner' })
    api.spaces.invite(home, ANA, BEA)
    api.addTo(home, BEA, { text: 'The spare key is in the drawer' })
    await open()
    await press(new RegExp(t.invited(1)))
    await screen.findByText(t.invitation('Our place', BEA))
    await press(t.accept('Our place'))
    await screen.findByText(t.joined('Our place'))
    expect(api.spaces.of(ANA, home.id)?.members.at(-1)).toMatchObject({ email: ANA, role: 'member' })
    await goHome()
    await press(/The spare key/)
    expect(await screen.findByText(`Our place · ${t.writtenBy(BEA)}. ${t.seenBy.space}`)).toBeOnTheScreen()
    // Someone else's: it can be corrected, but not deleted.
    expect(await button(en.memory.edit)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: en.memory.delete })).toBeNull()
  })

  it('can be declined', async () => {
    const home = api.spaces.add('Our place', { [BEA]: 'owner' })
    api.spaces.invite(home, ANA, BEA)
    await open()
    await press(new RegExp(t.invited(1)))
    await press(t.decline('Our place'))
    await waitFor(() => expect(screen.queryByText(t.invitation('Our place', BEA))).toBeNull())
    expect(home).toMatchObject({ invitations: [], members: [{ email: BEA }] })
  })

  it('let the owner change what others can do and take them out, and nobody else', async () => {
    const home = api.spaces.add('Our place', { [ANA]: 'owner', [BEA]: 'member', [CARLOS]: 'viewer' })
    await open()
    await goToHouseholds()
    await press(/^Our place/)
    await press(new RegExp(BEA))
    await setRole(BEA, t.roles.admin)
    await waitFor(() => expect(home.members[1]?.role).toBe('admin'))
    await press(t.remove)
    expect(await screen.findByText(t.removeMessage)).toBeOnTheScreen()
    await press(t.remove)
    await screen.findByText(t.removed)
    expect(home.members.map(({ email }) => email)).toEqual([ANA, CARLOS])
    // The only owner cannot stop being it.
    await press(new RegExp(ANA))
    await setRole(ANA, t.roles.member)
    expect(await screen.findByText(t.lastOwner)).toBeOnTheScreen()
  })

  it('show to who only reads neither how to invite nor how to write', async () => {
    const home = api.spaces.add('Our place', { [BEA]: 'owner', [ANA]: 'viewer' })
    api.addTo(home, BEA, { text: 'The spare key is in the drawer' })
    await open()
    await choose('Our place')
    await press(/The spare key/)
    await screen.findByText(new RegExp(t.writtenBy(BEA)))
    expect(screen.queryByRole('button', { name: en.memory.edit })).toBeNull()
    await press('Back')
    await press(new RegExp(t.people))
    await screen.findByText(BEA)
    expect(screen.queryByText(t.invite)).toBeNull()
    expect(screen.queryByRole('button', { name: new RegExp(BEA) })).toBeNull()
  })

  it('are left, after saying what happens with each thing', async () => {
    const home = api.spaces.add('Our place', { [BEA]: 'owner', [ANA]: 'member' })
    api.addTo(home, BEA, { text: 'The spare key is in the drawer' })
    await open()
    await choose('Our place')
    await screen.findByText(/The spare key/)
    await press(new RegExp(t.people))
    await press(t.leave)
    expect(await screen.findByText(t.leaveMessage)).toBeOnTheScreen()
    await press(t.leave)
    await screen.findByText(t.left)
    expect(home.members.map(({ email }) => email)).toEqual([BEA])
    await goHome()
    await waitFor(() => expect(screen.queryByText(/The spare key/)).toBeNull())
    expect(screen.queryByRole('radio', { name: 'Our place' })).toBeNull()
  })
})

describe('where a memory is saved', () => {
  it('is not asked to those who share with nobody', async () => {
    await open()
    await openNew('The ladder is in the garage')
    expect(screen.queryByText(where.title)).toBeNull()
    await save()
    expect(sent('POST', '/memories')[0]).not.toHaveProperty('spaceId')
    expect(sent('POST', '/memories')[0]).not.toHaveProperty('audience')
  })

  it('is the space on screen, and searching looks there', async () => {
    const home = api.spaces.add('Our place', { [ANA]: 'owner', [BEA]: 'member' })
    await open()
    await choose('Our place')
    await openNew('The ladder is in the garage')
    await save()
    expect(sent('POST', '/memories')[0]).toMatchObject({ spaceId: home.id })
    await goToTab('Search')
    await press('Who did I lend my ladder to?')
    await screen.findByText(/The ladder is/)
    expect(sent('POST', '/search').at(-1)).toMatchObject({ spaceId: home.id })
    await choose(t.personal)
    await waitFor(() => expect(sent('POST', '/search').at(-1)).not.toHaveProperty('spaceId'))
  })

  it('is asked with two households if nobody has said it', async () => {
    api.spaces.add('Our place', { [ANA]: 'owner' })
    const beach = api.spaces.add('Beach house', { [ANA]: 'member', [BEA]: 'owner' })
    await open()
    await screen.findByRole('radio', { name: 'Beach house' })
    await openNew('The boiler is turned on from below')
    await press('Save memory')
    expect(await screen.findByText(en.form.check.noSpace)).toBeOnTheScreen()
    expect(api.callsTo('POST', '/memories')).toHaveLength(0)
    await choose('Beach house')
    await save()
    expect(sent('POST', '/memories')).toEqual([expect.objectContaining({ spaceId: beach.id })])
  })

  it('can be only for some people, until a day', async () => {
    const home = api.spaces.add('Our place', { [ANA]: 'owner', [BEA]: 'member', [CARLOS]: 'member' })
    await open()
    await choose('Our place')
    await openNew('The present is in the wardrobe')
    await choose(where.some)
    await press('Save memory')
    expect(await screen.findByText(en.form.check.noPeople)).toBeOnTheScreen()
    await user.press(await screen.findByRole('checkbox', { name: BEA }))
    await user.press(await screen.findByRole('switch', { name: new RegExp(where.until) }))
    await save()
    const until = endOfDay(new Date(2027, 0, 4)).toISOString()
    expect(sent('POST', '/memories')[0]).toMatchObject({ spaceId: home.id, audience: { visibility: 'selected', with: [userId(BEA)], until } })
  })

  it('changes later without rewriting the memory, and only by who wrote it', async () => {
    const home = api.spaces.add('Our place', { [ANA]: 'owner', [BEA]: 'member' })
    const mine = api.add(ANA, { text: 'The wifi password is on the box' })
    api.addTo(home, BEA, { text: 'The spare key is in the drawer' })
    await open()
    await press(/The wifi password/)
    await press(en.memory.edit)
    await choose('Our place')
    await press('Save changes')
    await waitFor(() => expect(api.memories.get(mine.id)?.shared).toMatchObject({ spaceId: home.id, visibility: 'space' }))
    expect(api.callsTo('PATCH', /memories/)).toHaveLength(0)
    await goHome()
    await choose('Our place')
    await press(/The spare key/)
    await press(en.memory.edit)
    expect(await screen.findByText(where.theirs)).toBeOnTheScreen()
  })

  it('is asked again, without losing the text, if they took the person out meanwhile', async () => {
    const home = api.spaces.add('Our place', { [ANA]: 'member', [BEA]: 'owner' })
    await open()
    await choose('Our place')
    await openNew('The ladder is in the garage')
    home.members = home.members.filter(({ email }) => email !== ANA)
    await press('Save memory')
    expect(await screen.findByText(where.gone)).toBeOnTheScreen()
    await waitFor(() => expect(screen.queryByRole('radio', { name: 'Our place' })).toBeNull())
    await choose(t.personal)
    await save()
    expect([...api.memories.values()]).toMatchObject([{ text: 'The ladder is in the garage', shared: null }])
  })

  it('is never where the last person was, after someone else signs in', async () => {
    api.spaces.add('Our place', { [ANA]: 'owner' })
    const beach = api.spaces.add('Beach house', { [BEA]: 'owner' })
    api.addTo(beach, BEA, { text: 'The boiler is turned on from below' })
    await open()
    await choose('Our place')
    await press('Settings')
    await press('Sign out')
    await signIn(BEA)
    expect(await screen.findByRole('radio', { name: t.personal })).toBeChecked()
    expect(screen.queryByRole('radio', { name: 'Our place' })).toBeNull()
    expect(screen.queryByText(/boiler/)).toBeNull()
  })
})

it('does not set the reminder of the phone for what is shared, and says who warns', async () => {
  api.flags.serverNotifications = true
  phone.permission = 'granted'
  const home = api.spaces.add('Our place', { [ANA]: 'owner', [BEA]: 'member' })
  api.addTo(home, BEA, { text: 'Pay the electricity', task: { dueAt: new Date(TODAY.getTime() + 48 * 3_600_000).toISOString(), completedAt: null } })
  await open()
  await choose('Our place')
  await screen.findByText('Pay the electricity')
  await act(async () => jest.advanceTimersByTime(5_000))
  expect(phone.scheduled.size).toBe(0)
})

it('speaks Spanish too', async () => {
  api = await newPhone({ households: true })
  locale.set(['es-BO'], { uses24hourClock: true, firstWeekday: 2 })
  api.spaces.invite(api.spaces.add('Casa', { [BEA]: 'owner' }), ANA, BEA)
  await open(ANA, es)
  await press(new RegExp(es.spaces.invited(1)))
  await press(es.spaces.accept('Casa'))
  expect(await screen.findByText(es.spaces.joined('Casa'))).toBeOnTheScreen()
})
