export type GlobalMessageType = "success" | "error"

export interface GlobalMessagePayload {
  id: number
  type: GlobalMessageType
  text: string
  duration: number
}

type GlobalMessageListener = (message: GlobalMessagePayload) => void

const listeners = new Set<GlobalMessageListener>()

export const subscribeGlobalMessage = (listener: GlobalMessageListener) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const showGlobalMessage = (
  type: GlobalMessageType,
  text: string,
  duration = 2200
) => {
  const message = {
    id: Date.now(),
    type,
    text,
    duration,
  }

  listeners.forEach((listener) => listener(message))
}
