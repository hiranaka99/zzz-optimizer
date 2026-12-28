import {
  CardThemed,
  CodeBlock,
  ModalWrapper,
} from '@genshin-optimizer/common/ui'
import { prettify } from '@genshin-optimizer/common/util'
import type { Calculator, Read } from '@genshin-optimizer/game-opt/engine'
import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Typography,
} from '@mui/material'
import { Box, Stack } from '@mui/system'
import { type ReactNode, useContext, useState } from 'react'
import type { DebugReadTarget } from './context'
import { CalcContext, SetDebugTargetContext, TagContext } from './context'

export function DebugListingsDisplay({
  formulasRead,
  buffsRead,
}: {
  formulasRead: Read
  buffsRead: Read
}) {
  const tag = useContext(TagContext)
  const calc = useContext(CalcContext)?.withTag(tag)

  const [expanded, setExpanded] = useState<string>()
  return (
    <CardThemed bgt="dark">
      <CardContent>
        {[
          { title: 'All target listings', listing: formulasRead },
          { title: 'All target buffs', listing: buffsRead },
        ].map(({ title, listing }) => (
          <Accordion
            key={title}
            expanded={expanded === title}
            onChange={(_, open) => setExpanded(open ? title : undefined)}
            slotProps={{ transition: { unmountOnExit: true } }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              {title}
            </AccordionSummary>
            <AccordionDetails>
              <Stack>
                {calc &&
                  expanded === title &&
                  calc.listFormulas(listing).map((read, index) => {
                    const name = read.tag.name || read.tag.q
                    return (
                      <Box key={`${name}${index}`}>
                        <Typography>
                          {name}: {calc.compute(read).val}
                        </Typography>
                        <DebugDetails calc={calc} read={read} />
                      </Box>
                    )
                  })}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ))}
      </CardContent>
    </CardThemed>
  )
}

function DebugDetails({ calc, read }: { calc: Calculator; read: Read }) {
  const [expanded, setExpanded] = useState(false)
  const name = read.tag.name || read.tag.q
  return (
    <Accordion expanded={expanded} onChange={(_, open) => setExpanded(open)}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        debug for {name}
      </AccordionSummary>
      {expanded && (
        <AccordionDetails>
          conds:
          <CodeBlock text={prettify(calc.compute(read).meta.conds)} />
          read:
          <CodeBlock text={prettify(read)} />
          formula:
          <CodeBlock text={prettify(calc.toDebug().compute(read).meta)} />
        </AccordionDetails>
      )}
    </Accordion>
  )
}

export function DebugReadProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<DebugReadTarget>()
  return (
    <>
      {target && (
        <DebugReadModal target={target} onClose={() => setTarget(undefined)} />
      )}
      <SetDebugTargetContext.Provider value={setTarget}>
        {children}
      </SetDebugTargetContext.Provider>
    </>
  )
}

function DebugReadModal({
  target: { read, tag },
  onClose,
}: {
  target: DebugReadTarget
  onClose: () => void
}) {
  const calculator = useContext(CalcContext)?.withTag(tag)
  const computed = calculator?.compute(read)
  const formula = calculator?.toDebug().compute(read).meta
  const title = `Debug formula for ${read.tag['name'] || read.tag['q']}`

  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{ 'aria-label': title }}
    >
      <CardThemed bgt="dark">
        <CardHeader
          title={title}
          action={
            <IconButton aria-label="Close" onClick={onClose}>
              <CloseIcon />
            </IconButton>
          }
        />
        <CardContent>
          <CardThemed bgt="normal">
            <CardContent>
              <Stack
                sx={{
                  gap: 1,
                }}
              >
                Computed value: {computed?.val}
                <Divider />
                <Typography variant="h6">Read</Typography>
                <CodeBlock text={prettify(read)} />
                <Divider />
                <Typography variant="h6">Calculator Tag</Typography>
                <CodeBlock text={JSON.stringify(calculator?.cache.tag)} />
                <Divider />
                <Typography variant="h6">Debug Tag</Typography>
                <CodeBlock text={JSON.stringify(tag)} />
                <Divider />
                <Typography variant="h6">Conditionals</Typography>
                <CodeBlock text={prettify(computed?.meta.conds)} />
                <Divider />
                <Typography variant="h6">Formula</Typography>
                <CodeBlock text={formula ? prettify(formula) : ''} />
              </Stack>
            </CardContent>
          </CardThemed>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}
