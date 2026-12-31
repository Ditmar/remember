import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Button, EmptyState, SearchField, SettingRow } from '@/design-system'
import { useTexts } from '@/ui/ServicesProvider'
import { Loaded } from '@/ui/Loaded'
import { useDebounced } from '@/ui/useDebounced'
import { CompanyScreen } from './CompanyScreen'
import { useCompany, useCustomers } from './queries'
import { useCompanyTexts } from './useCompanyTexts'

export function CustomersScreen() {
  const router = useRouter()
  const { company } = useTexts()
  const t = company.customers
  const { since } = useCompanyTexts()
  const [written, setWritten] = useState('')
  const query = useDebounced(written.trim(), 300)
  const found = useCustomers(query)
  const canSell = useCompany().data?.can.includes('sell')
  return (
    <CompanyScreen
      title={company.links.customers}
      footer={canSell && <Button icon="plus" label={t.add} onPress={() => router.push('/company/customer/new')} />}
    >
      <SearchField label={t.search} placeholder={t.search} value={written} onChangeText={setWritten} onSubmit={() => {}} />
      <Loaded query={{ data: found.items, error: found.error, isFetching: found.isFetching, refetch: found.refetch }} failed={company.failed}>
        {(items) => (
          <>
            {items.length === 0 && (query ? <EmptyState icon="search" title={t.notFound} message={t.search} /> : <EmptyState icon="people" title={t.none.title} message={t.none.message} />)}
            {items.map(({ id, name, phone, lastMessageAt }) => (
              <SettingRow
                key={id}
                icon="person"
                title={name}
                helper={[phone, lastMessageAt ? t.lastMessage(since(lastMessageAt)) : t.noMessages].filter(Boolean).join(' · ')}
                onPress={() => router.push({ pathname: '/company/customer/[id]', params: { id } })}
              />
            ))}
            {found.hasNextPage && <Button variant="text" label={t.more} onPress={() => void found.fetchNextPage()} loading={found.isFetchingNextPage} />}
          </>
        )}
      </Loaded>
    </CompanyScreen>
  )
}
