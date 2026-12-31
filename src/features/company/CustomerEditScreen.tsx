import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import type { CustomerContent } from '@/api/companies'
import { Button, ChoiceChips, ConfirmationDialog, Notice, Text, TextArea, TextField } from '@/design-system'
import type { Company, Customer } from '@/domain/company'
import { hasCode } from '@/domain/errors'
import { nameOf } from '@/domain/space'
import { Loaded } from '@/ui/Loaded'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useAction } from '../spaces/useAction'
import { CompanyScreen } from './CompanyScreen'
import { refreshCompany, useCompany, useCompanySpace, useCustomer } from './queries'
import { useCompanyTexts } from './useCompanyTexts'
import { useNew } from './useNew'

/** Without `id`, a new one. */
export function CustomerEditScreen({ id }: { id?: string }) {
  const router = useRouter()
  const { company: t } = useTexts()
  const company = useCompany()
  const customer = useCustomer(id)
  return (
    <CompanyScreen title={id ? t.customers.edit : t.customers.add} parent="/company/customers">
      <Loaded query={company} failed={t.failed}>
        {(ready) =>
          id ? (
            <Loaded
              query={customer}
              failed={t.failed}
              missing={{ icon: 'person', title: t.missing, message: t.missingHelp, label: t.links.customers, onPress: () => router.dismissTo('/company/customers') }}
            >
              {(current) => <Form key={id} company={ready} loaded={current} />}
            </Loaded>
          ) : (
            <Form company={ready} />
          )
        }
      </Loaded>
    </CompanyScreen>
  )
}

function Form({ company: { can }, loaded }: { company: Company; loaded?: Customer }) {
  const router = useRouter()
  const client = useQueryClient()
  const { companies } = useServices()
  const { show } = useSnackbar()
  const { id: space } = useCompanySpace()
  const { company, spaces } = useTexts()
  const t = company.customers
  const { members } = useCompanyTexts()
  const { run, working, problem, clear } = useAction()
  /** As it was when this was opened: what others change meanwhile must not be lost. */
  const [current] = useState(loaded)
  const [name, setName] = useState(current?.name ?? '')
  const [phone, setPhone] = useState(current?.phone ?? '')
  const [email, setEmail] = useState(current?.email ?? '')
  const [note, setNote] = useState(current?.note ?? '')
  const [responsible, setResponsible] = useState<string | null | undefined>(current?.responsibleId)
  const [wrong, setWrong] = useState<{ name?: string; phone?: string; email?: string }>({})
  const [asking, setAsking] = useState(false)
  const create = useNew<CustomerContent, Customer>(
    (id, content) => companies.saveCustomer(space, id, content, null),
    (id, content, saved) => companies.saveCustomer(space, id, content, saved.updatedAt),
  )
  const me = members.find(({ isYou }) => isYou)?.userId

  const save = () => {
    const content: CustomerContent = {
      name: name.trim(), phone: phone.trim() || null, email: email.trim().toLowerCase() || null, note: note.trim() || null,
      ...(responsible !== undefined && { responsibleId: responsible }),
    }
    const problems = {
      ...(!content.name && { name: t.noName }),
      ...(content.phone && !/^\+?[\d\s().-]{5,25}$/.test(content.phone) && { phone: t.wrongPhone }),
      ...(content.email && !/^\S+@\S+\.\S+$/.test(content.email) && { email: t.wrongEmail }),
    }
    setWrong(problems)
    if (Object.keys(problems).length > 0) return
    void run(
      async () => {
        try {
          const saved = current ? await companies.saveCustomer(space, current.id, content, current.updatedAt) : await create(content)
          await refreshCompany(client)
          show({ tone: 'success', message: company.saved }, { onNextScreen: true })
          if (current) router.back()
          else router.replace({ pathname: '/company/customer/[id]', params: { id: saved.id } })
        } catch (error) {
          if (!hasCode(error, 'conflict') || !error.fields.phone) throw error
          setWrong({ phone: t.samePhone })
        }
      },
      { conflict: company.changed },
    )
  }
  const remove = () =>
    run(async () => {
      if (current) await companies.removeCustomer(space, current.id)
      setAsking(false)
      show({ tone: 'success', message: t.removed }, { onNextScreen: true })
      router.dismissTo('/company/customers')
      await refreshCompany(client)
    })
  const field = (key: keyof typeof wrong, set: (value: string) => void) => ({
    onChangeText(value: string) {
      set(value)
      setWrong(({ [key]: _, ...others }) => others)
    },
    ...(wrong[key] !== undefined && { error: wrong[key] }),
    disabled: working,
  })
  return (
    <>
      <TextField label={t.name} value={name} {...field('name', setName)} maxLength={120} autoCapitalize="words" />
      <TextField label={t.phone} value={phone} {...field('phone', setPhone)} maxLength={25} inputMode="tel" />
      <TextField label={t.email} value={email} {...field('email', setEmail)} maxLength={254} inputMode="email" autoCapitalize="none" autoCorrect={false} />
      <TextArea label={t.note} value={note} onChangeText={setNote} maxLength={2000} disabled={working} />
      {can.includes('see_all') && members.length > 1 && (
        <>
          <Text variant="label">{t.responsible}</Text>
          <ChoiceChips
            label={t.responsible}
            options={[...members.map((member) => ({ value: member.userId, label: nameOf(member) })), { value: '', label: t.nobody }]}
            value={(responsible === undefined ? me : responsible) ?? ''}
            onChange={(next) => setResponsible(next || null)}
            disabled={working}
          />
        </>
      )}
      {problem !== undefined && !asking && <Notice tone="error" title={company.cantDo} message={problem} />}
      <Button label={company.save} onPress={save} loading={working && !asking} />
      {current && can.includes('delete') && <Button variant="dangerText" label={t.remove} onPress={() => setAsking(true)} disabled={working} />}
      {current && (
        <ConfirmationDialog
          visible={asking}
          title={t.confirmRemove(current.name)}
          message={t.removeMessage}
          {...(problem !== undefined && { warning: problem })}
          confirmLabel={working ? spaces.working : t.remove}
          confirming={working}
          onConfirm={() => void remove()}
          onCancel={() => {
            setAsking(false)
            clear()
          }}
        />
      )}
    </>
  )
}
