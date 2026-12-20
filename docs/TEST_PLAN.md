# Test plan

## Approach

| Level | Tool | Covers | When |
| --- | --- | --- | --- |
| Rules and API | Django tests, Vitest | Risk table, load rules, ranking, route search, limits, provider failures | Every change |
| Browser | Playwright | What a driver sees and does, against the production build | Every change |
| Live | Playwright | The hosted site with the real routing and weather services | After a deploy |

**Browsers:** Chrome, Firefox and Safari on desktop, a Pixel 7 and an iPhone 15.

**Test data:** browser tests replay a recorded answer of the API, a storm over the Sierra Nevada where the fastest route is not the safest. No outside service is called, so results never depend on today's weather. An API test fails when the recording no longer matches the API.

**Built into every browser test:** it fails if the page throws an error. The browser runs in Yerevan time, so a time shown in the wrong zone is caught.

## Requirements from the brief

| Requirement | Cases |
| --- | --- |
| Origin, destination, departure, load weight | F01 to F18 |
| 3 route options | R02, M01, `test_route_search` |
| Weather every 10, 25 or 50 miles at the arrival time | F02, R05, `test_plan_api`, `test_forecast` |
| Risk and load rules | M06, M07, `test_risk` |
| Recommendation balancing risk and time | R01, R10, `test_recommendation` |
| Routes, checkpoints, risk, ETAs and summaries on a map | M01, R03 to R09 |
| Heatmap with a 0 to 48 hour slider | M02 to M05, M08 to M12 |

## Browser cases

### Trip form

| Case | Expected |
| --- | --- |
| F01 Open the app | An example trip is filled in and can be planned at once |
| F02 Change every field | The request contains exactly what was entered |
| F03 Keep the suggested departure | Next full hour in the origin's time zone |
| F04 Move the origin to another time zone | The departure keeps its hour |
| F05 Type a place | One search after a pause, not one per key |
| F06 Search for an unknown place | "No places found" |
| F07 Place search is down | "Search is not available right now" |
| F08 Clear the origin | The page survives and asks for a place |
| F09 Clear both places | Both fields ask for a place |
| F10 to F13 Load empty, 80,001, 0 and 80,000 lb | Refused, refused, accepted, accepted |
| F14 Type letters into the load | Only digits stay |
| F15 Departure in the past | Refused with a message |
| F16 Departure more than 8 days ahead | Refused with a message |
| F17 Press the selected interval again | It stays selected |
| F18 Press Compare twice | One request |

### Results

| Case | Expected |
| --- | --- |
| R01 Storm on the fastest route | The safer route is recommended, with the extra time explained |
| R02 Three routes | Best to worst, the best one selected |
| R03 Route card | Time, distance, arrival, Severe and High miles, average risk |
| R04 Times | Local to each place, never the browser's zone |
| R05 Checkpoint table | Every checkpoint with mile, arrival, wind, rain, snow and risk |
| R06 Choose a card | Table and map label follow |
| R07 Choose a map label | Card follows |
| R08 Choose a checkpoint | Popup with arrival, weather and the cause of the risk |
| R09 Hover the risk strip | Popup opens, and closes when the mouse leaves |
| R10 Every route is No Travel | No recommendation, advice to delay |
| R11 Only two different routes | The app says so |
| R12 Plan another trip | Nothing of the old trip stays |

### Map and forecast

| Case | Expected |
| --- | --- |
| M01 Map | A label on every route, one truck |
| M02 Slider range | 0 to 48 hours from departure, with the local time |
| M03 Arrow keys | A quarter of an hour per press, announced to screen readers |
| M04 Change hour or layer | The heatmap changes |
| M05 Move the slider | The truck moves along its route |
| M06 Wind legend at 42,000 lb | High never occurs, Severe starts at 35 mph, No Travel at 45 mph |
| M07 Rain and snow legends | Thresholds from the brief |
| M08 Play and pause | Moves, then holds the hour |
| M09 Play to the end | Stops at 48 hours, starts again from 0 |
| M10 Move the slider while playing | Playback stops |
| M11 Use slider, layers and routes | No request to the server |
| M12 Recorded heatmap | 49 hours for every point |

### When something goes wrong

| Case | Expected |
| --- | --- |
| E01 to E03 No route, refused field, weather limit | The server's explanation is shown |
| E04 HTML error page from the host | A readable message |
| E05 Offline | "Could not reach the server" |
| E06 Retry | Works, and the error disappears |
| E07 Second trip fails | The first one stays on screen |
| E08 Map cannot load | Results and forecast still work |

### Layout and accessibility

| Case | Expected |
| --- | --- |
| L01 320 to 1920 px wide | Nothing is cut off, no sideways scrolling |
| L02 Phone | Form, then map, then results |
| A01 to A03 Form, results, errors | No WCAG 2.2 AA problems found by axe |
| A04 Keyboard only | A whole trip can be planned |
| A05 Screen reader | Loading and ready are announced |

### Live site

| Case | Expected |
| --- | --- |
| S01 Plan Chicago to Omaha | Three routes, map and forecast from real data |
| S02 Trip in the past | Refused by the API |

## Checked by hand

- **Slider speed:** 60 frames per second in Chrome on an M4 Pro, about 25% of the main thread. Not automated, because the result depends on the machine.
- **Not covered:** real phones, VoiceOver and other screen readers. Axe finds only part of all accessibility problems.
