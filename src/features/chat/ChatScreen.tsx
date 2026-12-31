import { useRef, useState } from 'react'
import { Platform, ScrollView, type ScrollViewInstance, type TextInputInstance, View } from 'react-native'
import { AppHeader, Button, ConfirmationDialog, EmptyState, ErrorState, IconButton, makeStyles, Notice, Skeleton, Text, TextArea } from '@/design-system'
import { MAX_MESSAGE } from '@/domain/chat'
import { explain, hasCode } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useTexts } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useNow } from '@/ui/useNow'
import { useAction } from '../spaces/useAction'
import { SpaceBar } from '../spaces/SpaceBar'
import { useCurrentSpace } from '../spaces/queries'
import { VoiceButton } from '../voice/VoiceButton'
import { VoiceMessage } from '../voice/VoiceMessage'
import { useVoice } from '../voice/useVoice'
import { Bubble } from './Bubble'
import { useClear, useConversation, useSay } from './queries'

/** Talking with the assistant about what is saved in the space on screen. */
export function ChatScreen() {
  const goBack = useGoBack()
  const isOn = useFlag('agent')
  const { chat: t, errors } = useTexts()
  if (isOn) return <Conversation />
  return (
    <AppScreen header={<AppHeader variant="back" title={t.title} onBack={goBack} />}>
      <Notice tone="warning" title={t.title} message={errors.off} />
    </AppScreen>
  )
}

function Conversation() {
  const styles = useStyles()
  const goBack = useGoBack()
  const now = useNow()
  const { chat: t, errors } = useTexts()
  const { id: space, space: here } = useCurrentSpace()
  const { data, error, isFetching, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, lines, isThinking } = useConversation(space)
  const { say, again, discard, problemOf } = useSay(space)
  const [text, setText] = useState('')
  const field = useRef<TextInputInstance>(null)
  const scroll = useRef<ScrollViewInstance>(null)
  /** What was the last thing when it scrolled: reading what came before must not send people to the end. */
  const ended = useRef('')
  const voice = useVoice({ written: text, onChange: setText })
  const last = lines.at(-1)
  const end = `${space} ${last?.message.id} ${last?.waiting}`
  const canSend = text.trim() !== '' && !isThinking && !voice.active

  function send() {
    if (!canSend) return
    say(text.trim())
    setText('')
  }
  function edit(id: string, words: string) {
    discard(id)
    setText(words)
    field.current?.focus()
  }

  return (
    <AppScreen
      scroll={false}
      header={
        <View style={styles.header}>
          <AppHeader variant="back" title={t.title} onBack={goBack} action={lines.length > 0 && <Clear space={space} disabled={isThinking} />} />
          <SpaceBar />
        </View>
      }
      footer={
        <>
          <VoiceMessage voice={voice} />
          <TextArea
            ref={field}
            label={here ? t.writeIn(here.name ?? '') : t.write}
            value={text}
            onChangeText={(value) => {
              voice.cancel()
              setText(value)
            }}
            minHeight={48}
            maxLength={MAX_MESSAGE}
            // A keyboard has another key for a new line. On a phone there is only this one.
            {...(Platform.OS === 'web' && {
              onKeyPress: (event) => {
                const { key, shiftKey, isComposing } = event.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean }
                if (key !== 'Enter' || shiftKey || isComposing) return
                event.preventDefault()
                send()
              },
            })}
            action={
              voice.available && (voice.active || text === '') ? (
                <VoiceButton voice={voice} label={t.speak} disabled={isThinking && !voice.active} />
              ) : (
                <IconButton icon="send" variant="solid" label={t.send} onPress={send} disabled={!canSend} />
              )
            }
          />
        </>
      }
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.lines}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => {
          if (ended.current === end) return
          ended.current = end
          scroll.current?.scrollToEnd({ animated: true })
        }}
      >
        {data ? (
          <>
            {hasNextPage && <Button variant="text" label={t.older} onPress={() => void fetchNextPage()} loading={isFetchingNextPage} />}
            {lines.length === 0 && (
              <>
                <EmptyState icon="chat" title={t.empty.title} message={here ? t.empty.shared(here.name ?? '') : t.empty.message} />
                {t.empty.examples.map((example) => (
                  <Button key={example} variant="secondary" label={example} onPress={() => { setText(example); field.current?.focus() }} />
                ))}
                <Text variant="small" color="muted">
                  {t.empty.ai}
                </Text>
              </>
            )}
            {lines.map((line) => {
              const { id, text } = line.message
              const problem = problemOf(id)
              return (
                <Bubble
                  key={id}
                  line={line}
                  now={now}
                  space={space}
                  problem={problem ? (hasCode(problem, 'not_found') ? t.gone : explain(problem, errors)) : null}
                  onAgain={() => again({ id, text })}
                  // Only what the API may not have can be written again.
                  onEdit={line.waiting === 'failed' ? () => edit(id, text) : null}
                />
              )
            })}
          </>
        ) : error ? (
          <ErrorState title={t.failed} message={hasCode(error, 'not_found') ? t.gone : explain(error, errors)} onRetry={() => void refetch()} retrying={isFetching} />
        ) : (
          <Skeleton />
        )}
      </ScrollView>
    </AppScreen>
  )
}

function Clear({ space, disabled }: { space: string | null; disabled: boolean }) {
  const { chat: t } = useTexts()
  const clear = useClear(space)
  const { run, working, problem, clear: forget } = useAction()
  const [asking, setAsking] = useState(false)
  return (
    <>
      <IconButton icon="trash" label={t.clear.open} onPress={() => setAsking(true)} disabled={disabled} />
      <ConfirmationDialog
        visible={asking}
        title={t.clear.title}
        message={t.clear.message}
        warning={problem ?? t.clear.warning}
        confirmLabel={t.clear.confirm}
        confirming={working}
        onConfirm={() => void run(clear).then((done) => done && setAsking(false))}
        onCancel={() => {
          setAsking(false)
          forget()
        }}
      />
    </>
  )
}

const useStyles = makeStyles(({ spacing, sizes }) => ({
  header: { gap: spacing[8] },
  lines: { flexGrow: 1, paddingHorizontal: sizes.gutter, paddingTop: spacing[12], paddingBottom: spacing[16], gap: spacing[16] },
}))
