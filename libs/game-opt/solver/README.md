# game-opt-solver

`Solver` ranks builds from one candidate list per slot. The first graph
scores a build. Additional graphs enforce the corresponding minimums. An
optional `filter` restricts the search to groups of eligible candidate IDs.

## Scheduling and ranking

The solver uses slot-local input indices on the wire and maps them back to
the caller's IDs when it resolves `results`. Those indices also determine
the order of equal scores. A group whose upper bound equals the current
cutoff may still contain a better tie. Keep it eligible unless the input
order rules it out.

Dominance may override input order only when an unconditional objective
gain survives rounding. Filter-only improvements, caps and zero multipliers
can tie. The coordinator retains the original ranges when narrowing a group
could change how fixed multipliers are applied to each slot.
When several stats enter a fixed linear combination, dominance can compare
their combined contribution without changing the columns used for scoring.
Near a rounded tie, both candidates survive a trade between those stats.

Workers receive shared graphs on demand and can return work to idle peers.
Initialization sends a table of distinct candidate lists per slot. Batches
reference these lists by index. New subsets from deferred pruning, splitting
and donations travel inline.
Workers report a higher cutoff at the end of the current 16 ms slice.
The coordinator throttles UI progress separately.
Progress counts include skipped combinations. A successful search releases
workers to a pool with a 30-second idle timeout. A failure or explicit
termination discards them. Each new job starts with fresh search state.

## Evaluator changes

Groups of up to 320 combinations use the interpreter. Larger groups compile
loops and retain up to 256 evaluators per worker in least-recently-used order.
Groups below 65,536 combinations use the original traversal order to share
compiled loops. Larger groups visit promising candidates and high-variance
slots first. Prefix bounds and scores may add integer stats in loop order
when the sum of absolute contributions stays within the safe integer range.
Other reads retain left-to-right addition in the original slot order.
Deeply shared conditional expressions fall back to the interpreter when
inlining their guarded branches would expand beyond 4,096 operations.
A mixed-radix index encodes the original candidate ranks for breaking ties.
The key in `evaluation.ts` describes graph edges, column layout and any
value-dependent decisions in the generated code. When changing a bound,
check whether it introduces another such decision. Numeric inputs and
filter thresholds can change between calls to the same compiled evaluator.

Run `node node_modules/vitest/vitest.mjs run --config libs/game-opt/solver/vitest.config.ts`.
For end-to-end checks, compare the ranked equipment IDs and exact scores
with the [production profiler](../../../docs/zzz-performance.md).
