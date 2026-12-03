# ASTRA-GAMEPLAY-04 — CAREERS, LIVING ECONOMY & PLAYER PROGRESSION

Act as the Gameplay Director, Senior Game Designer and Gameplay Engineer for Kuching 3D.

Continue developing the existing game in:

C:\New Project Kuching

## Context

Read ASTRA_GAMEPLAY_03_PROGRESS.md and the latest independent acceptance report, if available.

Read earlier gameplay checkpoints only when necessary.

Verify the current Git state and relevant gameplay architecture.

Previous assignments implemented:

- Which Cat?
- Kuching Passport.
- Cat field notes.
- Spill-free laksa.
- Folded street verse.
- Nearby activities.
- Four dynamic encounters.
- Precision-driving challenges.
- Malaysia-date daily walks.
- Unlockable vehicle finishes.
- Vehicle purchases.
- Shareable observation postcards.

Do not rebuild these systems.

The next objective is to connect these individual activities into a coherent long-term player experience.

## Usage conservation

I have ChatGPT Plus with limited GPT-6.2 Astra usage.

Do not scan the entire repository, read large generated map datasets, investigate unrelated renderer systems or launch parallel subagents.

Use existing checkpoints and targeted source files.

Keep research brief and implementation-focused.

Create:

ASTRA_GAMEPLAY_04_TASK.md
ASTRA_GAMEPLAY_04_PROGRESS.md

Save the complete approved assignment in the TASK file.

Maintain a concise execution checkpoint in the PROGRESS file.

Complete independently playable milestones sequentially.

## Milestone 0 — Establish the current baseline

Verify existing gameplay features and their acceptance status.

Identify reusable components for:

- Jobs.
- Adventures.
- Encounters.
- Daily challenges.
- Wallet.
- Rewards.
- Player progression.
- Vehicle ownership.
- Vehicle finishes.
- Navigation.
- Persistence.
- Activities interface.

Do not introduce competing implementations.

If existing critical defects remain, resolve or document them before building dependent features.

## Milestone 1 — Cohesive player progression

Determine how the existing activities can contribute to meaningful player progression.

Design or extend a minimal system supporting:

- Exploration achievements.
- Career experience.
- Completed activities.
- Driving skill.
- Personal records.
- Reputation.
- Unlockable opportunities.

Reuse existing progression where available.

Avoid redundant currencies or excessive grinding.

Make accomplishments visible through an attractive player profile using the existing phone interface.

Players should understand what they have achieved and what opportunities they can unlock next.

## Milestone 2 — Expanded taxi career

Develop a more enjoyable taxi career using existing driving and job systems.

Consider:

- Different passenger preferences.
- Short and long-distance jobs.
- Smooth-driving requirements.
- Passenger comfort.
- Accurate pickup and drop-off.
- Optional GPS.
- Local sightseeing commissions.
- Passenger satisfaction.
- Career milestones.
- Special higher-value jobs.

Give players meaningful choices.

Avoid simply increasing the number of identical waypoint missions.

Create several distinctive, independently playable taxi jobs.

Use fictional passengers and suitable existing destinations.

## Milestone 3 — Advanced delivery career

Extend the existing food-delivery and spill-free laksa gameplay.

Consider:

- Multiple simultaneous delivery offers.
- Multi-stop routes.
- Fragile items.
- Delivery prioritization.
- Route efficiency.
- Careful driving.
- Time-sensitive orders.
- Customer satisfaction.
- Special local commissions.

Create meaningful trade-offs between speed, convenience and careful handling.

Do not reward reckless driving indiscriminately.

Reuse the existing wallet, mission system and navigation.

Implement one polished advanced delivery activity before expanding the catalogue.

## Milestone 4 — Local tour guide career

Create a distinctive gameplay experience based on real Kuching landmarks.

Players can accept a fictional visitor's sightseeing commission.

Possible activities:

- Recommend appropriate landmarks.
- Drive or walk between destinations.
- Answer observation questions.
- Choose an efficient sightseeing route.
- Discover historic streets.
- Create a souvenir postcard.
- Receive a visitor satisfaction rating.

Use verified accessible locations.

Reuse the Passport, encounters, observations and navigation systems.

Keep historical and geographical information accurate.

This should feel like a natural activity in Kuching rather than a generic transportation mission.

## Milestone 5 — Garage and vehicle progression

Review existing vehicle purchases and unlockable finishes.

Extend them only where necessary.

Create a coherent garage experience supporting:

- Owned vehicles.
- Current active vehicle.
- Available vehicles.
- Unlock conditions.
- Vehicle purchase confirmation.
- Vehicle selection.
- Available customization.
- Persistent ownership.
- Meaningful differences between vehicles, where supported.

Do not advertise vehicles that are not playable.

Prevent duplicate purchases, incorrect wallet deductions and vehicle-loss bugs.

Preserve existing vehicle physics and navigation.

Investigate whether driving challenges can unlock specific vehicle classes or finishes.

## Milestone 6 — Interactive fictional businesses

Introduce a small number of recurring fictional businesses that offer activities.

Possible businesses:

