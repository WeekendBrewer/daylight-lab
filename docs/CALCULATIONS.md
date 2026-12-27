# Daylight Lab: calculations and assumptions

Version: 1.0. Research and implementation date: 27 December 2026.

## What the model measures

The Sun's position determines the daylight interval. A clock policy assigns different clock readings to that interval. Moving the clock forward changes when daylight appears on a schedule; it does not add astronomical daylight.

The application compares daily light intervals with recurring clock schedules. A result such as “more evening daylight” means additional overlap with the evening window entered by the user. It is not a prediction of additional sunshine, energy savings, sleep quality, health outcomes or economic benefit. Those require different data and models.

## Solar geometry

The implementation calculates Julian dates, Julian centuries, solar mean longitude and anomaly, orbital eccentricity, the equation of centre, apparent solar longitude, corrected obliquity, solar declination and the equation of time. These are the standard solar-geometry quantities described by the NOAA calculation materials and their Meeus-based methodology. The code is an original implementation, not the NOAA website embedded in the application.

Solar noon is solved iteratively from longitude and the equation of time. Solar altitude is then evaluated over a 24-hour solar cycle centred on that noon. Candidate crossings are bracketed at 10-minute intervals and refined by bisection. Additional samples close to noon and midnight help resolve short polar events.

Sunrise and sunset use a solar-centre altitude of −0.833°, allowing approximately for the apparent solar radius and atmospheric refraction. Civil dawn and civil dusk use −6°. The civil-light interval includes both daylight and civil twilight. A separate twilight interval subtracts daylight from that larger interval. These are astronomical definitions, not measured outdoor light levels.

The values assume an unobstructed horizon at sea level. Terrain, trees, buildings, elevation, weather, clouds and local atmospheric refraction are not modelled. Displayed clock times are rounded to minutes; that display precision is not a guarantee of observational accuracy. NOAA's published accuracy description concerns its own calculator and must not be read as certification of this application. Accuracy becomes more sensitive to assumptions at high latitudes, particularly close to the start or end of polar day or polar night. Exceptionally short grazing events can fall between numerical samples.

## Dates and the daily comparison convention

Gregorian dates are processed in UTC internally, independently of the computer's own timezone. Leap years and century exceptions are included. The astronomical cycle for each selected date is anchored on the solar noon associated with that geographic date.

The same calculated solar cycle is used under every clock policy. Its intervals are translated by the chosen UTC offset and wrapped onto a 24-hour clock. This ensures that policy comparisons conserve the same amount of daylight and cleanly isolate the effect of clock labels. Intervals that cross midnight are split into valid pieces within 00:00–24:00.

This is a recurring-clock-day comparison, not an elapsed-time simulation of every civil calendar day. The application does not model the missing clock hour during a spring transition or the repeated hour during an autumn transition. On a transition date it applies the offset in effect at local noon to that date's entire comparison. Midnight-crossing light is displayed by repeating that solar cycle on the clock; adjacent-date ephemeris changes are not mixed into the same comparison. This convention is particularly relevant near polar transitions and for overnight schedules.

An individual event time can fall before 00:00 or after 24:00 relative to the selected solar cycle. Such a value indicates an event on the adjacent clock date. It is not discarded. At polar latitudes a cycle may contain only one rise or set; the other event can legitimately be absent. Full polar day and polar night return 1,440 and 0 daylight minutes respectively. Polar night can still have civil twilight.

## Clock policies

| Policy | Model |
| --- | --- |
| Standard all year | The location's explicitly stored standard-time comparison offset, fixed throughout the year. |
| Local observed rules | The selected location's IANA timezone as implemented by the visitor's browser, sampled at local noon on each date. |
| Daylight time all year | The stored standard-time comparison offset plus exactly 60 minutes every day. |
| Custom shift | The stored standard-time comparison offset plus the chosen number of minutes, within −120 to +120. |

“Local observed rules” can include no daylight-saving change, a 30-minute change or other offset changes, depending on the location and the browser's timezone data. For example, Phoenix has no seasonal shift under current commonly implemented rules, while Lord Howe Island uses a 30-minute seasonal shift. The “daylight time all year” experiment deliberately adds 60 minutes even in these locations. It is a uniform hypothetical experiment, not a claim that the jurisdiction legally uses a one-hour DST increment.

The comparison offsets are explicit inputs recorded in the location catalogue. They represent the intended winter/base clock comparison, not a comprehensive legal determination of what every country calls “standard time.” Terminology can differ. Dublin's stored comparison is UTC+00:00; Ireland's statutory terminology and negative-DST conventions do not change that explicit modelling choice.

The browser, operating system and timezone database version determine which observed rules are available. The application contains no continuously updated legal rules feed and does not assert that future or historical results reflect every legislative change. Updating the browser may change observed-policy results. If an IANA zone is unavailable, the computation uses the stored fixed comparison offset and exposes `offsetFallback: true`; the interface should identify that fallback.

Custom latitude and longitude do not determine a political timezone by themselves. A custom location must also have an appropriate explicit timezone or fixed offset. Idealised longitude meridians are useful geometric references; they are not legal time-zone borders.

