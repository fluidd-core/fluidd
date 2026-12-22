import { consola } from 'consola'

export type MonacoLanguageWorkerRequestMessage = {
  language: string
  lines: string[]
}

export type MonacoLanguageWorkerResponseMessage<T> =
  | {
      action: 'result'
      result: T
    }
  | {
      action: 'error'
      error?: unknown
    }

export type ReduceState<T> = {
  current?: T
  result: T[]
}

export type StackReduceState<U, T> = {
  stack: U[]
  result: T[]
}

export const getFirstNonWhitespaceColumn = (line: string): number => {
  const match = /\S/.exec(line)

  return match ? match.index + 1 : 1
}

export const getLastNonWhitespaceColumn = (line: string): number => {
  const match = /\S\s*$/.exec(line)

  return match ? match.index + 2 : 1
}

export const handleLanguageRequests = <T>(
  name: string,
  handlers: Partial<Record<string, (lines: string[]) => T>>
) => {
  const send = (message: MonacoLanguageWorkerResponseMessage<T>) => self.postMessage(message)

  self.onmessage = (event: MessageEvent<MonacoLanguageWorkerRequestMessage>) => {
    const { language, lines } = event.data

    try {
      const handler = handlers[language]

      if (!handler) {
        throw new Error(`Unsupported language: ${language}`)
      }

      send({ action: 'result', result: handler(lines) })
    } catch (error) {
      consola.error(`[${name}] error in worker`, error)

      send({ action: 'error', error })
    }
  }
}
