const abortSignalAny = (iterable: Iterable<AbortSignal>): AbortSignal => {
  const signals = [...iterable]

  if ('any' in AbortSignal && typeof AbortSignal.any === 'function') {
    return AbortSignal.any(signals)
  }

  const controller = new AbortController()

  const abortedSignal = signals.find(signal => signal.aborted)

  if (abortedSignal) {
    controller.abort(abortedSignal.reason)

    return controller.signal
  }

  const handleAbort = (event: Event) => {
    for (const signal of signals) {
      signal.removeEventListener('abort', handleAbort)
    }

    controller.abort((event.target as AbortSignal).reason)
  }

  for (const signal of signals) {
    signal.addEventListener('abort', handleAbort)
  }

  return controller.signal
}

export default abortSignalAny
