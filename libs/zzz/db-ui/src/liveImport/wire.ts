import {
  liveSnapshot as snapshot,
  validatedDelta,
  validatedSnapshot,
} from '@genshin-optimizer/zzz/db'
import { z } from 'zod'

import { originPattern } from './origin'

// Strictly reject invalid data. The manual import schemas sanitize it instead.
// Source and synthetic fixtures: https://github.com/hiranaka99/ZZZ-Fetcher/tree/0cc4715/contracts/live-import/v1
// Account data was added in https://github.com/hiranaka99/ZZZ-Fetcher/tree/4d4363c/contracts/live-import/v1
const serializedOrigin = z.string().regex(originPattern)
const text = z.string().regex(/\S/)
const { seq, account: verified } = snapshot.shape
const version = { protocolVersion: z.literal(1) }
const run = { ...version, runId: text }
const capture = { ...run, captureSession: seq }
const unverifiable = z.strictObject({
  status: z.literal('unverifiable'),
  reason: z.enum([
    'missing_account_uid',
    'fallback_login_command',
    'protocol_mismatch',
  ]),
  message: text,
})

const status = {
  ...capture,
  type: z.literal('status'),
  message: text.optional(),
  requiresNewLogin: z.literal(false).optional(),
}
const lease = {
  ...run,
  type: z.literal('lease'),
  activeOrigin: serializedOrigin,
  activeClientId: text,
}
const serverMessage = z.discriminatedUnion('type', [
  z.strictObject({
    ...run,
    type: z.literal('hello'),
    clientId: text,
    serverName: text,
    serverVersion: text,
    gameVersion: text,
    optimizerVersion: text,
  }),
  z.discriminatedUnion('role', [
    z.strictObject({ ...lease, role: z.literal('active') }),
    z
      .strictObject({ ...lease, role: z.literal('standby') })
      .partial({ activeOrigin: true, activeClientId: true })
      .refine((l) => !!l.activeOrigin === !!l.activeClientId),
  ]),
  z.discriminatedUnion('state', [
    z.strictObject({
      ...status,
      state: z.literal('waiting_for_login'),
      captureSession: z.literal(0),
    }),
    z.strictObject({
      ...status,
      state: z.literal('capturing_initial_inventory'),
      account: verified.optional(),
    }),
    z.strictObject({
      ...status,
      state: z.literal('ready'),
      account: verified,
      latestSeq: seq,
    }),
    z.strictObject({
      ...status,
      state: z.literal('unverifiable_account'),
      account: unverifiable,
      requiresNewLogin: z.boolean().optional(),
    }),
    z.strictObject({
      ...status,
      state: z.literal('out_of_date'),
      account: z.union([verified, unverifiable]).optional(),
      latestSeq: seq.optional(),
      reason: z.enum([
        'packet_loss',
        'incomplete_initial_inventory',
        'decode_error',
        'capture_interrupted',
      ]),
      message: text,
      requiresNewLogin: z.literal(true),
    }),
  ]),
  validatedSnapshot,
  validatedDelta,
  z.strictObject({
    ...capture,
    type: z.literal('account_data'),
    account: verified,
    // Open for later parts. What can't be read is left out when it is saved, so
    // that a surprise in here can't stop the gear.
    data: z.record(z.string(), z.unknown()),
  }),
  z.strictObject({ ...version, type: z.literal('pong'), id: text.optional() }),
  z
    .strictObject({
      ...version,
      type: z.literal('error'),
      message: text,
      fatal: z.boolean(),
      code: z.enum([
        'incompatible_version',
        'invalid_message',
        'not_active_tab',
        'resync_unavailable',
        'internal_error',
      ]),
      closeCode: z.literal([1000, 1001, 1003, 4000, 4001]).optional(),
    })
    .refine((e) => e.fatal || e.closeCode === undefined),
])
type ServerMessage = z.infer<typeof serverMessage>
export type LiveDelta = Extract<ServerMessage, { type: 'delta' }>
export type LiveAccountData = Extract<ServerMessage, { type: 'account_data' }>
export type CaptureStatus = Extract<ServerMessage, { type: 'status' }>

// Use the protocol's close codes for failed frames.
export function decodeFrame(data: unknown): ServerMessage | 1003 | 4000 | 4001 {
  if (typeof data !== 'string') return 1003
  let raw: unknown
  try {
    raw = JSON.parse(data)
  } catch {
    return 4001
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'protocolVersion' in raw &&
    Number.isInteger(raw.protocolVersion) &&
    raw.protocolVersion !== 1
  )
    return 4000
  return serverMessage.safeParse(raw).data ?? 4001
}
