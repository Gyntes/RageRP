import argparse
import heapq
import itertools
import math
import os
import sys
import xml.etree.ElementTree as ET
import json

import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt, tessellate_polygon


ORIGIN_LON = 37.6175
ORIGIN_LAT = 54.1930
METERS_PER_LAT = 111320.0
METERS_PER_LON = METERS_PER_LAT * math.cos(math.radians(ORIGIN_LAT))
DEFAULT_GTA_ORIGIN = (215.76, -810.12, 30.73)
BRIDGE_TARGET_CLEARANCE_M = 5.0
BRIDGE_BASE_CLEARANCE_M = 1.0
BRIDGE_RAMP_LENGTH_M = 80.0
BRIDGE_MAX_SEGMENT_LENGTH_M = 6.0
BOUNDARY_CLIP_GRID_CELL_SIZE = 250.0
KREMLIN_DEFAULT_WALL_HEIGHT_M = 10.0
KREMLIN_DEFAULT_WALL_WIDTH_M = 3.0
KREMLIN_GATE_OPENING_WIDTH_M = 3.0
KREMLIN_MAX_SEGMENT_LENGTH_M = 6.0
KREMLIN_WALL_MERLON_HEIGHT_M = 1.0
KREMLIN_ROUND_TOWER_RADIUS_M = 8.0
KREMLIN_ROUND_TOWER_BODY_HEIGHT_M = 12.0
KREMLIN_TOWER_TENT_HEIGHT_M = 7.0
KREMLIN_GATE_TOWER_BODY_HEIGHT_M = 12.0
KREMLIN_GATE_TOWER_UPPER_HEIGHT_M = 3.0
KREMLIN_GATE_TOWER_FOOTPRINT_M = 13.0

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_SOURCE = os.path.join(SCRIPT_DIR, "source", "tula_pilot.osm")
DEFAULT_OUTPUT_PREFIX = os.path.join(SCRIPT_DIR, "tula_pilot_greybox_compact")
DEFAULT_MANIFEST = os.path.join(SCRIPT_DIR, "tula_pilot_compact_manifest.json")


def parse_arguments():
    blender_args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-osm", action="append")
    parser.add_argument("--kremlin-osm")
    parser.add_argument("--output-prefix", default=DEFAULT_OUTPUT_PREFIX)
    parser.add_argument("--output-manifest")
    parser.add_argument("--boundary-geojson")
    parser.add_argument("--distance-scale", type=float, default=0.5)
    parser.add_argument("--vertical-scale", type=float, default=1.0)
    parser.add_argument("--vehicle-road-width-scale", type=float, default=1.0)
    parser.add_argument("--union-road-ribbons", action="store_true")
    parser.add_argument("--exclude-tramways", action="store_true")
    parser.add_argument("--quad-road-surfaces", action="store_true")
    parser.add_argument("--gta-origin", nargs=3, type=float, default=DEFAULT_GTA_ORIGIN)
    parser.add_argument("--gta-origin-status", default="temporary-test-origin")
    args = parser.parse_args(blender_args)
    if not math.isfinite(args.distance_scale) or args.distance_scale <= 0:
        parser.error("--distance-scale must be a positive finite number")
    if not math.isfinite(args.vertical_scale) or args.vertical_scale <= 0:
        parser.error("--vertical-scale must be a positive finite number")
    if (
        not math.isfinite(args.vehicle_road_width_scale)
        or args.vehicle_road_width_scale <= 0
    ):
        parser.error("--vehicle-road-width-scale must be a positive finite number")
    if not all(math.isfinite(value) for value in args.gta_origin):
        parser.error("--gta-origin values must be finite numbers")
    return args


ARGS = parse_arguments()
DISTANCE_SCALE = ARGS.distance_scale
VERTICAL_SCALE = ARGS.vertical_scale
VEHICLE_ROAD_WIDTH_SCALE = ARGS.vehicle_road_width_scale
GTA_ORIGIN = tuple(ARGS.gta_origin)
SOURCE_PATHS = [
    os.path.abspath(path)
    for path in (ARGS.input_osm or [DEFAULT_SOURCE])
]
KREMLIN_OSM_PATH = (
    os.path.abspath(ARGS.kremlin_osm) if ARGS.kremlin_osm else None
)
OUTPUT_PREFIX = os.path.abspath(ARGS.output_prefix)
OUTPUT_OBJ = OUTPUT_PREFIX + ".obj"
OUTPUT_BLEND = OUTPUT_PREFIX + ".blend"
OUTPUT_MANIFEST = os.path.abspath(
    ARGS.output_manifest or (
        DEFAULT_MANIFEST
        if OUTPUT_PREFIX == DEFAULT_OUTPUT_PREFIX
        else OUTPUT_PREFIX + "_manifest.json"
    )
)
BOUNDARY_PATH = os.path.abspath(ARGS.boundary_geojson) if ARGS.boundary_geojson else None


def to_local(lon, lat):
    return (
        (lon - ORIGIN_LON) * METERS_PER_LON * DISTANCE_SCALE,
        (lat - ORIGIN_LAT) * METERS_PER_LAT * DISTANCE_SCALE,
    )


def parse_float_tag(tags, keys):
    for key in keys:
        value = tags.get(key)
        if not value:
            continue
        value = value.strip().lower().replace("m", "")
        try:
            return float(value)
        except ValueError:
            pass
    return None


def building_height(tags):
    height = parse_float_tag(tags, ("height",))
    if height is not None:
        return max(2.0, min(height, 180.0))

    levels = parse_float_tag(tags, ("building:levels", "levels"))
    if levels is not None:
        return max(3.0, min(levels * 3.2, 180.0))

    if tags.get("building") in ("church", "cathedral", "temple"):
        return 18.0
    return 8.0


def road_width(tags):
    highway = tags.get("highway", "")
    width_m = parse_float_tag(tags, ("width", "est_width"))
    if width_m is None or width_m <= 0.0:
        width_m = {
            "motorway": 18.0,
            "trunk": 15.0,
            "primary": 12.0,
            "secondary": 9.0,
            "tertiary": 7.0,
            "residential": 6.0,
            "living_street": 4.0,
            "unclassified": 6.0,
            "service": 3.5,
            "track": 3.5,
            "pedestrian": 4.0,
            "footway": 2.0,
            "cycleway": 2.5,
        }.get(highway, 4.0)

    vehicle_highways = {
        "motorway",
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "residential",
        "living_street",
        "unclassified",
        "service",
        "track",
        "road",
    }
    if highway in vehicle_highways:
        return width_m / DISTANCE_SCALE * VEHICLE_ROAD_WIDTH_SCALE
    return width_m


def tag_map(element):
    return {
        tag.attrib["k"]: tag.attrib.get("v", "")
        for tag in element.findall("tag")
    }


def create_object(name, vertices, faces):
    if not vertices or not faces:
        return None

    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(
        [(x, y, z * VERTICAL_SCALE) for x, y, z in vertices],
        [],
        faces,
    )
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj["vertical_scale"] = VERTICAL_SCALE
    return obj


def ensure_counter_clockwise(points):
    area = sum(
        points[i][0] * points[(i + 1) % len(points)][1]
        - points[(i + 1) % len(points)][0] * points[i][1]
        for i in range(len(points))
    )
    return points if area >= 0 else list(reversed(points))


def append_extruded_polygon(vertices, faces, points, height, base_height=0.0):
    if len(points) < 3:
        return

    points = ensure_counter_clockwise(points)
    start = len(vertices)
    for x, y in points:
        vertices.append((x, y, base_height))
    for x, y in points:
        vertices.append((x, y, base_height + height))

    count = len(points)
    faces.append(tuple(start + i for i in reversed(range(count))))
    faces.append(tuple(start + count + i for i in range(count)))
    for i in range(count):
        next_i = (i + 1) % count
        faces.append((
            start + i,
            start + next_i,
            start + count + next_i,
            start + count + i,
        ))


def append_extruded_triangles(
    vertices,
    faces,
    points,
    triangles,
    height,
    base_height=0.0,
):
    if not triangles:
        return

    used_indices = sorted({
        index
        for triangle in triangles
        for index in triangle
    })
    remap = {
        old_index: new_index
        for new_index, old_index in enumerate(used_indices)
    }
    points = [points[index] for index in used_indices]
    triangles = [
        tuple(remap[index] for index in triangle)
        for triangle in triangles
    ]
    start = len(vertices)
    count = len(points)
    vertices.extend((point[0], point[1], base_height) for point in points)
    vertices.extend(
        (point[0], point[1], base_height + height)
        for point in points
    )

    boundary_edges = {}
    for triangle in triangles:
        a, b, c = triangle
        area = (
            (points[b][0] - points[a][0]) * (points[c][1] - points[a][1])
            - (points[b][1] - points[a][1]) * (points[c][0] - points[a][0])
        )
        if abs(area) <= 1e-10:
            continue
        if area < 0:
            b, c = c, b
        faces.append((start + a, start + c, start + b))
        faces.append((start + count + a, start + count + b, start + count + c))
        for edge_start, edge_end in ((a, b), (b, c), (c, a)):
            edge_key = tuple(sorted((edge_start, edge_end)))
            if edge_key in boundary_edges:
                boundary_edges[edge_key][0] += 1
            else:
                boundary_edges[edge_key] = [1, edge_start, edge_end]

    for edge_count, edge_start, edge_end in boundary_edges.values():
        if edge_count != 1:
            continue
        faces.append((
            start + edge_start,
            start + edge_end,
            start + count + edge_end,
            start + count + edge_start,
        ))


def append_pyramidal_roof(vertices, faces, points, base_height, height):
    if len(points) < 3:
        return

    points = ensure_counter_clockwise(points)
    center = (
        sum(point[0] for point in points) / len(points),
        sum(point[1] for point in points) / len(points),
    )
    start = len(vertices)
    vertices.extend((x, y, base_height) for x, y in points)
    vertices.append((center[0], center[1], base_height + height))
    count = len(points)
    faces.append(tuple(start + index for index in reversed(range(count))))
    for index in range(count):
        faces.append((
            start + index,
            start + (index + 1) % count,
            start + count,
        ))


def append_dome_roof(vertices, faces, points, base_height, height):
    if len(points) < 3:
        return

    center_x = sum(point[0] for point in points) / len(points)
    center_y = sum(point[1] for point in points) / len(points)
    radius_x = (max(point[0] for point in points) - min(
        point[0] for point in points
    )) * 0.5
    radius_y = (max(point[1] for point in points) - min(
        point[1] for point in points
    )) * 0.5
    if radius_x <= 1e-6 or radius_y <= 1e-6:
        raise ValueError("Cannot create a dome from a degenerate footprint.")

    segment_count = 16
    profile_steps = 6
    rings = []
    for step in range(profile_steps):
        angle = math.pi * 0.5 * step / profile_steps
        radius_factor = math.cos(angle)
        z = base_height + height * math.sin(angle)
        ring_start = len(vertices)
        for segment in range(segment_count):
            around = 2.0 * math.pi * segment / segment_count
            vertices.append((
                center_x + radius_x * radius_factor * math.cos(around),
                center_y + radius_y * radius_factor * math.sin(around),
                z,
            ))
        rings.append(ring_start)

    apex_index = len(vertices)
    vertices.append((center_x, center_y, base_height + height))
    faces.append(tuple(
        rings[0] + index
        for index in reversed(range(segment_count))
    ))
    for lower_ring, upper_ring in zip(rings, rings[1:]):
        for index in range(segment_count):
            next_index = (index + 1) % segment_count
            faces.append((
                lower_ring + index,
                lower_ring + next_index,
                upper_ring + next_index,
                upper_ring + index,
            ))
    last_ring = rings[-1]
    for index in range(segment_count):
        faces.append((
            last_ring + index,
            last_ring + (index + 1) % segment_count,
            apex_index,
        ))


def append_stepped_prism(
    vertices,
    faces,
    points,
    height,
    base_height,
    levels,
):
    if height <= 0.0 or levels <= 0:
        return

    center = (
        sum(point[0] for point in points) / len(points),
        sum(point[1] for point in points) / len(points),
    )
    level_height = height / levels
    for level in range(levels):
        scale = 1.0 - 0.18 * level / max(1, levels - 1)
        level_points = [
            (
                center[0] + (point[0] - center[0]) * scale,
                center[1] + (point[1] - center[1]) * scale,
            )
            for point in points
        ]
        append_extruded_polygon(
            vertices,
            faces,
            level_points,
            level_height,
            base_height=base_height + level * level_height,
        )


