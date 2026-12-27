# Third-party notices

## Bundled world land geometry

The geographic data in `assets/world-land.js` is derived from [Natural Earth](https://www.naturalearthdata.com/), a public-domain map dataset. Natural Earth's [terms of use](https://www.naturalearthdata.com/about/terms-of-use/) permit modification and redistribution, including personal, educational and commercial use.

Natural Earth contributors include Tom Patterson, Nathaniel Vaughn Kelso and the broader Natural Earth community. The project is supported by the [North American Cartographic Information Society](https://nacis.org/initiatives/natural-earth/).

### Provenance

The input was the locally installed QGIS `world_map.gpkg`, layer `countries`. Its accompanying [source record](https://github.com/qgis/QGIS/blob/master/resources/data/README_world_map.md) identifies Natural Earth 1:10m cultural vectors v4.1.0 as the underlying source, with prior generalization in QGIS/GRASS. No QGIS application code is bundled in this project.

For this app, the country polygons were dissolved into land geometry, so political boundaries and labels are absent. Polygons smaller than 0.05 square degrees were omitted, the result was simplified with a topology-preserving tolerance of 0.25 degrees, and coordinates were rounded to 0.001 degrees. The resulting GeoJSON MultiPolygon contains 632 polygons and 8,522 coordinate vertices.

The asset is a compact geographic reference. Small islands and coastal detail may be absent. It is not a navigational chart, a cadastral map, an administrative-boundary dataset or a time-zone boundary dataset. Calculation coordinates are independent of this outline.

## Browser-provided time-zone data

The app calls the browser's `Intl.DateTimeFormat` API. The browser or operating system supplies the associated time-zone data; no separate time-zone database is bundled. Relevant specifications and provenance are linked in [docs/SOURCES.md](docs/SOURCES.md).

## Solar methods

Solar equations are implemented in this project using the astronomical methods documented by NOAA and related primary references. References identify the scientific basis and do not imply NOAA, USNO, IANA, QGIS or Natural Earth endorsement. See [docs/CALCULATIONS.md](docs/CALCULATIONS.md) and [docs/SOURCES.md](docs/SOURCES.md).
