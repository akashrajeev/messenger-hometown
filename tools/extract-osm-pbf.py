# Extract building footprints + road centerlines around the hometown bbox from a
# Geofabrik/OSMfr .osm.pbf via pyrosm, and dump to the same osm.json schema that
# tools/fetch-osm.mjs produces (local meters, equirectangular at bbox center).
# Usage: python tools/extract-osm-pbf.py <pbf> <south> <west> <north> <east> <out.json>
import json
import math
import sys

import pyrosm

pbf, south, west, north, east, out = sys.argv[1:7]
south, west, north, east = map(float, (south, west, north, east))

osm = pyrosm.OSM(pbf, bounding_box=(west, south, east, north))

buildings_df = osm.get_buildings()
roads_df = osm.get_data_by_custom_criteria(
    custom_filter={"highway": True},
    keep_ways=True,
    keep_nodes=False,
    keep_relations=False,
)

lat0 = (south + north) / 2
K = 111320 * math.cos(math.radians(lat0))  # meters per degree lon
KY = 110540  # meters per degree lat
px = lambda lon: (lon - west) * K
py = lambda lat: (north - lat) * KY

ROAD_W = {
    "motorway": 12, "trunk": 10, "primary": 9, "secondary": 7, "tertiary": 6,
    "residential": 5, "unclassified": 5, "service": 3.5, "track": 3,
    "footway": 2, "pedestrian": 4, "cycleway": 2, "path": 2,
}

buildings = []
for _, row in buildings_df.iterrows():
    geom = row.geometry
    if geom is None or geom.is_empty:
        continue
    tags = row.get("tags")
    if not isinstance(tags, dict):
        tags = {}
    kind = tags.get("building", "yes")
    ring = []
    try:
        coords = list(geom.exterior.coords)
    except AttributeError:
        continue
    for lon, lat in coords:
        ring.append([round(px(lon), 2), round(py(lat), 2)])
    if len(ring) < 4:
        continue
    h = None
    try:
        h = float(tags.get("height")) if tags.get("height") else None
    except (TypeError, ValueError):
        h = None
    if h is None:
        try:
            lv = float(tags.get("building:levels"))
            h = lv * 3.2
        except (TypeError, ValueError):
            h = 6.0
    buildings.append({"ring": ring, "height": min(h, 60), "kind": kind})

roads = []
for _, row in roads_df.iterrows():
    geom = row.geometry
    tags = row.get("tags") or {}
    kind = tags.get("highway", "residential") if isinstance(tags, dict) else "residential"
    path = []
    try:
        if geom.geom_type == "LineString":
            pts = list(geom.coords)
        elif geom.geom_type == "MultiLineString":
            pts = list(geom.geoms[0].coords)
        else:
            continue
    except AttributeError:
        continue
    for lon, lat in pts:
        path.append([round(px(lon), 2), round(py(lat), 2)])
    if len(path) < 2:
        continue
    roads.append({"path": path, "width": ROAD_W.get(kind, 4), "kind": kind})

data = {
    "bbox": [south, west, north, east],
    "buildings": buildings,
    "roads": roads,
    "centers": {"lat0": lat0, "K": K, "KY": KY},
}
with open(out, "w") as f:
    json.dump(data, f)
print(f"buildings: {len(buildings)} roads: {len(roads)} -> {out}")