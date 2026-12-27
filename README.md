# Daylight & Planetary Geometry Lab

## Same sun. Different hours.

A responsive, self-contained application for exploring how daylight saving time redistributes daylight across a clock and a daily routine. Six linked views share the same location, date, baseline and scenario. All calculations and map drawing run locally in the browser.

Prepared for Alex Dobrev. Version 2.0, December 27, 2026.

## Open the application

Extract the complete ZIP and open `index.html` in a current browser. Keep the `js`, `assets`, `docs` and stylesheet files in their original relative locations. No build, package installation, API key or application server is required.

For public hosting, upload the extracted contents to a GitHub repository with `index.html` at the repository root. In Settings > Pages, choose Deploy from a branch, then `main` and `/(root)`. Detailed instructions are in [GITHUB_PAGES.md](docs/GITHUB_PAGES.md).

The starting view is Orlando on June 21, 2026, comparing fixed standard time with the browser's local seasonal rules. Use Today or the date input to explore another day or year. Your last settings are remembered on the same browser when local storage is available.

## Six ways to explore

| View | Interaction and purpose |
| --- | --- |
| Annual atlas | Two annual daylight maps show every date against the 24-hour clock. Hover for sunrise and sunset, drag to select a date, or use the year slider. The scenario highlights clock times where daylight is gained or lost. |
| Solar clock | Two 24-hour rings show sunlight, twilight and darkness. Inner rings show waking and working hours. Scenario accents reveal the redistribution of daylight. |
| World explorer | Pan and zoom an offline world map. Select any city marker and color locations by morning, evening or waking daylight changes, sunset time, or day length. An expandable data table provides the same numbers without relying on map interaction. |
| Your daylight | Enter weekday and weekend wake/sleep schedules and a work period, including overnight schedules. Compare annual and monthly available daylight, dark wake-ups, and weekdays with at least an hour of after-work daylight. Adjust preference weights or explore hypothetical clock offsets. |
| City comparisons | Compare up to eight cities on the same local date. Preset tours cover Florida, the United States, latitude contrasts and a world tour. The table includes the scenario's latest sunrise and earliest sunset in the selected year. |
| Planetary geometry | Explore adjustable axial tilt, seasonal geometry, latitude curves, inverse solstice estimates, timing sensitivity and CSV observation fitting. |

## Clock policies

- Standard time all year: uses the location's explicitly stored comparison offset.
- Local seasonal rules: uses that location's IANA time-zone rules from the browser, including places with no seasonal change.
- DST all year: applies a hypothetical fixed one-hour shift from standard time, including locations where that is not an existing legal policy.
- Custom clock offset: applies a fixed shift from −120 to +120 minutes in 15-minute increments.

The baseline can be standard time, local rules or year-round DST. The scenario supports all four options. Choose different policies to explore both gains and losses. Choosing the same effective policy produces a valid zero-difference result.

The catalogue contains 48 locations, including Orlando, Miami, Tallahassee, Pensacola, Boston, Seattle, Phoenix, Anchorage, London, Tromsø, Mumbai, Kathmandu, Lord Howe Island, Sydney and Auckland. Add any other location using latitude, longitude, a valid IANA time-zone identifier and an explicit standard UTC offset. Coordinates alone cannot identify a legal time zone reliably.

## Reading the results

Gold represents daylight. Blue represents darkness. Grey represents civil twilight when enabled. Green marks daylight that the scenario places at a clock time where the baseline had none. Rust marks the reverse. Gains and losses over a full 24-hour clock balance; exposure within your chosen activities can change.

The top evening summary, world map and city table apply the same weekday clock windows on every selected date. This keeps geographic comparisons consistent. The annual personal simulator applies working routines Monday through Friday and non-working routines on Saturday and Sunday. Disabling the weekend override uses weekday wake/sleep times on those non-working weekends. Holidays are not separately modeled.

The simulator's activity categories partition waking time without double counting. Before-work and after-work periods are measured within the chosen waking cycle. Waking time that falls outside those periods and work appears as Other waking. Total waking is the sum of the categories, not an additional exposure category.

The preference score equals:

`morning weight × weekday before-work daylight + evening weight × weekday after-work daylight + weekend waking daylight`

Working hours and other waking hours are excluded from that preference score. They remain included in total waking daylight. The offset explorer tests 17 fixed offsets, from −120 to +120 minutes in 15-minute steps. It identifies the highest score within that limited search and those preferences, not a universal best clock policy.

## Export, share and privacy

Export data downloads a CSV containing every day of the selected year for the selected location, with both policies, offsets, sunrise and sunset, daylight totals, schedule inputs and exposure differences. It can be opened in Excel or another spreadsheet application. The export includes an explicit representative-day method field and any time-zone fallback status.

Share view creates a URL fragment containing the active settings. After the app is hosted, that link reproduces the view for another person. A `file:` link only points to your own computer and is not a public website link. The shared URL contains your chosen location and routine, so include only information you intend to share.

