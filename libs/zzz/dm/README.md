# zzz-dm

## Updating HakushinData

The [Update HakushinData workflow](../../../.github/workflows/update-hakushin.yml)
checks [upstream master](https://github.com/genshin-optimizer/zzz-hakushin-data/commits/master/)
daily at 06:23 UTC. You can also run it from Actions on `master`. A release is
available when upstream publishes a commit with a numeric `major.minor` subject.
This can lag the game launch. The workflow skips unversioned fixes and betas.

For a newer version it opens one PR from `actions/hakushin-<version>` with
the exact release commit, the importer version, and regenerated stats, ID maps,
English text and formula metadata.

Review the generated [Agent](src/dm/character/characterIdMap.json),
[W-Engine](src/dm/wengine/wengineIdMap.json) and [disc](src/dm/disc/discIdMap.json)
ID maps for new entries and renames. Only keys listed in [zzz-consts](../consts/src)
load detailed data. If a supported key is missing or matches multiple IDs, check
the English names in the corresponding HakushinData index.

Review the live version and changed skill parameters and approve CI if prompted.
New agents, equipment, images and formula logic may need separate work.
Merging the PR updates the pin used by new worktrees based on `master`.
After pulling it into an existing checkout, run
`git submodule update --init -- libs/zzz/dm/HakushinData`.

The workflow needs the repository's **Allow GitHub Actions to create and
approve pull requests** setting. It never approves or merges. A closed PR
suppresses another proposal for that version. Reopen it to resume review.

## Refreshing the source JSON manually

`yarn nx run zzz-dm:get-hakushin` downloads the English JSON from Nanoka for
the [importer's pinned version](src/executors/gen-hakushin/hakushin.ts).
It writes inside the submodule. The scheduled job uses published commits and
doesn't run this import. The broader `yarn update-dm` command tracks remote
heads for all initialized submodules.
