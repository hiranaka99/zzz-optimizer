import { CharacterLoading } from '@genshin-optimizer/zzz/ui/character-loading'
import { type ComponentType, lazy, Suspense } from 'react'

const PageCharacters = lazy(
  () =>
    import('@genshin-optimizer/zzz/page-characters') as unknown as Promise<{
      default: ComponentType
    }>
)

export function CharactersRoute() {
  return (
    <Suspense fallback={<CharacterLoading />}>
      <PageCharacters />
    </Suspense>
  )
}
