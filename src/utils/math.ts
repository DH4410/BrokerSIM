export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function roundToFifty(value: number): number {
  return Math.max(0, Math.round(value / 50) * 50)
}

export function pick<T>(values: T[]): T {
  return values[Math.floor(Math.random() * values.length)]
}
