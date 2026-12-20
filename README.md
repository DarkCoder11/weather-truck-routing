# Weather-Aware Truck Routing

A React and Django app that compares three truck routes by the weather the driver will meet on each, the load weight and the travel time, then recommends one and says why.

- **Live app:** https://weather-truck-routing-ochre.vercel.app
- **Walkthrough:** https://www.loom.com/share/3851ae264a4745d4ae51e089b41882fc

## Run it

You need Python 3.12 and Node 24. No API keys or database.

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
npm install

npm run dev:api   # http://127.0.0.1:8000
npm run dev:web   # http://localhost:5173, in a second terminal
```

| Command | What it checks |
| --- | --- |
| `npm test` | Rules, API and calculations, in about a second |
| `npm run test:e2e` | The whole app in five browsers, without any outside service |
| `npm run test:live` | One real trip on the hosted site |
| `npm run lint` | Style, types and structure |

The browser tests need `npx playwright install` once. Every test case is listed in [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## Where things are

```text
apps/api/trips     Django API: domain (rules), providers (outside services), services (planning)
apps/e2e           Browser tests with Playwright
apps/web/src       React app in Feature-Sliced Design: app, pages, widgets, features, entities, shared
api/index.py       Vercel entry point for the API
docs/CODE_STYLE.md The rules this code follows, most of them checked by tools
```

## How a trip is planned

1. **Routes** (`services/route_search.py`). Valhalla's truck profile returns the fastest route and its alternatives for the gross weight (load plus a 35,000 lb tractor-trailer). If fewer than three are clearly different, the route is pushed through points left and right of the fastest one. Candidates that overlap, backtrack or take far longer are used only when nothing better exists.
2. **Checkpoints** (`services/checkpoints.py`). One every 10, 25 or 50 miles plus the destination. Arrival times follow the time of each maneuver, not an average speed.
3. **Weather** (`providers/open_meteo.py`). Open-Meteo's hourly forecast at each checkpoint, read at the truck's arrival time there.
4. **Risk** (`domain/risk.py`). The table and load rules from the brief. The worst of wind, rain and snow sets the level.
5. **Recommendation** (`domain/recommendation.py`). Routes are compared in the order of the brief: fewest Severe miles, fewest High miles, lowest average risk, shortest time.
6. **Heatmap** (`entities/forecast/lib/HeatmapCanvas.ts`). All 48 hours arrive with the plan. The browser works out once which forecast points feed each pixel, so moving the slider only blends numbers and makes no requests.

## Decisions where the brief leaves room

| Question | Choice |
| --- | --- |
| Rain of exactly 0.25 in/hr is in two columns | Shared boundaries take the higher level. Exactly 1.00 in/hr of rain or 3.0 of snow is Severe, because No Travel is written as "greater than". |
| Where does No Travel rank? | Above Severe: fewest No Travel miles is compared first. If every route has some, the app recommends none and says to delay. |
| What does a checkpoint cover? | The road halfway to each neighbor, so miles by risk always add up to the route's length. |
| Average risk | Low to No Travel count as 0 to 4, weighted by miles and compared to one decimal. Finer differences mostly reflect route length, and would favor a detour with the same risky miles. |
| Wind | Sustained wind, as the table says "wind". Gusts are shown but do not change the level. |
| Hour 0 on the slider | The departure, so the heatmap and the truck marker line up with the trip. |
| Time zones | Departure is local time at the origin, arrival is local time at each checkpoint. |
| Missing forecast data | An error. It is never treated as calm weather. |

## Limits

- Times are driving time only. Rest stops and hours-of-service breaks are not added.
- Open-Meteo's free tier allows 600 points a minute, and a coast-to-coast trip every 10 miles needs more. The API then waits for the limit to reset, so that plan can take about a minute. Setting `OPEN_METEO_API_KEY` removes the wait.
- The public Valhalla server accepts at most 1,500 km per request. Longer trips are driven in truck legs joined at points on the main highway, which come from OSRM.
- The cache lives in memory per process. Several instances would share one through Redis.

## Deploy

`vercel.json` builds the web app and serves Django from `api/index.py` on the same domain. Set `DJANGO_SECRET_KEY` and `DJANGO_ALLOWED_HOSTS` (see `.env.example`).
