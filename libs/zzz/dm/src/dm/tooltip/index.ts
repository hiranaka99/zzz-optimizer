import { cached, readHakushinJSON } from '../../util'

export type TooltipRawData = {
  Name: string
  Desc: string
  Skill: string
}

export type TooltipData = {
  name: string
  desc: string
}

export const getTooltipJSONDataSrc = cached(
  () =>
    JSON.parse(readHakushinJSON('noun.json')) as Record<string, TooltipRawData>
)

export const getTooltipJSONData = cached(() => {
  const tooltipJSONData = {} as Record<string, TooltipData>
  Object.entries(getTooltipJSONDataSrc()).forEach(([key, tooltip]) => {
    tooltipJSONData[key] = {
      name: tooltip.Name,
      desc: tooltip.Desc,
    }
  })

  return tooltipJSONData
})
