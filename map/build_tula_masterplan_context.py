import html
import json
import math
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
NETWORK_PATH = ROOT / "map" / "tula_city_network_features.geojson"
BOUNDARY_PATH = ROOT / "map" / "source" / "tula_city_boundary.geojson"
CONTROL_POINTS_PATH = ROOT / "map" / "tula_control_points.geojson"
SECTOR_PATH = ROOT / "map" / "tula_sector_poc" / "boundary.geojson"
GOVERNMENT_POIS_PATH = ROOT / "map" / "tula_government_poi_candidates.geojson"
CATEGORY_POIS_PATH = ROOT / "map" / "tula_gameplay_category_poi_candidates.geojson"
OUTPUT_PATH = ROOT / "map" / "tula_city_masterplan_context_draft.svg"

SVG_WIDTH = 1480
SVG_HEIGHT = 1760
MAP_LEFT = 82
MAP_TOP = 168
MAP_WIDTH = 820
MAP_HEIGHT = 1360
PANEL_LEFT = 956
PANEL_WIDTH = 470


def load_json(path):
    if not path.is_file():
        raise FileNotFoundError(f"Required map input not found: {path}")
    with path.open(encoding="utf-8") as source:
        return json.load(source)


def geometry_rings(geometry):
    kind = geometry.get("type")
    coordinates = geometry.get("coordinates", [])
    if kind == "Polygon":
        return coordinates
    if kind == "MultiPolygon":
        return [ring for polygon in coordinates for ring in polygon]
    return []


def line_parts(geometry):
    kind = geometry.get("type")
    coordinates = geometry.get("coordinates", [])
    if kind == "LineString":
        return [coordinates]
    if kind == "MultiLineString":
        return coordinates
    return []


def point_in_ring(point, ring):
    x, y = point
    inside = False
    for index in range(len(ring) - 1):
        x1, y1 = ring[index]
        x2, y2 = ring[index + 1]
        if (y1 > y) != (y2 > y):
            crossing_x = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < crossing_x:
                inside = not inside
    return inside


def point_in_polygon(point, rings):
    return (
        bool(rings)
        and point_in_ring(point, rings[0])
        and not any(point_in_ring(point, hole) for hole in rings[1:])
    )


def point_in_geometry(point, geometry):
    kind = geometry.get("type")
    coordinates = geometry.get("coordinates", [])
    if kind == "Polygon":
        return point_in_polygon(point, coordinates)
    if kind == "MultiPolygon":
        return any(point_in_polygon(point, polygon) for polygon in coordinates)
    return False


def path_data(points, project, close=False):
    if len(points) < 2:
        return ""
    projected = [project(point) for point in points]
    commands = [f"M {projected[0][0]:.2f} {projected[0][1]:.2f}"]
    commands.extend(f"L {x:.2f} {y:.2f}" for x, y in projected[1:])
    if close:
        commands.append("Z")
    return " ".join(commands)


def add_text(parts, x, y, text, class_name, **attributes):
    extra = " ".join(
        f'{key.replace("_", "-")}="{html.escape(str(value), quote=True)}"'
        for key, value in attributes.items()
    )
    parts.append(
        f'<text class="{class_name}" x="{x:.2f}" y="{y:.2f}" {extra}>'
        f"{html.escape(text)}</text>"
    )


