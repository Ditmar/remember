import { splitHighlights } from '@/design-system/components/SearchResultCard/highlights'

const highlighted = (text: string, ranges: { start: number; end: number }[]) =>
  splitHighlights(text, ranges)
    .filter((part) => part.highlighted)
    .map((part) => part.text)

describe('splitHighlights', () => {
  it('splits the text around the answer', () => {
    expect(splitHighlights('I lent it to Carlos on Sunday', [{ start: 13, end: 19 }])).toEqual([
      { text: 'I lent it to ', highlighted: false },
      { text: 'Carlos', highlighted: true },
      { text: ' on Sunday', highlighted: false },
    ])
  })

  it('works at both ends and without ranges', () => {
    expect(highlighted('Ana called', [{ start: 0, end: 3 }])).toEqual(['Ana'])
    expect(highlighted('Call Ana', [{ start: 5, end: 8 }])).toEqual(['Ana'])
    expect(splitHighlights('Ana', [])).toEqual([{ text: 'Ana', highlighted: false }])
    expect(splitHighlights('', [{ start: 0, end: 3 }])).toEqual([])
  })

  it('counts emoji as the API does, like string indexes', () => {
    const text = '🪜 lent to Carlos 👍🏽'
    const start = text.indexOf('Carlos')
    expect(start).toBe(11)
    expect(highlighted(text, [{ start, end: start + 6 }])).toEqual(['Carlos'])
  })

  it('never cuts an emoji in half', () => {
    expect(highlighted('a🪜b', [{ start: 2, end: 4 }])).toEqual(['🪜b'])
    expect(highlighted('a🪜b', [{ start: 0, end: 2 }])).toEqual(['a🪜'])
  })

  it('orders and joins ranges that overlap', () => {
    const ranges = [
      { start: 4, end: 8 },
      { start: 0, end: 2 },
      { start: 6, end: 9 },
    ]
    expect(highlighted('0123456789', ranges).join('|')).toBe('01|4567|8')
  })

  it('keeps the original words whatever the ranges say', () => {
    const text = 'Keys 🔑 in the drawer'
    const wrong = [
      { start: -5, end: 3 },
      { start: 15, end: 900 },
      { start: 9, end: 4 },
      { start: 50, end: 60 },
      { start: NaN, end: 3 },
      { start: 1.5, end: 3 },
      { start: 6, end: 6 },
    ]
    const parts = splitHighlights(text, wrong)
    expect(parts.map((part) => part.text).join('')).toBe(text)
    expect(parts.every((part) => part.text.length > 0)).toBe(true)
  })
})
