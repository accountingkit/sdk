export type AtLeastOne<T, K extends keyof T = keyof T> = T &
  {
    [P in K]-?: {[Q in P]-?: Exclude<T[Q], undefined>}
  }[K]

export type ExactlyOne<T, K extends keyof T> = {
  [P in K]-?: AtLeastOne<T, P> & Partial<Record<Exclude<K, P>, never>>
}[K]
