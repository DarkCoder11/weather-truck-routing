# Code style

The goal is code that reads from top to bottom without jumping around. Tools check most rules, so reviews can focus on the logic. Run `npm run lint` before every commit.

## Structure

**One repository, two apps.** `apps/api` (Django) and `apps/web` (React) are built and tested from the root. Vercel needs the small `api/index.py` at the top level.

**The API has three layers.** Each one may only use the layers to its left. `tests/test_layers.py` enforces it.

| `domain` | `providers` | `services` |
| --- | --- | --- |
| The rules: risk, ranking, geometry. No Django, no network. | One file per outside service. | The steps of planning a trip. |

**The web app follows [Feature-Sliced Design](https://feature-sliced.design).** Each layer may only use the layers to its right. Steiger enforces it.

| `app` | `pages` | `widgets` | `features` | `entities` | `shared` |
| --- | --- | --- | --- | --- | --- |
| Theme, providers | Trip planner | Map, results | Plan a trip | Route, risk, forecast, place | API client, time, geometry |

- Import a slice through its `index.ts`, never from inside it. Entities that need each other say so in an `@x` file.
- Inside a slice, `ui` draws, `model` holds state and types, `lib` calculates and `api` talks to the server.

## Functions

1. **One job each.** If describing a function needs the word "and", split it.
2. **Guard first.** Handle the special case, return, and keep the main path unindented.
3. **Public first, helpers below,** in the order they are called.
4. **At most 4 parameters, 3 levels of nesting and 10 branches** (web, enforced).
5. **Logic lives outside components.** Components read state from a hook and describe the screen.

## Names

1. Say what it is, with its unit: `distance_mi`, `duration_s`, `MAX_LOAD_LB`.
2. Booleans read as a question: `isPlanning`, `is_near_route`.
3. No bare numbers. A constant gets a name, and a comment if its value is not obvious.

## Spacing

1. A blank line separates the steps of a function: prepare, act, return.
2. A blank line goes around every block and before `return`, unless it is the only line.
3. Lines that belong together stay together.
4. Always use braces in TypeScript, also for one line.

## Comments

1. Explain why, never what. If the code needs a "what", rename something.
2. A docstring says what the caller gets, not how it works.

## Tests and commits

1. Test names are full sentences about behavior: "the truck follows checkpoint arrival times".
2. A bug fix comes with a test that would have caught it.
3. One idea per commit. A refactoring commit never changes behavior.