def append_building_part(
    vertices,
    faces,
    points,
    tags,
    base_height,
    part_height,
    feature_id,
):
    roof_shape = tags.get("roof:shape")
    if roof_shape not in ("dome", "pyramidal"):
        append_extruded_polygon(
            vertices,
            faces,
            points,
            part_height,
            base_height=base_height,
        )
        return

    roof_height = parse_float_tag(tags, ("roof:height",))
    level_value = parse_float_tag(tags, ("building:levels", "levels"))
    level_count = (
        max(1, min(12, int(round(level_value))))
        if level_value is not None
        else 1
    )
    if roof_height is None:
        roof_height = (
            part_height / level_count
            if roof_shape == "dome" and level_count > 1
            else part_height
        )
    if roof_height <= 0.0 or roof_height > part_height:
        raise ValueError(
            f"Kremlin building part {feature_id} has invalid roof:height "
            f"{roof_height} for height {part_height}."
        )

    shaft_height = part_height - roof_height
    roof_base = base_height + shaft_height
    if shaft_height > 0.0:
        if roof_shape == "dome" and level_count > 1:
            append_stepped_prism(
                vertices,
                faces,
                points,
                shaft_height,
                base_height,
                max(1, level_count - 1),
            )
        else:
            append_extruded_polygon(
                vertices,
                faces,
                points,
                shaft_height,
                base_height=base_height,
            )

    if roof_shape == "pyramidal":
        append_pyramidal_roof(
            vertices,
            faces,
            points,
            roof_base,
            roof_height,
        )
    else:
        roof_points = points
        if shaft_height > 0.0 and level_count > 1:
            center = (
                sum(point[0] for point in points) / len(points),
                sum(point[1] for point in points) / len(points),
            )
            scale = 0.82 if level_count > 2 else 1.0
            roof_points = [
                (
                    center[0] + (point[0] - center[0]) * scale,
                    center[1] + (point[1] - center[1]) * scale,
                )
                for point in points
            ]
        append_dome_roof(
            vertices,
            faces,
            roof_points,
            roof_base,
            roof_height,
        )


def point_at_distance(points, cumulative_lengths, distance):
    if distance <= 0.0:
        return points[0]
    if distance >= cumulative_lengths[-1]:
        return points[-1]

    for index, (start, end) in enumerate(zip(points, points[1:])):
        segment_start = cumulative_lengths[index]
        segment_end = cumulative_lengths[index + 1]
        if distance <= segment_end:
            segment_length = segment_end - segment_start
            progress = (distance - segment_start) / segment_length
            return (
                start[0] + (end[0] - start[0]) * progress,
                start[1] + (end[1] - start[1]) * progress,
            )
    return points[-1]


def slice_polyline_by_distance(points, cumulative_lengths, start, end):
    result = [point_at_distance(points, cumulative_lengths, start)]
    result.extend(
        point
        for index, point in enumerate(points[1:-1], start=1)
        if start < cumulative_lengths[index] < end
    )
    result.append(point_at_distance(points, cumulative_lengths, end))
    return result


def gate_positions_on_polyline(points, gate_points, match_tolerance):
    if len(points) < 2:
        return []

    cumulative_lengths = [0.0]
    for start, end in zip(points, points[1:]):
        cumulative_lengths.append(
            cumulative_lengths[-1] + math.dist(start, end)
        )

    matches = []
    for gate_id, gate_point in gate_points.items():
        nearest_distance = float("inf")
        nearest_position = None
        for index, (start, end) in enumerate(zip(points, points[1:])):
            dx = end[0] - start[0]
            dy = end[1] - start[1]
            segment_length_squared = dx * dx + dy * dy
            if segment_length_squared <= 1e-12:
                continue
            progress = min(
                1.0,
                max(
                    0.0,
                    ((gate_point[0] - start[0]) * dx
                    + (gate_point[1] - start[1]) * dy)
                    / segment_length_squared,
                ),
            )
            projected = (
                start[0] + dx * progress,
                start[1] + dy * progress,
            )
            distance = math.dist(gate_point, projected)
            if distance < nearest_distance:
                nearest_distance = distance
                nearest_position = (
                    cumulative_lengths[index]
                    + math.sqrt(segment_length_squared) * progress
                )
        if nearest_position is not None and nearest_distance <= match_tolerance:
            matches.append((gate_id, nearest_position))
    return matches


def segment_intersection(start, end, other_start, other_end):
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    other_dx = other_end[0] - other_start[0]
    other_dy = other_end[1] - other_start[1]
    denominator = dx * other_dy - dy * other_dx
    if abs(denominator) <= 1e-12:
        return None

    offset_x = other_start[0] - start[0]
    offset_y = other_start[1] - start[1]
    progress = (offset_x * other_dy - offset_y * other_dx) / denominator
    other_progress = (offset_x * dy - offset_y * dx) / denominator
    if not (
        -1e-8 <= progress <= 1.0 + 1e-8
        and -1e-8 <= other_progress <= 1.0 + 1e-8
    ):
        return None
    return (
        start[0] + dx * progress,
        start[1] + dy * progress,
    )


def find_highway_perimeter_crossings(ways, nodes, outer_polygon):
    wall_segments = list(zip(
        outer_polygon,
        outer_polygon[1:] + outer_polygon[:1],
    ))
    crossings = {}
    snap_tolerance = 2.0 * DISTANCE_SCALE

    for way in ways.values():
        if "highway" not in tag_map(way):
            continue
        refs = [node.attrib["ref"] for node in way.findall("nd")]
        points = [nodes[node_id] for node_id in refs if node_id in nodes]
        for segment_index, (start, end) in enumerate(zip(points, points[1:])):
            if point_in_polygon(start, outer_polygon) == point_in_polygon(end, outer_polygon):
                continue
            for wall_start, wall_end in wall_segments:
                intersection = segment_intersection(
                    start,
                    end,
                    wall_start,
                    wall_end,
                )
                if intersection is None:
                    continue
                if any(
                    math.dist(intersection, existing) <= snap_tolerance
                    for existing in crossings.values()
                ):
                    break
                crossings[
                    f"way:{way.attrib['id']}:segment:{segment_index}"
                ] = intersection
                break
    return crossings


def split_polyline_at_gates(points, gate_distances, opening_width):
    if len(points) < 2:
        return []

    cumulative_lengths = [0.0]
    for start, end in zip(points, points[1:]):
        cumulative_lengths.append(
            cumulative_lengths[-1] + math.dist(start, end)
        )
    total_length = cumulative_lengths[-1]
    if total_length <= 1e-6:
        return []

    half_opening = opening_width * DISTANCE_SCALE * 0.5
    intervals = sorted(
        (
            max(0.0, position - half_opening),
            min(total_length, position + half_opening),
        )
        for position in gate_distances
    )

    merged_intervals = []
    for start, end in intervals:
        if merged_intervals and start <= merged_intervals[-1][1]:
            merged_intervals[-1] = (
                merged_intervals[-1][0],
                max(merged_intervals[-1][1], end),
            )
        else:
            merged_intervals.append((start, end))

    paths = []
    path_start = 0.0
    for gap_start, gap_end in merged_intervals:
        if gap_start - path_start > 1e-6:
            paths.append(
                slice_polyline_by_distance(
                    points,
                    cumulative_lengths,
                    path_start,
                    gap_start,
                )
            )
        path_start = max(path_start, gap_end)
    if total_length - path_start > 1e-6:
        paths.append(
            slice_polyline_by_distance(
                points,
                cumulative_lengths,
                path_start,
                total_length,
            )
        )
    return paths


def densify_polyline(points, maximum_segment_length):
    dense_points = [points[0]]
    for start, end in zip(points, points[1:]):
        segment_length = math.dist(start, end)
        segments = max(1, math.ceil(segment_length / maximum_segment_length))
        dense_points.extend(
            (
                start[0] + (end[0] - start[0]) * (segment / segments),
                start[1] + (end[1] - start[1]) * (segment / segments),
            )
            for segment in range(1, segments + 1)
        )
    return dense_points


def append_extruded_wall_path(vertices, faces, points, width, height, base_z):
    if len(points) < 2:
        return 0

    half_width = width * DISTANCE_SCALE * 0.5
    left = []
    right = []
    for index, (x, y) in enumerate(points):
        if index == 0:
            dx = points[1][0] - x
            dy = points[1][1] - y
        elif index == len(points) - 1:
            dx = x - points[index - 1][0]
            dy = y - points[index - 1][1]
        else:
            dx = points[index + 1][0] - points[index - 1][0]
            dy = points[index + 1][1] - points[index - 1][1]

        length = math.hypot(dx, dy)
        if length <= 1e-6:
            return 0
        nx = -dy / length * half_width
        ny = dx / length * half_width
        left.append((x + nx, y + ny))
        right.append((x - nx, y - ny))

    start = len(vertices)
    count = len(points)
    vertices.extend((x, y, base_z) for x, y in left)
    vertices.extend((x, y, base_z) for x, y in right)
    vertices.extend((x, y, base_z + height) for x, y in left)
    vertices.extend((x, y, base_z + height) for x, y in right)

    faces.append((start, start + count, start + 3 * count, start + 2 * count))
    last = count - 1
    faces.append((
        start + last,
        start + 2 * count + last,
        start + 3 * count + last,
        start + count + last,
    ))
    for index in range(count - 1):
        next_index = index + 1
        faces.extend((
            (
                start + 2 * count + index,
                start + 3 * count + index,
                start + 3 * count + next_index,
                start + 2 * count + next_index,
            ),
            (
                start + index,
                start + next_index,
                start + count + next_index,
                start + count + index,
            ),
            (
                start + index,
                start + 2 * count + index,
                start + 2 * count + next_index,
                start + next_index,
            ),
            (
                start + count + index,
                start + count + next_index,
                start + 3 * count + next_index,
                start + 3 * count + index,
            ),
        ))
    return count - 1


def cumulative_polyline_lengths(points):
    cumulative_lengths = [0.0]
    for start, end in zip(points, points[1:]):
        cumulative_lengths.append(
            cumulative_lengths[-1] + math.dist(start, end)
        )
    return cumulative_lengths


def polyline_tangent_at_distance(points, cumulative_lengths, distance):
    for index, (start, end) in enumerate(zip(points, points[1:])):
        if distance > cumulative_lengths[index + 1]:
            continue
        dx = end[0] - start[0]
        dy = end[1] - start[1]
        length = math.hypot(dx, dy)
        if length > 1e-6:
            return (dx / length, dy / length)
    return None


def nearest_polyline_frame(points, target):
    best_distance = float("inf")
    best_point = None
    best_tangent = None
    closed_points = (
        points
        if points[0] == points[-1]
        else points + [points[0]]
    )
    for start, end in zip(closed_points, closed_points[1:]):
        dx = end[0] - start[0]
        dy = end[1] - start[1]
        length_squared = dx * dx + dy * dy
        if length_squared <= 1e-12:
            continue
        progress = min(
            1.0,
            max(
                0.0,
                ((target[0] - start[0]) * dx
                + (target[1] - start[1]) * dy)
                / length_squared,
            ),
        )
        point = (
            start[0] + dx * progress,
            start[1] + dy * progress,
        )
        distance = math.dist(target, point)
        if distance < best_distance:
            length = math.sqrt(length_squared)
            best_distance = distance
            best_point = point
            best_tangent = (dx / length, dy / length)
    if best_point is None:
        raise ValueError("Kremlin perimeter has no usable segments.")
    return best_point, best_tangent


def append_oriented_prism(
    vertices,
    faces,
    center,
    tangent,
    length,
    depth,
    base_z,
    height,
):
    tangent_length = math.hypot(tangent[0], tangent[1])
    if tangent_length <= 1e-6:
        raise ValueError("Cannot create a Kremlin tower with a zero-length axis.")
    tx = tangent[0] / tangent_length
    ty = tangent[1] / tangent_length
    nx = -ty
    ny = tx
    half_length = length * DISTANCE_SCALE * 0.5
    half_depth = depth * DISTANCE_SCALE * 0.5
    points = [
        (
            center[0] + tx * along + nx * across,
            center[1] + ty * along + ny * across,
        )
        for along, across in (
            (-half_length, -half_depth),
            (half_length, -half_depth),
            (half_length, half_depth),
            (-half_length, half_depth),
        )
    ]
    append_extruded_polygon(
        vertices,
        faces,
        points,
        height,
        base_height=base_z,
    )


def append_tent_roof(
    vertices,
    faces,
    center,
    tangent,
    length,
    depth,
    base_z,
    height,
):
    tangent_length = math.hypot(tangent[0], tangent[1])
    tx = tangent[0] / tangent_length
    ty = tangent[1] / tangent_length
    nx = -ty
    ny = tx
    half_length = length * DISTANCE_SCALE * 0.5
    half_depth = depth * DISTANCE_SCALE * 0.5
    start = len(vertices)
    vertices.extend(
        (
            center[0] + tx * along + nx * across,
            center[1] + ty * along + ny * across,
            base_z,
        )
        for along, across in (
            (-half_length, -half_depth),
            (half_length, -half_depth),
            (half_length, half_depth),
            (-half_length, half_depth),
        )
    )
    vertices.append((center[0], center[1], base_z + height))
    for index in range(4):
        faces.append((
            start + index,
            start + (index + 1) % 4,
            start + 4,
        ))


def append_tapered_cylinder(
    vertices,
    faces,
    center,
    bottom_radius,
    top_radius,
    base_z,
    height,
    segments=16,
):
    start = len(vertices)
    for radius, z in (
        (bottom_radius * DISTANCE_SCALE, base_z),
        (top_radius * DISTANCE_SCALE, base_z + height),
    ):
        vertices.extend(
            (
                center[0] + radius * math.cos(2.0 * math.pi * index / segments),
                center[1] + radius * math.sin(2.0 * math.pi * index / segments),
                z,
            )
            for index in range(segments)
        )
    faces.append(tuple(start + index for index in reversed(range(segments))))
    faces.append(tuple(start + segments + index for index in range(segments)))
    for index in range(segments):
        next_index = (index + 1) % segments
        faces.append((
            start + index,
            start + next_index,
            start + segments + next_index,
            start + segments + index,
        ))


