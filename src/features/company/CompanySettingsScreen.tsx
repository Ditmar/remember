import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { useRef, useState } from 'react'
import { Button, ChoiceChips, Notice, Text, TextField } from '@/design-system'
import { attentionSettings, type Company, companyPermissions, type CompanyPermission, type CompanySettings, type ConfigurableRole, configurableRoles } from '@/domain/company'
import { Loaded } from '@/ui/Loaded'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useAction } from '../spaces/useAction'
import { Card, CompanyScreen, Muted, Title } from './CompanyScreen'
import { refreshCompany, useCompany, useCompanySpace } from './queries'

/** What changes from one trade to another, and what each role can do. */
export function CompanySettingsScreen() {
  const { company: t } = useTexts()
  const query = useCompany()
  return (
    <CompanyScreen title={t.links.settings}>
      <Loaded query={query} failed={t.failed}>
        {(company) => (
          <>
            <General company={company} />
            <Title>{t.settings.permissions}</Title>
            <Muted>{t.settings.permissionsHint}</Muted>
            {configurableRoles.map((role) => (
              <RolePermissions key={role} role={role} company={company} />
            ))}
            <Departments company={company} />
          </>
        )}
      </Loaded>
    </CompanyScreen>
  )
}

/** Up to when each number makes sense. The same as in the API. */
const most = { unansweredHours: 720, quoteDays: 365, deliveryDays: 60, silentDays: 730 }

function General({ company: { settings } }: { company: Company }) {
  const client = useQueryClient()
  const { companies } = useServices()
  const { show } = useSnackbar()
  const { id: space } = useCompanySpace()
  const { company } = useTexts()
  const t = company.settings
  const { run, working, problem } = useAction()
  const [currency, setCurrency] = useState(settings.currency)
  const [fields, setFields] = useState(settings.fields.join(', '))
  const [numbers, setNumbers] = useState(() => attentionSettings.map((name) => String(settings[name])))
  const [checked, setChecked] = useState(false)
  const names = [...new Set(fields.split(',').map((name) => name.trim()).filter(Boolean))]
  const isWrong = (index: number) => {
    const name = attentionSettings[index]!
    const value = Number(numbers[index])
    return !/^\d{1,3}$/.test(numbers[index]!.trim()) || value > most[name] || (value === 0 && name !== 'deliveryDays')
  }
  const wrong = { currency: !/^[A-Za-z]{3}$/.test(currency.trim()), fields: names.length > 8 || names.some((name) => name.length > 40), numbers: numbers.some((_, index) => isWrong(index)) }
  const send = (changes: Partial<CompanySettings>) =>
    void run(async () => {
      await companies.change(space, { settings: changes })
      show({ tone: 'success', message: company.saved })
      await refreshCompany(client)
    })
  const save = () => {
    setChecked(true)
    if (wrong.currency || wrong.fields || wrong.numbers) return
    send({ currency: currency.trim().toUpperCase(), fields: names, ...Object.fromEntries(attentionSettings.map((name, index) => [name, Number(numbers[index])])) })
  }
  const here = new Intl.DateTimeFormat().resolvedOptions().timeZone
  const region = getLocales()[0]?.regionCode
  return (
    <>
      <TextField label={t.currency} value={currency} onChangeText={setCurrency} {...(checked && wrong.currency && { error: company.form.wrongCurrency })} maxLength={3} autoCapitalize="characters" autoCorrect={false} disabled={working} />
      <TextField label={t.fields} helper={t.fieldsHint} value={fields} onChangeText={setFields} {...(checked && wrong.fields && { error: t.tooMany })} maxLength={400} disabled={working} />
      <Title>{t.attention}</Title>
      {attentionSettings.map((name, index) => (
        <TextField
          key={name}
          label={t[name]}
          value={numbers[index]!}
          onChangeText={(value) => setNumbers((all) => all.map((one, place) => (place === index ? value : one)))}
          {...(checked && isWrong(index) && { error: t.wrongNumber })}
          inputMode="numeric"
          maxLength={3}
          disabled={working}
        />
      ))}
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
      <Button label={company.save} onPress={save} loading={working} />
      <Muted>{t.zone(settings.timeZone)}</Muted>
      {here && here !== settings.timeZone && (
        <Button variant="text" label={t.useZone(here)} onPress={() => send({ timeZone: here, ...(region && { region }) })} disabled={working} />
      )}
    </>
  )
}

function RolePermissions({ role, company: { permissions } }: { role: ConfigurableRole; company: Company }) {
  const client = useQueryClient()
  const { companies } = useServices()
  const { id: space } = useCompanySpace()
  const { company, spaces } = useTexts()
  const { run, working, problem } = useAction()
  const mine = permissions[role]
  const toggle = (permission: CompanyPermission) =>
    void run(async () => {
      const next = companyPermissions.filter((one) => (one === permission ? !mine.includes(one) : mine.includes(one)))
      await companies.change(space, { permissions: { [role]: next } })
      await refreshCompany(client)
    })
  return (
    <Card>
      <Text variant="label">{spaces.roles[role]}</Text>
      <ChoiceChips
        label={spaces.changeRole(spaces.roles[role])}
        options={companyPermissions.map((value) => ({ value, label: company.settings.can[value] }))}
        values={mine}
        onToggle={toggle}
        disabled={working}
      />
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
    </Card>
  )
}

function Departments({ company: { departments } }: { company: Company }) {
  const client = useQueryClient()
  const { companies } = useServices()
  const { id: space } = useCompanySpace()
  const { company } = useTexts()
  const t = company.settings
  const { run, working, problem } = useAction()
  const [name, setName] = useState('')
  const [empty, setEmpty] = useState(false)
  const id = useRef<string | null>(null)
  const add = () => {
    if (!name.trim()) return setEmpty(true)
    void run(async () => {
      id.current ??= Crypto.randomUUID()
      await companies.saveDepartment(space, id.current, name.trim())
      id.current = null
      setName('')
      await refreshCompany(client)
    })
  }
  const remove = (departmentId: string) =>
    void run(async () => {
      await companies.removeDepartment(space, departmentId)
      await refreshCompany(client)
    })
  return (
    <>
      <Title>{t.departments}</Title>
      {departments.map((one) => (
        <Card key={one.id}>
          <Text variant="label">{one.name}</Text>
          <Button variant="dangerText" label={t.removeDepartment(one.name)} onPress={() => remove(one.id)} disabled={working} />
        </Card>
      ))}
      <TextField
        label={t.newDepartment}
        value={name}
        onChangeText={(value) => {
          setName(value)
          setEmpty(false)
        }}
        {...(empty && { error: company.customers.noName })}
        maxLength={120}
        disabled={working}
      />
      {problem !== undefined && <Notice tone="error" title={company.cantDo} message={problem} />}
      <Button variant="secondary" icon="plus" label={t.addDepartment} onPress={add} loading={working} />
    </>
  )
}
