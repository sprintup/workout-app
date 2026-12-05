# Basement 45 Workout App

The app is ready to run as a local, server-free web page. Double-click `index.html`, or open it from your browser's **File → Open** command. No installation or internet connection is required for the app itself; the exercise demonstration links open YouTube search results when internet access is available.

At the top of the app:

- **Export** (`Ctrl+S` / `Cmd+S` when the database isn't connected) writes your personal data to a JSON file on this computer using Chrome or Edge's File System Access API. The first export asks where to put the file; later exports write back to the same file. The file is only written when you press Export: an **Unsaved changes** marker shows when the app has changes that haven't been exported or saved to the database, and the browser warns before you close the tab or load another file with unsaved changes. Your work is also kept in the browser after every change, so a reload never loses it. The JSON stores workout progress, exercise preferences, weights, reps, notes, locked exercises, hidden/deleted exercise choices, favorite circuits, cardio settings and this week's cardio, custom exercises, equipment, and settings; it does not duplicate the built-in exercise catalog.
- **Import** restores personal workout data from a JSON file and merges it with the current built-in exercise catalog; where the browser allows, later exports go back to the imported file. Browsers without direct-file support can still open JSON with the standard file chooser. Older saves that contain an embedded exercise library remain supported for recovery, but new saves omit it.
- The sidebar shows your **streak**: the number of weeks in a row in which you finished every circuit and the weekly cardio goal. The current week counts as soon as it's finished; pressing **New week** after an unfinished week starts the streak over. Progress bars below it track this week's circuits and cardio minutes.
- **Load** and **Save** (`Ctrl+S` / `Cmd+S` while connected) work with the one copy of your data in your own MySQL database, through a small PHP script; see [server/README.md](server/README.md). Press **Load** first on any device to get your latest data, and **Save** to store your changes. You're asked first, with the option to cancel, whenever Load would change this browser's data or Save would replace changes this browser hasn't loaded (from another device, or because you didn't Load first). There are no backups or duplicate copies to manage. To move a local file into the database, **Import** it, then **Save**. Load and Save ask you to sign in through **Connect database** once per session (your browser's password manager can fill it in); after a successful sign-in this browser remembers the address, host, database name and username (**Forget saved details** clears them); the password is never stored by the app, and none of it goes into the JSON file or onto the server.
- **New week** archives the current seven calendar days, starts with the next pending cycle, keeps cycle-locked exercises and saved loads/reps, generates fresh unlocked selections, and clears all round, warm-up set, and workout-timer state.

Each circuit starts with a non-blocking **Warm-up set** checkbox, followed by a sticky row of checkboxes for rounds 1–3. Generated circuits use either two exercises (one one-sided plus one two-sided movement) or three one-sided exercises. The default 30-rep budget counts a two-sided movement twice and is editable in Settings. Manual changes may use two to four exercises and are not blocked by the generated rep budget. The warm-up set does not affect circuit completion, rep totals, or the timer. Use `−` to remove the last optional exercise or `+` to automatically add the highest-ranked compatible exercise. The day sidebar stays visible while the workout scrolls.

The sidebar includes a per-day workout timer. It remains disabled until the warm-up is complete, starts automatically when the final warm-up checkbox is checked, can be paused and resumed, and can be adjusted in five-minute steps while paused. Each of the nine round deadlines scales evenly with the selected duration, and an unchecked round turns red when its deadline passes. The timer stops after round nine, so warm-up, auxiliary, and cardio time are excluded. Reset starts that day's selected time budget over.

Each circuit also has a collapsed warm-up set. Expanding it reveals one independently selectable exercise with its own completion checkbox, load, notes, and controls. New weeks fill it with a total-body exercise, but any exercise can be chosen instead (on a no-equipment day, any exercise without equipment); the replacement picker lists those working the day's muscles, and **Show all library exercises** lists the rest. A chosen warm-up set stays even when it is also used elsewhere in the week. It is not included in the circuit's exercise count, rounds, favorites, or completion state.

Training-day headers show the complete muscle collection configured on the active cycle instead of a generic cycle description. Each circuit header shows the subset of those muscles worked by its current exercises, and that subset updates automatically after exercise swaps, favorites, or regeneration.

Workout settings define a continuous rotation of 1–16 entries instead of binding targets to weekdays. **+ Edit splits** opens the split manager and identifies the currently applied split. The supplied ULPPL, PPL, bro split, full body, high-frequency full body, 6-day upper/lower, and 4-day upper/lower with arms/delts splits remain immutable templates. Editing one creates a separately named custom split. Each split is an ordered Day 1…Day n list; every Day position can be assigned a reusable cycle or rest day, added, removed, or rearranged. **Begin week on** maps Day 1 to a calendar weekday only when the split is applied, so weekday names do not become part of the split itself.

The split manager's **Edit cycles** panel contains the reusable cycle library. A cycle has a name and a selectable collection of target muscles, and the same cycle may appear in multiple positions within a split. Editing a supplied cycle template creates a custom cycle, while **+ Add cycle** creates a new reusable cycle directly in this panel. An exercise qualifies for a cycle when it works at least one of that cycle's selected muscles.

Training and scheduled-rest entries can be removed, named, and reordered. Every workout and rest-day header has a rotation selector beside its day controls. Selecting another entry skips directly to it, regenerates that day and later days, and continues with the following rotation entry—including a scheduled rest day. Selecting a workout cycle on a rest day trains that cycle. A scheduled rest day consumes its place in the rotation; the separate **Rest today** control defers the pending entry without consuming it. The cycle summary includes an expandable body-part coverage list showing how many training cycles target each body part; rest, warm-up, and auxiliary items are excluded from those counts. The global warm-up and auxiliary set checklists can be added to, renamed, reordered, or emptied from Settings. Both checklists appear every day, including rest days: warm-ups come before the circuits and auxiliary exercises after them, and auxiliary time is excluded from workout time. Finishing the warm-up starts the timer on training days only. **5 core** is the single default auxiliary item. The seven weekday slots consume the rotation in order, and the rotation continues across week boundaries.

Every occurrence receives newly generated unlocked exercises. Locking an exercise stores that position on its cycle, immediately updates later unstarted occurrences of that cycle, and carries it into future weeks. Target, body-part, rest-day, removal, and reorder changes ask for confirmation before clearing affected progress. The no-equipment target restricts both circuit exercises and warm-up sets to movements requiring no weights, benches, bands, cable attachments, or machines.

Use the star in a circuit heading to name and save its exact exercise combination (with each exercise's reps and set type) and its warm-up set as a favorite. The suggested name is just the exercises, each shortened so the list fits on one line; names saved with the older "*Cycle* Circuit *N* — " prefix drop it. A favorite saved before warm-up sets were part of favorites still loads (the circuit keeps its current warm-up set); pick a warm-up set and press the star again to resave the favorite with it (the star shows dashed while the warm-up set or any set type differs from the favorite). Applying a favorite brings its warm-up set when that exercise is still available for the day. Favorites are shared across the whole day: the adjacent favorites button substitutes any favorite saved from that day's cycle into any of its circuits, even when one or more of its exercises are already scheduled elsewhere in the current week. The favorites list marks the favorite the circuit is currently using as **Applied**, and the favorites button's tooltip names it. Favorite substitutions are treated as intentional manual overrides; only missing, hidden, or deleted exercises prevent a favorite from being applied.

The replacement picker automatically shows every unused exercise that works at least one of the day's target muscles. The eligibility panel lists those muscles, while fuzzy search plus body-part, equipment, and one-side/two-side filters can narrow the results. Equipment aliases are grouped, so **FT**, **FT2**, **Functional trainer**, and cable-based setups all match the same FT filter. Each result lists its worked muscles, required equipment, and side type. **Add exercise** opens the library form and returns to the same swap after saving. Random replacement works through unseen eligible exercises before widening its search beyond the target-muscle pool. This automatic eligibility filter is separate from the editable effectiveness rating shown on workout cards.

Eligibility remains the default, but **Show all library exercises** removes the day-muscle restriction. Search, body-part, and equipment filters still apply when selected.

Every exercise now has a checkbox selection of all body parts in its detail form, including **Abs/core**. Default reps/time, load, and whether the load is total or used by each hand or side are edited in the detail form; circuit-specific reps and load remain available on workout cards. The library rows stay compact.

The Exercise Library supports user-added exercises plus a built-in equipment expansion for the functional-trainer attachments, bands, kettlebell, physio ball, back-extension machine, pull-up bar, bench, and Smith machine. **Edit equipment** maintains a master equipment list in the saved JSON; names are compared case-insensitively and common aliases such as FT, FT2, Functional trainer, cable, dumbbell(s), band(s), Smith, and Smith machine are deduplicated. Exercise details select every required item from this shared list; that selection is also the displayed setup and the source used for generation compatibility. Leaving it empty means body weight. Each exercise also has editable aliases (one per line), a **Two-sided** setting, and a 1–5 effectiveness rating. Alias-aware fuzzy search works in both the Exercise Library and Exercise Swap modal. **Show all library exercises** includes exercises already scheduled elsewhere in the week while continuing to exclude hidden and deleted records. The exercise results use their own vertical scroll area so the library header, filters, and counts remain visible while browsing.

Workout cards keep their controls compact: editable effectiveness and recommendation feedback sit with the other top-row actions, equipment and caution labels are omitted, and an exercise title opens its demonstration link directly. Thumbs-up raises effectiveness by one and thumbs-down lowers it by one, clamped to the 1–5 range. Each appearance of an exercise (its day and circuit this week) can be rated once, so the score keeps climbing every time the exercise comes up again and gets another thumbs-up. Selecting the highlighted thumb again undoes that appearance's point, and selecting the opposite thumb switches it. **New week** clears the highlights. The numeric effectiveness input remains editable and becomes the new unrated score. Generation strongly prefers higher-effectiveness exercises: each point outweighs most of the random variety. Effectiveness overrides, this week's thumbs, and exercise notes are stored in the personal JSON. Each circuit-specific rep field has an explicit **one-side / two-side** selector; changing that selector never rewrites the entered rep count. Circuit headers show calculated per-round and three-round rep totals alongside favorite controls, the exercise count, and the add/remove controls. A circuit outside the 30-rep-per-round goal shows a red rep pill; at exactly 30 reps, the pill returns to normal and the warm-up set turns green. Rep prescriptions are saved with the circuit and restored by named favorites.

Each exercise card has a **Sets** choice: **Straight** (the default: one load for all three rounds), **Drop**, or **Pyramid**; the warm-up set is always straight. For drop and pyramid sets, the entered load is set 1, and a step (5 lb by default, saved with the exercise like its load) is subtracted (drop) or added (pyramid) each round. The card turns orange with a ↓ **Drop sets** badge or blue with a ↑ **Pyramid sets** badge, and a **This set** readout shows the load for the first unchecked round along with the whole sequence (for example 50 → 40 → 30); drop sets never go below zero. The set type belongs to that exercise in that circuit, like its reps, and favorites save it: changing a set type in a circuit that matches a favorite saves it to that favorite straight away. Four small checks beside each load track completed workouts at that load. Completing all three rounds credits every exercise in the circuit once. After four credited workouts, an **Increase load** button appears for the next session; choosing a higher load resets the checks. Manually editing the load also resets them. A populated load field is highlighted so recommended or saved weights are easy to spot. Built-in and user-added exercises can be hidden directly from a workout, the swap picker, or the library; hidden exercises can be restored with **Show hidden**. Equipment-expansion movements are treated as built-in and receive a demonstration search link by default. The shoulder placeholder remains fixed; PT Exercises 1–3 are unlocked library entries.

**5 core** is the single default item in the editable **Auxiliary set** checklist (formerly the cool-down). Each auxiliary item has a **Schedule** setting (every day, every 2 days, every 3 days, and so on). An item set to every *N* days is hidden on a day if it was checked off in any of the previous *N − 1* days; the auxiliary row notes which items are resting and when each is next due. An item can instead be scheduled a number of times a week (**1× a week** through **6× a week**): it shows every day with how many are left this week, such as *2 left this week*, until it has been checked off that many times, then rests as *done this week* until **New week** starts the count over. Completion dates are stored with each auxiliary item so the schedule carries across weeks and is saved in the JSON file.

Below the auxiliary set, every day (training and rest days alike) has a **Cardio** row showing the minutes done this week, the minutes remaining, and the time scheduled for that day. The **Cardio split** in Settings sets the weekly goal (150 minutes by default) and the session length: 30 minutes, 45 minutes, or a custom time. The split names show how many sessions reach the goal, such as **5 × 30 min** or **4 × 45 min**. The week is planned in order: each day gets one session until the plan reaches the goal, and the remaining days are cardio rest (at 150 minutes, 5 × 30 min runs Monday–Friday, and 4 × 45 min runs Monday–Thursday with a shorter 15-minute last session). Scheduled minutes can be adjusted per day, and clearing the field returns to the split's time. Only checked-off sessions count. When a day passes without **Cardio done** checked, its minutes move onto the last session still ahead, which becomes a longer make-up session. A week with no cardio therefore still shows the whole goal remaining. Once the goal is met, the following days show a gold medal 🥇 instead of a checkbox. The sidebar shows each day's strength cycle and scheduled cardio, each with its own completion mark. **New week** resets the minutes and keeps the split.

The header shows the connected JSON filename and the most specific path the browser exposes. Standard browser security normally hides a local file's absolute parent path, so a browser may display only the filename even though the file is connected.

Every exercise can be edited, annotated with a workout note, measured in repetitions or seconds, randomly replaced with an eligible option, reordered within a circuit, or removed when the circuit has more than two movements. The Settings page manages cycle order, names, targets, body parts, and descriptions. Personal state from older compatible app versions is normalized against the current catalog instead of being discarded after an app update. Portable library records in older JSON files can still recover missing custom exercises.

The built-in exercise library is automatically loaded from `exercise-data.js` and `equipment-exercises.js`; users never need to load it manually. `exercise-data.js` is generated from `basement_gym_exercise_library.xlsx`. If the workbook changes, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\export-exercise-data.ps1` to refresh it.

## Development

The app's source is TypeScript in `src/`. [esbuild](https://esbuild.github.io/) bundles it into the classic script `app.js` that `index.html` loads, so the built app is still plain HTML, CSS and JavaScript that runs from `file://` and GitHub Pages. Commit the rebuilt `app.js` together with source changes.

```sh
npm install        # once
npm run dev        # rebuild app.js on every save; refresh index.html to see changes
npm test           # type-check, build, unit tests, smoke test
```

`npm run build` makes a one-off build, `npm run test:unit` runs only the fast unit tests, and `npm run test:smoke` runs only the longer smoke test.

### How the code is organized

Each user action is a **use case** (interactor) that changes data only through **gateways**:

```
DOM event → ui/controller → interactors/<area>/<use-case>.ts → gateways → AppState
                ↑                         │
                └──── ui/presenter ◄──────┘  (result: what changed, what to redraw, toast)
```

| Folder | Holds |
|---|---|
| `src/interactors/` | One file per user story, documented with an *As a user / When / Then* comment. An interactor takes `(gateways, input)`, returns an `InteractorResult`, and never touches the DOM. When a story needs a confirmation or prompt first, the same file exports a small query the UI asks before calling it. |
| `src/gateways/` | `gateways.ts` defines the interfaces. The document gateways (`week`, `cycles`, `routines`, `exercises`, `favorites`, `preferences`, `appState`) read and write slices of the saved document; the infrastructure gateways reach browser storage, the JSON file, the database, the clock and randomness. `create-gateways.ts` builds the browser versions; tests install fakes. |
| `src/services/` | Domain logic shared by several use cases: week generation, scheduling, replacement ranking, validation, normalization of loaded files. Services read through the installed gateways. |
| `src/entities/` | Pure rules with no data access: exercise inference, equipment, cycles, timers, dates, text search. |
| `src/data/` | Static tables: targets, split presets, days, circuit slot templates, and the built-in exercise library read from `exercise-data.js` and `equipment-exercises.js`. |
| `src/ui/` | Everything on screen: the controller (events → interactors), the presenter (results → screen), views, dialogs and on-screen-only state (`ui-state.ts`). |
| `server/` | The optional PHP backup script that runs on your web host. It is not part of the app bundle. |
| `tests/unit/` | Interactor tests that run against fake gateways (fixed clock, seeded randomness, in-memory storage and file). |

To add a feature, write the story as a new interactor, add any data access it needs to a gateway interface, and call it from the controller.

## Exercise Recommendation Application Requirements

## Purpose

Build an application that recommends simple, practical exercise selections for a flexible 1–16-cycle strength-training rotation in a basement gym.

The application should prioritize:

- Exercises that match the available equipment
- Easy transitions within supersets
- Balanced movement selection
- Shoulder-friendly options
- Back-conscious lower-body training
- General fitness, longevity, and golf performance
- Workouts that can be completed in approximately 45 minutes

The application is an exercise recommendation tool, not a medical diagnostic tool. It should allow painful exercises to be replaced and should not encourage users to train through sharp, worsening, or persistent pain.

## User Profile and Goals

- Age range: 40s
- Primary goals:
  - Maintain general fitness
  - Support long-term strength and mobility
  - Improve golf performance
  - Reduce body fat, with a personal skinfold-caliper goal of 17 mm
- Preferred workout duration: approximately 45 minutes
- Preferred training style: simple supersets with minimal equipment changes
- Loading preference: the user will determine working weights, but the application may recommend conservative starting loads or effort targets

## Available Equipment

The recommendation engine may select exercises using the following equipment:

- Inspire FT2 functional trainer
  - Adjustable dual cable pulleys
  - Lat-pulldown attachment
  - Pull-up bar
  - Curl bar
  - Straight bar
  - Low-row handle
  - D-handles
  - Ankle straps
  - Triceps pushdown rope
- REP Pepin adjustable dumbbells, up to 125 lb each
- Kettlebell
- Resistance bands
- Back-extension machine
- Adjustable bench
- Smith machine
- Light squat rack
- Barbell and weight plates
- Physio ball
- Body weight
- Walls and suitable floor space

## Unavailable Equipment

Do not recommend exercises that require the following unless the user later adds the equipment:

- Leg-extension attachment
- Leg-curl attachment
- Other large commercial exercise machines

## Environment Constraints

### Low Ceiling

The gym is in a basement with a low ceiling.

- All overhead pressing must be performed seated.
- Do not recommend standing overhead presses.
- Dumbbell cleans must finish at shoulder height unless adequate clearance is explicitly confirmed.
- Avoid overhead jumps or other movements requiring substantial vertical clearance.
- Standing non-overhead exercises are acceptable.

### Space and Setup

- Favor exercises that work in a compact basement gym.
- Avoid recommendations that require long walking distances, large open areas, or frequent relocation of equipment.
- Carries may be recommended only when enough safe floor space is available.

## Default Cycle Rotation

Use the following default four-cycle rotation:

1. Cycle 1: Legs
2. Cycle 2: Shoulders and rotator cuff
3. Cycle 3: Push
4. Cycle 4: Pull

Calendar weekdays round-robin through these cycles. Users may rename, reorder, add, or remove cycles and may build alternatives such as push/pull/legs without changing the calendar-day model.

The preset split picker can replace this default with ULPPL, PPL, bro split, full-body, high-frequency full-body, 6-day upper/lower, or 4-day upper/lower plus arms/delts rotations. Preset rest entries are part of the rotation and are distinct from calendar-day rest overrides.

## Standard Workout Structure

Each workout should normally contain three circuits.

Generated circuits contain three side-units: either two exercises (one one-sided and one two-sided) or three one-sided exercises. Manual circuits may contain two to four exercises.

Repeat each circuit for three rounds. The warm-up set remains outside the circuit rep budget and completion requirements.

Example:

```text
Circuit Exercise 1: Incline neutral-grip dumbbell press
Circuit Exercise 2: One-arm dumbbell row
```

## Repetition and Set Defaults

- Default prescription: 3 rounds of 10 repetitions
- Unilateral exercises: usually 10 repetitions per side
- Rotator-cuff exercises: usually 10 to 15 light, controlled repetitions
- The user may override repetitions and weights at any time

Avoid displaying redundant set notation. If the workout already states that a superset is repeated for three rounds, do not also label each individual exercise as `3 x 10` unless required by the interface.

## Loading Guidance

Weights change frequently and should remain editable.

When recommending a starting load:

- Prefer a conservative estimate.
- Target approximately 2 to 3 repetitions in reserve.
- Prioritize controlled technique over load.
- Use especially conservative loading for shoulder exercises, squats, Romanian deadlifts, and deadlifts.
- Do not assume cable-stack numbers transfer directly between different machines.
- Treat the `@` notation as weight in pounds when importing existing plans. For example, `cable row @ 45` means a cable row performed with a displayed weight of 45 lb.

## Exercise Selection Rules

### General Rules

- Do not repeat the same exercise within the weekly plan.
- Favor a balance between the FT2, dumbbells, barbell, bench, physio ball, and body-weight exercises.
- Do not build the entire program around the FT2.
- Recommendations should remain simple rather than maximizing novelty.
- Prefer stable, familiar movements over highly technical exercises.
- Provide a demonstration or instructional link for exercises that may be unfamiliar.
- Allow fixed user-defined exercises to be locked so the recommendation engine cannot replace them.

### Superset Transition Rules

Transitions between the two main exercises in a superset must be easy.

Prefer pairings that:

- Use the same dumbbell weight
- Use the same bench position
- Use adjacent FT2 pulley positions
- Use the same cable attachment
- Pair one dumbbell exercise with one nearby body-weight exercise
- Avoid moving the bench repeatedly
- Avoid loading and unloading the barbell between exercises
- Avoid major pulley-height changes between paired cable exercises
- Avoid switching the FT2 between several attachments during one superset

The application should assign a transition-cost score to each pairing.

Suggested scoring:

```text
0 = No setup change
1 = Small change, such as body position or grip
2 = One quick adjustment, such as dumbbell weight or pulley height
3 = Attachment or bench-position change
4 = Significant equipment movement or barbell plate change
5 = Impractical pairing for a timed superset
```

Prefer supersets with a transition cost of 0 to 2. Avoid scores of 4 or 5 unless the user explicitly requests the pairing.

## Target-Specific Requirements

### Legs

- Do not add a separate warm-up section to the displayed workout.
- Barbell squats are available and may be recommended.
- Favor lighter squat loading and multiple progressive squat sets to protect the back.
- The first squat round may function as a lighter ramp-up round.
- Favor controlled depth and a stable setup.
- Barbell box squats may be used when appropriate.
- Include a balance of squat, hinge, unilateral, hip, and stability patterns.
- Physio-ball exercises are available.

Avoid relying on leg extensions or machine leg curls because those attachments are unavailable. Physio-ball or sliding hamstring curls are acceptable substitutes.

### Shoulders and Rotator Cuff

- Include rotator-cuff and scapular-stability work.
- The user has one personal shoulder exercise whose name is unknown.
- Preserve that movement using the placeholder `Shoulder Exercise Placeholder` until renamed.
- Standing rear-delt cable crossovers are specifically preferred.
- Overhead dumbbell presses must be seated.
- Favor neutral grips and controlled ranges of motion.
- Avoid excessive pressing volume because the previous dumbbell routine caused shoulder pain.
- Shoulder-health movements remain main-round options when appropriate.

Possible shoulder-health movements include:

- Cable external rotation
- Face pulls
- Face pulls with external rotation
- Dumbbell scaption raises
- Wall slides
- Prone Y, T, or W raises
- Scapular push-ups

These movements are options, not medical treatment.

### Push

- Chest, shoulder, and triceps exercises may use dumbbells, body weight, or the FT.
- FT cable presses, flyes, raises, and triceps movements qualify when they target a Push muscle.
- Overhead triceps extensions must be seated.
- Favor neutral-grip pressing when appropriate.
- Avoid duplicating Monday's exact pressing exercises.

### Pull

Pull-day recommendations may use:

- Pull-up bar
- Lat-pulldown attachment
- Cable rows
- Dumbbell rows
- Barbell hinges or deadlifts
- Dumbbell or cable curls
- FT2 curl bar

PT Exercises 1, 2, and 3 remain user-defined library entries. They are unlocked and may be edited, hidden, deleted, or selected manually like other library exercises.

## Pain and Safety Constraints

### Shoulder

The previous dumbbell program caused shoulder pain.

The recommendation engine should:

- Prefer neutral-grip pressing
- Include rotator-cuff and scapular-stability exercises
- Use lower starting weights for unfamiliar dumbbell movements
- Avoid aggressive ranges of motion in flyes
- Avoid redundant pressing volume
- Flag exercises that commonly require substantial shoulder mobility
- Offer substitutions when an exercise causes pain

Do not suggest training through sharp pain, painful catching, instability, unexpected weakness, or worsening symptoms.

### Back

The user wants to protect the back during squat training.

The recommendation engine should:

- Favor conservative squat and hinge loading
- Prefer controlled repetitions
- Avoid pairing two highly fatiguing spinal-loading exercises in the same superset
- Avoid pairing heavy squats directly with heavy deadlifts
- Allow box squats, goblet squats, split squats, and supported variations
- Keep high-skill barbell exercises optional

## Golf-Supportive Recommendations

Golf-supportive exercises may be included without turning the program into a golf-only routine.

Prioritize:

- Anti-rotation strength
- Controlled cable rotation
- Hip strength
- Single-leg balance
- Thoracic mobility
- Grip strength
- Trunk stability
- Asymmetrically loaded exercises

Useful options include:

- Pallof press
- Cable wood chop
- Cable lift
- Suitcase carry
- Split-stance cable row
- Airplane balance exercise
- Single-leg Romanian deadlift
- Asymmetrically loaded reverse lunge

Avoid high-speed loaded rotation unless the user explicitly requests advanced power training and has demonstrated appropriate control.

## Recommendation Data Model

Each exercise record should support at least the following fields:

```yaml
id: string
name: string
primary_body_part: string
secondary_body_parts: string[]
movement_pattern: string
movement_role: compound | total_body | isolation | bridge
force_type: push | pull | hinge | squat | carry | rotation | anti_rotation | isometric | other
equipment: string[]
setup_location: string
bench_position: flat | incline | seated_upright | none
pulley_height: low | middle | high | variable | none
attachment: string | null
unilateral: boolean
overhead: boolean
must_be_seated: boolean
shoulder_caution: boolean
back_caution: boolean
technical_difficulty: beginner | intermediate | advanced
default_reps: string
instruction_url: string | null
user_locked: boolean
notes: string | null
```

## Recommendation Output Model

A recommended day should be representable as:

```yaml
calendar_day: Monday
cycle: Cycle 1
focus: Legs
supersets:
  - number: 1
    category: Squat
    exercise_1:
      role: Squat
      exercise_id: goblet-squat
    exercise_2:
      role: Stability
      exercise_id: glute-bridge
    rounds: 3
```

## Validation Rules

Before returning a workout, validate all of the following:

1. The recommendation uses only available equipment.
2. No standing overhead press is present.
3. No leg-extension/curl-machine exercise is present.
4. Unlocked exercises should vary across cycle occurrences when the qualification pool permits; cycle-locked exercises may repeat intentionally.
5. Each training day contains three supersets unless the user overrides the format; rest days contain none.
6. Generated circuits contain three side-units and the configured rep budget; manual circuits may contain two to four exercises. Every circuit tracks three rounds.
7. The nine round deadlines scale evenly within an adjustable workout timer; warm-up, auxiliary set, and cardio time are excluded.
8. Superset transition costs are acceptable.
9. Leg cycles include an appropriate balance of lower-body patterns.
10. Shoulder cycles contain shoulder-health work and the shoulder placeholder.
11. Replacement eligibility works from each cycle's target muscles across all selected equipment.
12. Push cycles may contain qualifying FT presses, flyes, raises, and triceps movements.
13. PT Exercises 1, 2, and 3 remain unlocked library entries.
14. All overhead pressing and overhead triceps extensions are seated.
15. Shoulder-sensitive and back-sensitive exercises have appropriate cautions or alternatives.

## Simplicity Requirements

The application should not overcomplicate the recommendation.

Default user-facing output should show only:

- Day and focus
- Superset number
- Exercise 1
- Complement exercise 2
- Repetitions
- Suggested or user-entered weight
- Completion checkboxes, when tracking is enabled

Do not require notes, detailed analytics, recovery scores, or complex periodization unless the user enables those features.

## Example User-Facing Format

```text
Monday - Legs

Superset 1 - Squat
Exercise 1: Goblet squat
Exercise 2: Glute bridge

Superset 2 - Hinge
Exercise 1: Romanian deadlift
Exercise 2: Standing calf raise

Superset 3 - Stability
Exercise 1: Reverse lunge
Exercise 2: Side plank
```

## Future User-Configurable Settings

The application may later expose these settings:

- Available equipment
- Ceiling height restrictions
- Preferred weekly split
- Session duration
- Number of supersets
- Preferred repetition range
- Exercises to include or exclude
- Locked PT exercises
- Pain-sensitive body parts
- Maximum transition cost
- Golf emphasis
- Body-weight-only mode
- Dumbbell-only mode
- Cable-only mode

## Important Interpretation Notes

- `Physio` refers to a physio ball, not `plyometric`.
- `RDL` means Romanian deadlift.
- `@` indicates weight in pounds.
- `3 x 10` means three sets of ten repetitions.
- Existing whiteboard notation may repeat `3x` unnecessarily. The application should normalize redundant notation.
- Some listed movements may contain two linked actions because either action alone is too easy. The application should support combination exercises without automatically splitting the combination into separate exercises.