def append_conical_tent(
    vertices,
    faces,
    center,
    radius,
    base_z,
    height,
    segments=12,
):
    scaled_radius = radius * DISTANCE_SCALE
    start = len(vertices)
    vertices.extend(
        (
            center[0] + scaled_radius * math.cos(2.0 * math.pi * index / segments),
            center[1] + scaled_radius * math.sin(2.0 * math.pi * index / segments),
            base_z,
        )
        for index in range(segments)
    )
    vertices.append((center[0], center[1], base_z + height))
    for index in range(segments):
        faces.append((
            start + index,
            start + (index + 1) % segments,
            start + segments,
        ))


def append_wall_merlons(vertices, faces, points, base_z, wall_height):
    if len(points) < 2:
        return
    cumulative_lengths = cumulative_polyline_lengths(points)
    total_length = cumulative_lengths[-1]
    merlon_width = 1.2
    merlon_spacing = 2.4 * DISTANCE_SCALE
    merlon_offset = merlon_width * DISTANCE_SCALE * 0.5
    distance = merlon_offset
    while distance < total_length - merlon_offset:
        center = point_at_distance(points, cumulative_lengths, distance)
        tangent = polyline_tangent_at_distance(
            points,
            cumulative_lengths,
            distance,
        )
        if tangent is not None:
            append_oriented_prism(
                vertices,
                faces,
                center,
                tangent,
                merlon_width,
                KREMLIN_DEFAULT_WALL_WIDTH_M,
                base_z + wall_height - KREMLIN_WALL_MERLON_HEIGHT_M,
                KREMLIN_WALL_MERLON_HEIGHT_M,
            )
        distance += merlon_spacing


def append_round_tower(vertices, faces, center):
    body_height = KREMLIN_ROUND_TOWER_BODY_HEIGHT_M
    roof_base_z = 0.08 + body_height + 1.0
    append_tapered_cylinder(
        vertices,
        faces,
        center,
        KREMLIN_ROUND_TOWER_RADIUS_M,
        KREMLIN_ROUND_TOWER_RADIUS_M * 0.82,
        0.08,
        body_height,
    )
    for index in range(12):
        angle = 2.0 * math.pi * index / 12
        radius = KREMLIN_ROUND_TOWER_RADIUS_M * 0.82
        merlon_center = (
            center[0] + radius * DISTANCE_SCALE * math.cos(angle),
            center[1] + radius * DISTANCE_SCALE * math.sin(angle),
        )
        tangent = (-math.sin(angle), math.cos(angle))
        append_oriented_prism(
            vertices,
            faces,
            merlon_center,
            tangent,
            1.2,
            1.8,
            roof_base_z,
            KREMLIN_WALL_MERLON_HEIGHT_M,
        )
    roof_base_z += KREMLIN_WALL_MERLON_HEIGHT_M
    append_conical_tent(
        vertices,
        faces,
        center,
        KREMLIN_ROUND_TOWER_RADIUS_M * 0.9,
        roof_base_z,
        KREMLIN_TOWER_TENT_HEIGHT_M,
    )


def append_gate_tower(vertices, faces, center, tangent):
    opening_width = KREMLIN_GATE_OPENING_WIDTH_M
    depth = KREMLIN_GATE_TOWER_FOOTPRINT_M
    pier_width = 4.0
    body_height = KREMLIN_GATE_TOWER_BODY_HEIGHT_M
    base_z = 0.08
    for side in (-1.0, 1.0):
        offset = side * (opening_width + pier_width) * 0.5
        pier_center = (
            center[0] + tangent[0] * offset * DISTANCE_SCALE,
            center[1] + tangent[1] * offset * DISTANCE_SCALE,
        )
        append_oriented_prism(
            vertices,
            faces,
            pier_center,
            tangent,
            pier_width,
            depth,
            base_z,
            body_height,
        )

    radius = opening_width * 0.5
    spring_height = 2.8
    arch_segments = 8
    for index in range(arch_segments):
        left = -radius + opening_width * index / arch_segments
        right = -radius + opening_width * (index + 1) / arch_segments
        outer_x = max(abs(left), abs(right))
        opening_top = spring_height + math.sqrt(
            max(0.0, radius * radius - outer_x * outer_x)
        )
        if opening_top >= body_height:
            continue
        segment_center = (
            center[0] + tangent[0] * (left + right) * 0.5 * DISTANCE_SCALE,
            center[1] + tangent[1] * (left + right) * 0.5 * DISTANCE_SCALE,
        )
        append_oriented_prism(
            vertices,
            faces,
            segment_center,
            tangent,
            opening_width / arch_segments,
            depth,
            base_z + opening_top,
            body_height - opening_top,
        )

    upper_height = KREMLIN_GATE_TOWER_UPPER_HEIGHT_M
    upper_base_z = base_z + body_height
    append_oriented_prism(
        vertices,
        faces,
        center,
        tangent,
        depth,
        depth,
        upper_base_z,
        upper_height,
    )
    append_tent_roof(
        vertices,
        faces,
        center,
        tangent,
        depth + 1.0,
        depth + 1.0,
        upper_base_z + upper_height,
        KREMLIN_TOWER_TENT_HEIGHT_M,
    )


def select_cardinal_gate_towers(gate_positions, outer_polygon):
    unique_positions = []
    for gate_id, position in sorted(gate_positions.items()):
        if any(
            math.dist(position, existing[1]) <= 3.0 * DISTANCE_SCALE
            for existing in unique_positions
        ):
            continue
        unique_positions.append((gate_id, position))
    if len(unique_positions) < 4:
        raise ValueError(
            "Expected at least four distinct mapped Kremlin gate positions "
            "to place the gate towers."
        )

    min_x = min(point[0] for point in outer_polygon)
    max_x = max(point[0] for point in outer_polygon)
    min_y = min(point[1] for point in outer_polygon)
    max_y = max(point[1] for point in outer_polygon)
    span_x = max(max_x - min_x, 1e-6)
    span_y = max(max_y - min_y, 1e-6)
    directions = (
        ("east", "Ivanovsky Gate Tower", lambda point: (point[0] - min_x) / span_x),
        ("north", "Water Gate Tower", lambda point: (point[1] - min_y) / span_y),
        ("south", "Odoevsky Gate Tower", lambda point: (max_y - point[1]) / span_y),
        ("west", "Pyatnitsky Gate Tower", lambda point: (max_x - point[0]) / span_x),
    )
    best_assignment = None
    best_score = float("-inf")
    for selected_indices in itertools.permutations(
        range(len(unique_positions)),
        len(directions),
    ):
        score = sum(
            direction[2](unique_positions[index][1])
            for direction, index in zip(directions, selected_indices)
        )
        if score > best_score:
            best_score = score
            best_assignment = selected_indices
    return [
        {
            "direction": direction,
            "name": name,
            "position": unique_positions[index][1],
            "gate_id": unique_positions[index][0],
        }
        for (direction, name, _), index in zip(directions, best_assignment)
    ]


def select_corner_towers(outer_polygon, gate_towers):
    towers = [
        max(outer_polygon, key=lambda point: point[1]),
        max(outer_polygon, key=lambda point: point[0]),
        min(outer_polygon, key=lambda point: point[1]),
        min(outer_polygon, key=lambda point: point[0]),
    ]
    minimum_separation = 10.0 * DISTANCE_SCALE
    for index, position in enumerate(towers):
        if any(
            math.dist(position, other) <= minimum_separation
            for other in towers[:index]
        ):
            raise ValueError(
                "The Kremlin perimeter does not provide four distinct "
                "corner-tower positions."
            )
        if any(
            math.dist(position, tower["position"]) <= minimum_separation
            for tower in gate_towers
        ):
            raise ValueError(
                "A Kremlin gate tower overlaps a corner-tower position."
            )
    return towers


def select_northern_tower(outer_polygon, gate_towers, corner_towers):
    north_gate = next(
        tower["position"]
        for tower in gate_towers
        if tower["direction"] == "north"
    )
    north_corner = max(outer_polygon, key=lambda point: point[1])
    target = (
        (north_gate[0] + north_corner[0]) * 0.5,
        (north_gate[1] + north_corner[1]) * 0.5,
    )
    position, _ = nearest_polyline_frame(outer_polygon, target)
    minimum_separation = 15.0 * DISTANCE_SCALE
    existing_positions = [
        tower["position"] for tower in gate_towers
    ] + corner_towers
    if any(
        math.dist(position, existing) <= minimum_separation
        for existing in existing_positions
    ):
        raise ValueError(
            "The northern square tower overlaps another Kremlin tower."
        )
    return position


