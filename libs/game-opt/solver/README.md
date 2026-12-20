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

Workers receive shared graphs on demand and can return work to idle peers.
Progress counts include skipped combinations. A successful search releases
workers to a pool with a 30-second idle timeout. A failure or explicit
termination discards them. Each new job starts with fresh search state.

## Evaluator changes

Groups of up to 50 combinations use the interpreter. Larger groups compile
loops and retain up to 64 evaluators per worker in least-recently-used order.
The loops visit promising candidates and high-variance slots first. Both
prefix bounds and final scores still add stats in the original slot order.
A mixed-radix index encodes the original candidate ranks for breaking ties.
The key in `evaluation.ts` describes graph edges, column layout and any
value-dependent decisions in the generated code. When changing a bound,
check whether it introduces another such decision. Numeric inputs and
filter thresholds can change between calls to the same compiled evaluator.

Run `node node_modules/vitest/vitest.mjs run --config libs/game-opt/solver/vitest.config.ts`.
For end-to-end checks, compare the ranked equipment IDs and exact scores
with the [production profiler](../../../docs/zzz-performance.md).
