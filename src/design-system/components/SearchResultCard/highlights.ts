/** As the API returns them: positions counted like JavaScript string indexes, with `end` excluded. */
export interface HighlightRange {
  start: number
  end: number
}

export interface TextPart {
  text: string
  highlighted: boolean
}

/**
 * Splits the text without ever losing or repeating a character: joining the
 * parts always gives back the original words, even if a range is wrong.
 */
export function splitHighlights(text: string, ranges: readonly HighlightRange[]): TextPart[] {
  const parts: TextPart[] = []
  let position = 0
  const valid = ranges
    .filter(({ start, end }) => Number.isInteger(start) && Number.isInteger(end) && start < end)
    .map(({ start, end }) => ({ start: wholeCharacter(text, start, -1), end: wholeCharacter(text, end, 1) }))
    .sort((a, b) => a.start - b.start)

  const add = (end: number, highlighted: boolean) => {
    if (end <= position) return
    parts.push({ text: text.slice(position, end), highlighted })
    position = end
  }
  for (const { start, end } of valid) {
    add(start, false)
    add(end, true)
  }
  add(text.length, false)
  return parts
}

/** Keeps the index inside the text and out of the middle of an emoji. */
function wholeCharacter(text: string, index: number, direction: 1 | -1): number {
  const inside = Math.min(Math.max(index, 0), text.length)
  const splitsPair = /[\uD800-\uDBFF]/.test(text[inside - 1] ?? '') && /[\uDC00-\uDFFF]/.test(text[inside] ?? '')
  return splitsPair ? inside + direction : inside
}