def build_kremlin_walls(path, boundary):
    root = ET.parse(path).getroot()
    osm_nodes = {
        node.attrib["id"]: node
        for node in root.findall("node")
    }
    nodes = {
        node_id: to_local(
            float(node.attrib["lon"]),
            float(node.attrib["lat"]),
        )
        for node_id, node in osm_nodes.items()
    }
    ways = {
        way.attrib["id"]: way
        for way in root.findall("way")
    }
    relations = [
        relation
        for relation in root.findall("relation")
        if (
            tag_map(relation).get("type") == "multipolygon"
            and tag_map(relation).get("historic") == "castle"
            and tag_map(relation).get("castle_type") == "kremlin"
        )
    ]
    if len(relations) != 1:
        raise ValueError(
            f"Expected one Kremlin multipolygon in {path}; found {len(relations)}."
        )

    relation = relations[0]
    outer_rings = relation_member_rings(relation, ways, nodes, "outer")
    if len(outer_rings) != 1:
        raise ValueError(
            f"Kremlin relation {relation.attrib['id']} must have one outer ring."
        )

    gate_points = {
        node_id: nodes[node_id]
        for node_id, node in osm_nodes.items()
        if tag_map(node).get("barrier") == "gate"
    }
    outer_polygon = [nodes[node_id] for node_id in outer_rings[0]]
    for crossing_id, crossing in find_highway_perimeter_crossings(
        ways,
        nodes,
        outer_polygon,
    ).items():
        if not any(
            math.dist(crossing, gate_point) <= 2.0 * DISTANCE_SCALE
            for gate_point in gate_points.values()
        ):
            gate_points[crossing_id] = crossing
    wall_vertices = []
    wall_faces = []
    wall_way_ids = set()
    gate_opening_ids = set()
    gate_positions = {}
    wall_segment_count = 0
    building_part_count = 0
    building_part_support_count = 0
    building_parts = []

    for member in relation.findall("member"):
        if (
            member.attrib.get("type") != "way"
            or (member.attrib.get("role") or "outer") != "outer"
        ):
            continue

        way_id = member.attrib["ref"]
        way = ways.get(way_id)
        if way is None:
            raise ValueError(
                f"Kremlin relation {relation.attrib['id']} references "
                f"missing way {way_id}."
            )
        tags = tag_map(way)
        if tags.get("barrier") != "city_wall":
            raise ValueError(
                f"Kremlin outer member way {way_id} is not tagged barrier=city_wall."
            )

        refs = [node.attrib["ref"] for node in way.findall("nd")]
        missing_nodes = [node_id for node_id in refs if node_id not in nodes]
        if missing_nodes:
            raise ValueError(
                f"Kremlin wall way {way_id} references missing node "
                f"{missing_nodes[0]}."
            )
        points = [nodes[node_id] for node_id in refs]
        if boundary is not None:
            clipped_paths = clip_polyline_to_boundary(points, boundary)
        else:
            clipped_paths = [points]
        height = parse_float_tag(tags, ("height",))
        if height is None:
            height = KREMLIN_DEFAULT_WALL_HEIGHT_M
        height = max(4.0, min(height, 20.0))

        for clipped_path in clipped_paths:
            if (
                len(clipped_path) != len(points)
                or any(
                    math.dist(clipped, source) > 1e-5
                    for clipped, source in zip(clipped_path, points)
                )
            ):
                raise ValueError(
                    f"Kremlin wall way {way_id} was clipped; relation geometry "
                    "must remain inside the city boundary."
                )
            gate_matches = gate_positions_on_polyline(
                clipped_path,
                gate_points,
                3.0 * DISTANCE_SCALE,
            )
            gate_opening_ids.update(
                gate_id for gate_id, _ in gate_matches
            )
            cumulative_lengths = cumulative_polyline_lengths(clipped_path)
            for gate_id, position in gate_matches:
                gate_positions[gate_id] = point_at_distance(
                    clipped_path,
                    cumulative_lengths,
                    position,
                )
            for path_points in split_polyline_at_gates(
                clipped_path,
                [position for _, position in gate_matches],
                KREMLIN_GATE_OPENING_WIDTH_M,
            ):
                dense_points = densify_polyline(
                    path_points,
                    KREMLIN_MAX_SEGMENT_LENGTH_M * DISTANCE_SCALE,
                )
                wall_body_height = max(
                    2.0,
                    height - KREMLIN_WALL_MERLON_HEIGHT_M,
                )
                wall_segment_count += append_extruded_wall_path(
                    wall_vertices,
                    wall_faces,
                    dense_points,
                    KREMLIN_DEFAULT_WALL_WIDTH_M,
                    wall_body_height,
                    0.08,
                )
                append_wall_merlons(
                    wall_vertices,
                    wall_faces,
                    dense_points,
                    0.08,
                    height,
                )

        wall_way_ids.add(way_id)

    gate_towers = select_cardinal_gate_towers(gate_positions, outer_polygon)
    for tower in gate_towers:
        _, tangent = nearest_polyline_frame(
            outer_polygon,
            tower["position"],
        )
        append_gate_tower(
            wall_vertices,
            wall_faces,
            tower["position"],
            tangent,
        )

    corner_towers = select_corner_towers(outer_polygon, gate_towers)
    for position in corner_towers:
        append_round_tower(wall_vertices, wall_faces, position)
    square_tower_position = select_northern_tower(
        outer_polygon,
        gate_towers,
        corner_towers,
    )
    _, square_tower_tangent = nearest_polyline_frame(
        outer_polygon,
        square_tower_position,
    )
    square_tower_height = KREMLIN_ROUND_TOWER_BODY_HEIGHT_M
    square_tower_roof_base = 0.08 + square_tower_height
    append_oriented_prism(
        wall_vertices,
        wall_faces,
        square_tower_position,
        square_tower_tangent,
        KREMLIN_GATE_TOWER_FOOTPRINT_M,
        KREMLIN_GATE_TOWER_FOOTPRINT_M,
        0.08,
        square_tower_height,
    )
    append_tent_roof(
        wall_vertices,
        wall_faces,
        square_tower_position,
        square_tower_tangent,
        KREMLIN_GATE_TOWER_FOOTPRINT_M + 1.0,
        KREMLIN_GATE_TOWER_FOOTPRINT_M + 1.0,
        square_tower_roof_base,
        KREMLIN_TOWER_TENT_HEIGHT_M,
    )

    for way in ways.values():
        tags = tag_map(way)
        if "building:part" not in tags:
            continue

        refs = [node.attrib["ref"] for node in way.findall("nd")]
        missing_nodes = [node_id for node_id in refs if node_id not in nodes]
        if missing_nodes:
            continue
        points = [nodes[node_id] for node_id in refs]
        if refs and refs[0] == refs[-1]:
            points = points[:-1]
        if len(points) < 3:
            continue
        center = (
            sum(point[0] for point in points) / len(points),
            sum(point[1] for point in points) / len(points),
        )
        if (
            not point_in_polygon(center, outer_polygon)
            or not point_in_boundary(center, boundary)
        ):
            continue
        if not refs or refs[0] != refs[-1]:
            raise ValueError(
                f"Kremlin building part {way.attrib['id']} is not a closed polygon."
            )

        base_height = parse_float_tag(tags, ("min_height",)) or 0.0
        top_height = parse_float_tag(tags, ("height",))
        if top_height is None:
            top_height = building_height(tags)
        part_height = top_height - base_height
        if not math.isfinite(part_height) or part_height <= 0.0:
            raise ValueError(
                f"Kremlin building part {way.attrib['id']} has invalid "
                "height/min_height tags."
            )

        building_parts.append({
            "id": way.attrib["id"],
            "points": points,
            "tags": tags,
            "base_height": base_height,
            "top_height": top_height,
            "part_height": part_height,
        })

    for part in building_parts:
        has_lower_support = any(
            other is not part
            and other["base_height"] < part["base_height"] - 1e-6
            and other["top_height"] >= part["base_height"] - 1e-6
            and polygons_overlap(part["points"], other["points"])
            for other in building_parts
        )
        if part["base_height"] > 0.0 and not has_lower_support:
            append_extruded_polygon(
                wall_vertices,
                wall_faces,
                part["points"],
                part["base_height"],
                base_height=0.08,
            )
            building_part_support_count += 1

        append_building_part(
            wall_vertices,
            wall_faces,
            part["points"],
            part["tags"],
            0.08 + part["base_height"],
            part["part_height"],
            part["id"],
        )
        building_part_count += 1

    if not wall_faces:
        raise ValueError(
            f"Kremlin relation {relation.attrib['id']} produced no wall geometry."
        )
    return {
        "vertices": wall_vertices,
        "faces": wall_faces,
        "relation_id": relation.attrib["id"],
        "name": tag_map(relation).get("name", "Kremlin"),
        "wall_way_count": len(wall_way_ids),
        "wall_segment_count": wall_segment_count,
        "gate_opening_count": len(gate_opening_ids),
        "building_part_count": building_part_count,
        "building_part_support_count": building_part_support_count,
        "tower_count": (
            len(gate_towers) + len(corner_towers) + 1
        ),
        "gate_tower_count": len(gate_towers),
        "round_tower_count": len(corner_towers),
        "square_tower_count": 1,
        "gate_towers": [
            {
                "direction": tower["direction"],
                "name": tower["name"],
                "gate_id": tower["gate_id"],
                "longitude": ORIGIN_LON + tower["position"][0] / (
                    METERS_PER_LON * DISTANCE_SCALE
                ),
                "latitude": ORIGIN_LAT + tower["position"][1] / (
                    METERS_PER_LAT * DISTANCE_SCALE
                ),
            }
            for tower in gate_towers
        ],
        "round_tower_positions": [
            {
                "longitude": ORIGIN_LON + position[0] / (
                    METERS_PER_LON * DISTANCE_SCALE
                ),
                "latitude": ORIGIN_LAT + position[1] / (
                    METERS_PER_LAT * DISTANCE_SCALE
                ),
            }
            for position in corner_towers
        ],
        "square_tower_position": {
            "longitude": ORIGIN_LON + square_tower_position[0] / (
                METERS_PER_LON * DISTANCE_SCALE
            ),
            "latitude": ORIGIN_LAT + square_tower_position[1] / (
                METERS_PER_LAT * DISTANCE_SCALE
            ),
        },
    }


def append_flat_polygon(vertices, faces, points, z):
    if len(points) < 3:
        return

    points = ensure_counter_clockwise(points)
    start = len(vertices)
    vertices.extend((x, y, z) for x, y in points)
    faces.append(tuple(start + i for i in range(len(points))))


def polygon_signed_area(points):
    return sum(
        points[i][0] * points[(i + 1) % len(points)][1]
        - points[(i + 1) % len(points)][0] * points[i][1]
        for i in range(len(points))
    ) * 0.5


def point_in_polygon(point, polygon):
    x, y = point
    inside = False
    for start, end in zip(polygon, polygon[1:] + polygon[:1]):
        cross = (
            (end[0] - start[0]) * (y - start[1])
            - (end[1] - start[1]) * (x - start[0])
        )
        if (
            abs(cross) <= 1e-7
            and min(start[0], end[0]) - 1e-7 <= x <= max(start[0], end[0]) + 1e-7
            and min(start[1], end[1]) - 1e-7 <= y <= max(start[1], end[1]) + 1e-7
        ):
            return True
        if (start[1] > y) != (end[1] > y):
            intersection_x = (
                start[0]
                + (end[0] - start[0]) * (y - start[1])
                / (end[1] - start[1])
            )
            if x < intersection_x:
                inside = not inside
    return inside


def polygons_overlap(first, second):
    if any(point_in_polygon(point, second) for point in first):
        return True
    if any(point_in_polygon(point, first) for point in second):
        return True
    return any(
        segment_intersection(first_start, first_end, second_start, second_end)
        is not None
        for first_start, first_end in zip(first, first[1:] + first[:1])
        for second_start, second_end in zip(second, second[1:] + second[:1])
    )


def relation_member_rings(relation, ways, nodes, role):
    paths = []
    for member in relation.findall("member"):
        member_role = member.attrib.get("role") or "outer"
        if member_role != role:
            continue
        if member.attrib.get("type") != "way":
            raise ValueError(
                f"Multipolygon relation {relation.attrib['id']} has a non-way "
                f"{role} member."
            )

        way_id = member.attrib["ref"]
        way = ways.get(way_id)
        if way is None:
            raise ValueError(
                f"Multipolygon relation {relation.attrib['id']} references "
                f"missing way {way_id}."
            )
        refs = [node.attrib["ref"] for node in way.findall("nd")]
        if len(refs) < 2:
            raise ValueError(
                f"Multipolygon relation {relation.attrib['id']} contains "
                f"underspecified way {way_id}."
            )
        missing_nodes = [node_id for node_id in refs if node_id not in nodes]
        if missing_nodes:
            raise ValueError(
                f"Multipolygon relation {relation.attrib['id']} way {way_id} "
                f"references missing node {missing_nodes[0]}."
            )
        paths.append(refs)

    rings = []
    while paths:
        chain = paths.pop(0)
        while chain[0] != chain[-1]:
            for index, path in enumerate(paths):
                if path[0] == chain[-1]:
                    chain.extend(path[1:])
                elif path[-1] == chain[-1]:
                    chain.extend(reversed(path[:-1]))
                elif path[-1] == chain[0]:
                    chain = path[:-1] + chain
                elif path[0] == chain[0]:
                    chain = list(reversed(path[1:])) + chain
                else:
                    continue
                paths.pop(index)
                break
            else:
                raise ValueError(
                    f"Multipolygon relation {relation.attrib['id']} has an "
                    f"unclosed {role} ring."
                )

        ring = chain[:-1]
        if len(ring) < 3:
            raise ValueError(
                f"Multipolygon relation {relation.attrib['id']} has a "
                f"{role} ring with fewer than three nodes."
            )
        rings.append(ring)
    return rings


def append_tessellated_polygon(vertices, faces, outer, holes, z):
    outer = ensure_counter_clockwise(outer)
    oriented_holes = [
        hole if polygon_signed_area(hole) < 0 else list(reversed(hole))
        for hole in holes
    ]
    loops = [
        [Vector((x, y, z)) for x, y in ring]
        for ring in [outer] + oriented_holes
    ]
    points = [point for loop in loops for point in loop]
    triangles = tessellate_polygon(loops)
    if not triangles:
        raise ValueError("Blender could not tessellate a water multipolygon.")

    start = len(vertices)
    vertices.extend((point.x, point.y, point.z) for point in points)
    faces.extend(
        tuple(start + index for index in triangle)
        for triangle in triangles
    )


def ribbon_edge_points(points, half_width, miter_limit=4.0):
    segment_normals = []
    for start, end in zip(points, points[1:]):
        dx = end[0] - start[0]
        dy = end[1] - start[1]
        length = math.hypot(dx, dy)
        if length <= 1e-6:
            raise ValueError("Ribbon path contains a zero-length segment.")
        segment_normals.append((-dy / length, dx / length))

    left = []
    right = []
    for index, (x, y) in enumerate(points):
        if index == 0:
            offset_x, offset_y = segment_normals[0]
            scale = half_width
        elif index == len(points) - 1:
            offset_x, offset_y = segment_normals[-1]
            scale = half_width
        else:
            previous_normal = segment_normals[index - 1]
            next_normal = segment_normals[index]
            offset_x = previous_normal[0] + next_normal[0]
            offset_y = previous_normal[1] + next_normal[1]
            miter_length = math.hypot(offset_x, offset_y)
            if miter_length <= 1e-6:
                offset_x, offset_y = next_normal
                scale = half_width
            else:
                offset_x /= miter_length
                offset_y /= miter_length
                projection = (
                    offset_x * next_normal[0]
                    + offset_y * next_normal[1]
                )
                if projection <= 1e-6:
                    offset_x, offset_y = next_normal
                    scale = half_width
                else:
                    scale = min(
                        half_width / projection,
                        half_width * miter_limit,
                    )

        nx = offset_x * scale
        ny = offset_y * scale
        left.append((x + nx, y + ny))
        right.append((x - nx, y - ny))
    return left, right