## Schedule arithmetic

All overlap calculations use intervals in minutes. For daylight intervals D and a selected schedule interval W, available daylight is the total duration of their intersection. An overnight schedule is split at midnight before computing overlap. Identical start and end times represent an empty interval; 00:00–24:00 represents a full day.

For policy P and baseline B, a gain is the portion of P's daylight interval absent from B's interval; a loss is the portion of B's interval absent from P's. Over the full repeating 24-hour clock, gains and losses balance. Within an activity window they need not balance, because the shifted light may move into or out of sleep, work or discretionary time.

Annual totals add the relevant daily overlaps for the selected calendar year and day filter. The personal simulator partitions waking time into mutually exclusive before-work, work, after-work, weekend waking and other waking categories. Their sum equals total waking daylight. Saturday and Sunday are non-working days; disabling the weekend override reuses weekday wake/sleep times on those days. Holidays are not separately subtracted. If work does not intersect waking time, that waking time is assigned to Other waking.

The top evening summary, geographic map and city-comparison table use weekday clock windows even on weekend dates, keeping the same windows across geographic comparisons. The personal simulator instead applies the actual weekday/weekend pattern for the selected year.

The preference score multiplies weekday before-work daylight by the morning weight, weekday after-work daylight by the evening weight, and weekend waking daylight by one. Work and Other waking are excluded from the score but included in total waking daylight. The offset explorer tests fixed shifts from −120 to +120 minutes at 15-minute steps; ties choose the offset closest to standard time. These are user-defined schedule comparisons, not scientific or policy recommendations.

## Engine API

The classic browser script exposes `globalThis.Daylight`. It also exports the same API through CommonJS for tests. The location file exposes `globalThis.DAYLIGHT_CITIES` and the equivalent CommonJS array.

| Function | Return value |
| --- | --- |
| `daysInYear(year)` | 365 or 366. |
| `dateFromDay(year, index)` | ISO date for the zero-based day index. |
| `dayIndex(iso)` | Zero-based day index in the selected year. |
| `offsetFor(location, iso, policy, customShift = 60)` | `{ minutes, source, fallback }`. |
| `solarDay(location, iso, policy = 'observed', customShift = 60)` | Solar events, intervals, clock offset and polar/fallback status. |
| `annual(location, year, policy, customShift = 60)` | Cached, immutable array of daily results. |
| `overlap(intervals, start, end)` | Minutes of interval overlap, including overnight schedules. |
| `differenceIntervals(a, b)` | The parts of A not contained in B. |
| `intersectIntervals(a, b)` | The common parts of A and B. |
| `unionIntervals(...arrays)` | Sorted, nonoverlapping union of the supplied intervals. |

A `solarDay` object contains `date`, `offset`, `offsetSource`, `sunrise`, `sunset`, `dawn`, `dusk`, `noon`, `daylightMinutes`, `civilMinutes`, `dayIntervals`, `civilIntervals`, `twilightIntervals`, `polar` and `offsetFallback`. The offset is in minutes east of UTC. Event times are clock minutes relative to the selected cycle's date and may be outside 0–1,440. Missing events are `null`. Interval arrays are sorted, nonoverlapping and restricted to 0–1,440. `polar` is `'day'`, `'night'` or `null`. Cached results are frozen to prevent accidental mutation.

## Validation included in the package

Run `node --test tests/*.test.cjs` with a current Node.js installation and its normal internationalisation data. The 27 tests verify leap years, invalid dates, the 2026 U.S. and Sydney seasonal changes, no-DST locations, fractional offsets, Lord Howe's half-hour change, explicit missing-zone fallback, conservation of daylight, midnight wrapping, overnight overlap, polar states, annual interval consistency for all curated locations, host-timezone independence, schedule partitioning and preference scoring. These are functional checks, not independent certification of every calculated sunrise or sunset.

## Primary references

- NOAA Global Monitoring Laboratory, [Solar Calculation Details](https://gml.noaa.gov/grad/solcalc/calcdetails.html). Describes the Meeus basis, refraction assumptions and practical limits. NOAA also notes that its calculator is no longer actively supported.
- NOAA, [General Solar Position Calculations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). A compact solar-position explanation; its simplified fractional-year approximation is not the exact numerical routine used here.
- U.S. Naval Observatory, [Rise, Set, and Twilight Definitions](https://aa.usno.navy.mil/faq/RST_defs). Explains sunrise, sunset and twilight conventions.
- IANA, [Time Zone Database](https://www.iana.org/time-zones) and [Theory and pragmatics of the tz code and data](https://www.iana.org/time-zones/theory). Describes geographically named clock rules and the limits of political-time modelling.

The application computes in the browser without calling any of these services. These references explain the method and assumptions; they are not live data dependencies.

## Planetary geometry (version 2.0)

See [Planetary Geometry Laboratory](PLANETARY_GEOMETRY.md) for the fixed-obliquity simulator, inverse equations, sensitivity envelope and regression method. Both compared clock policies share the same active obliquity. Only the default actual-Earth mode uses the original numerical crossing solver; alternative tilts use a constant-declination daily approximation. Exported CSV adds axial tilt and solar model fields.
