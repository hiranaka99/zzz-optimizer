import { Fragment, memo, type ReactNode } from 'react'
import type { CatalogJoinedRow, GroupedRows } from './catalogListing'
import type { useOptCategoryCollapse } from './hooks/useOptCategoryCollapse'
import { OptCollapsibleSectionHeader } from './optPanelSections'
import { OptTargetCategorySectionHeader } from './optTargetDisplay'

export const OptFormulaSections = memo(function OptFormulaSections({
  statRows,
  otherRows,
  categorySections,
  collapse,
  renderRow,
}: GroupedRows & {
  collapse: ReturnType<typeof useOptCategoryCollapse>
  renderRow: (row: CatalogJoinedRow) => ReactNode
}) {
  return (
    <>
      <OptCollapsibleSectionHeader collapse={collapse} sectionKey="stats">
        Stats
      </OptCollapsibleSectionHeader>
      {!collapse?.isCollapsed('stats') && statRows.map((row) => renderRow(row))}
      {otherRows.length > 0 && (
        <>
          <OptCollapsibleSectionHeader collapse={collapse} sectionKey="other">
            Other
          </OptCollapsibleSectionHeader>
          {!collapse?.isCollapsed('other') &&
            otherRows.map((row) => renderRow(row))}
        </>
      )}
      {categorySections.map(({ category, rows }) => (
        <Fragment key={category}>
          <OptTargetCategorySectionHeader
            collapse={collapse}
            category={category}
          />
          {!collapse?.isCollapsed(category) &&
            rows.map((row) => renderRow(row))}
        </Fragment>
      ))}
    </>
  )
})
