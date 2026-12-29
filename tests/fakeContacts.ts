interface Form {
  contact: unknown
  options: unknown
  /** The person closes it. `true` if the phone says that the contact was saved. */
  close: (saved: boolean) => void
  fail: () => void
}

/** The form of a phone to add a contact, in place of the native half of `expo-contacts`. */
class FakeContacts {
  forms: Form[] = []
  status: 'granted' | 'denied' | 'undetermined' = 'undetermined'
  /** Everything that was called, to know that nobody asks for permission or reads the contacts. */
  calls: string[] = []

  reset(): void {
    Object.assign(this, { forms: [], status: 'undetermined', calls: [] })
  }

  readonly module = {
    ContactNext: {
      presentCreateForm: (contact: unknown, options: unknown) => {
        this.calls.push('presentCreateForm')
        return new Promise<boolean>((resolve, reject) => {
          this.forms.push({ contact, options, close: resolve, fail: () => reject(new Error('No activity found')) })
        })
      },
    },
    getPermissionsAsync: async () => {
      this.calls.push('getPermissionsAsync')
      return { status: this.status, granted: this.status === 'granted' }
    },
    requestPermissionsAsync: async () => {
      this.calls.push('requestPermissionsAsync')
      return { status: this.status, granted: this.status === 'granted' }
    },
  }
}

export const addressBook = new FakeContacts()
