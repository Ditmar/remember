import { screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

it('opens the catalogue without an account, with every component', async () => {
  await renderRouter('./src/app', { initialUrl: '/catalogue' })
  expect(await screen.findByRole('heading', { name: 'Component catalogue' })).toBeOnTheScreen()
  expect(screen.getByRole('heading', { name: 'Confirmation dialog' })).toBeOnTheScreen()
})
