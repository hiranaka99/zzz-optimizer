export type UnArray<A> = A extends readonly (infer T)[] ? T : never
