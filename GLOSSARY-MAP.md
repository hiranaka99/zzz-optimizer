# Glossary Map

## Contexts

- [ZZZ](./libs/zzz/GLOSSARY.md): Zenless Zone Zero optimizer: agents, W-Engines, Drive Discs, formulas, the ZZZ solver and pages. Where nearly all work in this fork happens.
- [Pando](./libs/pando/GLOSSARY.md): the formula engine the game libraries build their calculations on
- [Game-opt](./libs/game-opt/GLOSSARY.md): game-agnostic optimizer pieces (engine, formula UI, sheet UI, solver)
- [Common](./libs/common/GLOSSARY.md): shared database, UI, utilities and data pipeline
- [GI](./libs/gi/GLOSSARY.md) / [SR](./libs/sr/GLOSSARY.md): Genshin and Star Rail, inherited from upstream and not actively worked on here

## Relationships

- **ZZZ, GI, SR → Pando**: each game expresses its stat and damage formulas as Pando nodes
- **ZZZ, GI, SR → Game-opt**: each game plugs its sheets and solver into the shared optimizer pieces
- **Everything → Common**: shared database, UI and utilities
