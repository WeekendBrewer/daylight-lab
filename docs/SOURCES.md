# Sources and interpretation

Prepared December 27, 2026. All references below are primary sources.

## Solar calculations

- [NOAA Global Monitoring Laboratory: Solar Calculation Details](https://www.gml.noaa.gov/grad/solcalc/calcdetails.html). Explains the Meeus-based astronomical approach, conventional sunrise/sunset correction, atmospheric uncertainty and limitations of computed times. NOAA's published accuracy statements describe NOAA's implementation; they are not an independent certification of this application's results.
- [NOAA: General Solar Position Calculations](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF). Describes solar geometry, equation of time, solar declination and a 90.833-degree zenith for conventional sunrise and sunset.
- [U.S. Naval Observatory: Rise, Set, and Twilight Definitions](https://aa.usno.navy.mil/faq/RST_defs). Defines conventional rise and set, and civil twilight with the Sun's center six degrees below the horizon.

Daylight is the modeled interval between sunrise and sunset. Civil twilight is shown separately. Moving a clock changes the clock labels assigned to these intervals; it does not lengthen astronomical daylight. Visibility at a specific property can differ because of terrain, buildings, elevation, weather and atmospheric refraction.

The app's specific implementation, interval handling and limitations are documented in [CALCULATIONS.md](CALCULATIONS.md).

## Time-zone rules

- [IANA Time Zone Database](https://www.iana.org/time-zones). Describes the database of local time histories and rules.
- [IANA: Time zone and daylight saving time data](https://www.iana.org/time-zones/tz-link). Explains government rule changes and delays in distributing updates to devices and software.
- [ECMA-402: Use of the IANA Time Zone Database](https://tc39.es/ecma402/#sec-use-of-the-iana-time-zone-database). Defines the time-zone data used by conforming ECMAScript internationalization implementations.
- [ECMA-402: Intl.DateTimeFormat](https://tc39.es/ecma402/#sec-intl-datetimeformat). Defines the browser formatting API used to obtain local offsets.

The observed/local-rules option uses the browser's installed named-zone rules for the selected date. Future results are projections using those installed rules. They are not predictions of future legislation. This package does not download a fresh time-zone database when opened.

Permanent standard time uses the location's explicit baseline UTC offset. Permanent daylight time is an experiment at that baseline plus 60 minutes, including in places that do not currently observe DST. It does not claim that every jurisdiction uses a one-hour seasonal change.

## Geography

- [Natural Earth](https://www.naturalearthdata.com/): public-domain cartographic data.
- [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/): permits redistribution and modification.
- [Natural Earth 1:10m cultural vectors](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/): source family for the bundled geometry.
- [QGIS world-map source and processing record](https://github.com/qgis/QGIS/blob/master/resources/data/README_world_map.md): identifies the Natural Earth v4.1.0 sources of the locally bundled QGIS dataset used to prepare this app's map.

The app's world map is a simplified land outline. It is a visual locator, not a time-zone boundary dataset. Calculations use each selected location's coordinates and time-zone record. City markers represent point calculations; they do not classify the surrounding country or region.

Additional asset provenance and transformations appear in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## Personal daylight accounting

Schedule comparisons measure the overlap between computed daylight intervals and the user's selected activity windows. Weights express the user's preferences. These are transparent arithmetic models, not empirical estimates of health effects, energy savings, traffic safety, economic output or public support.

## Publication

See [GITHUB_PAGES.md](GITHUB_PAGES.md) for instructions grounded in [GitHub's publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
