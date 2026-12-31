import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import type { LoanQuestion, OpenLoan } from '@/api/spaces'
import { AppHeader, Button, ChoiceChips, EmptyState, ErrorState, makeStyles, Notice, SettingRow, Skeleton, Text } from '@/design-system'
import { explain } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useNow } from '@/ui/useNow'
import { rememberChange } from '../memories/queries'
import { SpaceBar } from '../spaces/SpaceBar'
import { useLoans } from '../spaces/queries'

/** What is still lent and borrowed, and what only a person can say. */
export function LoansScreen() {
  const goBack = useGoBack()
  const { house, loans: t, errors, home } = useTexts()
  const { data, error, isFetching, refetch } = useLoans()
  const of = (direction: OpenLoan['direction']) => data?.open.filter((loan) => loan.direction === direction) ?? []
  return (
    <AppScreen header={<AppHeader variant="back" title={house.loans} onBack={goBack} />}>
      <SpaceBar />
      {data ? (
        <>
          {data.open.length + data.questions.length === 0 && <EmptyState icon="check" title={t.none.title} message={t.none.message} />}
          {data.questions.length > 0 && (
            <Text variant="section" heading={2}>
              {t.questions}
            </Text>
          )}
          {data.questions.map((question) => (
            <Question key={question.factId} question={question} />
          ))}
          <Loans title={t.lent} loans={of('lent')} />
          <Loans title={t.borrowed} loans={of('borrowed')} />
        </>
      ) : error ? (
        <ErrorState title={house.failed} message={`${explain(error, errors)} ${home.safe}`} onRetry={() => void refetch()} retrying={isFetching} />
      ) : (
        <Skeleton />
      )}
    </AppScreen>
  )
}

function Loans({ title, loans }: { title: string; loans: OpenLoan[] }) {
  const router = useRouter()
  const now = useNow()
  const { loans: t, dates } = useTexts()
  if (loans.length === 0) return null
  return (
    <>
      <Text variant="section" heading={2}>
        {title}
      </Text>
      {loans.map(({ memoryId, factId, thing, person, since, certain }) => (
        <SettingRow
          key={factId}
          icon="item"
          title={person ? `${thing} · ${person}` : thing}
          helper={[t.since(dates.formatDay(new Date(since), now)), !certain && t.unsure].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/memory/[id]', params: { id: memoryId } })}
        />
      ))}
    </>
  )
}

/** To say which loan it was, the API names it with its thing and its person: "drill · Carlos". */
function rightOf(about: LoanQuestion['about'], option: string) {
  if (about === 'person') return { person: option }
  const [thing = option, person] = option.split(' · ')
  return { thing, ...(person !== undefined && { person }) }
}

/** Answering is confirming what was read, with the right person or thing. */
function Question({ question: { memoryId, factId, about, thing, options } }: { question: LoanQuestion }) {
  const styles = useStyles()
  const router = useRouter()
  const client = useQueryClient()
  const { memories } = useServices()
  const { loans: t, errors } = useTexts()
  const [chosen, setChosen] = useState<string | null>(null)
  const [problem, setProblem] = useState<string>()
  const title = { person: t.who, loan: t.which, not_found: t.notFound }[about](thing)

  async function answer(option: string) {
    setChosen(option)
    setProblem(undefined)
    try {
      await rememberChange(client, await memories.confirmFact(memoryId, factId, rightOf(about, option)))
    } catch (error) {
      setChosen(null)
      setProblem(explain(error, errors))
    }
  }
  return (
    <View style={styles.card}>
      <Text variant="bodyStrong">{title}</Text>
      {options.length > 0 && about !== 'not_found' && (
        <ChoiceChips label={title} options={options.map((value) => ({ value, label: value }))} value={chosen} onChange={(option) => void answer(option)} disabled={chosen !== null} />
      )}
      {problem !== undefined && <Notice tone="error" title={problem} />}
      <Button variant="text" label={t.open} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: memoryId } })} />
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: { gap: spacing[12], padding: spacing[16], backgroundColor: colors.surface, borderRadius: radii.card, borderWidth: 1, borderColor: colors.border },
}))
