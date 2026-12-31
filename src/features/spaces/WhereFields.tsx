import { useState } from 'react'
import { View } from 'react-native'
import { ChoiceChips, DatePicker, makeStyles, SettingRow, Text } from '@/design-system'
import { addDays, endOfDay } from '@/domain/dates'
import { ASK, type Draft, type DraftErrors } from '@/domain/draft'
import { canWrite, EVERYONE, nameOf, type Visibility } from '@/domain/space'
import { useFlag, useSessionState, useTexts } from '@/ui/ServicesProvider'
import { AboutCustomer } from '../company/AboutCustomer'
import { useCurrentSpace, useHousehold, useSharing } from './queries'

interface WhereFieldsProps {
  draft: Draft
  errors: DraftErrors
  onChange: (changes: Partial<Draft>) => void
  now: Date
  disabled: boolean
}

const PERSONAL = 'personal'
const visibilities = ['space', 'selected', 'private'] as const satisfies Visibility[]

/** In which space a memory is, and who sees it there. Nothing for those who share with nobody. */
export function WhereFields({ draft, errors, onChange, now, disabled }: WhereFieldsProps) {
  const styles = useStyles()
  const { form, spaces, dates } = useTexts()
  const t = form.where
  const session = useSessionState()
  const isOn = useSharing()
  const warns = useFlag('serverNotifications')
  const { shared } = useCurrentSpace()
  const { space, audience, original } = draft
  const inHousehold = space !== null && space !== ASK
  const { data } = useHousehold(inHousehold ? space : null)
  const [choosingDay, setChoosingDay] = useState(false)
  // The one where it already is stays, although the person can only read there now.
  const places = shared.filter((one) => canWrite(one) || one.id === original?.shared?.spaceId)
  if (!isOn || (places.length === 0 && space === null)) return null

  const me = session.status === 'signedIn' ? session.user.id : null
  if (original?.shared && original.shared.authorId !== me) {
    return (
      <Text variant="small" color="muted">
        {t.theirs}
      </Text>
    )
  }
  const others = data?.members.filter(({ isYou }) => !isYou) ?? []
  const change = (changes: Partial<typeof audience>) => onChange({ audience: { ...audience, ...changes } })
  const labels = { space: t.everyone, selected: t.some, private: t.nobody }
  return (
    <View style={styles.group}>
      <Text variant="label" heading={3}>
        {t.title}
      </Text>
      <ChoiceChips
        label={t.title}
        options={[{ value: PERSONAL, label: spaces.personal }, ...places.map(({ id, name }) => ({ value: id, label: name ?? '' }))]}
        value={space === ASK ? null : (space ?? PERSONAL)}
        // The people of one household are not those of another.
        onChange={(next) => onChange({ space: next === PERSONAL ? null : next, audience: EVERYONE, customerId: undefined })}
        disabled={disabled}
      />
      {errors.space !== undefined && <Problem>{errors.space}</Problem>}
      {inHousehold && (
        <>
          {draft.customerId && <AboutCustomer space={space} id={draft.customerId} />}
          <Text variant="label" heading={3}>
            {t.who}
          </Text>
          <ChoiceChips
            label={t.who}
            options={visibilities.map((value) => ({ value, label: labels[value] }))}
            value={audience.visibility}
            onChange={(visibility) => onChange({ audience: { visibility, with: [], until: visibility === 'private' ? null : audience.until } })}
            disabled={disabled}
          />
          {audience.visibility === 'selected' &&
            (data && others.length === 0 ? (
              <Text variant="small" color="muted">
                {t.alone}
              </Text>
            ) : (
              <ChoiceChips
                label={t.people}
                options={others.map((member) => ({ value: member.userId, label: nameOf(member) }))}
                values={audience.with}
                onToggle={(id) => change({ with: audience.with.includes(id) ? audience.with.filter((one) => one !== id) : [...audience.with, id] })}
                disabled={disabled}
              />
            ))}
          {errors.audience !== undefined && <Problem>{errors.audience}</Problem>}
          {audience.visibility !== 'private' && (
            <>
              <SettingRow
                title={t.until}
                helper={t.untilHint}
                value={audience.until !== null}
                onValueChange={(on) => change({ until: on ? endOfDay(addDays(now, 7)).toISOString() : null })}
                disabled={disabled}
              />
              {audience.until && (
                <SettingRow
                  icon="calendar"
                  title={dates.formatLongDay(new Date(audience.until))}
                  helper={t.untilDay(dates.formatDay(new Date(audience.until), now))}
                  onPress={() => setChoosingDay(true)}
                  disabled={disabled}
                />
              )}
            </>
          )}
          {draft.pending && draft.dueAt && (
            <Text variant="auxiliary" color="muted">
              {warns ? t.reminders : t.noReminders}
            </Text>
          )}
        </>
      )}
      <DatePicker
        visible={choosingDay}
        value={audience.until ? new Date(audience.until) : null}
        min={now}
        onConfirm={(day) => {
          setChoosingDay(false)
          change({ until: endOfDay(day).toISOString() })
        }}
        onCancel={() => setChoosingDay(false)}
      />
    </View>
  )
}

const Problem = ({ children }: { children: string }) => (
  <Text variant="small" color="danger" role="alert">
    {children}
  </Text>
)

const useStyles = makeStyles(({ spacing }) => ({ group: { gap: spacing[12] } }))