def append_ribbon(
    vertices,
    faces,
    points,
    width,
    z,
    z_offsets=None,
    boundary=None,
    bridge_path_id=None,
    path_progress=None,
    bridge_vertex_path_ids=None,
    bridge_vertex_progress=None,
):
    if len(points) < 2:
        return

    if z_offsets is not None and len(z_offsets) != len(points):
        raise ValueError("Ribbon height metadata does not match its path.")
    if path_progress is not None and len(path_progress) != len(points):
        raise ValueError("Ribbon progress metadata does not match its path.")
    if bridge_path_id is not None and (
        path_progress is None
        or bridge_vertex_path_ids is None
        or bridge_vertex_progress is None
    ):
        raise ValueError("Bridge ribbon metadata does not match its path.")

    retained_indices = []
    for index, point in enumerate(points):
        if retained_indices:
            previous = points[retained_indices[-1]]
            if math.hypot(point[0] - previous[0], point[1] - previous[1]) <= 1e-6:
                retained_indices[-1] = index
                continue
        retained_indices.append(index)
    if len(retained_indices) < 2:
        return
    points = [points[index] for index in retained_indices]
    if z_offsets is not None:
        z_offsets = [z_offsets[index] for index in retained_indices]
    if path_progress is not None:
        path_progress = [path_progress[index] for index in retained_indices]

    half_width = width * 0.5 * DISTANCE_SCALE
    left, right = ribbon_edge_points(points, half_width)

    count = len(points)
    if boundary is None:
        start = len(vertices)
        for index, (lx, ly) in enumerate(left):
            offset = z_offsets[index] if z_offsets else 0.0
            vertices.append((lx, ly, z + offset))
            if bridge_path_id is not None:
                bridge_vertex_path_ids.append(bridge_path_id)
                bridge_vertex_progress.append(path_progress[index])
        for index, (rx, ry) in enumerate(right):
            offset = z_offsets[index] if z_offsets else 0.0
            vertices.append((rx, ry, z + offset))
            if bridge_path_id is not None:
                bridge_vertex_path_ids.append(bridge_path_id)
                bridge_vertex_progress.append(path_progress[index])
        for index in range(count - 1):
            faces.append((
                start + index,
                start + count + index,
                start + count + index + 1,
                start + index + 1,
            ))
        return

    original_indices = {}

    def original_vertex_index(side, index):
        key = (side, index)
        if key not in original_indices:
            point = left[index] if side == "left" else right[index]
            offset = z_offsets[index] if z_offsets else 0.0
            original_indices[key] = len(vertices)
            vertices.append((point[0], point[1], z + offset))
            if bridge_path_id is not None:
                bridge_vertex_path_ids.append(bridge_path_id)
                bridge_vertex_progress.append(path_progress[index])
        return original_indices[key]

    for index in range(count - 1):
        triangle_specs = (
            (
                (left[index], right[index], right[index + 1]),
                (
                    z + (z_offsets[index] if z_offsets else 0.0),
                    z + (z_offsets[index] if z_offsets else 0.0),
                    z + (z_offsets[index + 1] if z_offsets else 0.0),
                ),
                (
                    ("left", index),
                    ("right", index),
                    ("right", index + 1),
                ),
            ),
            (
                (left[index], right[index + 1], left[index + 1]),
                (
                    z + (z_offsets[index] if z_offsets else 0.0),
                    z + (z_offsets[index + 1] if z_offsets else 0.0),
                    z + (z_offsets[index + 1] if z_offsets else 0.0),
                ),
                (
                    ("left", index),
                    ("right", index + 1),
                    ("left", index + 1),
                ),
            ),
        )
        clipped = [
            append_clipped_ribbon_triangle(
                vertices,
                faces,
                triangle,
                heights,
                boundary,
                bridge_path_id,
                progress_values,
                bridge_vertex_path_ids,
                bridge_vertex_progress,
            )
            for triangle, heights, keys in triangle_specs
            for progress_values in [
                tuple(
                    path_progress[point_index]
                    for _, point_index in keys
                )
                if path_progress is not None
                else None
            ]
        ]
        if clipped[0] is None and clipped[1] is None:
            faces.append((
                original_vertex_index("left", index),
                original_vertex_index("right", index),
                original_vertex_index("right", index + 1),
                original_vertex_index("left", index + 1),
            ))
            continue
        for result, (_, _, keys) in zip(clipped, triangle_specs):
            if result is not None:
                continue
            faces.append(tuple(
                original_vertex_index(side, point_index)
                for side, point_index in keys
            ))


def compute_bridge_profiles(ways, nodes):
    bridge_graphs = {}
    ground_nodes = {}
    bridge_way_refs = {}

    for way_id, way in ways.items():
        tags = tag_map(way)
        feature_type = "highway" if "highway" in tags else (
            "railway" if "railway" in tags else None
        )
        if feature_type is None:
            continue

        layer = tags.get("layer", "0")
        group = (feature_type, layer)
        refs = [
            node.attrib["ref"]
            for node in way.findall("nd")
            if node.attrib["ref"] in nodes
        ]
        if len(refs) < 2:
            continue

        if tags.get("bridge") not in (None, "", "no", "false"):
            bridge_way_refs[way_id] = (group, refs)
            graph = bridge_graphs.setdefault(group, {})
            for start, end in zip(refs, refs[1:]):
                length = math.dist(nodes[start], nodes[end])
                if length <= 1e-6:
                    continue
                graph.setdefault(start, {})[end] = min(
                    length,
                    graph.get(start, {}).get(end, float("inf")),
                )
                graph.setdefault(end, {})[start] = min(
                    length,
                    graph.get(end, {}).get(start, float("inf")),
                )
        else:
            ground_nodes.setdefault(group, set()).update(refs)

    offsets_by_group = {}
    component_count = 0
    ramp_length = BRIDGE_RAMP_LENGTH_M * DISTANCE_SCALE
    ramp_rise = BRIDGE_TARGET_CLEARANCE_M - BRIDGE_BASE_CLEARANCE_M

    for group, graph in bridge_graphs.items():
        offsets = offsets_by_group.setdefault(group, {})
        remaining = set(graph)
        while remaining:
            seed = remaining.pop()
            component = {seed}
            stack = [seed]
            while stack:
                node_id = stack.pop()
                for neighbor in graph[node_id]:
                    if neighbor not in component:
                        component.add(neighbor)
                        remaining.discard(neighbor)
                        stack.append(neighbor)

            terminals = {
                node_id
                for node_id in component
                if len(graph[node_id]) <= 1
                or node_id in ground_nodes.get(group, set())
            }
            distances = {}
            if terminals:
                distances = {node_id: 0.0 for node_id in terminals}
                queue = [(0.0, node_id) for node_id in terminals]
                heapq.heapify(queue)
                while queue:
                    distance, node_id = heapq.heappop(queue)
                    if distance != distances[node_id]:
                        continue
                    for neighbor, edge_length in graph[node_id].items():
                        candidate = distance + edge_length
                        if candidate < distances.get(neighbor, float("inf")):
                            distances[neighbor] = candidate
                            heapq.heappush(queue, (candidate, neighbor))
            else:
                distances = {node_id: ramp_length for node_id in component}

            for node_id in component:
                progress = min(1.0, distances[node_id] / ramp_length)
                smooth_progress = progress * progress * (3.0 - 2.0 * progress)
                offsets[node_id] = ramp_rise * smooth_progress
            component_count += 1

    profiles = {}
    for way_id, (group, refs) in bridge_way_refs.items():
        group_offsets = offsets_by_group.get(group)
        if group_offsets:
            missing_nodes = [node_id for node_id in refs if node_id not in group_offsets]
            if missing_nodes:
                raise ValueError(
                    f"Bridge way {way_id} has nodes outside its connected profile graph."
                )
            profiles[way_id] = [group_offsets[node_id] for node_id in refs]
    return profiles, component_count


def interpolate_bridge_profile(path, source_points, source_offsets):
    if len(source_points) != len(source_offsets):
        raise ValueError("Bridge source points and profile offsets do not match.")

    result = []
    for point in path:
        nearest_distance_squared = float("inf")
        nearest_offset = None
        for index, (start, end) in enumerate(zip(source_points, source_points[1:])):
            dx = end[0] - start[0]
            dy = end[1] - start[1]
            length_squared = dx * dx + dy * dy
            if length_squared <= 1e-12:
                continue
            progress = min(
                1.0,
                max(
                    0.0,
                    ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy)
                    / length_squared,
                ),
            )
            projected_x = start[0] + dx * progress
            projected_y = start[1] + dy * progress
            distance_squared = (
                (point[0] - projected_x) ** 2
                + (point[1] - projected_y) ** 2
            )
            if distance_squared < nearest_distance_squared:
                nearest_distance_squared = distance_squared
                nearest_offset = (
                    source_offsets[index]
                    + (source_offsets[index + 1] - source_offsets[index]) * progress
                )
        if nearest_offset is None or nearest_distance_squared > 1e-8:
            raise ValueError("Clipped bridge path does not match its source geometry.")
        result.append(nearest_offset)
    return result


def union_road_ribbons(vertices, faces):
    if not faces:
        return vertices, faces

    used_vertices = sorted({index for face in faces for index in face})
    vertex_indices = {
        original_index: new_index
        for new_index, original_index in enumerate(used_vertices)
    }
    points = [
        (float(vertices[index][0]), float(vertices[index][1]))
        for index in used_vertices
    ]
    face_indices = []
    for face in faces:
        if len(face) < 3:
            raise ValueError("A road ribbon face has fewer than three vertices.")
        face_points = [points[vertex_indices[index]] for index in face]
        area = polygon_signed_area(face_points)
        if abs(area) <= 1e-10:
            raise ValueError("A road ribbon face has zero area.")
        oriented_face = face if area > 0 else tuple(reversed(face))
        face_indices.append(tuple(vertex_indices[index] for index in oriented_face))

    result_vertices, _, result_faces, _, _, _ = delaunay_2d_cdt(
        points,
        [],
        face_indices,
        3,
        1e-6,
        False,
    )
    if not result_faces:
        raise ValueError("Blender could not union the road ribbon surfaces.")

    road_heights = {round(float(vertices[index][2]), 9) for index in used_vertices}
    if len(road_heights) != 1:
        raise ValueError("Road ribbon union expects a single source height.")
    height = road_heights.pop()
    union_vertices = [
        (float(point[0]), float(point[1]), height)
        for point in result_vertices
    ]
    union_faces = [tuple(face) for face in result_faces]
    return union_vertices, union_faces


def quadify_triangle_faces(vertices, faces, attributes=None):
    attributes = {
        name: list(values)
        for name, values in (attributes or {}).items()
    }
    if any(len(values) != len(vertices) for values in attributes.values()):
        raise ValueError("Quadification attributes do not match the mesh vertices.")

    converted_faces = []
    midpoint_indices = {}

    def append_interpolated_vertex(indices, weights):
        vertex_index = len(vertices)
        vertices.append(tuple(
            sum(vertices[index][axis] * weight for index, weight in zip(
                indices,
                weights,
            ))
            for axis in range(3)
        ))
        for name, values in attributes.items():
            source_values = [values[index] for index in indices]
            if name == "bridge_path_id":
                if len(set(source_values)) != 1:
                    raise ValueError("A bridge face spans multiple bridge paths.")
                value = source_values[0]
            else:
                value = sum(
                    source_value * weight
                    for source_value, weight in zip(source_values, weights)
                )
            values.append(value)
        return vertex_index

    def midpoint_index(first, second):
        edge = tuple(sorted((first, second)))
        if edge not in midpoint_indices:
            midpoint_indices[edge] = append_interpolated_vertex(
                (first, second),
                (0.5, 0.5),
            )
        return midpoint_indices[edge]

    for face in faces:
        if len(face) == 4:
            converted_faces.append(face)
            continue
        if len(face) != 3:
            raise ValueError("Road surfaces must contain only triangles or quads.")

        first, second, third = face
        first_second = midpoint_index(first, second)
        second_third = midpoint_index(second, third)
        third_first = midpoint_index(third, first)
        center = append_interpolated_vertex(
            face,
            (1.0 / 3.0, 1.0 / 3.0, 1.0 / 3.0),
        )
        converted_faces.extend((
            (first, first_second, center, third_first),
            (second, second_third, center, first_second),
            (third, third_first, center, second_third),
        ))

    return vertices, converted_faces, attributes


def face_topology_counts(faces):
    return {
        "triangles": sum(len(face) == 3 for face in faces),
        "quads": sum(len(face) == 4 for face in faces),
        "other": sum(len(face) not in (3, 4) for face in faces),
    }


def append_bridge_ribbon(
    vertices,
    faces,
    points,
    width,
    profile_offsets=None,
    boundary=None,
    bridge_path_id=None,
    bridge_vertex_path_ids=None,
    bridge_vertex_progress=None,
):
    if profile_offsets is not None and len(points) != len(profile_offsets):
        raise ValueError("Bridge path and profile offsets do not match.")

    dense_points = [points[0]]
    dense_offsets = [profile_offsets[0]] if profile_offsets is not None else []
    for index, (start, end) in enumerate(zip(points, points[1:])):
        length = math.dist(start, end)
        if length <= 1e-6:
            continue
        segment_count = max(
            2,
            math.ceil(length / BRIDGE_MAX_SEGMENT_LENGTH_M),
        )
        for segment in range(1, segment_count + 1):
            ratio = segment / segment_count
            dense_points.append((
                start[0] + (end[0] - start[0]) * ratio,
                start[1] + (end[1] - start[1]) * ratio,
            ))
            if profile_offsets is not None:
                dense_offsets.append(
                    profile_offsets[index]
                    + (profile_offsets[index + 1] - profile_offsets[index]) * ratio
                )

    if len(dense_points) < 2:
        return False

    if profile_offsets is None:
        distances = [0.0]
        for start, end in zip(dense_points, dense_points[1:]):
            distances.append(distances[-1] + math.dist(start, end))
        total_length = distances[-1]
        if total_length <= 1e-6:
            return False

        ramp_length = min(BRIDGE_RAMP_LENGTH_M * DISTANCE_SCALE, total_length * 0.25)
        ramp_rise = BRIDGE_TARGET_CLEARANCE_M - BRIDGE_BASE_CLEARANCE_M
        z_offsets = []
        for distance in distances:
            progress = min(
                1.0,
                distance / ramp_length,
                (total_length - distance) / ramp_length,
            )
            z_offsets.append(
                ramp_rise * progress * progress * (3.0 - 2.0 * progress)
            )
    else:
        z_offsets = dense_offsets
    distances = [0.0]
    for start, end in zip(dense_points, dense_points[1:]):
        distances.append(distances[-1] + math.dist(start, end))
    if distances[-1] <= 1e-6:
        return False
    path_progress = [
        distance / distances[-1]
        for distance in distances
    ]
    append_ribbon(
        vertices,
        faces,
        dense_points,
        width,
        0.0,
        z_offsets,
        boundary=boundary,
        bridge_path_id=bridge_path_id,
        path_progress=path_progress,
        bridge_vertex_path_ids=bridge_vertex_path_ids,
        bridge_vertex_progress=bridge_vertex_progress,
    )
    return True


