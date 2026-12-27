# Planetary Geometry Laboratory — model notes

## Forward model

For latitude φ, solar declination δ, solar altitude threshold h and solar hour angle H, `sin(h) = sin(φ) sin(δ) + cos(φ) cos(δ) cos(H)`. For nondegenerate crossings, `H = acos((sin(h) - sin(φ) sin(δ))/(cos(φ) cos(δ)))`. The representative daylight duration is `1440 H/π` minutes. Clamp the cosine argument to [-1,1] to handle continuous light or darkness. If the diurnal amplitude vanishes, test the constant altitude against the threshold directly. Standard sunrise/sunset uses h = -0.833°; geometric day uses 0°; civil twilight uses -6°.

Declination is `asin(sin(ε) sin(λ))`, where ε is obliquity and λ is apparent solar ecliptic longitude. The original actual-Earth mode uses the existing date-dependent astronomical model and numerical crossing solver. Hypothetical Earth fixes ε in [0°,90°], leaves modern orbital elements unchanged, calculates declination and the equation of time near local solar noon, and treats the declination as constant over the representative solar day. This approximation is intentionally efficient for repeated interactive calculations; event times can differ from the time-varying model, especially near polar crossing transitions. At the exact limiting case of constant altitude equal to the chosen threshold, the model counts the threshold as illuminated. At very high obliquity, the underlying standard equation-of-time approximation is educational rather than precision ephemeris. Neither orbit eccentricity nor rotation period is adjustable; geologic presets do not reproduce dated historical orbits. The orbit drawing is schematic, not to scale, and the meridional cross-section shows the selected latitude on the Sun-facing meridian rather than the observer's actual clock time.

## Two-solstice inverse

Let D_s and D_w be daylight durations in minutes at ideal local summer and winter solstice; let H_s = π D_s/1440 and H_w = π D_w/1440. Subtract the two cosine equations, with δ = ±ε and equal horizon thresholds, to obtain:

`(cos H_w - cos H_s)/2 = tan(|φ|) tan(ε)`.

To estimate tilt from known latitude, divide the left side by `tan(|φ|)` and take arctangent. To estimate absolute latitude from known tilt, divide by `tan(ε)` and take arctangent. This cancels the common altitude threshold exactly in the idealized constant-declination model. Different refraction, horizon obstruction, elevation or apparent solar radius between the observations prevent exact cancellation. At the equator, zero tilt (for inverse latitude), or saturated sunrise/sunset observations, the inverse is indeterminate or only bounded. Day-length amplitude alone cannot determine both latitude and tilt; the other parameter must be known. Use independent observations if the goal is empirical inference. The button populates model-generated solstice values, not observations.

The independent timing envelope is computed by varying both observed durations by ± the selected bound. Where saturation enters, no reliable two-sided estimate is shown. This is not a confidence interval.

## Regression

Given a known latitude and longitude, and measured daily durations, minimize mean squared duration error over 0–90°. The fit uses a 0.25° grid followed by local refinement around the best grid value. Ecliptic longitude is precomputed at estimated solar noon using the reference obliquity; the small tilt-dependent change in solar-noon time is ignored for fitting. The sensitivity envelope is the outer span of sampled candidates within the user-defined additive RMSE tolerance of the minimum, refined near its edges. It may enclose multiple disjoint compatible ranges and is not a probability interval. Very broad envelopes, near-equator observations or all-saturated observations are flagged as weak; application of weak estimates is disabled. Sampling and approximation are not a guarantee of a global optimum in degenerate cases.

The input parser accepts plain or quoted CSV, a date/daylight_minutes header (including the exported Lab format), or dates followed by sunrise and sunset clock times. It rejects missing, invalid or equal clock times. Use durations in minutes on dates with clock transitions, midnight ambiguity, or no sunrise/sunset. Up to 5,000 observations. The sample button generates 24 rounded durations at fixed 23.44° for the current location/year and threshold. This is a self-consistency demonstration, not validation from measured astronomy. The observed-vs-fitted chart spaces points by observation order, not calendar interval.

## Sources

- NOAA Solar Calculation Details: https://gml.noaa.gov/grad/solcalc/calcdetails.html
- U.S. Naval Observatory, Rise, Set, and Twilight Definitions: https://aa.usno.navy.mil/faq/RST_defs
- NASA, Milankovitch Orbital Cycles and Their Role in Earth's Climate: https://science.nasa.gov/earth/climate-change/milankovitch-orbital-cycles-and-their-role-in-earths-climate/
