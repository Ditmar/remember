/** Vectors copied from the Figma file. The view box is 24 unless `box` says otherwise. */
interface IconShape {
  d: string
  stroke: number
  box?: number
}

export const shapes = {
  home: { stroke: 1.8, d: 'M3 10L12 3L21 10V21H15V14H9V21H3V10Z' },
  note: { stroke: 1.8, d: 'M9 7H15M9 11H15M5 3H19V21H5V3Z' },
  plus: { stroke: 1.8, d: 'M12 5V19M5 12H19' },
  search: { stroke: 1.8, d: 'M21 21L16 16M18 10a8 8 0 1 1-16 0a8 8 0 0 1 16 0Z' },
  clock: { stroke: 1.8, d: 'M12 7V12L15 14M22 12a10 10 0 1 1-20 0a10 10 0 0 1 20 0Z' },
  /** Not in the Figma file yet: drawn to match. */
  bell: { stroke: 1.65, d: 'M6 9.5a6 6 0 0 1 12 0C18 15 20.5 17 20.5 17H3.5C3.5 17 6 15 6 9.5ZM10 20.5a2.3 2.3 0 0 0 4 0' },
  /** Not in the Figma file yet: drawn to match. */
  microphone: { stroke: 1.65, d: 'M12 3a3 3 0 0 1 3 3V11a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21H15' },
  /** Not in the Figma file yet: drawn to match. */
  stop: { stroke: 1.8, d: 'M8 7H16A1 1 0 0 1 17 8V16A1 1 0 0 1 16 17H8A1 1 0 0 1 7 16V8A1 1 0 0 1 8 7Z' },
  back: { stroke: 1.8, d: 'M15.5 5L8.5 12L15.5 19' },
  chevron: { stroke: 1.8, d: 'M8.5 5L15.5 12L8.5 19' },
  close: { stroke: 1.8, d: 'M6 6L18 18M6 18L18 6' },
  check: { stroke: 1.8, d: 'M5 13L9 17L19 7' },
  camera: {
    stroke: 1.65,
    d: 'M14 4H10L8 7H5A2 2 0 0 0 3 9V17A2 2 0 0 0 5 19H19A2 2 0 0 0 21 17V9A2 2 0 0 0 19 7H16L14 4ZM15.5 13a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0Z',
  },
  gallery: {
    stroke: 1.7,
    d: 'M3 16V6A2 2 0 0 1 5 4H19A2 2 0 0 1 21 6V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18V16ZM3 16L8 11L13 16L16 13L21 18M17 9a1 1 0 1 1-2 0a1 1 0 0 1 2 0Z',
  },
  calendar: {
    stroke: 1.65,
    d: 'M7 3V7M17 3V7M4 10H20M6 5H18A2 2 0 0 1 20 7V19A2 2 0 0 1 18 21H6A2 2 0 0 1 4 19V7A2 2 0 0 1 6 5Z',
  },
  person: {
    stroke: 1.2375,
    box: 18,
    d: 'M3.75 15.75V14.25A3 3 0 0 1 6.75 11.25H11.25A3 3 0 0 1 14.25 14.25V15.75M12 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z',
  },
  /** Not in the Figma file yet: drawn to match. */
  document: { stroke: 1.65, d: 'M6 3H14L19 8V21H6V3ZM14 3V8H19M9 13H16M9 17H16' },
  /** Not in the Figma file yet: drawn to match. */
  people: { stroke: 1.65, d: 'M3 20V18A4 4 0 0 1 7 14H11A4 4 0 0 1 15 18V20M12.5 7.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0ZM16 4.2a3.5 3.5 0 0 1 0 6.6M18 14.3A4 4 0 0 1 21 18V20' },
  /** Not in the Figma file yet: drawn to match. */
  item: { stroke: 1.65, d: 'M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3ZM4 7.5L12 12L20 7.5M12 12V21' },
  place: {
    stroke: 1.2375,
    box: 18,
    d: 'M14.25 7.5C14.25 11.25 9 15.75 9 15.75C9 15.75 3.75 11.25 3.75 7.5A5.25 5.25 0 0 1 14.25 7.5ZM10.875 7.5a1.875 1.875 0 1 1-3.75 0a1.875 1.875 0 0 1 3.75 0Z',
  },
  settings: {
    stroke: 1.55,
    d: 'M19.21 9.02L19.6 10.24L21.75 10.3V13.7L19.6 13.76L19.21 14.98L18.62 16.13L20.1 17.69L17.69 20.1L16.13 18.62L14.98 19.21L13.76 19.6L13.7 21.75H10.3L10.24 19.6L9.02 19.21L7.87 18.62L6.31 20.1L3.9 17.69L5.38 16.13L4.79 14.98L4.4 13.76L2.25 13.7V10.3L4.4 10.24L4.79 9.02L5.38 7.87L3.9 6.31L6.31 3.9L7.87 5.38L9.02 4.79L10.24 4.4L10.3 2.25H13.7L13.76 4.4L14.98 4.79L16.13 5.38L17.69 3.9L20.1 6.31L18.62 7.87L19.21 9.02ZM15.2 12a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 0 1 6.4 0Z',
  },
  send: { stroke: 1.8, d: 'M12 20V4.5M5.5 11L12 4.5L18.5 11' },
  chat: { stroke: 1.65, d: 'M5 4H19A2 2 0 0 1 21 6V15A2 2 0 0 1 19 17H11L6 21V17H5A2 2 0 0 1 3 15V6A2 2 0 0 1 5 4ZM8 8.5H16M8 12.5H13' },
  export: { stroke: 1.65, d: 'M12 3V15M16 11L12 15L8 11M4 16V20A1 1 0 0 0 5 21H19A1 1 0 0 0 20 20V16' },
  signOut: { stroke: 1.65, d: 'M13 4H6A2 2 0 0 0 4 6V18A2 2 0 0 0 6 20H13M10 12H21M17 16L21 12L17 8' },
  edit: { stroke: 1.8, d: 'M14 5.5L17.5 9M3.5 19.5L4.5 15L17 2.5L20.5 6L8 18.5L3.5 19.5Z' },
  trash: { stroke: 1.65, d: 'M4 6H20M10 3H14M18 6L17 20H7L6 6M10 10V16M14 10V16' },
  warning: {
    stroke: 1.6,
    d: 'M12 9V13M12 16H12.01M10.3 4.6L2.7 18A1.3 1.3 0 0 0 3.8 20H20.2A1.3 1.3 0 0 0 21.3 18L13.7 4.6A2 2 0 0 0 10.3 4.6Z',
  },
  error: { stroke: 1.6, d: 'M12 7V13M12 16H12.01M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0Z' },
  spinner: { stroke: 1.7, d: 'M12 3a9 9 0 1 1-9 9' },
} satisfies Record<string, IconShape>

export type IconName = keyof typeof shapes

export const iconNames = Object.keys(shapes) as IconName[]