def bounds_for_points(points):
    return (
        min(point[0] for point in points),
        min(point[1] for point in points),
        max(point[0] for point in points),
        max(point[1] for point in points),
    )


def bounds_intersect(first, second):
    return not (
        first[2] < second[0]
        or first[0] > second[2]
        or first[3] < second[1]
        or first[1] > second[3]
    )


def normalize_ring(points):
    ring = []
    for point in points:
        normalized = (float(point[0]), float(point[1]))
        if not all(math.isfinite(value) for value in normalized):
            raise ValueError("Polygon contains a non-finite coordinate.")
        if not ring or math.dist(ring[-1], normalized) > 1e-9:
            ring.append(normalized)
    if len(ring) > 1 and math.dist(ring[0], ring[-1]) <= 1e-9:
        ring.pop()
    if len(ring) < 3 or abs(polygon_signed_area(ring)) <= 1e-10:
        raise ValueError("Polygon ring must have non-zero area.")
    return ensure_counter_clockwise(ring)


def build_boundary_geometry(local_polygons):
    if not local_polygons:
        raise ValueError("Boundary geometry has no polygon components.")

    polygons = []
    rings = []
    for polygon_index, polygon_rings in enumerate(local_polygons):
        if not polygon_rings:
            raise ValueError("Boundary polygon has no outer ring.")
        normalized_rings = [normalize_ring(ring) for ring in polygon_rings]
        outer_id = len(rings)
        rings.append((normalized_rings[0], False, polygon_index))
        hole_ids = []
        for hole in normalized_rings[1:]:
            hole_ids.append(len(rings))
            rings.append((hole, True, polygon_index))
        polygons.append({
            "outer": normalized_rings[0],
            "holes": normalized_rings[1:],
            "outer_ring_id": outer_id,
            "hole_ring_ids": hole_ids,
            "bounds": bounds_for_points(normalized_rings[0]),
        })

    edges = []
    edge_grid = {}
    ring_y_bins = {}
    cell_size = BOUNDARY_CLIP_GRID_CELL_SIZE
    for ring_id, (ring, _, _) in enumerate(rings):
        y_bins = {}
        for start, end in zip(ring, ring[1:] + ring[:1]):
            edge_bounds = (
                min(start[0], end[0]),
                min(start[1], end[1]),
                max(start[0], end[0]),
                max(start[1], end[1]),
            )
            edge_id = len(edges)
            edges.append({
                "start": start,
                "end": end,
                "bounds": edge_bounds,
                "ring_id": ring_id,
            })
            min_cell_x = math.floor(edge_bounds[0] / cell_size)
            max_cell_x = math.floor(edge_bounds[2] / cell_size)
            min_cell_y = math.floor(edge_bounds[1] / cell_size)
            max_cell_y = math.floor(edge_bounds[3] / cell_size)
            for cell_x in range(min_cell_x, max_cell_x + 1):
                for cell_y in range(min_cell_y, max_cell_y + 1):
                    edge_grid.setdefault((cell_x, cell_y), set()).add(edge_id)
            for cell_y in range(min_cell_y, max_cell_y + 1):
                y_bins.setdefault(cell_y, set()).add(edge_id)
        ring_y_bins[ring_id] = y_bins

    all_points = [
        point
        for ring, _, _ in rings
        for point in ring
    ]
    return {
        "polygons": polygons,
        "rings": rings,
        "edges": edges,
        "edge_grid": edge_grid,
        "ring_y_bins": ring_y_bins,
        "bounds": bounds_for_points(all_points),
        "cell_size": cell_size,
    }


def load_boundary_geometry(path):
    if path is None:
        return None
    with open(path, encoding="utf-8") as boundary_file:
        boundary_data = json.load(boundary_file)
    features = boundary_data.get("features", [])
    if boundary_data.get("type") != "FeatureCollection" or len(features) != 1:
        raise ValueError("Boundary GeoJSON must contain exactly one feature.")

    geometry = features[0].get("geometry") or {}
    if geometry.get("type") == "Polygon":
        source_polygons = [geometry.get("coordinates", [])]
    elif geometry.get("type") == "MultiPolygon":
        source_polygons = geometry.get("coordinates", [])
    else:
        raise ValueError("Boundary geometry must be Polygon or MultiPolygon.")

    local_polygons = [
        [
            [
                to_local(float(point[0]), float(point[1]))
                for point in ring
            ]
            for ring in polygon
        ]
        for polygon in source_polygons
    ]
    return build_boundary_geometry(local_polygons)


def point_in_boundary_ring(point, ring_id, boundary):
    cell_y = math.floor(point[1] / boundary["cell_size"])
    inside = False
    for edge_id in boundary["ring_y_bins"][ring_id].get(cell_y, ()):
        edge = boundary["edges"][edge_id]
        start = edge["start"]
        end = edge["end"]
        cross = (
            (end[0] - start[0]) * (point[1] - start[1])
            - (end[1] - start[1]) * (point[0] - start[0])
        )
        if (
            abs(cross) <= 1e-7
            and min(start[0], end[0]) - 1e-7 <= point[0] <= max(start[0], end[0]) + 1e-7
            and min(start[1], end[1]) - 1e-7 <= point[1] <= max(start[1], end[1]) + 1e-7
        ):
            return True
        if (start[1] > point[1]) != (end[1] > point[1]):
            intersection_x = (
                start[0]
                + (end[0] - start[0]) * (point[1] - start[1])
                / (end[1] - start[1])
            )
            if point[0] < intersection_x:
                inside = not inside
    return inside


def point_in_boundary(point, boundary):
    if boundary is None:
        return True
    if not (
        boundary["bounds"][0] - 1e-7 <= point[0] <= boundary["bounds"][2] + 1e-7
        and boundary["bounds"][1] - 1e-7 <= point[1] <= boundary["bounds"][3] + 1e-7
    ):
        return False

    for polygon in boundary["polygons"]:
        polygon_bounds = polygon["bounds"]
        if not (
            polygon_bounds[0] - 1e-7 <= point[0] <= polygon_bounds[2] + 1e-7
            and polygon_bounds[1] - 1e-7 <= point[1] <= polygon_bounds[3] + 1e-7
        ):
            continue
        if not point_in_boundary_ring(point, polygon["outer_ring_id"], boundary):
            continue
        if any(
            point_in_boundary_ring(point, ring_id, boundary)
            for ring_id in polygon["hole_ring_ids"]
        ):
            continue
        return True
    return False


def boundary_edge_candidates(bounds, boundary):
    if boundary is None or not bounds_intersect(bounds, boundary["bounds"]):
        return []

    cell_size = boundary["cell_size"]
    min_cell_x = math.floor(bounds[0] / cell_size)
    max_cell_x = math.floor(bounds[2] / cell_size)
    min_cell_y = math.floor(bounds[1] / cell_size)
    max_cell_y = math.floor(bounds[3] / cell_size)
    cell_count = (max_cell_x - min_cell_x + 1) * (max_cell_y - min_cell_y + 1)
    if cell_count > max(10000, len(boundary["edge_grid"]) * 4):
        candidates = range(len(boundary["edges"]))
    else:
        candidate_ids = set()
        for cell_x in range(min_cell_x, max_cell_x + 1):
            for cell_y in range(min_cell_y, max_cell_y + 1):
                candidate_ids.update(
                    boundary["edge_grid"].get((cell_x, cell_y), ())
                )
        candidates = candidate_ids
    return [
        edge_id
        for edge_id in candidates
        if bounds_intersect(boundary["edges"][edge_id]["bounds"], bounds)
    ]


def clip_segment_to_boundary(start, end, boundary):
    if boundary is None:
        return [(start, end, 0.0, 1.0)]
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    if dx * dx + dy * dy <= 1e-18:
        return []
    segment_bounds = (
        min(start[0], end[0]),
        min(start[1], end[1]),
        max(start[0], end[0]),
        max(start[1], end[1]),
    )
    parameters = [0.0, 1.0]
    for edge_id in boundary_edge_candidates(segment_bounds, boundary):
        edge = boundary["edges"][edge_id]
        intersection = segment_intersection(
            start,
            end,
            edge["start"],
            edge["end"],
        )
        if intersection is None:
            continue
        parameter = (
            (intersection[0] - start[0]) / dx
            if abs(dx) >= abs(dy)
            else (intersection[1] - start[1]) / dy
        )
        if -1e-8 <= parameter <= 1.0 + 1e-8:
            parameters.append(min(1.0, max(0.0, parameter)))

    parameters.sort()
    unique_parameters = []
    for parameter in parameters:
        if (
            not unique_parameters
            or parameter - unique_parameters[-1] > 1e-9
        ):
            unique_parameters.append(parameter)

    clipped = []
    for lower, upper in zip(unique_parameters, unique_parameters[1:]):
        if upper - lower <= 1e-9:
            continue
        midpoint = (
            start[0] + (lower + upper) * 0.5 * dx,
            start[1] + (lower + upper) * 0.5 * dy,
        )
        if not point_in_boundary(midpoint, boundary):
            continue
        clipped.append((
            (start[0] + lower * dx, start[1] + lower * dy),
            (start[0] + upper * dx, start[1] + upper * dy),
            lower,
            upper,
        ))
    return clipped


def clip_polyline_to_boundary(points, boundary):
    if len(points) < 2:
        return []
    if boundary is None:
        return [points]

    paths = []
    current = []

    def finish_path():
        nonlocal current
        if len(current) >= 2:
            paths.append(current)
        current = []

    for start, end in zip(points, points[1:]):
        intervals = clip_segment_to_boundary(start, end, boundary)
        if not intervals:
            finish_path()
            continue
        for clipped_start, clipped_end, lower, upper in intervals:
            if (
                current
                and lower <= 1e-8
                and math.dist(current[-1], clipped_start) <= 1e-5
            ):
                current.append(clipped_end)
            else:
                finish_path()
                current = [clipped_start, clipped_end]
            if upper < 1.0 - 1e-8:
                finish_path()
    finish_path()
    return paths


def point_in_polygon_region(point, outer, holes):
    return point_in_polygon(point, outer) and not any(
        point_in_polygon(point, hole) for hole in holes
    )


def clip_polygon_region_to_boundary(outer, holes, boundary):
    rings = [normalize_ring(outer)] + [
        normalize_ring(hole) for hole in holes
    ]
    if boundary is None:
        return None

    subject_bounds = bounds_for_points(rings[0])
    if not bounds_intersect(subject_bounds, boundary["bounds"]):
        return []
    candidate_edge_ids = boundary_edge_candidates(subject_bounds, boundary)
    boundary_edges = [
        boundary["edges"][edge_id]
        for edge_id in candidate_edge_ids
    ]

    intersects = False
    for ring in rings:
        for start, end in zip(ring, ring[1:] + ring[:1]):
            segment_bounds = (
                min(start[0], end[0]),
                min(start[1], end[1]),
                max(start[0], end[0]),
                max(start[1], end[1]),
            )
            for edge in boundary_edges:
                if (
                    bounds_intersect(segment_bounds, edge["bounds"])
                    and segment_intersection(
                        start,
                        end,
                        edge["start"],
                        edge["end"],
                    ) is not None
                ):
                    intersects = True
                    break
            if intersects:
                break
        if intersects:
            break

    source_has_inside_vertex = any(
        point_in_boundary(point, boundary)
        for point in rings[0]
    )
    all_source_vertices_inside = all(
        point_in_boundary(point, boundary)
        for ring in rings
        for point in ring
    )
    boundary_inside_source = any(
        point_in_polygon_region(sample, rings[0], rings[1:])
        for edge in boundary_edges
        for sample in (
            edge["start"],
            edge["end"],
            (
                (edge["start"][0] + edge["end"][0]) * 0.5,
                (edge["start"][1] + edge["end"][1]) * 0.5,
            ),
        )
    )
    if (
        not intersects
        and all_source_vertices_inside
        and not boundary_inside_source
    ):
        return None
    if (
        not intersects
        and not source_has_inside_vertex
        and not boundary_inside_source
    ):
        return []

    cdt_vertices = []
    vertex_indices = {}

    def add_vertex(point):
        point = (float(point[0]), float(point[1]))
        index = vertex_indices.get(point)
        if index is None:
            index = len(cdt_vertices)
            vertex_indices[point] = index
            cdt_vertices.append(Vector(point))
        return index

    input_faces = []
    for ring in rings:
        input_faces.append(tuple(add_vertex(point) for point in ring))
    input_edges = []
    for edge in boundary_edges:
        start_index = add_vertex(edge["start"])
        end_index = add_vertex(edge["end"])
        if start_index != end_index:
            input_edges.append((start_index, end_index))

    result_vertices, _, result_faces, _, _, _ = delaunay_2d_cdt(
        cdt_vertices,
        input_edges,
        input_faces,
        3,
        1e-6,
        False,
    )
    clipped_vertices = [
        (float(point[0]), float(point[1]))
        for point in result_vertices
    ]
    clipped_triangles = []
    for face in result_faces:
        if len(face) != 3:
            continue
        centroid = (
            sum(clipped_vertices[index][0] for index in face) / 3.0,
            sum(clipped_vertices[index][1] for index in face) / 3.0,
        )
        if (
            point_in_polygon_region(centroid, rings[0], rings[1:])
            and point_in_boundary(centroid, boundary)
        ):
            clipped_triangles.append(tuple(face))
    if not clipped_triangles:
        return []
    return clipped_vertices, clipped_triangles


