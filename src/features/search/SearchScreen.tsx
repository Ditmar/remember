import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard, View } from 'react-native'
import {
  AppHeader,
  Button,
  EmptyState,
  ErrorState,
  Notice,
  SearchField,
  SearchResultCard,
  SettingRow,
  Text,
  makeStyles,
} from '@/design-system'
import { formatDay, formatTime } from '@/domain/dates'
import { explain } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useNow } from '@/ui/useNow'
import { useSearch } from '../memories/queries'
import { useVoice } from '../voice/useVoice'
import { VoiceButton } from '../voice/VoiceButton'
import { VoiceMessage } from '../voice/VoiceMessage'

const examples = ['Who did I lend my ladder to?', 'Where did I put my keys?', 'What was that restaurant called?']

export function SearchScreen() {
  const [text, setText] = useState('')
  const [question, setQuestion] = useState('')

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
    <AppScreen tab="search" header={<AppHeader variant="title" title="Search memories" />}>
      <SearchField
        value={text}
        onChangeText={(next) => {
          voice.cancel()
          setText(next)
          if (next === '') setQuestion('')
        }}
        onSubmit={() => ask(text)}
        action={voice.available && (voice.active || text === '') && <VoiceButton voice={voice} label="Ask by speaking" />}
      />
      <VoiceMessage voice={voice} />
      {question === '' ? (
        <Examples onAsk={ask} />
      ) : (
        <Results question={question} onCancel={() => setQuestion('')} />
      )}
    </AppScreen>
  )
}

function Examples({ onAsk }: { onAsk: (question: string) => void }) {
  const styles = useStyles()
  return (
    <>
      <Text variant="small" color="muted">
        You do not need the exact words. Try asking a question.
      </Text>
      <View style={styles.group}>
        <Text variant="section" heading={2}>
          For example
        </Text>
        {examples.map((example) => (
          <SettingRow key={example} icon="search" title={example} onPress={() => onAsk(example)} />
        ))}
      </View>
    </>
  )
}

function Results({ question, onCancel }: { question: string; onCancel: () => void }) {
  const styles = useStyles()
  const router = useRouter()
  const now = useNow()
  const { data, error, isFetching, refetch } = useSearch(question)

  if (error && !data) {
    return (
      <ErrorState
        title="We could not search"
        message={`${explain(error)} Your question is still here.`}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    )
  }
  if (!data) {
    return (
      <>
        <Notice tone="loading" title="Searching your memories…" message="One moment. Your question is still here." />
        <Button variant="text" label="Cancel search" onPress={onCancel} />
      </>
    )
  }
  const { mode, results } = data
  return (
    <>
      {mode === 'keywords' && (
        <Notice
          tone="warning"
          title="Limited search"
          message="Searching by meaning is not available right now. We looked for your words in all your memories."
        />
      )}
      {results.length === 0 ? (
        <EmptyState
          icon="search"
          title="No matches found"
          message="Try other words, or save it now to find it later."
          action={{ label: 'Save a memory', onPress: () => router.push('/memory/new') }}
        />
      ) : (
        <View style={styles.group}>
          <Text variant="label" color="muted" role="status" aria-live="polite">
            {results.length === 1 ? '1 related memory' : `${results.length} related memories`}
          </Text>
          {results.map(({ memory: { id, text, createdAt }, highlights }, index) => (
            <SearchResultCard
              key={id}
              bestMatch={index === 0}
              text={text}
              highlights={highlights}
              savedOn={formatDay(new Date(createdAt), now)}
              savedTime={formatTime(new Date(createdAt))}
              onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
            />
          ))}
          <Text variant="small" color="muted">
            Your words, exactly as you saved them.
          </Text>
        </View>
      )}
    </>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ group: { gap: spacing[12] } }))
