# ZZZ

The Zenless Zone Zero optimizer: agents, W-Engines, Drive Discs, their formulas, the ZZZ solver and the pages built on them.

## Language

### Skills

**Hit row**:
One attack as the in-game skill screen lists it, with one name and one total. The game may add up several skills, multiply one by its number of hits or divide it per unit. Each hit row is one Optimize target.
_Avoid_: Raw hit, merged hit

**Part**:
One of the skills that a hit row adds up. A bonus can cover a single part, such as Manato's Core Passive on the consecutive slashes of Combo Maximum.

**Summon**:
An ally that an Agent calls into battle and that fights with stats of its own, such as Lucy's guard boars. It has only the Agent's stats that its skill says it inherits, plus the buffs it gets itself. Its hits are listed with the Agent's.

### Bangboo

**Bangboo**:
The companion that a squad takes along besides its Agents. It belongs to the squad, not to an Agent, and counts for every hit of the target. The player chooses it by hand. The Bangboo in the **Account data** aren't used for that. Only Bangboo that raise an Agent's DMG can be chosen. Their own DMG isn't included.
_Avoid_: Teammate, squad member (these are Agents)

**Active Skill level**:
The level of a Bangboo's Active Skill, from 1 to 10. It is separate from the Bangboo's own level, from 1 to 60.

**Additional Ability level**:
The level of a Bangboo's Additional Ability, from 1 to 5. An Agent's Additional Ability has no level of its own.

**Squad condition**:
Who has to be in the squad for a Bangboo's effect to count, such as a Support Agent for Knightboo. An Agent who isn't in the roster counts too. While it isn't met, the effect is off, the slot says who is missing, and the settings stay saved.

### Assists

**Quick Assist**:
An assist that switches the next squad member in when the on-field agent is knocked back by an enemy or uses certain skills.

**Defensive Assist**:
An assist that switches a squad member in to block an enemy attack about to hit the on-field agent, building Daze on that enemy.
_Avoid_: Parry, parry assist

**Evasive Assist**:
An assist that switches a squad member in to dodge an enemy attack in the on-field agent's place.

**Counter Assist**:
An assist that switches a squad member in to meet an enemy's Control Skill in a power struggle; winning neutralises the Control Skill and deals damage. It is its own assist type, not a kind of Defensive Assist, so effects that name Defensive Assist do not apply to it.
_Avoid_: Control counter, power-struggle assist

**Assist Follow-Up**:
The attack an agent can launch straight after their Defensive, Evasive or Counter Assist.

### Anomalies

**Anomaly Effect Strength**:
How strong an Attribute Anomaly is when it triggers, set by the stats of the attacks that built it up; all DMG that Anomaly deals scales with it.

