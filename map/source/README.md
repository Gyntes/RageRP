# Tula map source data

`tula_center.osm` is a bounded OpenStreetMap data extract used for the detailed central-map draft.

- Download date: 2026-11-26.
- Requested bbox: `37.60,54.18,37.64,54.205` (WGS84 longitude/latitude).
- The extract contains 32,172 nodes, 6,768 ways, and 489 relations.
- Complete ways can include nodes outside the requested bbox. The rendered SVG therefore extends beyond the requested rectangle; this does not mean all features in that larger area were extracted.
- The current GeoJSON conversion includes tagged ways and named POI nodes. Multipolygon relations are not reconstructed yet, so some area boundaries can be incomplete.

Data attribution: © OpenStreetMap contributors. The source database is available under the Open Database License (ODbL) 1.0: <https://www.openstreetmap.org/copyright>.

The source and derived GIS data are reference material, not GTA V map assets. Preserve attribution and review ODbL obligations before redistributing derivative databases or shipping derived data.

The citywide greybox uses this extract only through the optional `--kremlin-osm` input: the castle relation's city-wall ways, three mapped gate nodes, two highway crossings, and interior `building:part` volumes are rendered as Kremlin features. The builder derives four gate-tower anchors from the four cardinal mapped entrances, four round corner-tower anchors from the perimeter extrema, and a square northern-tower anchor between the northern corner and gate. Tower shapes are approximate greybox geometry; tower footprints are not explicitly mapped in this extract. The extract is not added as a general city input, avoiding duplicate roads and buildings already covered by the citywide layers.

The converter is `..\build_tula_map.ps1` and uses only PowerShell/.NET. Script syntax was checked, but direct script execution is blocked by this machine's PowerShell policy; the checked-in GeoJSON/SVG outputs were generated from this extract and validated separately.

The script accepts `-InputPath`, `-GeoJsonPath`, `-SvgPath`, `-ControlPointsPath`, and optional `-BoundaryPath`, `-MapTitle`, and `-SourceLabel` arguments, so additional extracts can be generated without overwriting the current central files. Use `..\validate_tula_map.ps1 -CityNetwork` to verify the citywide network outputs.

`tula_pilot.osm` is a merged, proposed pilot-area extract downloaded on 2026-11-26 for `37.55,54.17,37.64,54.21`. It contains building, highway, and railway ways: 72,949 nodes and 15,657 ways. The checked-in extract has no `waterway` ways, despite the original query scope. It is a GIS reference, not a game-ready asset, and has no reconstructed multipolygon relations.

## City boundary for GIS expansion

`tula_city_boundary.geojson` is an OSM administrative-boundary reference retrieved on 2026-11-27 through Nominatim Lookup for relation `2538203` (Тула). It is a five-part `MultiPolygon` with a bounding box of approximately `37.4987,54.0619,37.7416,54.2999` (west, south, east, north; WGS84). The boundary provides a reproducible target extent for a broader city extract; it does not contain the city's roads, buildings, or other feature layers.

Attribution: © OpenStreetMap contributors. Source data is available under ODbL 1.0: <https://www.openstreetmap.org/copyright>.

## Citywide transport network

`tula_city_network.osm` was retrieved on 2026-11-27 from the Overpass API using relation `2538203` as the city-area selector. It contains highway, railway, waterway, and `natural=water` ways, plus their referenced nodes and 33 relations: 89,366 nodes and 18,159 ways. Overpass returns complete ways, so some referenced coordinates extend beyond the city boundary. The original source is retained without clipping.

Generated review outputs:

- `../tula_city_network_features.geojson` — 18,482 tagged OSM features. Multipolygon relations are retained in the source but are not reconstructed in this GeoJSON.
- `../tula_city_network_detailed.svg` — network preview framed to the city-boundary bounding box; geometry outside the frame is visually clipped.

Four OSM building extracts cover the rectangular city-boundary bbox, split at `54.1808716 N` and `37.6201272 E` to keep Overpass requests bounded:

| Tile | Nodes | Ways | `building` tags | `building:part` tags |
| --- | ---: | ---: | ---: | ---: |
| SW | 55,217 | 11,288 | 11,270 | 29 |
| SE | 15,866 | 3,200 | 3,200 | 3 |
| NW | 74,565 | 14,254 | 14,182 | 77 |
| NE | 77,039 | 15,578 | 15,491 | 96 |

These are bbox extracts, so they include areas outside the five-part municipal boundary. Adjacent tile ways can repeat at their edges; the greybox builder merges ways by OSM ID. The combined city greybox now contains 43,930 extruded buildings from the pilot and the four tiles. This is a bbox-wide blockout, not a precisely boundary-clipped or game-ready map.

`../tula_gameplay_category_poi_candidates.geojson` uses selected public amenity/shop/building tags from these extracts as approximate local anchors and adds clearly marked fictional candidate zones where no public POI is appropriate. It does not include venue names or copy locations from the external category-map reference. All coordinates remain planning markers; preserve OSM attribution and the ODbL terms above.

Ways tagged only `building:part` remain in the source extracts but are not separately extruded by the current greybox builder.

`../tula_city_greybox.blend` and `.obj` combine the citywide transport network with the original pilot buildings and all four building tiles. This legacy model contains 43,930 extruded buildings, 16,421 road surfaces, 215 waterway ribbons, 235 closed water areas, and 1,132 railway surfaces. It uses 0.5 horizontal and 1.0 vertical scaling. The separate GTA-fit candidate uses uniform 0.44 scaling; both are provisional, and exact municipal-boundary clipping, tunnels, and game collisions remain unfinished.

## Copernicus DEM sources

The terrain prototype has two local source tiles:

- `Copernicus_DSM_COG_30_N54_00_E037_00_DEM.tif` — GLO-90, `800 x 1200`, MD5 `9C40DAC3ED2E14AAF54D3E5085671206`.
- `Copernicus_DSM_COG_10_N54_00_E037_00_DEM.tif` — GLO-30, `2400 x 3600`, 30,218,288 bytes, MD5 `7B2597F505236198CB7D6D3B28ED597E`; downloaded from the public [Copernicus DEM GLO-30 tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N54_00_E037_00_DEM/Copernicus_DSM_COG_10_N54_00_E037_00_DEM.tif).

Both are Digital Surface Models, not bare-earth surveys. Preserve the Copernicus attribution (`Contains modified Copernicus DEM data (2021)`) and review the Copernicus DEM licence before redistributing source or derived data. The GLO-30 tile is used by an offline center-sector collision candidate and an offline terrain preview; it is not installed in the RAGE:MP runtime.

The terrain grid builder validates the GeoTIFF pixel scale and `RasterPixelIsPoint` key, then uses the actual `(37, 55)` raster tiepoint. The previous GLO-90 grid metadata used a half-pixel-shifted origin; its already-generated preview and tested collision DLC have not been changed. Rebuild them separately only after reviewing the resulting alignment.
