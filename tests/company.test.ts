import { dateOfDay, dayOfDate, isDay, readAmount, showMoney, writeAmount } from '@/domain/company'

describe('amounts', () => {
  it('are written as in each language, without losing a cent', () => {
    expect(showMoney('1250.00', 'BOB', ',')).toBe('Bs 1.250,00')
    expect(showMoney('1250.00', 'BOB', '.')).toBe('Bs 1,250.00')
    expect(showMoney('123456789012345.67', 'USD', ',')).toBe('$us 123.456.789.012.345,67')
    expect(showMoney('25', 'PEN', ',')).toBe('PEN 25')
    expect(showMoney('35.5', 'BOB', ',')).toBe('Bs 35,50')
    expect(showMoney('0.0125', 'BOB', ',')).toBe('Bs 0,0125')
    expect(showMoney('999', 'EUR', ',')).toBe('€ 999')
  })

  it.each([
    ['1.250,50', ',', '1250.50'], ['1250,5', ',', '1250.5'], ['1250.5', ',', '1250.5'], ['1.250', ',', '1250'], ['1,125', ',', '1.125'], ['1.250.000', ',', '1250000'], ['1,250,000', ',', '1250000'],
    ['1,250.50', '.', '1250.50'], ['1,250', '.', '1250'], ['1.125', '.', '1.125'], ['0.125', ',', '0.125'], [' 50 ', ',', '50'],
  ])('reads %s where %s is for the cents', (written, decimal, amount) => expect(readAmount(written, 4, decimal)).toBe(amount))

  it.each(['', 'abc', '-5', '1,2,3', '1.250,000,5', '1.250,000', '12,5.3', '12.34567', '1234567890', '5 kg', '1..5'])('does not read “%s”', (written) => expect(readAmount(written, 4, '.')).toBeNull())

  it('are read back as they were written in a field', () => {
    for (const decimal of ['.', ',']) for (const amount of ['1.125', '0.5', '1250', '12.3456', '1000.001']) expect(readAmount(writeAmount(amount, decimal), 4, decimal)).toBe(amount)
  })
})

it('days have no time, whatever the zone of the phone', () => {
  for (const day of ['2027-01-08', '2028-02-29', '2027-03-28', '2027-10-31']) expect(dayOfDate(dateOfDay(day))).toBe(day)
  expect(dateOfDay('2027-01-08').getDate()).toBe(8)
  expect(isDay('2027-01-08T00:00:00.000Z')).toBe(true)
  expect(isDay('2027-01-08T14:03:00.000Z')).toBe(false)
})
