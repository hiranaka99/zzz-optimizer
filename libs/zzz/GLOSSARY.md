# ZZZ

The Zenless Zone Zero optimizer: agents, W-Engines, Drive Discs, their formulas, the ZZZ solver and the pages built on them.

## Language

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

### Lumiflux

**Refringe**:
The reaction when an Anomaly is inflicted on an enemy carrying Lumiflux Buildup: the Anomaly's Anomaly Effect Strength is raised by the Lumiflux agent's Refringe Coefficient.
_Avoid_: Refract, refraction

**Refringe Coefficient**:
The share by which a Lumiflux agent's Refringe raises an Anomaly's Anomaly Effect Strength.

**Voidflare**:
A charge Remielle stores when a teammate's Anomaly is Refringed, holding that Anomaly's Refringed Anomaly Effect Strength; she keeps the three most recent.

**Special Voidflare**:
A Voidflare granted by one of Remielle's Mindscapes rather than by a Refringe. It holds Remielle's own Anomaly, so its Luminize scales from her stats rather than a teammate's.

**Luminize**:
The Attribute Anomaly DMG Remielle deals after certain skills: one hit per stored Voidflare, at that skill's Luminize multiplier.
_Avoid_: Voidflare DMG

**Phase Flow**:
Remielle's empowered state, entered when her Floating Radiance is full and left when it runs out.

**Prismatic**:
The effect Remielle applies alongside Lumiflux Buildup; it lasts as long as the enemy has Lumiflux Buildup.
