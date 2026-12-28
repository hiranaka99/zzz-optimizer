import type {
  AnyNode,
  Tag as BaseTag,
  NumNode,
  ReRead,
  StrNode,
  TagMapEntries,
  TagMapEntry,
  TagOverride,
} from '@genshin-optimizer/pando/engine'
import {
  tag as baseTag,
  cmpEq,
  cmpNE,
  constant,
  prod,
  reread,
  TypedRead,
} from '@genshin-optimizer/pando/engine'
import type { IBaseConditionalData } from './IConditionalData'
import type { Preset } from './listing'

export interface Tag<
  Sheet extends string = string,
  Src extends string | null = string | null,
  Dst extends string | null = string | null,
  Et extends string = string,
> extends BaseTag {
  preset?: Preset
  src?: Src | null
  dst?: Dst | null
  et?: Et
  sheet?: Sheet
  name?: string | null
  qt?: string | null
  q?: string | null
  [condMeta: symbol]: IBaseConditionalData | undefined
}
export type Member<T extends Tag> = NonNullable<T['member']>
export type Sheet<T extends Tag> = NonNullable<T['sheet']>
export type Src<T extends Tag> = NonNullable<T['src']>
export type Dst<T extends Tag> = NonNullable<T['dst']>

export type TagMapNodeEntry<Tag_ extends Tag> = TagMapEntry<
  AnyNode | ReRead,
  Tag_
>
export type TagMapNodeEntries<Tag_ extends Tag> = TagMapEntries<
  AnyNode | ReRead,
  Tag_
>

export class Read<Tag_ extends Tag = Tag> extends TypedRead<Tag_> {
  override register<C extends keyof Tag_ & string>(cat: C, val: Tag_[C]): void {
    if (val == null) return // null | undefined
    if (cat === 'name') usedNames.add(val)
    else if (cat === 'q') usedQ.add(val)
  }

  name(name: string): this {
    return super.with('name', name)
  }
  sheet(sheet: Sheet<Tag_>): this {
    return super.with('sheet', sheet)
  }

  add(value: number | string | AnyNode): TagMapNodeEntry<Tag_> {
    return super.toEntry(typeof value === 'object' ? value : constant(value))
  }
  /**
   * Adds a squad or enemy effect that several members can give, but that counts
   * once. If their values differ, the last member in the squad order with a value
   * other than 0 counts, not the strongest.
   */
  addOnce(
    sheet: Sheet<Tag_>,
    value: number | NumNode,
    destMul?: number | NumNode
  ): TagMapNodeEntries<Tag_> {
    if (
      (this.tag.et !== 'teamBuff' &&
        this.tag.et !== 'notOwnBuff' &&
        this.tag.et !== 'enemy' &&
        this.tag.et !== 'enemyDeBuff') ||
      !sheet
    )
      throw new Error('Unsupported non-stacking entry')
    // Copies of the same effect compete only when they target the same stat.
    const { qt, q: stat } = this.tag
    const q = uniqueId(`${sheet}\0${qt ?? ''}\0${stat ?? ''}`)
    const stackOut = reader.withTag(stackReadTag(sheet, 'stackOut', q))
    const applied = destMul == null ? stackOut : prod(stackOut, destMul)
    return [
      this.withTag(stackReadTag(sheet, 'stackIn', q)).add(value),
      this.add(applied),
    ]
  }
  reread(r: this): TagMapNodeEntry<Tag_> {
    return super.toEntry(reread(r.tag))
  }
}

const channelIds = new Map<string, string>()
function uniqueId(channel: string): string {
  const existing = channelIds.get(channel)
  if (existing !== undefined) return existing
  const id = String(channelIds.size)
  channelIds.set(channel, id)
  return id
}

function stackReadTag<Tag_ extends Tag>(
  sheet: Sheet<Tag_>,
  qt: 'stackIn' | 'stackOut',
  q: string
): Tag_ {
  return { et: 'own', sheet, qt, q } as Tag_
}

export function nonStackingTeamDataEntries(
  members: readonly string[]
): TagMapNodeEntries<Tag> {
  const stackIn = reader.with('qt', 'stackIn')
  const winner = reader.withTag({ qt: 'stackTmp', et: 'team' }).max
  return members.flatMap((src, i) => {
    const member = reader.withTag({ src, et: 'own' })
    // Zero means inactive. Higher positions win among active members.
    const priority = i + 1
    return [
      member.with('qt', 'stackTmp').add(cmpNE(stackIn, 0, priority)),
      member.with('qt', 'stackOut').add(cmpEq(winner, priority, stackIn)),
    ]
  })
}

/** Choose one member per channel, even when several stats use the result. */
export function stackToken<Tag_ extends Tag>(
  sheet: Sheet<Tag_>,
  value: number | NumNode,
  channel: string
): { entries: TagMapNodeEntries<Tag_>; out: Read<Tag_> } {
  const q = uniqueId(`${sheet}\0${channel}`)
  const r = reader as Read<Tag_>
  return {
    entries: [r.withTag(stackReadTag(sheet, 'stackIn', q)).add(value)],
    out: r.withTag(stackReadTag(sheet, 'stackOut', q)),
  }
}

export let reader = new Read<Tag>({}, undefined)
export function setReader<Tag_ extends Tag>(reader_: Read<Tag_>) {
  reader = reader_
}
export const usedNames = new Set<string>()
export const usedQ = new Set('_')

export function tag<Tag_ extends Tag>(
  v: number | NumNode,
  tag: Tag_
): TagOverride<NumNode>
export function tag<Tag_ extends Tag>(
  v: string | StrNode,
  tag: Tag_
): TagOverride<StrNode>
export function tag<Tag_ extends Tag>(
  v: number | string | AnyNode,
  tag: Tag_
): TagOverride<AnyNode>
export function tag<Tag_ extends Tag>(
  v: number | string | AnyNode,
  tag: Tag_
): TagOverride<AnyNode> {
  return typeof v === 'object' && v.op === 'tag'
    ? baseTag(v.x[0], { ...v.tag, ...tag }) // Fold nested tag nodes
    : baseTag(v, tag)
}
