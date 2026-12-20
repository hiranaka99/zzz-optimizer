export * from './calc'
export * from './construction'
export * from './read'
export * from './transform'
export * from './type'

import { customOps } from '../util'
import { arithmetic, branching } from './formula'

export const calculation = {
  arithmetic,
  branching,
  custom: (name: string, args: (string | number)[]) =>
    customOps[name].calc(args),
}