def main():
    network = load_json(NETWORK_PATH)
    boundary = load_json(BOUNDARY_PATH)
    control_points = load_json(CONTROL_POINTS_PATH)
    sector = load_json(SECTOR_PATH)
    government_pois = load_json(GOVERNMENT_POIS_PATH)
    category_pois = load_json(CATEGORY_POIS_PATH)

    if not network.get("features"):
        raise ValueError(f"No GIS features found in {NETWORK_PATH}")
    if len(boundary.get("features", [])) != 1:
        raise ValueError("City boundary must contain exactly one GeoJSON feature")
    if len(sector.get("features", [])) != 1:
        raise ValueError("POC boundary must contain exactly one GeoJSON feature")

    city_feature = boundary["features"][0]
    city_geometry = city_feature["geometry"]
    government_features = government_pois.get("features", [])
    category_features = category_pois.get("features", [])
    all_poi_features = government_features + category_features
    expected_poi_ids = [
        "government",
        "prosecutor",
        "investigative_committee",
        "police",
        "gibdd",
        "fsb",
        "fsin",
        "mchs",
        "medical",
        "army",
        "court",
        "military_commissariat",
        "fso",
        "fsvng",
        "crime_base_01",
        "crime_base_02",
        "crime_base_03",
    ]
    poi_ids = [
        (feature.get("properties") or {}).get("id")
        for feature in government_features
    ]
    expected_map_codes = [
        *(f"G{number:02d}" for number in range(1, 11)),
        "A01",
        "A02",
        "A03",
        "A04",
        "K01",
        "K02",
        "K03",
    ]
    map_codes = [
        (feature.get("properties") or {}).get("map_code")
        for feature in government_features
    ]
    if poi_ids != expected_poi_ids or map_codes != expected_map_codes:
        raise ValueError(
            "POIs must contain G01-G10 factions, A01-A04 civic buildings, and K01-K03 bases"
        )
    expected_category_ids = [
        "automotive_service",
        "contraband_vendor",
        "vehicle_dealership",
        "cafe",
        "casino",
        "private_security",
        "driving_school",
        "family_operation",
        "faction_operation",
        "pawnshop",
        "fuel_station",
        "anonymous_contact",
        "media_office",
        "robbery_target",
        "parking_impound",
        "helipad",
        "business_office",
        "warehouse",
        "convenience_store",
        "helicopter_customization",
        "premium_auto_customization",
        "car_wash",
        "bar_club",
        "convenience_store_northwest",
        "convenience_store_southwest",
        "weapon_store_northwest",
        "weapon_store_southeast",
        "fuel_station_west",
        "fuel_station_southeast",
    ]
    expected_category_codes = [
        "B01",
        "C01",
        "B02",
        "B03",
        "B04",
        "B05",
        "B06",
        "C02",
        "C03",
        "B07",
        "B08",
        "C04",
        "B09",
        "C05",
        "B10",
        "B11",
        "B12",
        "B13",
        "B14",
        "B15",
        "B16",
        "B17",
        "B18",
        "B19",
        "B20",
        "B21",
        "B22",
        "B23",
        "B24",
    ]
    category_ids = [
        (feature.get("properties") or {}).get("id")
        for feature in category_features
    ]
    category_codes = [
        (feature.get("properties") or {}).get("map_code")
        for feature in category_features
    ]
    if category_ids != expected_category_ids or category_codes != expected_category_codes:
        raise ValueError(
            "Category POIs must contain B01-B24 and C01-C05 in the documented order"
        )

    expected_function_layers = {
        "government",
        "hospital",
        "military_base",
        "fsvng",
        "automotive_service",
        "contraband_vendor",
        "vehicle_dealership",
        "cafe",
        "casino",
        "private_security",
        "driving_school",
        "family_operation",
        "faction_operation",
        "pawnshop",
        "fuel_station",
        "anonymous_contact",
        "media_office",
        "robbery_target",
        "parking_impound",
        "helipad",
        "business_office",
        "warehouse",
        "convenience_store",
        "weapon_store",
        "helicopter_customization",
        "premium_auto_customization",
        "car_wash",
        "bar_club",
    }
    function_layer_ids = [
        (feature.get("properties") or {}).get("function_layer_id")
        for feature in all_poi_features
        if (feature.get("properties") or {}).get("function_layer_id")
    ]
    if (
        set(function_layer_ids) != expected_function_layers
    ):
        raise ValueError(
            "Each supported gameplay category must have at least one POI candidate"
        )

    all_map_codes = [
        (feature.get("properties") or {}).get("map_code")
        for feature in all_poi_features
    ]
    all_poi_ids = [
        (feature.get("properties") or {}).get("id")
        for feature in all_poi_features
    ]
    if len(set(all_map_codes)) != len(all_map_codes):
        raise ValueError("POI map codes must be unique across all candidate layers")
    if len(set(all_poi_ids)) != len(all_poi_ids):
        raise ValueError("POI IDs must be unique across all candidate layers")

    for feature in all_poi_features:
        properties = feature.get("properties") or {}
        geometry = feature.get("geometry") or {}
        if geometry.get("type") != "Point":
            raise ValueError(            f"Map POI {properties.get('id')} must be a Point")
        point = geometry.get("coordinates", [])[:2]
        if len(point) != 2 or not point_in_geometry(point, city_geometry):
            raise ValueError(
                f"Map POI {properties.get('id')} is outside the city boundary"
            )
        if not properties.get("map_code") or not properties.get("name"):
            raise ValueError(
                f"Map POI {properties.get('id')} needs a map_code and name"
            )
        if properties.get("function_layer_id") and not properties.get("runtime_status"):
            raise ValueError(
                f"Functional map layer {properties['function_layer_id']} needs a runtime_status"
            )
        road_distance = properties.get("nearest_major_road_distance_m")
        if properties.get("function_layer_id") and (
            not isinstance(road_distance, (int, float))
            or road_distance < 0
            or road_distance > 250
        ):
            raise ValueError(
                f"Functional map layer {properties['function_layer_id']} has invalid road access"
            )

    all_rings = geometry_rings(city_geometry)
    outer_rings = [
        polygon[0]
        for polygon in (
            city_geometry["coordinates"]
            if city_geometry["type"] == "MultiPolygon"
            else [city_geometry["coordinates"]]
        )
    ]
    if not outer_rings:
        raise ValueError("City boundary contains no polygon rings")

    all_coordinates = [point for ring in all_rings for point in ring]
    west = min(point[0] for point in all_coordinates)
    east = max(point[0] for point in all_coordinates)
    south = min(point[1] for point in all_coordinates)
    north = max(point[1] for point in all_coordinates)
    center_latitude = (south + north) / 2
    meters_per_degree_x = 111320 * math.cos(math.radians(center_latitude))
    meters_per_degree_y = 111320

    world_width = (east - west) * meters_per_degree_x
    world_height = (north - south) * meters_per_degree_y
    scale = min(MAP_WIDTH / world_width, MAP_HEIGHT / world_height)
    rendered_width = world_width * scale
    rendered_height = world_height * scale
    map_x = MAP_LEFT + (MAP_WIDTH - rendered_width) / 2
    map_y = MAP_TOP + (MAP_HEIGHT - rendered_height) / 2

    def project(point):
        x = (point[0] - west) * meters_per_degree_x
        y = (north - point[1]) * meters_per_degree_y
        return map_x + x * scale, map_y + y * scale

    parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{SVG_WIDTH}" '
            f'height="{SVG_HEIGHT}" viewBox="0 0 {SVG_WIDTH} {SVG_HEIGHT}" '
            'role="img" aria-labelledby="title description">'
        ),
        "<title id=\"title\">Тула — схема городских служб и точек</title>",
        (
            '<desc id="description">Обзор границы Тулы, дорог, железной дороги и водоёмов. '
            "Оранжевый контур показывает центральный тестовый сектор. Маркеры G, A, K, B "
            "и C — предварительные кандидаты, а не готовые игровые объекты; названия "
            "показаны во всплывающих подсказках.</desc>"
        ),
        """<style>
          text{font-family:"Segoe UI",Arial,sans-serif;fill:#172033}
          .title{font-size:30px;font-weight:700}
          .subtitle{font-size:15px;fill:#526174}
          .panel-title{font-size:19px;font-weight:700}
          .section-title{font-size:14px;font-weight:700;letter-spacing:.5px}
          .body{font-size:14px}
          .small{font-size:12px;fill:#526174}
          .road-primary{fill:none;stroke:#c65a43;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
          .road-secondary{fill:none;stroke:#e08a46;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
          .road-tertiary{fill:none;stroke:#d9b866;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}
          .rail{fill:none;stroke:#7d65a5;stroke-width:1.4;stroke-dasharray:6 4}
          .water{fill:none;stroke:#65afd1;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
          .water-area{fill:#cfeaf5;stroke:#83bfd8;stroke-width:.7}
          .city-boundary{fill:none;stroke:#42556d;stroke-width:1.5}
          .sector{fill:#f4a641;fill-opacity:.16;stroke:#c65a23;stroke-width:2.2}
          .marker-active{fill:#c65a23;stroke:#fff;stroke-width:2}
          .marker-future{fill:#526b9a;stroke:#fff;stroke-width:2}
          .marker-number{font-size:12px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .gov-link{stroke:#334b7a;stroke-width:1.2;stroke-dasharray:3 2}
          .gov-point{fill:#fff;stroke:#334b7a;stroke-width:2}
          .gov-label{fill:#334b7a;stroke:#fff;stroke-width:1.4}
          .gov-code{font-size:7px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .crime-link{stroke:#8b3450;stroke-width:1.3;stroke-dasharray:3 2}
          .crime-point{fill:#fff;stroke:#8b3450;stroke-width:2}
          .crime-label{fill:#8b3450;stroke:#fff;stroke-width:1.4}
          .crime-code{font-size:7px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .service-link{stroke:#23735e;stroke-width:1.1;stroke-dasharray:3 2}
          .service-point{fill:#fff;stroke:#23735e;stroke-width:2}
          .service-label{fill:#23735e;stroke:#fff;stroke-width:1.4}
          .service-code{font-size:7px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .activity-link{stroke:#b36b25;stroke-width:1.1;stroke-dasharray:3 2}
          .activity-point{fill:#fff;stroke:#b36b25;stroke-width:2}
          .activity-label{fill:#b36b25;stroke:#fff;stroke-width:1.4}
          .activity-code{font-size:7px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .panel{fill:#fff;stroke:#d7dee7;stroke-width:1}
          .map-frame{fill:#f8fafc;stroke:#d7dee7;stroke-width:1}
        </style>""",
        f'<defs><clipPath id="city-frame"><rect x="{map_x:.2f}" y="{map_y:.2f}" width="{rendered_width:.2f}" height="{rendered_height:.2f}"/></clipPath></defs>',
        f'<rect width="{SVG_WIDTH}" height="{SVG_HEIGHT}" fill="#f3f6f9"/>',
    ]
    add_text(parts, 54, 58, "Тула — схема городских служб и точек", "title")
    add_text(
        parts,
        56,
        88,
        "Оранжевый контур — тестовый сектор · названия видны при наведении на код · маркеры — кандидаты",
        "subtitle",
    )
    parts.append(
        f'<rect class="map-frame" x="{MAP_LEFT - 12}" y="{MAP_TOP - 12}" '
        f'width="{MAP_WIDTH + 24}" height="{MAP_HEIGHT + 24}" rx="8"/>'
    )
    parts.append(
        f'<rect class="panel" x="{PANEL_LEFT}" y="{MAP_TOP - 12}" '
        f'width="{PANEL_WIDTH}" height="{MAP_HEIGHT + 24}" rx="8"/>'
    )

    parts.append('<g clip-path="url(#city-frame)">')

    # Highlight the active sector beneath the transport layers.
    sector_feature = sector["features"][0]
    for ring in geometry_rings(sector_feature["geometry"]):
        path = path_data(ring, project, close=True)
        if path:
            parts.append(f'<path class="sector" d="{path}"/>')

    water_area_count = 0
    water_line_count = 0
    rail_count = 0
    road_counts = {"primary": 0, "secondary": 0, "tertiary": 0}
    for feature in network["features"]:
        geometry = feature.get("geometry") or {}
        tags = (feature.get("properties") or {}).get("tags") or {}
        highway = tags.get("highway")
        railway = tags.get("railway")
        waterway = tags.get("waterway")
        is_water_area = tags.get("natural") == "water" or waterway == "riverbank"

        if is_water_area:
            for ring in geometry_rings(geometry):
                path = path_data(ring, project, close=True)
                if path:
                    parts.append(f'<path class="water-area" d="{path}"/>')
                    water_area_count += 1

        if waterway and not is_water_area:
            for line in line_parts(geometry):
                path = path_data(line, project)
                if path:
                    parts.append(f'<path class="water" d="{path}"/>')
                    water_line_count += 1

        if railway:
            for line in line_parts(geometry):
                path = path_data(line, project)
                if path:
                    parts.append(f'<path class="rail" d="{path}"/>')
                    rail_count += 1

        if highway in road_counts:
            path_segments = line_parts(geometry)
            for line in path_segments:
                path = path_data(line, project)
                if path:
                    parts.append(f'<path class="road-{highway}" d="{path}"/>')
                    road_counts[highway] += 1

    for ring in outer_rings:
        path = path_data(ring, project, close=True)
        if path:
            parts.append(f'<path class="city-boundary" d="{path}"/>')

    # Draw the sector outline again so roads remain visually subordinate.
    for ring in geometry_rings(sector_feature["geometry"]):
        path = path_data(ring, project, close=True)
        if path:
            parts.append(
                f'<path d="{path}" fill="none" stroke="#b94f1f" '
                'stroke-width="2.4" stroke-dasharray="7 4"/>'
            )
    parts.append("</g>")

    point_ids = {
        "lenin_square": ("1", True),
        "upa_center": ("2", True),
        "arms_museum": ("3", False),
        "moscow_station": ("4", False),
        "belousov_park": ("5", False),
    }
    found_points = set()
    for feature in control_points.get("features", []):
        properties = feature.get("properties") or {}
        point_id = properties.get("id")
        if point_id not in point_ids:
            continue
        marker, active = point_ids[point_id]
        longitude, latitude = feature["geometry"]["coordinates"][:2]
        x, y = project((longitude, latitude))
        if not (map_x <= x <= map_x + rendered_width and map_y <= y <= map_y + rendered_height):
            continue
        marker_class = "marker-active" if active else "marker-future"
        parts.append(f'<circle class="{marker_class}" cx="{x:.2f}" cy="{y:.2f}" r="12"/>')
        parts.append(
            f'<text class="marker-number" x="{x:.2f}" y="{y:.2f}">{marker}</text>'
        )
        found_points.add(point_id)

    missing_points = set(point_ids) - found_points
    if missing_points:
        raise ValueError(f"Control points outside city map or missing: {sorted(missing_points)}")

    label_offsets = {
        "government": (28, -22),
        "prosecutor": (-32, -22),
        "investigative_committee": (32, 22),
        "police": (-32, 22),
        "gibdd": (34, -18),
        "fsb": (30, -22),
        "fsin": (26, -22),
        "mchs": (-27, 22),
        "medical": (0, 32),
        "army": (-34, 22),
        "court": (30, -22),
        "military_commissariat": (26, 22),
        "fso": (30, 30),
        "crime_base_01": (28, -22),
        "crime_base_02": (30, 22),
        "crime_base_03": (-30, -22),
    }
    projected_pois = {
        feature["properties"]["id"]: project(
            feature["geometry"]["coordinates"][:2]
        )
        for feature in all_poi_features
    }
    used_label_positions = [
        (
            projected_pois[feature["properties"]["id"]][0]
            + label_offsets[feature["properties"]["id"]][0],
            projected_pois[feature["properties"]["id"]][1]
            + label_offsets[feature["properties"]["id"]][1],
        )
        for feature in government_features
        if feature["properties"]["id"] in label_offsets
    ]
    def choose_category_label(x, y, own_id):
        candidates = []
        for radius in (22, 30, 38, 46):
            for angle in range(0, 360, 22):
                radians = math.radians(angle)
                label_x = x + math.cos(radians) * radius
                label_y = y + math.sin(radians) * radius
                label_x = max(map_x + 12, min(map_x + rendered_width - 12, label_x))
                label_y = max(map_y + 12, min(map_y + rendered_height - 12, label_y))
                overlap_penalty = sum(
                    max(0, 26 - math.hypot(label_x - other_x, label_y - other_y)) ** 2
                    for other_x, other_y in used_label_positions
                )
                marker_penalty = sum(
                    max(0, 19 - math.hypot(label_x - other_x, label_y - other_y)) ** 2
                    for other_id, (other_x, other_y) in projected_pois.items()
                    if other_id != own_id
                )
                candidates.append(
                    (overlap_penalty + marker_penalty, label_x, label_y)
                )
        _, label_x, label_y = min(candidates)
        used_label_positions.append((label_x, label_y))
        return label_x, label_y

    for feature in all_poi_features:
        properties = feature["properties"]
        candidate_id = properties["id"]
        poi_category = properties.get("poi_category")
        if poi_category == "criminal_org_base_candidate":
            class_prefix = "crime"
        elif poi_category == "commercial_service_candidate":
            class_prefix = "service"
        elif poi_category == "gameplay_activity_candidate":
            class_prefix = "activity"
        else:
            class_prefix = "gov"
        link_class = f"{class_prefix}-link"
        point_class = f"{class_prefix}-point"
        label_class = f"{class_prefix}-label"
        code_class = f"{class_prefix}-code"
        x, y = projected_pois[candidate_id]
        if candidate_id in label_offsets:
            offset_x, offset_y = label_offsets[candidate_id]
            label_x, label_y = x + offset_x, y + offset_y
        else:
            label_x, label_y = choose_category_label(x, y, candidate_id)
        marker_title = f'{properties["map_code"]} — {properties["name"]}'
        escaped_title = html.escape(marker_title)
        parts.append(
            f'<path class="{link_class}" d="M {x:.2f} {y:.2f} '
            f'L {label_x:.2f} {label_y:.2f}"/>'
        )
        parts.append(
            f'<circle class="{point_class}" cx="{x:.2f}" cy="{y:.2f}" r="4.5"/>'
        )
        parts.append(
            f'<circle class="{label_class}" cx="{label_x:.2f}" cy="{label_y:.2f}" r="11" '
            f'aria-label="{html.escape(marker_title, quote=True)}">'
            f'<title>{escaped_title}</title>'
            '</circle>'
        )
        parts.append(
            f'<text class="{code_class}" x="{label_x:.2f}" y="{label_y:.2f}" '
            f'aria-label="{html.escape(marker_title, quote=True)}">'
            f'<title>{escaped_title}</title>{html.escape(properties["map_code"])}</text>'
        )

    add_text(parts, PANEL_LEFT + 24, 196, "УСЛОВНЫЕ ОБОЗНАЧЕНИЯ", "section-title")
    add_text(parts, PANEL_LEFT + 24, 228, "Граница Тулы", "body")
    parts.append(
        f'<path d="M {PANEL_LEFT + 24} 250 h 38" class="city-boundary"/>'
    )
    add_text(parts, PANEL_LEFT + 76, 254, "административная граница", "small")
    add_text(parts, PANEL_LEFT + 24, 280, "Дороги и транспортные линии", "body")
    parts.append(
        f'<path d="M {PANEL_LEFT + 24} 302 h 38" class="road-primary"/>'
    )
    add_text(parts, PANEL_LEFT + 76, 306, "магистраль", "small")
    parts.append(
        f'<path d="M {PANEL_LEFT + 200} 302 h 38" class="road-secondary"/>'
    )
    add_text(parts, PANEL_LEFT + 252, 306, "основная", "small")
    parts.append(
        f'<path d="M {PANEL_LEFT + 24} 330 h 38" class="road-tertiary"/>'
    )
    add_text(parts, PANEL_LEFT + 76, 334, "местная", "small")
    parts.append(
        f'<path d="M {PANEL_LEFT + 200} 330 h 38" class="rail"/>'
    )
    add_text(parts, PANEL_LEFT + 252, 334, "железная дорога", "small")
    parts.append(
        f'<path d="M {PANEL_LEFT + 24} 358 h 38" class="water"/>'
    )
    add_text(parts, PANEL_LEFT + 76, 362, "реки и водотоки", "small")
    parts.append(
        f'<circle class="gov-label" cx="{PANEL_LEFT + 26}" cy="388" r="8"/>'
    )
    parts.append(
        f'<text class="gov-code" x="{PANEL_LEFT + 26}" y="388">G/A</text>'
    )
    add_text(parts, PANEL_LEFT + 40, 392, "гос./объект", "small")
    parts.append(
        f'<circle class="crime-label" cx="{PANEL_LEFT + 116}" cy="388" r="8"/>'
    )
    parts.append(
        f'<text class="crime-code" x="{PANEL_LEFT + 116}" y="388">K</text>'
    )
    add_text(parts, PANEL_LEFT + 130, 392, "резерв", "small")
    parts.append(
        f'<circle class="service-label" cx="{PANEL_LEFT + 192}" cy="388" r="8"/>'
    )
    parts.append(
        f'<text class="service-code" x="{PANEL_LEFT + 192}" y="388">B</text>'
    )
    add_text(parts, PANEL_LEFT + 206, 392, "сервисы", "small")
    parts.append(
        f'<circle class="activity-label" cx="{PANEL_LEFT + 286}" cy="388" r="8"/>'
    )
    parts.append(
        f'<text class="activity-code" x="{PANEL_LEFT + 286}" y="388">C</text>'
    )
    add_text(parts, PANEL_LEFT + 300, 392, "сценарии", "small")

    add_text(parts, PANEL_LEFT + 24, 414, "ПОРЯДОК РАБОТ", "section-title")
    add_text(parts, PANEL_LEFT + 24, 450, "1  Центральный сектор", "panel-title")
    add_text(parts, PANEL_LEFT + 48, 478, "Кремль, площадь Ленина и участок Упы.", "body")
    add_text(parts, PANEL_LEFT + 48, 502, "Сначала проверить улицы, мосты", "body")
    add_text(parts, PANEL_LEFT + 48, 526, "и пешеходные подходы.", "body")
    add_text(parts, PANEL_LEFT + 48, 554, "Тестовый участок: 1×1 км в игре;", "small")
    add_text(parts, PANEL_LEFT + 48, 574, "примерно 2×2 км исходной географии.", "small")

    add_text(parts, PANEL_LEFT + 24, 626, "2  Северное расширение", "panel-title")
    add_text(parts, PANEL_LEFT + 48, 654, "Музей оружия (точка 3) за границей", "body")
    add_text(parts, PANEL_LEFT + 48, 678, "сектора. Рассматривать после проверки", "body")
    add_text(parts, PANEL_LEFT + 48, 702, "центрального участка.", "body")

    add_text(parts, PANEL_LEFT + 24, 754, "3  Запад и юго-запад", "panel-title")
    add_text(parts, PANEL_LEFT + 48, 782, "Московский вокзал (точка 4) и парк", "body")
    add_text(parts, PANEL_LEFT + 48, 806, "Белоусова (точка 5) — вне сектора.", "body")
    add_text(parts, PANEL_LEFT + 48, 830, "Для них нужен отдельный участок", "body")
    add_text(parts, PANEL_LEFT + 48, 854, "и проверка масштаба.", "body")

    add_text(parts, PANEL_LEFT + 24, 900, "ГОРОДСКИЕ ОРИЕНТИРЫ", "section-title")
    legend_points = [
        ("1", "Площадь Ленина / историческое ядро", True),
        ("2", "Река Упа — ориентир, не береговая линия", True),
        ("3", "Музей оружия — севернее сектора", False),
        ("4", "Московский вокзал — западнее сектора", False),
        ("5", "Парк Белоусова — юго-западнее", False),
    ]
    for index, (number, label, active) in enumerate(legend_points):
        y = 936 + index * 34
        color_class = "marker-active" if active else "marker-future"
        parts.append(
            f'<circle class="{color_class}" cx="{PANEL_LEFT + 34}" cy="{y - 4}" r="10"/>'
        )
        parts.append(
            f'<text class="marker-number" x="{PANEL_LEFT + 34}" y="{y - 4}">{number}</text>'
        )
        add_text(parts, PANEL_LEFT + 54, y, label, "small")

    add_text(parts, PANEL_LEFT + 24, 1130, "ГОССТРУКТУРЫ И ПРОЕКТНЫЕ ТОЧКИ", "section-title")
    add_text(parts, PANEL_LEFT + 24, 1156, "10 госфракций · 4 учреждения · 3 резерва", "small")
    add_text(parts, PANEL_LEFT + 24, 1178, "Объект / код", "small")
    add_text(parts, PANEL_LEFT + 350, 1178, "до дороги", "small")
    for index, feature in enumerate(government_features):
        properties = feature["properties"]
        is_crime_base = properties.get("poi_category") == "criminal_org_base_candidate"
        label_class = "crime-label" if is_crime_base else "gov-label"
        code_class = "crime-code" if is_crime_base else "gov-code"
        y = 1188 + index * 16
        parts.append(
            f'<circle class="{label_class}" cx="{PANEL_LEFT + 34}" cy="{y - 4}" r="7.5"/>'
        )
        parts.append(
            f'<text class="{code_class}" x="{PANEL_LEFT + 34}" y="{y - 4}">'
            f'{html.escape(properties["map_code"])}</text>'
        )
        display_label = properties.get("panel_label", properties["name"])
        add_text(parts, PANEL_LEFT + 50, y, display_label, "small")
        distance = properties["nearest_major_road_distance_m"]
        road_class = {
            "primary": "магистраль",
            "secondary": "основная",
            "tertiary": "местная",
        }[properties["nearest_major_road_class"]]
        add_text(
            parts,
            PANEL_LEFT + 350,
            y,
            f"~{distance:.0f} м · {road_class}",
            "small",
        )

    add_text(parts, PANEL_LEFT + 24, 1470, "B01–B24 — бизнесы и сервисы; C01–C05 — сценарии.", "small")
    add_text(parts, PANEL_LEFT + 24, 1490, "24/7 магазины: 3 · оружейные: 2 · АЗС: 3 (по городу).", "small")
    add_text(parts, PANEL_LEFT + 24, 1510, "A04 — Росгвардия (проект); K01–K03 — резервные базы.", "small")
    add_text(parts, PANEL_LEFT + 24, 1530, "Кандидаты, не игровые объекты; участки требуют проверки.", "small")

    # A local scale bar for the overview map.
    scale_length = 5000 * scale
    scale_x = MAP_LEFT + 20
    scale_y = MAP_TOP + MAP_HEIGHT - 18
    parts.append(
        f'<path d="M {scale_x} {scale_y} h {scale_length:.2f}" '
        'stroke="#334155" stroke-width="3"/>'
    )
    parts.append(
        f'<path d="M {scale_x} {scale_y - 6} v 12 M {scale_x + scale_length:.2f} '
        f'{scale_y - 6} v 12" stroke="#334155" stroke-width="2"/>'
    )
    add_text(parts, scale_x, scale_y - 10, "5 км", "small")

    footer_y = 1648
    add_text(
        parts,
        54,
        footer_y,
        (
            f"Сеть: {sum(road_counts.values())} магистральных OSM-геометрий · "
            f"{rail_count} железнодорожных линий · {water_line_count} водотоков · "
            f"{water_area_count} водных контуров"
        ),
        "small",
    )
    add_text(
        parts,
        54,
        footer_y + 22,
        "© OpenStreetMap contributors, ODbL 1.0 · Схема не для навигации и не является игровым ассетом.",
        "small",
    )
    parts.append("</svg>")

    OUTPUT_PATH.write_text("\n".join(parts) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT_PATH}")
    print(
        "Rendered "
        f"{sum(road_counts.values())} primary/secondary/tertiary road geometries, "
        f"{rail_count} railway geometries, {water_line_count} waterways, "
        f"{water_area_count} water areas."
    )


if __name__ == "__main__":
    main()
