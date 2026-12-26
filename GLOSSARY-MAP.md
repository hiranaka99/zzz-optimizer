# Glossary Map

## Contexts

Only ZZZ has a glossary so far.

- [ZZZ](./libs/zzz/GLOSSARY.md): Zenless Zone Zero optimizer: agents, W-Engines, Drive Discs, formulas, the ZZZ solver and pages. Where nearly all work in this fork happens.
- Pando: the formula engine the game libraries build their calculations on
- Game-opt: game-agnostic optimizer pieces (engine, formula UI, sheet UI, solver)
- Common: shared database, UI, utilities and data pipeline

## Relationships

- **ZZZ → Pando**: ZZZ expresses its stat and damage formulas as Pando nodes
- **ZZZ → Game-opt**: ZZZ plugs its sheets and solver into the shared optimizer pieces
- **Everything → Common**: shared database, UI and utilities