def append_clipped_ribbon_triangle(
    vertices,
    faces,
    triangle,
    heights,
    boundary,
    bridge_path_id=None,
    progress_values=None,
    bridge_vertex_path_ids=None,
    bridge_vertex_progress=None,
):
    signed_area = (
        (triangle[1][0] - triangle[0][0])
        * (triangle[2][1] - triangle[0][1])
        - (triangle[1][1] - triangle[0][1])
        * (triangle[2][0] - triangle[0][0])
    )
    if abs(signed_area) <= 1e-10:
        return None

    clipped = clip_polygon_region_to_boundary(triangle, [], boundary)
    if clipped is None:
        return None
    if not clipped:
        return False

    clipped_vertices, clipped_triangles = clipped
    used_indices = sorted({
        index
        for clipped_triangle in clipped_triangles
        for index in clipped_triangle
    })
    remap = {
        old_index: new_index
        for new_index, old_index in enumerate(used_indices)
    }

    a, b, c = triangle
    denominator = (
        (b[1] - c[1]) * (a[0] - c[0])
        + (c[0] - b[0]) * (a[1] - c[1])
    )
    start = len(vertices)
    for index in used_indices:
        point = clipped_vertices[index]
        weight_a = (
            (b[1] - c[1]) * (point[0] - c[0])
            + (c[0] - b[0]) * (point[1] - c[1])
        ) / denominator
        weight_b = (
            (c[1] - a[1]) * (point[0] - c[0])
            + (a[0] - c[0]) * (point[1] - c[1])
        ) / denominator
        weight_c = 1.0 - weight_a - weight_b
        height = (
            heights[0] * weight_a
            + heights[1] * weight_b
            + heights[2] * weight_c
        )
        vertices.append((point[0], point[1], height))
        if bridge_path_id is not None:
            if progress_values is None:
                raise ValueError("Bridge triangle is missing path progress values.")
            bridge_vertex_path_ids.append(bridge_path_id)
            bridge_vertex_progress.append(
                progress_values[0] * weight_a
                + progress_values[1] * weight_b
                + progress_values[2] * weight_c
            )
    faces.extend(
        tuple(start + remap[index] for index in clipped_triangle)
        for clipped_triangle in clipped_triangles
    )
    return True


def append_clipped_extruded_polygon(
    vertices,
    faces,
    outer,
    holes,
    height,
    boundary,
    base_height=0.0,
):
    clipped = clip_polygon_region_to_boundary(outer, holes, boundary)
    if clipped is None:
        append_extruded_polygon(vertices, faces, outer, height, base_height)
        return True
    if not clipped:
        return False
    clipped_vertices, clipped_triangles = clipped
    append_extruded_triangles(
        vertices,
        faces,
        clipped_vertices,
        clipped_triangles,
        height,
        base_height,
    )
    return True


