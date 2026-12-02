/**
 * Local storage persistence for TaskZA demo data
 * All data is stored as JSON strings under demo_ prefix
 */

const PREFIX = "taskza_demo"

const isBrowser = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined"

export const saveToLocalStorage = <T>(key: string, data: T): void => {
  if (!isBrowser()) return
  try {
    const storageKey = `${PREFIX}_${key}`
    localStorage.setItem(storageKey, JSON.stringify(data))
  } catch (error) {
    console.warn("localStorage save failed", error)
  }
}

export const loadFromLocalStorage = <T>(key: string): T | null => {
  if (!isBrowser()) return null
  try {
    const storageKey = `${PREFIX}_${key}`
    const data = localStorage.getItem(storageKey)
    return data ? JSON.parse(data) : null
  } catch (error) {
    console.warn("localStorage load failed", error)
    return null
  }
}

export const clearDemoData = (): void => {
  if (!isBrowser()) return
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) {
        localStorage.removeItem(key)
      }
    }
  } catch (error) {
    console.warn("localStorage clear failed", error)
  }
}

export const resetDemoData = <T>(key: string, initialData: T): void => {
  saveToLocalStorage(key, initialData)
}

export const getDemoDataKeys = (): string[] => {
  if (!isBrowser()) return []
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) {
        keys.push(key)
      }
    }
    return keys
  } catch (error) {
    console.warn("localStorage key enumeration failed", error)
    return []
  }
}