**Anomaly builder**:
The squad member whose attacks built up the Attribute Anomaly on the enemy. In game several members can share the buildup; the optimizer takes one. The Anomaly keeps their stats, so a hit that replays it, such as Polarity Disorder, scales with them, whoever triggers it.
_Avoid_: Contributor (Velina's Vortex and Wind Abloom settings), owner

**Abloom source**:
One trigger that makes an Attribute Anomaly deal an Abloom hit, such as Phoenix's Ultimate. It belongs to one Agent and carries its own multiplier and bonuses. It can trigger any squad member's Anomaly, but only of the attributes it covers. Velina's Wind Abloom and Aria's Perfect Pitch Abloom are not Abloom sources in this sense: each is a separate hit with its own rules.

### Lumiflux

**Refringe**:
The reaction when an Anomaly is inflicted on an enemy carrying Lumiflux Buildup: the Anomaly's Anomaly Effect Strength is raised by the Lumiflux agent's Refringe Coefficient.
_Avoid_: Refract, refraction

**Refringe Coefficient**:
The share by which a Lumiflux agent's Refringe raises an Anomaly's Anomaly Effect Strength.

**Voidflare**:
A charge Remielle stores when a teammate's Anomaly is Refringed, holding that Anomaly's Refringed Anomaly Effect Strength. Voidflares and Special Voidflares share one store of three, which keeps the three most recent of either kind.

**Special Voidflare**:
A Voidflare granted by one of Remielle's Mindscapes rather than by a Refringe. It holds Remielle's own Anomaly, so its Luminize scales from her stats rather than a teammate's. Each grant adds three, filling the store it shares with ordinary Voidflares; later Voidflares push out the oldest.

**Ordinary Voidflare**:
A Voidflare stored when a teammate's Anomaly is Refringed, as opposed to a Special Voidflare granted by a Mindscape. Its Luminize scales from the stats that Anomaly stored.

**Full-store Luminize**:
Luminize of everything one store holds at once, Special and ordinary Voidflares together. It is calculated only when the Luminize of every kind it holds can be.
_Avoid_: mixed Luminize

**Luminize**:
The Attribute Anomaly DMG Remielle deals after certain skills: one hit per stored Voidflare, at that skill's Luminize multiplier.
_Avoid_: Voidflare DMG

**Phase Flow**:
Remielle's empowered state, entered when her Floating Radiance is full and left when it runs out.

**Prismatic**:
The effect Remielle applies alongside Lumiflux Buildup; it lasts as long as the enemy has Lumiflux Buildup.

### Energy

**Energy Regen**:
The Energy an Agent gains per second. Main stats, Drive Disc sets and buffs raise it by a percentage or a flat amount.

**Energy Generation Rate**:
A stat of its own in the game, which effects such as Demara Battery Mark II raise by a percentage. It isn't part of Energy Regen. The optimizer only shows it: it is no target, no stat limit and feeds no formula, since what it multiplies in the game wasn't tested.
_Avoid_: Energy Regen

### Damage formula

**DMG Multiplier**:
The share of a hit's scaling stat used to calculate **Base DMG** before flat DMG is added. It can be fixed, grow with skill level (Base plus Growth for each level above 1), or depend on other factors such as the time remaining on an Attribute Anomaly.
_Avoid_: Skill multiplier, motion value, MV

**Base DMG**:
What a hit deals before the damage factors below apply. It equals the stat the hit scales on times its **DMG Multiplier**, plus any flat DMG.

**DMG Bonus Multiplier**:
1 plus every DMG Bonus that applies to the hit.
_Avoid_: DMG Multiplier (the hit's share of its scaling stat)

**Independent DMG Multiplier**:
1 plus the Independent DMG Bonus of the Agent who deals the hit. It multiplies all their DMG once, apart from the DMG Bonus Multiplier. That is how the optimizer counts a DMG Bonus that the game calls "calculated independently", which only Sleepwalkerboo and Pom-Pom give. Confirmed in game (#776). Without such a bonus the formula leaves it out. The name is the optimizer's own.

**CRIT Multiplier**:
How much critical hits raise the hit: 1 plus CRIT DMG on a crit, or 1 plus CRIT Rate times CRIT DMG on average.

**DEF Multiplier**:
The share of the hit that gets through the enemy's DEF, after PEN and DEF reductions. A higher-level attacker loses less to the same DEF.

**RES Multiplier**:
The share of the hit that gets through the enemy's resistance to the hit's attribute.
_Avoid_: Resistance Multiplier

**DMG Taken Multiplier**:
1 plus the enemy's increases to the damage it takes, minus its reductions.
_Avoid_: Enemy DMG Taken Multiplier

**Stun DMG Multiplier**:
How much more damage the enemy takes while Stunned, as the game names it.
_Avoid_: Stun Multiplier

**Unstun DMG Multiplier**:
The Stun DMG Multiplier's counterpart while the enemy is not Stunned: 100% unless an effect raises it, such as Trigger's Core Passive. The name is the optimizer's own, since the game has none for it.
_Avoid_: Unstunned Multiplier

**Level Factor**:
The value from the attacker's level that sets how much enemy DEF the DEF Multiplier lets through: the higher it is, the less the same DEF reduces the hit.

**AP Multiplier**:
How much an Anomaly's damage scales with the attacker's Anomaly Proficiency: one hundredth of it.

**Anomaly Level Multiplier**:
How much an Anomaly's damage grows with the attacker's level, from 1 at level 1 to 2 at level 60.

### Optimize

**Target**:
What an Agent's Search maximizes: a stat, one hit, or the total of up to 10 hits. A total only adds up DMG, so it can't include stats, Daze or Anomaly Buildup. A squad saves the target as a list of hits.
_Avoid_: Frame (an entry of the saved list)

**Count**:
How often a hit is added to the total of a target with several hits. It can be a fraction. A target with one hit ignores its count and shows what the hit deals once.
_Avoid_: Weight, multiplier (a hit has its own **DMG Multiplier**)

**Shared settings**:
What every hit of a target is calculated with: the hit mode, conditionals, bonus stats and enemy values. They belong to the target, not to its first hit, so they stay when the hits change. With several hits, whether the enemy is Stunned isn't one of them, as each hit has its own **Stunned state**.

**Stunned state**:
Whether the enemy is Stunned for one hit of a target, so that a total can add up DMG in and out of the Stun window. The same hit can be in a target once for each state. The first hit's state is **Enemy is Stunned** in the enemy settings, which stats and stat limits also use. When another hit becomes the first one, the enemy settings take its state. For a target with one hit, only the enemy settings decide.
_Avoid_: Stunned hit (the enemy is Stunned, not the hit)

**Target name**:
What the player calls a target with several hits, if they name it. It says what the total stands for and changes nothing about it. Search results keep the name that their Search was saved with. A target with one hit goes by its hit and doesn't show the name, which returns when the player adds another hit. Choosing another hit for it removes the name.
_Avoid_: Description, rotation name

**Share**:
How much of a target's total one of its several hits adds, count included, as a percentage. All shares of a build add up to 100% apart from rounding. A total of zero has none. The hit with the largest share decides which key stats a build shows.
_Avoid_: Weight, contribution

**Recommended target**:
The one optimization target the optimizer suggests for an Agent. It stands for what the Agent brings to the squad: their most representative hit if they deal damage, or whatever drives their contribution if they mainly buff, stun or shield. It is the same at every Mindscape and in every squad.
_Avoid_: Default target, best target

**Recommended disc set**:
A disc set the game itself names for an Agent, in its main picks or its alternative builds. An Agent has several, unranked: the Search decides between them.
_Avoid_: Best set, best-in-slot, BiS, meta set

**Recommended main stat**:
A main stat the game itself names for an Agent in slot 4, 5 or 6. A slot can have more than one.
_Avoid_: Best main stat

**Enemy preset**:
A variant of an enemy from the game's data, with its DEF, Stun DMG Multiplier and RES, Daze RES and Anomaly Buildup RES per Attribute. Picking one copies its values into the squad, where the player can change them. Their own debuffs, such as RES reduction, aren't part of it.
_Avoid_: Boss (some enemies in Shiyu Defense aren't bosses)

**Search**:
One attempt to find the best builds for an Agent's optimization target, from its start until its results are stored, or it is stopped or fails.
_Avoid_: Run, optimization, session

**Geared Agent**:
The Agent whose gear a Search changes. The filters, stat limits and Search results belong to them, and a result is equipped on them. A stat limit uses their stat within the squad of the **Setup owner**.
_Avoid_: Main Agent (they can be a teammate in the squad that is used)

**Setup owner**:
The Agent whose setup a Search uses: their squad, target, hit mode, conditionals, bonus stats and enemy. It is the **Geared Agent** unless the gear is for another squad member's target.
_Avoid_: Damage dealer (their target can be anything)

**Teammate's target**:
Another squad member's **Target**, exactly as saved in that member's own setup, used for the **Geared Agent**'s Search. The member is then the **Setup owner**. The choice is saved with the Geared Agent's squad and stays saved while it can't be used, for example because the member left the squad. The Geared Agent's own target is kept and never replaces it silently.

**Second stat**:
The stat of the **Geared Agent** that decides between builds that are equally good for a **Teammate's target**, with more of it first. It never costs any of the target. The player chooses it with the filters of the Geared Agent, or chooses none, and it is Energy Regen by default. A Search for the own target has none.
_Avoid_: Secondary target, tiebreaker, second target

**Upgrade candidate**:
A Drive Disc that could replace the one an Agent wears in the same slot, judged by what it does for their optimization target at its maximum level. Candidates follow the disc filters and gear rules of the Agent's Search, except for its level range. A disc the Agent already wears is one too until it is at its maximum level.
_Avoid_: Better disc (it may turn out worse), recommendation

**Trial change**:
One change to an Agent's build that is only calculated, never made or saved, such as one more roll of a substat. Everything else stays as it is. The **What would help** panel shows what each one does for the target, whether or not the player owns anything that would bring it.
_Avoid_: Upgrade candidate (a disc the player owns), recommendation

**Trial W-Engine**:
A W-Engine, owned or not, that the player picks in the **What would help** panel to compare with the equipped one. Its level, phase and conditional effects are set there for this one calculation, and forgotten once the panel closes. The effects start with what the squad has saved for it.
_Avoid_: Preview (the game texts and sheets that W-Engine filters show)

**Protected Agent**:
An Agent whose gear the player keeps: no other Agent's Search uses their Drive Discs or W-Engine, even when equipped gear is allowed. Their own Search still does. The other squad members' gear is left out of a Search as well, but that alone doesn't make them protected.
_Avoid_: Locked Agent (a lock is the in-game mark on a piece of gear), excluded Agent

**Search results**:
The builds that an Agent's last Search found, best first. The next Search replaces them.
_Avoid_: Saved results, saved builds

**Current results**:
Search results whose Search would still give the same answer, because nothing it used has changed.
_Avoid_: Fresh, valid

**Saved build**:
A set of pieces that the player keeps for one Agent under a name, from the Search results or from the gear the Agent wore. It holds pieces, not stats: its value always comes from the current target, squad, enemy and gear levels. A piece that is deleted leaves an empty slot, and no Search replaces it. Equipping the build leaves the Agent's gear in its empty slots as it is.
_Avoid_: Search result, loadout

**Before copy**:
A Saved build that the app makes of the gear an Agent wears just before a Search result or Saved build is equipped on them. It is shown as "Before" with its date. Only the last few of each Agent are kept, until the player renames one, which makes it a normal Saved build.
_Avoid_: Backup, snapshot, history

**Swap**:
Moving one piece of a build onto its Agent. Whoever wore the piece gets the one that the Agent wore in that slot, or is left with an empty slot. The app makes all swaps of a build at once, except while Live Import is on: then the player makes them in the game, and the app lists them and ticks off those that the game reports. A player can also swap a single piece by hand, without a build.
_Avoid_: Transfer, change

### Databases

**Account data**:
What ZZZ-Fetcher reports about a game account besides its gear and Agents: items, Bangboo, signal channels, the Inter-Knot level and the **Pull history**. It is stored with a database, but no calculation uses it.
_Avoid_: Resources, inventory (that is the gear)

**Pull history**:
Every pull that a database has seen for its game account, including those that HoYoverse no longer lists. An opt-in part of the **Account data**.
_Avoid_: Gacha log, wish history

**Saved copy**:
What a database held just before it was last replaced by an upload or a restore, or deleted. There is one for each database, made automatically, and its card in Settings offers Restore and Delete copy. A database that only has default entries is not copied, so an older copy stays.
_Avoid_: Backup (the app's own stored form of a database, which follows every edit), undo

**Pre-sync backup**:
What a database held when the player linked it to Live Import to mirror the game's gear. Uploads and restores leave it alone, and the player can only download it. Deleting the database deletes it too.
_Avoid_: Saved copy
