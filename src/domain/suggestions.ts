/**
 * What the API offers to do with a memory that was just saved. It lives only in
 * memory, and nothing happens until the person confirms it.
 */
export type Suggestion = ContactSuggestion | ChecklistSuggestion

export interface ContactSuggestion {
  id: string
  type: 'CREATE_CONTACT'
  name: string
  /** With its country if the API is sure of it, or as it was written. */
  phone: string
}

export interface ChecklistSuggestion {
  id: string
  type: 'CREATE_CHECKLIST'
  /** With the ids of the API, so that confirming twice never makes two lists. */
  items: { id: string; text: string }[]
}
