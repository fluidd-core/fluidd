/**
 * @vitest-environment jsdom
 */
import Vue from 'vue'
import { ConfirmPlugin } from '../confirm'
import i18n from '../i18n'
import vuetify from '../vuetify'

Vue.use(ConfirmPlugin)

// Not implemented by jsdom
class IntersectionObserverStub {
  constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}

  observe() {
    setTimeout(() => this.callback([{ isIntersecting: true }]))
  }

  disconnect() {}
}

describe('$confirm', () => {
  let root: Vue

  const getDialog = () => document.querySelector<HTMLElement>('[role="dialog"]')

  const clickButton = (text: string) => {
    const button = [
      ...document.querySelectorAll<HTMLElement>('[role="dialog"] .v-card__actions button')
    ].find(element => element.textContent?.trim() === text)

    button?.click()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('IntersectionObserver', IntersectionObserverStub)

    document.body.innerHTML = '<div data-app="true"><div id="root"></div></div>'

    root = new Vue({ i18n, vuetify, render: h => h('div') }).$mount('#root')
  })

  afterEach(() => {
    root.$destroy()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each([
    ['Yes', true],
    ['No', false]
  ])('resolves the default button "%s" to %s', async (text, expected) => {
    const result = root.$confirm('message')
    await Vue.nextTick()

    clickButton(text)

    expect(await result).toBe(expected)
  })

  it('resolves a custom button to its value', async () => {
    const result = root.$confirm({
      message: 'message',
      buttons: [
        { text: 'Save it', value: 'save' },
        { text: 'Drop it', value: 'discard' }
      ]
    })
    await Vue.nextTick()

    clickButton('Drop it')

    expect(await result).toBe('discard')
  })

  it('resolves to undefined for a custom button without a value', async () => {
    const result = root.$confirm({
      message: 'message',
      buttons: [{ text: 'Go back' }, { text: 'Save it', value: 'save' }]
    })
    await Vue.nextTick()

    clickButton('Go back')

    expect(await result).toBeUndefined()
  })

  it('shows the title and message passed as options', async () => {
    root.$confirm({ title: 'A title', message: 'A message' })
    await Vue.nextTick()

    expect(getDialog()?.querySelector('.v-card__title')?.textContent).toContain('A title')
    expect(getDialog()?.querySelector('.v-card__text')?.textContent).toContain('A message')
  })

  it('resolves to undefined when dismissed with Esc', async () => {
    const result = root.$confirm('message')
    await Vue.nextTick()

    getDialog()?.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 27 }))

    expect(await result).toBeUndefined()
  })

  it('closes and resolves to undefined when the signal is aborted', async () => {
    const abortController = new AbortController()

    const result = root.$confirm({ message: 'message', signal: abortController.signal })
    await Vue.nextTick()

    expect(getDialog()).not.toBeNull()

    abortController.abort()

    expect(await result).toBeUndefined()

    await vi.advanceTimersByTimeAsync(1000)

    expect(getDialog()).toBeNull()
  })

  it('does not open when the signal is already aborted', async () => {
    const result = root.$confirm({ message: 'message', signal: AbortSignal.abort() })
    await Vue.nextTick()

    expect(getDialog()).toBeNull()
    expect(await result).toBeUndefined()
  })

  it('keeps the result when the signal is aborted after closing', async () => {
    const abortController = new AbortController()

    const result = root.$confirm({ message: 'message', signal: abortController.signal })
    await Vue.nextTick()

    clickButton('Yes')
    abortController.abort()

    expect(await result).toBe(true)
  })

  it('renders the message as plain text', async () => {
    const message = '<img src="x" onerror="alert(1)">'

    root.$confirm(message)
    await Vue.nextTick()

    expect(getDialog()?.textContent).toContain(message)
    expect(getDialog()?.querySelector('img')).toBeNull()
  })

  it('focuses the last button', async () => {
    root.$confirm('message')
    await Vue.nextTick()
    await vi.advanceTimersByTimeAsync(0)

    expect(document.activeElement?.textContent?.trim()).toBe('Yes')
  })

  it('does not focus a button when aborted right after opening', async () => {
    const abortController = new AbortController()

    const result = root.$confirm({ message: 'message', signal: abortController.signal })
    abortController.abort()
    await result
    await vi.advanceTimersByTimeAsync(0)

    expect(document.activeElement).toBe(document.body)
  })

  it('removes the dialog after it closes', async () => {
    const result = root.$confirm('message')
    await Vue.nextTick()

    expect(getDialog()).not.toBeNull()

    clickButton('Yes')
    await result
    await vi.advanceTimersByTimeAsync(1000)

    expect(getDialog()).toBeNull()
  })
})
