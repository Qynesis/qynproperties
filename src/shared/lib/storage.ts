export function readLocal<T>(key: string, fallback: T, validate: (value: unknown) => value is T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`qynesis:${key}`) ?? 'null')
    return validate(value) ? value : fallback
  } catch {
    return fallback
  }
}

export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(`qynesis:${key}`, JSON.stringify(value))
  } catch {
    // The demo also works in browsers that block local storage.
  }
}