def append_clipped_flat_polygon(vertices, faces, outer, holes, z, boundary):
    clipped = clip_polygon_region_to_boundary(outer, holes, boundary)
    if clipped is None:
        append_tessellated_polygon(vertices, faces, outer, holes, z)
        return True
    if not clipped:
        return False

    clipped_vertices, clipped_triangles = clipped
    used_indices = sorted({
        index
        for triangle in clipped_triangles
        for index in triangle
    })
    remap = {
        old_index: new_index
        for new_index, old_index in enumerate(used_indices)
    }
    start = len(vertices)
    vertices.extend(
        (clipped_vertices[index][0], clipped_vertices[index][1], z)
        for index in used_indices
    )
    faces.extend(
        tuple(start + remap[index] for index in triangle)
        for triangle in clipped_triangles
    )
    return True


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    roots = [ET.parse(path).getroot() for path in SOURCE_PATHS]
    boundary = load_boundary_geometry(BOUNDARY_PATH)

    nodes = {}
    ways = {}
    relations = {}
    for root in roots:
        for node in root.findall("node"):
            node_id = node.attrib["id"]
            nodes[node_id] = to_local(
                float(node.attrib["lon"]),
                float(node.attrib["lat"]),
            )
        for way in root.findall("way"):
            ways[way.attrib["id"]] = way
        for relation in root.findall("relation"):
            relations[relation.attrib["id"]] = relation
    bridge_profiles, bridge_profile_component_count = compute_bridge_profiles(
        ways,
        nodes,
    )

    water_relations = [
        relation
        for relation in relations.values()
        if (
            tag_map(relation).get("type") == "multipolygon"
            and tag_map(relation).get("natural") == "water"
        )
    ]
    multipolygon_member_way_ids = {
        member.attrib["ref"]
        for relation in water_relations
        for member in relation.findall("member")
        if (
            (member.attrib.get("role") or "outer") in ("outer", "inner")
            and member.attrib.get("type") == "way"
        )
    }

    building_vertices = []
    building_faces = []
    road_vertices = []
    road_faces = []
    bridge_vertices = []
    bridge_faces = []
    bridge_vertex_path_ids = []
    bridge_vertex_progress = []
    water_vertices = []
    water_faces = []
    water_area_vertices = []
    water_area_faces = []
    rail_vertices = []
    rail_faces = []

    building_count = 0
    road_count = 0
    bridge_count = 0
    water_count = 0
    water_area_count = 0
    rail_count = 0
    excluded_tramway_count = 0

    for way in ways.values():
        tags = tag_map(way)
        is_bridge = tags.get("bridge") not in (None, "", "no", "false")
        refs = [nd.attrib["ref"] for nd in way.findall("nd")]
        points = [nodes[ref] for ref in refs if ref in nodes]
        if len(points) < 2:
            continue

        if (
            ARGS.exclude_tramways
            and tags.get("railway") == "tram"
            and "highway" not in tags
            and "building" not in tags
        ):
            if clip_polyline_to_boundary(points, boundary):
                excluded_tramway_count += 1
            continue

        if "building" in tags:
            if len(points) >= 3:
                if points[0] == points[-1]:
                    points = points[:-1]
                if append_clipped_extruded_polygon(
                    building_vertices,
                    building_faces,
                    points,
                    [],
                    building_height(tags),
                    boundary,
                ):
                    building_count += 1
        elif "highway" in tags:
            way_profile = bridge_profiles.get(way.attrib["id"])
            for path in clip_polyline_to_boundary(points, boundary):
                if is_bridge:
                    profile = (
                        interpolate_bridge_profile(path, points, way_profile)
                        if way_profile is not None
                        else None
                    )
                    if append_bridge_ribbon(
                        bridge_vertices,
                        bridge_faces,
                        path,
                        road_width(tags),
                        profile,
                        boundary,
                        bridge_count,
                        bridge_vertex_path_ids,
                        bridge_vertex_progress,
                    ):
                        bridge_count += 1
                else:
                    append_ribbon(
                        road_vertices,
                        road_faces,
                        path,
                        road_width(tags),
                        0.08,
                        boundary=boundary,
                    )
                    road_count += 1
        elif "waterway" in tags:
            for path in clip_polyline_to_boundary(points, boundary):
                append_ribbon(
                    water_vertices,
                    water_faces,
                    path,
                    8.0,
                    0.02,
                    boundary=boundary,
                )
                water_count += 1
        elif (
            tags.get("natural") == "water"
            and points[0] == points[-1]
            and way.attrib["id"] not in multipolygon_member_way_ids
        ):
            points = points[:-1]
            if boundary is None:
                if len(points) >= 3:
                    append_flat_polygon(
                        water_area_vertices,
                        water_area_faces,
                        points,
                        0.03,
                    )
                    water_area_count += 1
            elif append_clipped_flat_polygon(
                water_area_vertices,
                water_area_faces,
                points,
                [],
                0.03,
                boundary,
            ):
                water_area_count += 1
        elif "railway" in tags:
            way_profile = bridge_profiles.get(way.attrib["id"])
            for path in clip_polyline_to_boundary(points, boundary):
                if is_bridge:
                    profile = (
                        interpolate_bridge_profile(path, points, way_profile)
                        if way_profile is not None
                        else None
                    )
                    if append_bridge_ribbon(
                        bridge_vertices,
                        bridge_faces,
                        path,
                        3.2,
                        profile,
                        boundary,
                        bridge_count,
                        bridge_vertex_path_ids,
                        bridge_vertex_progress,
                    ):
                        bridge_count += 1
                else:
                    append_ribbon(
                        rail_vertices,
                        rail_faces,
                        path,
                        3.2,
                        0.12,
                        boundary=boundary,
                    )
                    rail_count += 1

    water_multipolygon_hole_count = 0
    water_multipolygon_outer_ring_count = 0
    for relation in water_relations:
        outer_rings = relation_member_rings(relation, ways, nodes, "outer")
        inner_rings = relation_member_rings(relation, ways, nodes, "inner")
        if not outer_rings:
            raise ValueError(
                f"Multipolygon relation {relation.attrib['id']} has no outer rings."
            )

        outer_polygons = [
            [nodes[node_id] for node_id in ring]
            for ring in outer_rings
        ]
        inner_polygons = [
            [nodes[node_id] for node_id in ring]
            for ring in inner_rings
        ]
        holes_by_outer = [[] for _ in outer_polygons]
        for hole in inner_polygons:
            containing_outers = [
                index
                for index, outer in enumerate(outer_polygons)
                if point_in_polygon(hole[0], outer)
            ]
            if not containing_outers:
                raise ValueError(
                    f"Multipolygon relation {relation.attrib['id']} has an "
                    "inner ring outside every clipped outer ring."
                )
            outer_index = min(
                containing_outers,
                key=lambda index: abs(polygon_signed_area(outer_polygons[index])),
            )
            holes_by_outer[outer_index].append(hole)

        for outer, holes in zip(outer_polygons, holes_by_outer):
            if append_clipped_flat_polygon(
                water_area_vertices,
                water_area_faces,
                outer,
                holes,
                0.03,
                boundary,
            ):
                water_area_count += 1

        water_multipolygon_outer_ring_count += len(outer_rings)
        water_multipolygon_hole_count += len(inner_rings)

    kremlin_geometry = (
        build_kremlin_walls(KREMLIN_OSM_PATH, boundary)
        if KREMLIN_OSM_PATH
        else None
    )

    bounds = boundary["bounds"] if boundary is not None else None
    min_x, min_y, max_x, max_y = bounds or (
        min((x for x, _ in nodes.values()), default=-100),
        min((y for _, y in nodes.values()), default=-100),
        max((x for x, _ in nodes.values()), default=100),
        max((y for _, y in nodes.values()), default=100),
    )
    padding = 100.0
    ground_vertices = [
        (min_x - padding, min_y - padding, -0.6),
        (max_x + padding, min_y - padding, -0.6),
        (max_x + padding, max_y + padding, -0.6),
        (min_x - padding, max_y + padding, -0.6),
    ]

    create_object("pilot_ground", ground_vertices, [(0, 1, 2, 3)])
    road_union_metrics = {
        "enabled": ARGS.union_road_ribbons,
        "input_faces": len(road_faces),
        "output_faces": len(road_faces),
    }
    if ARGS.union_road_ribbons:
        road_vertices, road_faces = union_road_ribbons(road_vertices, road_faces)
        road_union_metrics["output_faces"] = len(road_faces)

    road_topology_before = face_topology_counts(road_faces)
    bridge_topology_before = face_topology_counts(bridge_faces)
    if ARGS.quad_road_surfaces:
        road_vertices, road_faces, _ = quadify_triangle_faces(
            road_vertices,
            road_faces,
        )
        bridge_vertices, bridge_faces, bridge_attributes = (
            quadify_triangle_faces(
                bridge_vertices,
                bridge_faces,
                {
                    "bridge_path_id": bridge_vertex_path_ids,
                    "bridge_progress": bridge_vertex_progress,
                },
            )
        )
        bridge_vertex_path_ids = bridge_attributes["bridge_path_id"]
        bridge_vertex_progress = bridge_attributes["bridge_progress"]

    road_topology = {
        "enabled": ARGS.quad_road_surfaces,
        "before": road_topology_before,
        "after": face_topology_counts(road_faces),
        "method": "triangles split into three quads"
        if ARGS.quad_road_surfaces
        else "source ribbon topology",
    }
    bridge_topology = {
        "enabled": ARGS.quad_road_surfaces,
        "before": bridge_topology_before,
        "after": face_topology_counts(bridge_faces),
        "method": "triangles split into three quads"
        if ARGS.quad_road_surfaces
        else "source ribbon topology",
    }

    building_object = create_object(
        "pilot_buildings",
        building_vertices,
        building_faces,
    )
    if building_object is not None:
        building_object["building_count"] = building_count
    create_object("pilot_roads", road_vertices, road_faces)
    bridge_object = create_object("pilot_bridges", bridge_vertices, bridge_faces)
    if bridge_object is not None:
        if (
            len(bridge_vertex_path_ids) != len(bridge_object.data.vertices)
            or len(bridge_vertex_progress) != len(bridge_object.data.vertices)
        ):
            raise ValueError("Bridge mesh metadata does not match its vertices.")
        path_attribute = bridge_object.data.attributes.new(
            name="bridge_path_id",
            type="INT",
            domain="POINT",
        )
        progress_attribute = bridge_object.data.attributes.new(
            name="bridge_progress",
            type="FLOAT",
            domain="POINT",
        )
        for index, (path_id, progress) in enumerate(zip(
            bridge_vertex_path_ids,
            bridge_vertex_progress,
        )):
            path_attribute.data[index].value = path_id
            progress_attribute.data[index].value = progress
        bridge_object["bridge_target_clearance_m"] = (
            BRIDGE_TARGET_CLEARANCE_M * VERTICAL_SCALE
        )
        bridge_object["bridge_base_clearance_m"] = (
            BRIDGE_BASE_CLEARANCE_M * VERTICAL_SCALE
        )
        bridge_object["bridge_ramp_length_m"] = (
            BRIDGE_RAMP_LENGTH_M * DISTANCE_SCALE
        )
        bridge_object["bridge_profile_component_count"] = bridge_profile_component_count
        bridge_object["bridge_profile_mode"] = "connected OSM bridge network"
        bridge_object["bridge_surface_count"] = bridge_count
    create_object("pilot_water", water_vertices, water_faces)
    create_object("pilot_water_areas", water_area_vertices, water_area_faces)
    create_object("pilot_rail", rail_vertices, rail_faces)
    if kremlin_geometry is not None:
        fortifications = create_object(
            "pilot_fortifications",
            kremlin_geometry["vertices"],
            kremlin_geometry["faces"],
        )
        fortifications["osm_relation_id"] = kremlin_geometry["relation_id"]
        fortifications["osm_name"] = kremlin_geometry["name"]
        fortifications["wall_way_count"] = kremlin_geometry["wall_way_count"]
        fortifications["wall_segment_count"] = kremlin_geometry["wall_segment_count"]
        fortifications["gate_opening_count"] = kremlin_geometry["gate_opening_count"]
        fortifications["building_part_count"] = kremlin_geometry["building_part_count"]
        fortifications["building_part_support_count"] = (
            kremlin_geometry["building_part_support_count"]
        )
        fortifications["tower_count"] = kremlin_geometry["tower_count"]
        fortifications["gate_tower_count"] = kremlin_geometry["gate_tower_count"]
        fortifications["round_tower_count"] = kremlin_geometry["round_tower_count"]
        fortifications["square_tower_count"] = kremlin_geometry["square_tower_count"]
        fortifications["wall_default_height_m"] = KREMLIN_DEFAULT_WALL_HEIGHT_M
        fortifications["wall_default_width_m"] = KREMLIN_DEFAULT_WALL_WIDTH_M
        fortifications["gate_opening_width_m"] = KREMLIN_GATE_OPENING_WIDTH_M
        fortifications["fortification_base_z"] = 0.08 * VERTICAL_SCALE

    bpy.ops.wm.save_as_mainfile(filepath=OUTPUT_BLEND)

    if hasattr(bpy.ops.wm, "obj_export"):
        bpy.ops.wm.obj_export(
            filepath=OUTPUT_OBJ,
            export_selected_objects=False,
            forward_axis="NEGATIVE_Z",
            up_axis="Y",
        )
    else:
        bpy.ops.export_scene.obj(
            filepath=OUTPUT_OBJ,
            use_selection=False,
            axis_forward="-Z",
            axis_up="Y",
        )

    relative_sources = [
        os.path.relpath(path, os.path.dirname(SCRIPT_DIR)).replace(os.sep, "/")
        for path in SOURCE_PATHS
    ]
    project_root = os.path.dirname(SCRIPT_DIR)
    source_metadata = {
        "osm": relative_sources[0] if len(relative_sources) == 1 else relative_sources,
        "projection": "WGS84 EPSG:4326",
        "attribution": "© OpenStreetMap contributors",
        "license": "ODbL-1.0",
    }
    if KREMLIN_OSM_PATH:
        source_metadata["kremlin_osm"] = os.path.relpath(
            KREMLIN_OSM_PATH,
            project_root,
        ).replace(os.sep, "/")
    if BOUNDARY_PATH:
        source_metadata["boundary"] = os.path.relpath(
            BOUNDARY_PATH,
            project_root,
        ).replace(os.sep, "/")
    default_build = (
        SOURCE_PATHS == [os.path.abspath(DEFAULT_SOURCE)]
        and KREMLIN_OSM_PATH is None
        and OUTPUT_PREFIX == DEFAULT_OUTPUT_PREFIX
        and BOUNDARY_PATH is None
    )
    scale_text = format(DISTANCE_SCALE, ".15g")
    compact_manifest = {
        "name": "Tula compact pilot" if default_build else os.path.basename(OUTPUT_PREFIX),
        "status": "3d-greybox-distance-compressed",
        "source": source_metadata,
        "boundary_clip": {
            "policy": "clip_exact" if boundary is not None else "disabled",
            "components": (
                len(boundary["polygons"]) if boundary is not None else 0
            ),
            "holes": (
                sum(len(polygon["holes"]) for polygon in boundary["polygons"])
                if boundary is not None
                else 0
            ),
            "line_method": "boundary-edge intersections",
            "polygon_method": "constrained Delaunay triangulation",
        },
        "world_origin": {
            "wgs84": {"longitude": ORIGIN_LON, "latitude": ORIGIN_LAT},
            "local": {"east_m": 0.0, "north_m": 0.0, "up_m": 0.0},
            "gta_world": {
                "x": GTA_ORIGIN[0],
                "y": GTA_ORIGIN[1],
                "z": GTA_ORIGIN[2],
                "status": ARGS.gta_origin_status,
                "spawn_changed": False,
            },
        },
        "transform": {
            "distance_scale": DISTANCE_SCALE,
            "vertical_scale": VERTICAL_SCALE,
            "horizontal_formula": [
                f"(lon - {ORIGIN_LON}) * 111320 * cos({ORIGIN_LAT} rad) * {scale_text}",
                f"(lat - {ORIGIN_LAT}) * 111320 * {scale_text}",
            ],
            "vertical_formula": f"up_m * {VERTICAL_SCALE:.15g}",
            "units": "metres",
            "axis": {"east": "+X", "north": "+Y", "up": "+Z"},
            "gta_world_mapping": [
                f"gta_x = {GTA_ORIGIN[0]:.15g} + east_m",
                f"gta_y = {GTA_ORIGIN[1]:.15g} + north_m",
                (
                    f"gta_z = {GTA_ORIGIN[2]:.15g} + "
                    f"up_m * {VERTICAL_SCALE:.15g}"
                ),
            ],
        },
        "road_width_policy": {
            "vehicle_width_scale_before_city_transform": (
                VEHICLE_ROAD_WIDTH_SCALE / DISTANCE_SCALE
            ),
            "vehicle_road_width_scale_relative_to_source": (
                VEHICLE_ROAD_WIDTH_SCALE
            ),
            "pedestrian_width_scale_before_city_transform": 1.0,
            "source_width_tags": ["width", "est_width"],
        },
        "road_surface_union": {
            **road_union_metrics,
            "method": "Blender constrained Delaunay triangulation"
            if ARGS.union_road_ribbons
            else "disabled",
        },
        "road_surface_topology": road_topology,
        "bridge_surface_topology": bridge_topology,
        "outputs": {
            "blend": os.path.relpath(OUTPUT_BLEND, project_root).replace(os.sep, "/"),
            "obj": os.path.relpath(OUTPUT_OBJ, project_root).replace(os.sep, "/"),
            "mtl": os.path.relpath(
                os.path.splitext(OUTPUT_OBJ)[0] + ".mtl",
                project_root,
            ).replace(os.sep, "/"),
        },
        "bridge_preview": {
            "source_tag": "bridge",
            "target_clearance_m": BRIDGE_TARGET_CLEARANCE_M * VERTICAL_SCALE,
            "base_clearance_m": BRIDGE_BASE_CLEARANCE_M * VERTICAL_SCALE,
            "ramp_length_m": BRIDGE_RAMP_LENGTH_M * DISTANCE_SCALE,
            "profile": (
                "smoothstep ramps based on distance through connected bridge ways; "
                "shared OSM nodes use the same height"
            ),
            "connected_profile_components": bridge_profile_component_count,
            "height_data": "provisional; OSM bridge ways have no elevation or height tags",
        },
        "counts": {
            "osm_nodes": len(nodes),
            "buildings": building_count,
            "roads": road_count,
            "bridges": bridge_count,
            "waterways": water_count,
            "water_areas": water_area_count,
            "water_multipolygon_relations": len(water_relations),
            "water_multipolygon_outer_rings": water_multipolygon_outer_ring_count,
            "water_multipolygon_holes": water_multipolygon_hole_count,
            "railways": rail_count,
            "tramways_excluded": ARGS.exclude_tramways,
            "excluded_tramway_ways": excluded_tramway_count,
            "fortification_wall_ways": (
                kremlin_geometry["wall_way_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_wall_segments": (
                kremlin_geometry["wall_segment_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_gate_openings": (
                kremlin_geometry["gate_opening_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_building_parts": (
                kremlin_geometry["building_part_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_building_part_supports": (
                kremlin_geometry["building_part_support_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_towers": (
                kremlin_geometry["tower_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_gate_towers": (
                kremlin_geometry["gate_tower_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_round_towers": (
                kremlin_geometry["round_tower_count"]
                if kremlin_geometry is not None
                else 0
            ),
            "fortification_square_towers": (
                kremlin_geometry["square_tower_count"]
                if kremlin_geometry is not None
                else 0
            ),
        },
        "fortifications": (
            {
                "name": kremlin_geometry["name"],
                "osm_relation_id": kremlin_geometry["relation_id"],
                "wall_default_height_m": KREMLIN_DEFAULT_WALL_HEIGHT_M,
                "wall_width_m": KREMLIN_DEFAULT_WALL_WIDTH_M,
                "gate_opening_width_m": KREMLIN_GATE_OPENING_WIDTH_M,
                "building_parts": kremlin_geometry["building_part_count"],
                "building_part_supports": (
                    kremlin_geometry["building_part_support_count"]
                ),
                "tower_count": kremlin_geometry["tower_count"],
                "gate_tower_count": kremlin_geometry["gate_tower_count"],
                "round_tower_count": kremlin_geometry["round_tower_count"],
                "square_tower_count": kremlin_geometry["square_tower_count"],
                "gate_towers": kremlin_geometry["gate_towers"],
                "round_tower_positions": kremlin_geometry[
                    "round_tower_positions"
                ],
                "square_tower_position": kremlin_geometry[
                    "square_tower_position"
                ],
                "entrance_data": (
                    "3 OSM barrier=gate nodes and 2 mapped highway crossings"
                ),
                "tower_layout": (
                    "Four gate towers snap to the four cardinal mapped "
                    "entrances; four round corner towers and one square "
                    "northern tower are placed from the OSM perimeter."
                ),
                "height_data": (
                    "OSM wall height tags where present; otherwise a 10 m "
                    "greybox estimate. Tower proportions and wall crenellations "
                    "are visual approximations from historical descriptions "
                    "and photographs."
                ),
            }
            if kremlin_geometry is not None
            else None
        ),
        "not_ready": [
            "GTA V world coordinates",
            "RAGE MP asset package",
            "terrain",
            "bridge and tunnel elevations",
            "collision",
            "interiors",
            "LOD",
        ],
    }
    with open(OUTPUT_MANIFEST, "w", encoding="utf-8") as manifest_file:
        json.dump(compact_manifest, manifest_file, ensure_ascii=False, indent=2)

    print(
        "PILOT_GREYBOX_OK",
        "sources=", ", ".join(SOURCE_PATHS),
        "distance_scale=", DISTANCE_SCALE,
        "nodes=", len(nodes),
        "buildings=", building_count,
        "roads=", road_count,
        "bridges=", bridge_count,
        "water=", water_count,
        "water_multipolygons=", len(water_relations),
        "water_holes=", water_multipolygon_hole_count,
        "rail=", rail_count,
        "tramways_excluded=", excluded_tramway_count,
        "road_quads=", road_topology["after"]["quads"],
        "road_triangles=", road_topology["after"]["triangles"],
        "bridge_quads=", bridge_topology["after"]["quads"],
        "bridge_triangles=", bridge_topology["after"]["triangles"],
        "fortification_wall_ways=",
        kremlin_geometry["wall_way_count"] if kremlin_geometry is not None else 0,
        "fortification_gate_openings=",
        kremlin_geometry["gate_opening_count"] if kremlin_geometry is not None else 0,
        "fortification_building_parts=",
        kremlin_geometry["building_part_count"] if kremlin_geometry is not None else 0,
        "fortification_building_part_supports=",
        (
            kremlin_geometry["building_part_support_count"]
            if kremlin_geometry is not None
            else 0
        ),
        "fortification_towers=",
        kremlin_geometry["tower_count"] if kremlin_geometry is not None else 0,
        "objects=", len(bpy.context.scene.objects),
    )


if __name__ == "__main__":
    main()
