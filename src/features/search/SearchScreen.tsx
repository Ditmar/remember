import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard, View } from 'react-native'
import {
  AppHeader,
  Button,
  EmptyState,
  ErrorState,
  Notice,
  RowGroup,
  SearchField,
  SearchResultCard,
  SettingRow,
  Text,
  makeStyles,
} from '@/design-system'
import { explain } from '@/domain/errors'
import { dateOf } from '@/domain/memory'
import { findAskedDay } from '@/domain/mentionedDate'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useSearch } from '../memories/queries'
import { SpaceBar } from '../spaces/SpaceBar'
import { useVoice } from '../voice/useVoice'
import { VoiceButton } from '../voice/VoiceButton'
import { VoiceMessage } from '../voice/VoiceMessage'
import { DayMemories } from './DayMemories'

export function SearchScreen() {
  const { search: t, locale } = useTexts()
  const { language } = useServices()
  const now = useNow()
  const [text, setText] = useState('')
  const [question, setQuestion] = useState('')

  const asked = findAskedDay(question, language.code(), now, locale.firstWeekday)
  // Without the dates of the words, the day has only some of the answers: everything is searched, as it was asked.
  const isDating = useFlag('mentionedDates')
  const searched = asked && isDating ? asked.rest : question

  const voice = useVoice({
    written: '',
    onChange: setText,
    // Saying it is enough: there is nothing else to press.
    onDone: ask,
  })

  function ask(next: string) {
    Keyboard.dismiss()
    voice.cancel()
    setText(next)
    setQuestion(next.trim())
  }

  return (
    <AppScreen tab="search" header={<AppHeader variant="title" title={t.title} />}>
      <SpaceBar />
      <SearchField
        value={text}
        onChangeText={(next) => {
          voice.cancel()
          setText(next)
          if (next === '') setQuestion('')
        }}
        onSubmit={() => ask(text)}
        action={voice.available && (voice.active || text === '') && <VoiceButton voice={voice} label={t.speak} />}
      />
      <VoiceMessage voice={voice} />
      {question === '' ? (
        <Examples onAsk={ask} />
      ) : (
        <>
          {asked && <DayMemories asked={asked} now={now} alone={searched === ''} />}
          {searched !== '' && <Results question={searched} onCancel={() => setQuestion('')} />}
        </>
      )}
    </AppScreen>
  )
}

function Examples({ onAsk }: { onAsk: (question: string) => void }) {
  const styles = useStyles()
  const { search: t } = useTexts()
  return (
    <>
      <Text variant="small" color="muted">
        {t.hint}
      </Text>
      <View style={styles.group}>
        <Text variant="section" heading={2}>
          {t.forExample}
        </Text>
        <RowGroup>
          {t.examples.map((example) => (
            <SettingRow key={example} icon="search" title={example} onPress={() => onAsk(example)} />
          ))}
        </RowGroup>
      </View>
    </>
  )
}

function Results({ question, onCancel }: { question: string; onCancel: () => void }) {
  const styles = useStyles()
  const router = useRouter()
  const now = useNow()
  const { search: t, errors, dates } = useTexts()
  const { data, error, isFetching, refetch } = useSearch(question)

  if (error && !data) {
    return (
      <ErrorState
        title={t.failed}
        message={`${explain(error, errors)} ${t.questionKept}`}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    )
  }
  if (!data) {
    return (
      <>
        <Notice tone="loading" title={t.searching} message={t.oneMoment} />
        <Button variant="text" label={t.cancel} onPress={onCancel} />
      </>
    )
  }
  const { mode, results } = data
  return (
    <>
      {mode === 'keywords' && (
        <Notice tone="warning" title={t.limited.title} message={t.limited.message} />
      )}
      {results.length === 0 ? (
        <EmptyState
          icon="search"
          title={t.nothing.title}
          message={t.nothing.message}
          action={{ label: t.save, onPress: () => router.push('/memory/new') }}
        />
      ) : (
        <View style={styles.group}>
          <Text variant="label" color="muted" role="status" aria-live="polite">
            {t.related(results.length)}
          </Text>
          {results.map(({ memory, highlights }, index) => {
            const { id, text, photos, createdAt } = memory
            const date = dateOf(memory)
            return (
              <SearchResultCard
                key={id}
                bestMatch={index === 0}
                text={text}
                highlights={highlights}
                {...(date && { date: dates.formatDate(new Date(date.at), now, date.hasTime) })}
                savedOn={dates.formatDay(new Date(createdAt), now)}
                savedTime={dates.formatTime(new Date(createdAt))}
                {...(photos[0] && { photo: { uri: photos[0].url } })}
                onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
              />
            )
          })}
          <Text variant="small" color="muted">
            {t.exact}
          </Text>
        </View>
      )}
    </>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ group: { gap: spacing[12] } }))
