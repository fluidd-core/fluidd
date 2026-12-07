import {
  awaitInitialHistoryList,
  resetInitialHistoryList,
  trackInitialHistoryList
} from '../helpers'

const createDeferred = <T>() => {
  let resolveDeferred!: (value: T) => void
  let rejectDeferred!: (reason?: unknown) => void

  const promise = new Promise<T>((resolve, reject) => {
    resolveDeferred = resolve
    rejectDeferred = reject
  })

  return { promise, resolve: resolveDeferred, reject: rejectDeferred }
}

describe('history helpers', () => {
  afterEach(() => {
    vi.useRealTimers()
    resetInitialHistoryList()
  })

  it('awaits in-flight initial history list before continuing', async () => {
    const initialList = createDeferred<void>()
    let settled = false

    trackInitialHistoryList(initialList.promise)

    const waitPromise = (async () => {
      await awaitInitialHistoryList()
      settled = true
    })()

    await Promise.resolve()
    expect(settled).toBe(false)

    initialList.resolve()
    await waitPromise

    expect(settled).toBe(true)
  })

  it('resolves when initial history list rejects', async () => {
    const initialList = createDeferred<void>()

    trackInitialHistoryList(initialList.promise)

    const waitPromise = awaitInitialHistoryList()

    initialList.reject(new Error('timeout'))

    await expect(waitPromise).resolves.toBeUndefined()
  })

  it('clears pending initialListPromise on reset', async () => {
    const initialList = createDeferred<void>()

    trackInitialHistoryList(initialList.promise)
    resetInitialHistoryList()

    await expect(awaitInitialHistoryList()).resolves.toBeUndefined()
  })

  it('does not clear a newer tracked request when an older one settles', async () => {
    const first = createDeferred<void>()
    const second = createDeferred<void>()
    let secondWaitSettled = false

    trackInitialHistoryList(first.promise)
    const firstWait = awaitInitialHistoryList()

    trackInitialHistoryList(second.promise)

    first.resolve()
    await firstWait

    const waitPromise = (async () => {
      await awaitInitialHistoryList()
      secondWaitSettled = true
    })()

    await Promise.resolve()
    expect(secondWaitSettled).toBe(false)

    second.resolve()
    await waitPromise

    expect(secondWaitSettled).toBe(true)
  })

  it('bounds the wait to 5s when initial history list never settles', async () => {
    vi.useFakeTimers()

    const initialList = createDeferred<void>()
    let settled = false

    trackInitialHistoryList(initialList.promise)

    const waitPromise = (async () => {
      await awaitInitialHistoryList()
      settled = true
    })()

    await vi.advanceTimersByTimeAsync(4999)
    expect(settled).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    await waitPromise
    expect(settled).toBe(true)

    // Subsequent waits should proceed immediately after timeout
    await expect(awaitInitialHistoryList()).resolves.toBeUndefined()
  })
})