- Kopitiam.
- Laksa stall.
- Taxi company.
- Parcel delivery service.
- Photography studio.
- Tourist information desk.
- Vehicle workshop.

Use existing accessible locations and lightweight interaction UI.

Do not falsely associate actual Kuching businesses with invented services.

Each business should provide a distinct gameplay function.

Consider recurring commissions, reputation, special jobs and unlockable opportunities.

Avoid creating a large business-management simulator.

Implement two or three useful businesses first.

## Milestone 7 — Living economy

Create meaningful uses for virtual RM.

Consider:

- Vehicle purchases.
- Vehicle customization.
- Cosmetic rewards.
- Optional services.
- Souvenirs.
- Useful gameplay unlocks.
- Career opportunities.

Review existing earnings and prices.

Ensure beginners can progress without excessive grinding.

Avoid mandatory maintenance expenses, artificial waiting, real-money purchases, gambling or paid loot boxes.

Provide useful spending options rather than meaningless wallet accumulation.

Test the economy using representative new-player and returning-player profiles.

## Milestone 8 — Local mysteries and recurring characters

Create at least one multi-stage original adventure.

Potential themes:

- A misplaced parcel.
- A forgotten meeting point.
- A historic street mystery.
- A fictional shopkeeper's collection.
- Clues hidden around the Waterfront.
- A visitor trying to recreate an old journey.
- A humorous local misunderstanding.

Use recognizable Kuching geography.

Introduce recurring fictional characters with lightweight persistent interaction history.

Make previous completed activities influence future opportunities where practical.

Avoid requiring complex NPC models or continuous simulation.

The adventure should have meaningful decisions and an enjoyable conclusion.

## Milestone 9 — Investigate new transportation gameplay

Conduct a bounded feasibility investigation for:

A. Sarawak River passenger boats or sampan-inspired transportation.

B. Bus-driving activities using existing accessible roads and stops.

C. Additional playable vehicle classes.

Assess existing movement, collision, navigation and rendering constraints.

Select the most promising experiment.

If feasible without a major architectural rewrite, implement a small playable prototype.

Otherwise, prepare a concise implementation handoff.

Do not modify geographic coordinates or existing navigation graphs without approval.

Do not begin a full water-physics, public-transport or traffic simulation project.

## Milestone 10 — Creative gameplay breakthrough

Research a small number of relevant gameplay mechanics from successful games.

Focus on mechanics involving:

- Player identity.
- Careers.
- Emergent encounters.
- Transportation.
- Local exploration.
- Creative sharing.
- Long-term progression.

Invent at least three original concepts specifically suited to Kuching.

Choose one that offers meaningful enjoyment, replayability and local identity with reasonable development cost.

Implement the strongest feasible concept.

Do not restrict your creativity to my suggestions.

## Performance requirements

The previous physical Huawei STK-L22 comparison measured:

- Baseline: 44.2 ms p95.
- Gameplay 03: 44.1 ms p95.
- Project target: 33 ms.

These results do not establish a performance improvement.

Mobile performance remains unresolved.

Avoid adding unnecessary continuous gameplay processing, polling, allocations or heavy background activity.

Reuse event-driven systems.

Run targeted comparative measurements for significant gameplay additions.

Where possible, use repeated matched runs rather than relying on one measurement.

Do not claim physical-device verification unless actually performed.

Do not undertake renderer-wide optimization in this gameplay assignment.

## Testing

For each completed milestone, verify relevant:

- Mission transitions.
- Wallet consistency.
- Purchases.
- Reward idempotency.
- Save compatibility.
- Reload recovery.
- Unlock conditions.
- Cancellation.
- Replay.
- Real route accessibility.
- Desktop UI.
- Mobile controls.
- Existing gameplay regressions.

Use ordinary gameplay controls for representative route tests.

Positioning helpers may supplement isolated logic tests but cannot replace route acceptance.

Run relevant unit tests, typecheck and production build.

## Autonomous continuation

Continue across the approved backlog without stopping after every completed milestone.

After each independently useful milestone, update ASTRA_GAMEPLAY_04_PROGRESS.md with:

- Current baseline.
- Completed work.
- Changed files.
- Tests and evidence.
- Known defects.
- Next unfinished task.

If usage is exhausted, the next session must resume from this checkpoint.

Do not repeat completed research.

If an existing schedule is active for this assignment, ensure its instructions reference the correct TASK and PROGRESS files.

Do not claim a schedule is activated unless confirmation and enabled status are verified.

## Restrictions

- Preserve existing working features and unrelated changes.
- No repository-wide audits.
- No unnecessary dependencies.
- No new paid services.
- No real-money economy.
- No multiplayer networking.
- No destructive Git operations.
- No automatic credit purchases.
- No commit, push, merge or deployment without approval.

## Final deliverable

Deliver working gameplay rather than another comprehensive design report.

Prioritize:

1. Meaningful player progression.
2. Expanded careers.
3. Interactive businesses.
4. Useful virtual currency.
5. Original local adventures.

Optional transportation experiments and further creative concepts may follow after the core systems are stable.

Continue until the approved backlog is complete, the usage limit interrupts execution or a genuine blocker requires intervention.

Begin now.