The application has no account system; its calculations and map assets run locally. The hosted website uses the WeekendBrewer analytics tag with the page URL sanitized to exclude the query string and share fragment. It stores settings in your browser's local storage when available. The application does not send calculation or map inputs to an application server. Links in the documentation open external reference sites only when selected. Reset view restores the starting settings and clears custom locations in this app's saved state.

## Keyboard and mobile use

Use Tab to reach controls. Use left/right arrows, Home and End within the six-view tab bar. A focused annual chart accepts left/right arrows to change the date. Map markers accept Enter or Space. Native dialogs can be closed with Escape. Charts and tables that require room scroll inside their cards on small screens. Date input and the year slider provide alternatives to chart dragging.

The visual system uses ivory, deep green, navy, solar gold, mint and muted rust, with local system fonts. It includes responsive layouts, visible focus states, print styling and reduced-motion support. No web font download is required.

## Scientific scope

Solar positions follow NOAA/Meeus-style geometry. Sunrise and sunset use a −0.833° solar-center altitude; civil twilight extends to −6°. The model assumes a level, unobstructed horizon and excludes terrain, buildings, clouds and local refraction variations. Displayed times are estimates rounded to minutes.

Each date uses the same solar cycle under every policy. The browser's offset at local noon is applied to a representative 24-hour clock. Skipped and repeated hours on clock-change dates are not modeled as elapsed-time days. Midnight-crossing intervals are wrapped consistently, and continuous polar daylight/darkness is supported. Near polar transitions, an individual rise or set may not occur.

Observed time rules depend on the browser's time-zone database. Future years project available rules; they are not a legislative forecast. The fixed standard comparison offsets are explicit model inputs. An unsupported IANA zone falls back to that fixed offset and is identified by the application.

Available daylight is an overlap measure, not evidence of actual time outdoors, health benefit, economic benefit or energy savings. [CALCULATIONS.md](docs/CALCULATIONS.md) explains the method, [SOURCES.md](docs/SOURCES.md) links primary references, and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) records the public-domain map provenance.

## Source files

| File | Purpose |
| --- | --- |
| `index.html` | Application structure, controls, dialogs and explanatory text. |
| `styles.css` | Responsive visual design, accessible focus styling and print layout. |
| `js/solar.js` | Solar geometry, calendar, interval and time-zone calculations. |
| `js/locations.js` | Curated city coordinates and explicit comparison offsets. |
| `js/metrics.js` | Schedule partitions, overlap totals and preference scoring. |
| `js/app.js` | State, charts, interactions, sharing and CSV export. |
| `assets/world-land.js` | Bundled Natural Earth-derived coast geometry. |
| `assets/favicon.svg` | Local application icon. |
| `docs/` | Calculation, deployment, source and validation notes. |
| `tests/` | Dependency-free Node.js calculation tests. |
| `.nojekyll` | Static GitHub Pages configuration marker. |

## Verification and development

The application does not require Node.js to run. Developers can run the included computation tests with Node.js 20 or later:

```bash
node --test tests/*.test.cjs
```

The 41 computation tests cover date and leap-year boundaries, U.S. and Southern Hemisphere seasonal offsets, no-DST locations, fractional offsets, polar conditions, overnight schedules, daylight conservation, preference weighting and complete annual data for all 48 curated locations. JavaScript syntax, HTML ID references and local assets were also checked. Full browser rendering and device interaction were not verified in the original preparation environment because the required browser-control facility was unavailable. See [VALIDATION.md](docs/VALIDATION.md).

Edit the source directly and refresh the browser. For an optional local server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Version 2.0: Planetary Geometry Laboratory

A sixth tab adds a global axial-tilt setting (0–90°), an animated schematic orbit and illumination cross-section, annual daylight and latitude curves, a two-solstice inverse calculator (tilt or absolute latitude), a deterministic timing sensitivity envelope, and a CSV least-squares fitting tool. Tilt changes propagate through all five original clock-policy views and CSV exports. The actual-Earth mode preserves the original astronomical engine. Hypothetical modes use present-day orbital elements with fixed obliquity and a daily constant-declination approximation, including at the poles. The actual-Earth restoration button appears in every view while an alternative tilt is active.

Quick start: open Planetary geometry, select 45°, and move the date slider from June to December. Switch to Annual atlas, Solar clock, or Your daylight to explore the clock-policy effects on that hypothetical planet. Restore actual Earth, then select **Use selected location's model data** in Experiment 01 to recover the obliquity from solstice durations. In Experiment 03, **Load synthetic sample** creates 24 model-generated observations and fits them immediately. For genuine inference, replace the sample with independent observations from one known location. Select the correct horizon convention. The fit settings are not persisted or embedded in share links; the selected planetary tilt is.

CSV import supports `date,daylight_minutes` and `date,sunrise,sunset` (24-hour `HH:MM`); the Lab's exported CSV is also accepted by its `daylight_minutes` column. For polar conditions use explicit 0 or 1440 minutes. Include multiple seasons and avoid treating DST-transition clock differences as elapsed duration. Fit estimates require known coordinates; inverse latitude is absolute and does not identify hemisphere without seasonal dates. A sensitivity envelope is not a statistical confidence interval. See `docs/PLANETARY_GEOMETRY.md` for formulas, assumptions, and limitations.
