# Validation record

Prepared December 27, 2026. Version 1.0.

## Completed

- All 27 automated computation tests passed under Node.js 24.
- Calendar tests cover leap years, century exceptions, invalid dates and host-timezone independence.
- Clock tests cover U.S. and Sydney transition dates, no-DST cities, fractional UTC offsets, Lord Howe Island's half-hour seasonal shift, and explicit fallback when a zone cannot be resolved.
- Astronomy tests cover high-latitude daylight and darkness, civil twilight, midnight crossings and full-year finite, ordered intervals for all 48 curated cities.
- Schedule tests cover weekday/weekend routines, disabled weekend overrides, overnight schedules, mutually exclusive partitions, polar exposure, weighting and monthly/yearly conservation.
- Policy comparisons preserve astronomical daylight and balance gained/lost clock intervals.
- JavaScript files pass syntax checks.
- Static HTML IDs are unique. JavaScript references resolve to static elements or intentionally generated elements.
- All local scripts, styles, icon and documentation paths resolve.
- Source review covered input escaping, CSV quoting and formula-text protection, share-state validation, map keyboard focus, schedule validation and atlas drag persistence.

## Verification limits

Full browser rendering and device interaction were not verified in this preparation environment. The required browser-control facility was unavailable. The source includes responsive layouts and accessibility features, but no cross-browser or accessibility certification is claimed.

The tests establish functional correctness within the documented model; they do not independently certify every sunrise/sunset prediction. The model intentionally uses representative 24-hour clock days, not elapsed-time reconstruction of clock-transition dates. Atmospheric and terrain effects are excluded.

## Reproduce computational checks

From the extracted application folder, with Node.js 20 or later:

```bash
node --test tests/*.test.cjs
```

## Useful browser checks after opening

1. Start in Orlando on June 21, 2026. Standard versus local rules should show a 60-minute clock shift and unchanged day length.
2. Select December 21 and compare standard time with DST all year. Sunrise and sunset should each appear one hour later in the scenario.
3. Select Phoenix. Standard versus local rules should align under currently available rules.
4. Select Sydney and compare January and July to see the Southern Hemisphere seasonal pattern.
5. Select Tromsø near June and December to see continuous daylight and polar night with possible twilight.
6. Change waking/work times, switch views and export the daily CSV. Confirm the selected settings persist and the exposure differences respond.
7. On a phone, check the five tabs, native controls, map buttons, and horizontal scrolling inside wide charts and tables.

## Version 2.0 extension

All 41 automated computational tests passed (27 retained tests and 14 new planetary geometry tests) with Node.js 22. New tests cover inverse tilt and latitude, equatorial and polar degeneracies, zero and 90-degree tilts, southern seasons, cache separation, invariance under clock policy, regression recovery, CSV input and saturation warnings.

A headless Chromium test using the standalone HTML injected into a browser document exercised all six tabs, synthetic fit recovery at 23.44°, the 45° global simulation, restoration of actual Earth, polar inverse rejection and inverse latitude at Orlando. No page or console errors were observed. Desktop and mobile-size visual renders were reviewed. The environment blocked both file URL and localhost navigation; actual navigation/deployment and full cross-browser testing therefore remain unverified.
