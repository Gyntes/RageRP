import argparse
import array
import json
import math
import os
import sys
import statistics

import bpy
from mathutils.bvhtree import BVHTree


METERS_PER_LAT = 111320.0
DEM_TILE_URL = (
    "https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/"
    "Copernicus_DSM_COG_30_N54_00_E037_00_DEM/"
    "Copernicus_DSM_COG_30_N54_00_E037_00_DEM.tif"
)
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
FOUNDATION_CLEARANCE = 0.35
RIBBON_SURFACE_CLEARANCE = 1.0
ROAD_SURFACE_CLEARANCE = 0.5
MIN_RIBBON_GROUND_CLEARANCE = 0.1
FOUNDATION_SAMPLE_STEP = 12.0
RIBBON_MAX_SEGMENT_LENGTH = 6.0
WATER_AREA_LEVEL_OFFSET = 1.0
WATER_AREA_TERRAIN_CLEARANCE = 1.0
WATER_AREA_MAX_SEGMENT_LENGTH = 6.0
BRIDGE_ENDPOINT_PROGRESS_TOLERANCE = 1e-4
TERRAIN_MESH_SUBDIVISIONS = 1


def parse_arguments():
    blender_args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input-blend",
        default=os.path.join(SCRIPT_DIR, "tula_city_greybox_gta_fit.blend"),
    )
    parser.add_argument(
        "--input-manifest",
        default=os.path.join(SCRIPT_DIR, "tula_city_greybox_gta_fit_manifest.json"),
    )
    parser.add_argument(
        "--grid-file",
        default=os.path.join(SCRIPT_DIR, "source", "tula_city_dem_grid_90m.f32"),
    )
    parser.add_argument(
        "--grid-metadata",
        default=os.path.join(SCRIPT_DIR, "source", "tula_city_dem_grid_90m.json"),
    )
    parser.add_argument(
        "--output-prefix",
        default=os.path.join(SCRIPT_DIR, "tula_city_greybox_gta_fit_terrain_preview"),
    )
    parser.add_argument("--clip-boundary-geojson")
    parser.add_argument("--terrain-only", action="store_true")
    parser.add_argument("--conform-road-edges", action="store_true")
    parser.add_argument("--quad-road-surfaces", action="store_true")
    parser.add_argument(
        "--ribbon-max-segment-length",
        type=float,
        default=RIBBON_MAX_SEGMENT_LENGTH,
    )
    parser.add_argument(
        "--road-surface-clearance",
        type=float,
        default=ROAD_SURFACE_CLEARANCE,
    )
    parser.add_argument(
        "--terrain-smoothing-strength",
        type=float,
        default=0.5,
    )
    return parser.parse_args(blender_args)


def read_grid(path, metadata):
    width = int(metadata["width"])
    height = int(metadata["height"])
    values = array.array("f")
    with open(path, "rb") as grid_file:
        values.frombytes(grid_file.read())
    if sys.byteorder != "little":
        values.byteswap()
    if len(values) != width * height:
        raise ValueError(
            f"DEM grid has {len(values)} samples; expected {width * height}."
        )
    if any(not math.isfinite(value) or value < -500 or value > 9000 for value in values):
        raise ValueError("DEM grid contains invalid or implausible elevations.")
    return values, width, height


def smooth_elevation_grid(values, width, height, strength):
    if not math.isfinite(strength) or not 0.0 <= strength <= 1.0:
        raise ValueError("Terrain smoothing strength must be between 0 and 1.")
    if strength == 0.0:
        return values

    weights = ((1, 2, 1), (2, 4, 2), (1, 2, 1))
    smoothed = array.array("f", [0.0]) * len(values)
    for row in range(height):
        for column in range(width):
            weighted_sum = 0.0
            for row_offset in (-1, 0, 1):
                sample_row = min(max(row + row_offset, 0), height - 1)
                for column_offset in (-1, 0, 1):
                    sample_column = min(
                        max(column + column_offset, 0),
                        width - 1,
                    )
                    weight = weights[row_offset + 1][column_offset + 1]
                    weighted_sum += (
                        values[sample_row * width + sample_column] * weight
                    )
            index = row * width + column
            local_average = weighted_sum / 16.0
            smoothed[index] = values[index] + (
                local_average - values[index]
            ) * strength
    return smoothed


def sample_grid_triangular(values, width, height, column, row):
    column = min(max(column, 0.0), width - 1.0)
    row = min(max(row, 0.0), height - 1.0)
    left = int(math.floor(column))
    top = int(math.floor(row))
    right = min(left + 1, width - 1)
    bottom = min(top + 1, height - 1)
    fraction_x = column - left
    fraction_y = row - top
    top_left = values[top * width + left]
    top_right = values[top * width + right]
    bottom_left = values[bottom * width + left]
    bottom_right = values[bottom * width + right]
    if fraction_x <= fraction_y:
        return (
            top_left * (1.0 - fraction_y)
            + bottom_left * (fraction_y - fraction_x)
            + bottom_right * fraction_x
        )
    return (
        top_left * (1.0 - fraction_x)
        + bottom_right * fraction_y
        + top_right * (fraction_x - fraction_y)
    )


def point_in_polygon(x, y, points):
    inside = False
    previous_x, previous_y = points[-1]
    for current_x, current_y in points:
        if (current_y > y) != (previous_y > y):
            crossing_x = (
                (previous_x - current_x) * (y - current_y)
                / (previous_y - current_y)
                + current_x
            )
            if x < crossing_x:
                inside = not inside
        previous_x, previous_y = current_x, current_y
    return inside


def read_rectangular_clip_bounds(
    path,
    origin_lon,
    origin_lat,
    meters_per_lon,
    scale,
):
    with open(path, encoding="utf-8-sig") as boundary_file:
        document = json.load(boundary_file)
    if document.get("type") == "FeatureCollection":
        features = document.get("features", [])
        if len(features) != 1:
            raise ValueError("A clip boundary must contain exactly one feature.")
        geometry = features[0].get("geometry")
    elif document.get("type") == "Feature":
        geometry = document.get("geometry")
    else:
        geometry = document
    if not geometry or geometry.get("type") != "Polygon":
        raise ValueError("The clip boundary must be a GeoJSON Polygon.")
    rings = geometry.get("coordinates", [])
    if len(rings) != 1:
        raise ValueError("The clip boundary must not contain interior rings.")
    ring = rings[0]
    if len(ring) > 1 and ring[0] == ring[-1]:
        ring = ring[:-1]
    if len(ring) != 4:
        raise ValueError("The clip boundary must be a rectangular four-corner polygon.")

    projected = [
        (
            (float(longitude) - origin_lon) * meters_per_lon * scale,
            (float(latitude) - origin_lat) * METERS_PER_LAT * scale,
        )
        for longitude, latitude in ring
    ]
    min_x = min(point[0] for point in projected)
    max_x = max(point[0] for point in projected)
    min_y = min(point[1] for point in projected)
    max_y = max(point[1] for point in projected)
    corners = {
        (round(min_x, 6), round(min_y, 6)),
        (round(min_x, 6), round(max_y, 6)),
        (round(max_x, 6), round(min_y, 6)),
        (round(max_x, 6), round(max_y, 6)),
    }
    if {
        (round(point[0], 6), round(point[1], 6))
        for point in projected
    } != corners:
        raise ValueError("The clip boundary must be axis-aligned in WGS84.")
    if max_x <= min_x or max_y <= min_y:
        raise ValueError("The clip boundary has invalid dimensions.")

    geographic_bounds = {
        "north": max(float(point[1]) for point in ring),
        "south": min(float(point[1]) for point in ring),
        "west": min(float(point[0]) for point in ring),
        "east": max(float(point[0]) for point in ring),
    }
    return (min_x, max_x, min_y, max_y), geographic_bounds


def clip_polygon_to_bounds(points, bounds):
    min_x, max_x, min_y, max_y = bounds
    polygon = [tuple(float(value) for value in point) for point in points]
    clip_edges = (
        (0, min_x, True),
        (0, max_x, False),
        (1, min_y, True),
        (1, max_y, False),
    )

    for axis, limit, keep_greater in clip_edges:
        if not polygon:
            return []
        clipped = []
        previous = polygon[-1]
        previous_inside = (
            previous[axis] >= limit
            if keep_greater
            else previous[axis] <= limit
        )
        for current in polygon:
            current_inside = (
                current[axis] >= limit
                if keep_greater
                else current[axis] <= limit
            )
            if current_inside != previous_inside:
                delta = current[axis] - previous[axis]
                if abs(delta) > 1e-15:
                    progress = (limit - previous[axis]) / delta
                    intersection = tuple(
                        previous[index]
                        + (current[index] - previous[index]) * progress
                        for index in range(3)
                    )
                    intersection = tuple(
                        limit if index == axis else value
                        for index, value in enumerate(intersection)
                    )
                    clipped.append(intersection)
            if current_inside:
                clipped.append(current)
            previous = current
            previous_inside = current_inside
        polygon = []
        for point in clipped:
            if not polygon or any(
                abs(point[index] - polygon[-1][index]) > 1e-9
                for index in range(3)
            ):
                polygon.append(point)
        if len(polygon) > 1 and all(
            abs(polygon[0][index] - polygon[-1][index]) <= 1e-9
            for index in range(3)
        ):
            polygon.pop()

    return polygon


def clip_terrain_mesh_to_bounds(vertices, faces, bounds):
    min_x, max_x, min_y, max_y = bounds
    clipped_vertices = []
    clipped_faces = []
    vertex_indices = {}

    def add_vertex(point):
        key = tuple(round(value, 6) for value in point)
        index = vertex_indices.get(key)
        if index is None:
            index = len(clipped_vertices)
            vertex_indices[key] = index
            clipped_vertices.append(point)
        return index

    for face in faces:
        triangle = [vertices[index] for index in face]
        if (
            max(point[0] for point in triangle) < min_x
            or min(point[0] for point in triangle) > max_x
            or max(point[1] for point in triangle) < min_y
            or min(point[1] for point in triangle) > max_y
        ):
            continue
        polygon = clip_polygon_to_bounds(triangle, bounds)
        if len(polygon) < 3:
            continue
        first = polygon[0]
        for index in range(1, len(polygon) - 1):
            second = polygon[index]
            third = polygon[index + 1]
            doubled_area = (
                (second[0] - first[0]) * (third[1] - first[1])
                - (second[1] - first[1]) * (third[0] - first[0])
            )
            if abs(doubled_area) <= 1e-10:
                continue
            clipped_faces.append((
                add_vertex(first),
                add_vertex(second),
                add_vertex(third),
            ))
    return clipped_vertices, clipped_faces


def level_building_foundations(
    obj,
    sample_elevation,
    baseline_elevation,
    origin_lon,
    origin_lat,
    meters_per_lon,
    scale,
    vertical_scale,
):
    mesh = obj.data
    polygons = mesh.polygons
    foundation_count = 0
    foundation_vertices = 0
    minimum_sampled_clearance = float("inf")

    parents = list(range(len(mesh.vertices)))

    def find_root(index):
        while parents[index] != index:
            parents[index] = parents[parents[index]]
            index = parents[index]
        return index

    def join_vertices(first, second):
        first_root = find_root(first)
        second_root = find_root(second)
        if first_root != second_root:
            parents[second_root] = first_root

    for polygon in polygons:
        indices = list(polygon.vertices)
        for index in indices[1:]:
            join_vertices(indices[0], index)

    component_vertices = {}
    for index in range(len(mesh.vertices)):
        component_vertices.setdefault(find_root(index), []).append(index)
    component_faces = {}
    for polygon in polygons:
        component_faces.setdefault(
            find_root(polygon.vertices[0]),
            [],
        ).append(polygon)

    for component, indices in component_vertices.items():
        faces_in_component = component_faces.get(component, [])
        if not faces_in_component:
            raise ValueError("Building mesh contains an unreferenced component.")

        base_z = min(mesh.vertices[index].co.z for index in indices)
        bottom_indices = {
            index
            for index in indices
            if abs(mesh.vertices[index].co.z - base_z) <= 1e-5
        }
        top_vertices_by_xy = {}
        for index in indices:
            vertex = mesh.vertices[index]
            if index not in bottom_indices:
                top_vertices_by_xy[
                    (round(vertex.co.x, 5), round(vertex.co.y, 5))
                ] = index

        vertex_pairs = []
        for bottom_index in bottom_indices:
            bottom_vertex = mesh.vertices[bottom_index]
            key = (round(bottom_vertex.co.x, 5), round(bottom_vertex.co.y, 5))
            top_index = top_vertices_by_xy.get(key)
            if top_index is None:
                raise ValueError("Building roof has no matching footprint vertex.")
            height = mesh.vertices[top_index].co.z - bottom_vertex.co.z
            if not math.isfinite(height) or height <= 0.0:
                raise ValueError("Building has an invalid extrusion height.")
            vertex_pairs.append((bottom_index, top_index, height))

        bottom_faces = [
            [
                (mesh.vertices[index].co.x, mesh.vertices[index].co.y)
                for index in polygon.vertices
            ]
            for polygon in faces_in_component
            if all(index in bottom_indices for index in polygon.vertices)
        ]
        if not bottom_faces:
            raise ValueError("Building mesh has no base-cap faces.")
        footprint = [
            (mesh.vertices[index].co.x, mesh.vertices[index].co.y)
            for index in bottom_indices
        ]
        ground_samples = []
        for x, y in footprint:
            lon = origin_lon + x / (meters_per_lon * scale)
            lat = origin_lat + y / (METERS_PER_LAT * scale)
            ground_samples.append(sample_elevation(lon, lat))

        bottom_edges = set()
        for polygon in faces_in_component:
            indices_in_face = list(polygon.vertices)
            if not all(index in bottom_indices for index in indices_in_face):
                continue
            for start_index, end_index in zip(
                indices_in_face,
                indices_in_face[1:] + indices_in_face[:1],
            ):
                bottom_edges.add(tuple(sorted((start_index, end_index))))

        for start_index, end_index in bottom_edges:
            start = mesh.vertices[start_index].co
            end = mesh.vertices[end_index].co
            edge_length = math.hypot(end.x - start.x, end.y - start.y)
            segments = max(1, math.ceil(edge_length / FOUNDATION_SAMPLE_STEP))
            for segment in range(1, segments):
                progress = segment / segments
                x = start.x + (end.x - start.x) * progress
                y = start.y + (end.y - start.y) * progress
                lon = origin_lon + x / (meters_per_lon * scale)
                lat = origin_lat + y / (METERS_PER_LAT * scale)
                ground_samples.append(sample_elevation(lon, lat))

        min_x = min(point[0] for point in footprint)
        max_x = max(point[0] for point in footprint)
        min_y = min(point[1] for point in footprint)
        max_y = max(point[1] for point in footprint)
        sample_columns = max(1, math.ceil((max_x - min_x) / FOUNDATION_SAMPLE_STEP))
        sample_rows = max(1, math.ceil((max_y - min_y) / FOUNDATION_SAMPLE_STEP))
        for row in range(sample_rows):
            y = min_y + (row + 0.5) * (max_y - min_y) / sample_rows
            for column in range(sample_columns):
                x = min_x + (column + 0.5) * (max_x - min_x) / sample_columns
                if any(
                    point_in_polygon(x, y, cap)
                    for cap in bottom_faces
                ):
                    lon = origin_lon + x / (meters_per_lon * scale)
                    lat = origin_lat + y / (METERS_PER_LAT * scale)
                    ground_samples.append(sample_elevation(lon, lat))

        foundation_z = (
            (max(ground_samples) - baseline_elevation) * vertical_scale
            + FOUNDATION_CLEARANCE * vertical_scale
        )
        for bottom_index, top_index, height in vertex_pairs:
            mesh.vertices[bottom_index].co.z = foundation_z
            mesh.vertices[top_index].co.z = foundation_z + height
        minimum_sampled_clearance = min(
            minimum_sampled_clearance,
            foundation_z
            - (max(ground_samples) - baseline_elevation) * vertical_scale,
        )
        foundation_vertices += len(vertex_pairs)
        foundation_count += 1

    if foundation_count == 0:
        raise ValueError("Building mesh contains no extruded footprints.")
    mesh.update()
    obj["terrain_foundation_mode"] = "levelled to sampled footprint maximum"
    obj["terrain_foundation_clearance_m"] = FOUNDATION_CLEARANCE * vertical_scale
    return foundation_count, foundation_vertices, minimum_sampled_clearance


def level_fortification_foundations(
    obj,
    sample_elevation,
    baseline_elevation,
    origin_lon,
    origin_lat,
    meters_per_lon,
    scale,
    vertical_scale,
):
    base_z = float(obj.get("fortification_base_z", float("nan")))
    if not math.isfinite(base_z):
        raise ValueError("Fortification mesh has no valid base-height metadata.")

    mesh = obj.data
    for vertex in mesh.vertices:
        longitude = origin_lon + vertex.co.x / (meters_per_lon * scale)
        latitude = origin_lat + vertex.co.y / (METERS_PER_LAT * scale)
        terrain_z = (
            sample_elevation(longitude, latitude) - baseline_elevation
        ) * vertical_scale
        vertex.co.z = (
            terrain_z
            + FOUNDATION_CLEARANCE * vertical_scale
            + vertex.co.z
            - base_z
        )

    mesh.update()
    obj["terrain_foundation_mode"] = "terrain-following wall base"
    clearance = FOUNDATION_CLEARANCE * vertical_scale
    obj["terrain_foundation_clearance_m"] = clearance
    return len(mesh.vertices), clearance


def densify_conforming_ribbon_mesh(obj, max_segment_length):
    old_mesh = obj.data
    old_mesh.calc_loop_triangles()

    vertices = []
    coordinate_indices = {}
    vertex_remap = [None] * len(old_mesh.vertices)
    for source_vertex in old_mesh.vertices:
        point = tuple(float(value) for value in source_vertex.co)
        vertex_index = coordinate_indices.get(point)
        if vertex_index is None:
            vertex_index = len(vertices)
            vertices.append(point)
            coordinate_indices[point] = vertex_index
        vertex_remap[source_vertex.index] = vertex_index

    faces = []
    material_indices = []
    degenerate_source_triangles = 0
    for triangle in old_mesh.loop_triangles:
        face = tuple(vertex_remap[index] for index in triangle.vertices)
        if len(set(face)) != 3:
            degenerate_source_triangles += 1
            continue
        first, second, third = (vertices[index] for index in face)
        twice_area = abs(
            (second[0] - first[0]) * (third[1] - first[1])
            - (second[1] - first[1]) * (third[0] - first[0])
        )
        if twice_area <= 2e-10:
            degenerate_source_triangles += 1
            continue
        faces.append(face)
        material_indices.append(
            old_mesh.polygons[triangle.polygon_index].material_index
        )
    if not faces:
        raise ValueError(f"{obj.name} has no ribbon faces to densify.")
    if degenerate_source_triangles:
        print(
            "ROAD_DENSIFY_SKIPPED_DEGENERATE",
            obj.name,
            degenerate_source_triangles,
        )

    iteration = 0
    while True:
        split_edges = set()
        maximum_edge_length = 0.0
        for face in faces:
            for start_index, end_index in (
                (face[0], face[1]),
                (face[1], face[2]),
                (face[2], face[0]),
            ):
                start = vertices[start_index]
                end = vertices[end_index]
                edge_length = math.hypot(
                    start[0] - end[0],
                    start[1] - end[1],
                )
                maximum_edge_length = max(maximum_edge_length, edge_length)
                if edge_length > max_segment_length:
                    split_edges.add(
                        (min(start_index, end_index), max(start_index, end_index))
                    )

        if not split_edges:
            break
        if iteration >= 32:
            raise RuntimeError(
                f"{obj.name} road densification exceeded 32 refinement passes."
            )

        midpoint_indices = {}
        for start_index, end_index in split_edges:
            start = vertices[start_index]
            end = vertices[end_index]
            midpoint_indices[(start_index, end_index)] = len(vertices)
            vertices.append(tuple(
                (start[axis] + end[axis]) * 0.5
                for axis in range(3)
            ))

        refined_faces = []
        refined_material_indices = []
        for face, material_index in zip(faces, material_indices):
            first, second, third = face
            edge_keys = (
                (min(first, second), max(first, second)),
                (min(second, third), max(second, third)),
                (min(third, first), max(third, first)),
            )
            midpoints = tuple(
                midpoint_indices.get(edge_key)
                for edge_key in edge_keys
            )
            split_count = sum(index is not None for index in midpoints)

            if split_count == 0:
                refined_faces.append(face)
                refined_material_indices.append(material_index)
            elif split_count == 1:
                edge_index = next(
                    index
                    for index, midpoint in enumerate(midpoints)
                    if midpoint is not None
                )
                rotated = (
                    (first, second, third),
                    (second, third, first),
                    (third, first, second),
                )[edge_index]
                start, end, opposite = rotated
                midpoint = midpoints[edge_index]
                refined_faces.extend((
                    (start, midpoint, opposite),
                    (midpoint, end, opposite),
                ))
                refined_material_indices.extend((material_index, material_index))
            elif split_count == 2:
                for shared_index in range(3):
                    next_midpoint = midpoints[shared_index]
                    previous_midpoint = midpoints[(shared_index + 2) % 3]
                    if (
                        next_midpoint is None
                        or previous_midpoint is None
                    ):
                        continue
                    shared = face[shared_index]
                    next_vertex = face[(shared_index + 1) % 3]
                    previous_vertex = face[(shared_index + 2) % 3]
                    refined_faces.extend((
                        (shared, next_midpoint, previous_midpoint),
                        (next_midpoint, next_vertex, previous_vertex),
                        (next_midpoint, previous_vertex, previous_midpoint),
                    ))
                    refined_material_indices.extend((
                        material_index,
                        material_index,
                        material_index,
                    ))
                    break
                else:
                    raise RuntimeError(
                        f"{obj.name} has an invalid two-edge subdivision."
                    )
            else:
                first_midpoint, second_midpoint, third_midpoint = midpoints
                refined_faces.extend((
                    (first, first_midpoint, third_midpoint),
                    (first_midpoint, second, second_midpoint),
                    (third_midpoint, second_midpoint, third),
                    (first_midpoint, second_midpoint, third_midpoint),
                ))
                refined_material_indices.extend((
                    material_index,
                    material_index,
                    material_index,
                    material_index,
                ))

        faces = refined_faces
        material_indices = refined_material_indices
        iteration += 1

    new_mesh = bpy.data.meshes.new(obj.name + "_terrain_draped_mesh")
    new_mesh.from_pydata(vertices, [], faces)
    for material in old_mesh.materials:
        new_mesh.materials.append(material)
    new_mesh.update()
    for polygon, material_index in zip(new_mesh.polygons, material_indices):
        polygon.material_index = material_index
    obj.data = new_mesh
    if old_mesh.users == 0:
        bpy.data.meshes.remove(old_mesh)
    obj["terrain_max_segment_length_m"] = maximum_edge_length
    obj["terrain_dropped_degenerate_source_triangles"] = (
        degenerate_source_triangles
    )
    return len(vertices), len(faces), maximum_edge_length


def densify_quad_ribbon_mesh(
    obj,
    max_segment_length,
    include_bridge_profile=False,
):
    if not math.isfinite(max_segment_length) or max_segment_length <= 0.0:
        raise ValueError("Ribbon max segment length must be a positive finite number.")

    old_mesh = obj.data
    path_attribute = old_mesh.attributes.get("bridge_path_id")
    progress_attribute = old_mesh.attributes.get("bridge_progress")
    if include_bridge_profile and (
        path_attribute is None or progress_attribute is None
    ):
        raise ValueError(f"{obj.name} is missing bridge path metadata.")

    vertices = []
    faces = []
    material_indices = []
    bridge_path_ids = []
    bridge_path_progress = []
    path_sections = {}
    maximum_segment_length = 0.0

    def interpolate_quad(points, u, v):
        weights = (
            (1.0 - u) * (1.0 - v),
            u * (1.0 - v),
            u * v,
            (1.0 - u) * v,
        )
        return tuple(
            sum(points[index][axis] * weights[index] for index in range(4))
            for axis in range(3)
        )

    for polygon in old_mesh.polygons:
        if polygon.loop_total != 4:
            raise ValueError(
                f"{obj.name} contains a non-quad face in quad road mode."
            )
        source_indices = list(polygon.vertices)
        points = [
            tuple(old_mesh.vertices[index].co)
            for index in source_indices
        ]
        longest_edge = max(
            math.hypot(
                points[first][0] - points[second][0],
                points[first][1] - points[second][1],
            )
            for first, second in ((0, 1), (1, 2), (2, 3), (3, 0))
        )
        if longest_edge <= 1e-9:
            raise ValueError(f"{obj.name} contains a zero-area quad.")
        division_count = max(
            1,
            math.ceil(longest_edge / max_segment_length),
        )

        while True:
            maximum_cell_edge = 0.0
            for row in range(division_count):
                v0 = row / division_count
                v1 = (row + 1) / division_count
                for column in range(division_count):
                    u0 = column / division_count
                    u1 = (column + 1) / division_count
                    cell = (
                        interpolate_quad(points, u0, v0),
                        interpolate_quad(points, u1, v0),
                        interpolate_quad(points, u1, v1),
                        interpolate_quad(points, u0, v1),
                    )
                    for first in range(4):
                        for second in range(first + 1, 4):
                            maximum_cell_edge = max(
                                maximum_cell_edge,
                                math.hypot(
                                    cell[first][0] - cell[second][0],
                                    cell[first][1] - cell[second][1],
                                ),
                            )
            if maximum_cell_edge <= max_segment_length + 1e-7:
                break
            division_count += 1
            if division_count > 256:
                raise RuntimeError(
                    f"{obj.name} quad subdivision exceeded 256 divisions."
                )

        source_path_ids = None
        source_progress = None
        if include_bridge_profile:
            source_path_ids = [
                path_attribute.data[index].value
                for index in source_indices
            ]
            if len(set(source_path_ids)) != 1:
                raise ValueError(f"{obj.name} contains a quad spanning bridge paths.")
            source_progress = [
                progress_attribute.data[index].value
                for index in source_indices
            ]
            path_id = source_path_ids[0]

        grid_indices = []
        for row in range(division_count + 1):
            v = row / division_count
            grid_row = []
            for column in range(division_count + 1):
                u = column / division_count
                point = interpolate_quad(points, u, v)
                grid_row.append(len(vertices))
                vertices.append(point)
                if include_bridge_profile:
                    weights = (
                        (1.0 - u) * (1.0 - v),
                        u * (1.0 - v),
                        u * v,
                        (1.0 - u) * v,
                    )
                    progress = sum(
                        source_progress[index] * weights[index]
                        for index in range(4)
                    )
                    bridge_path_ids.append(path_id)
                    bridge_path_progress.append(progress)
                    path_sections.setdefault(path_id, {}).setdefault(
                        round(progress, 8),
                        [],
                    ).append((point[0], point[1]))
            grid_indices.append(grid_row)

        for row in range(division_count):
            for column in range(division_count):
                faces.append((
                    grid_indices[row][column],
                    grid_indices[row][column + 1],
                    grid_indices[row + 1][column + 1],
                    grid_indices[row + 1][column],
                ))
                material_indices.append(polygon.material_index)
        maximum_segment_length = max(
            maximum_segment_length,
            maximum_cell_edge,
        )

    if not faces:
        raise ValueError(f"{obj.name} has no quad ribbon faces to densify.")

    bridge_path_lengths = {}
    if include_bridge_profile:
        for path_id, sections in path_sections.items():
            centers = [
                (
                    progress,
                    sum(point[0] for point in section) / len(section),
                    sum(point[1] for point in section) / len(section),
                )
                for progress, section in sections.items()
            ]
            centers.sort()
            path_length = sum(
                math.hypot(end[1] - start[1], end[2] - start[2])
                for start, end in zip(centers, centers[1:])
            )
            if path_length <= 1e-6:
                raise ValueError(f"{obj.name} contains an empty bridge path.")
            bridge_path_lengths[path_id] = path_length

    new_mesh = bpy.data.meshes.new(obj.name + "_terrain_quad_mesh")
    new_mesh.from_pydata(vertices, [], faces)
    for material in old_mesh.materials:
        new_mesh.materials.append(material)
    new_mesh.update()
    for polygon, material_index in zip(new_mesh.polygons, material_indices):
        polygon.material_index = material_index
    if include_bridge_profile:
        new_path_attribute = new_mesh.attributes.new(
            name="bridge_path_id",
            type="INT",
            domain="POINT",
        )
        new_progress_attribute = new_mesh.attributes.new(
            name="bridge_progress",
            type="FLOAT",
            domain="POINT",
        )
        for index, (path_id, progress) in enumerate(zip(
            bridge_path_ids,
            bridge_path_progress,
        )):
            new_path_attribute.data[index].value = path_id
            new_progress_attribute.data[index].value = progress
    obj.data = new_mesh
    if old_mesh.users == 0:
        bpy.data.meshes.remove(old_mesh)
    obj["terrain_max_segment_length_m"] = maximum_segment_length
    obj["terrain_face_topology"] = "quads"
    result = (len(vertices), len(faces), maximum_segment_length)
    if include_bridge_profile:
        return result + ({
            "path_ids": bridge_path_ids,
            "progress": bridge_path_progress,
            "path_lengths": bridge_path_lengths,
        },)
    return result


def densify_ribbon_mesh(
    obj,
    include_bridge_profile=False,
    max_segment_length=RIBBON_MAX_SEGMENT_LENGTH,
    conform_edges=False,
    quad_faces=False,
):
    if not math.isfinite(max_segment_length) or max_segment_length <= 0.0:
        raise ValueError("Ribbon max segment length must be a positive finite number.")
    if quad_faces:
        if conform_edges:
            raise ValueError(
                "Quad road subdivision does not use triangle edge conformity."
            )
        return densify_quad_ribbon_mesh(
            obj,
            max_segment_length,
            include_bridge_profile,
        )
    if conform_edges:
        if include_bridge_profile:
            raise ValueError(
                "Conforming ribbon densification does not support bridge profiles."
            )
        return densify_conforming_ribbon_mesh(obj, max_segment_length)
    old_mesh = obj.data
    old_mesh.calc_loop_triangles()
    vertices = []
    faces = []
    material_indices = []
    maximum_segment_length = 0.0
    bridge_path_progress = []
    bridge_path_ids = []
    bridge_path_lengths = {}
    path_attribute = old_mesh.attributes.get("bridge_path_id")
    progress_attribute = old_mesh.attributes.get("bridge_progress")
    if include_bridge_profile:
        if path_attribute is None or progress_attribute is None:
            raise ValueError(f"{obj.name} is missing bridge path metadata.")

    path_sections = {}
    for triangle in old_mesh.loop_triangles:
        source_indices = list(triangle.vertices)
        points = [
            tuple(old_mesh.vertices[index].co)
            for index in source_indices
        ]
        longest_edge = max(
            math.hypot(
                points[first][0] - points[second][0],
                points[first][1] - points[second][1],
            )
            for first, second in ((0, 1), (1, 2), (2, 0))
        )
        segment_count = max(
            1,
            math.ceil(longest_edge / max_segment_length),
        )
        grid_indices = {}

        if include_bridge_profile:
            triangle_path_ids = [
                path_attribute.data[index].value
                for index in source_indices
            ]
            if len(set(triangle_path_ids)) != 1:
                raise ValueError(f"{obj.name} contains a triangle spanning bridge paths.")
            path_id = triangle_path_ids[0]
            source_progress = [
                progress_attribute.data[index].value
                for index in source_indices
            ]

        for first_step in range(segment_count + 1):
            for second_step in range(segment_count - first_step + 1):
                first_weight = first_step / segment_count
                second_weight = second_step / segment_count
                weights = (
                    1.0 - first_weight - second_weight,
                    first_weight,
                    second_weight,
                )
                point = tuple(
                    sum(points[index][axis] * weights[index] for index in range(3))
                    for axis in range(3)
                )
                vertex_index = len(vertices)
                vertices.append(point)
                grid_indices[(first_step, second_step)] = vertex_index
                if include_bridge_profile:
                    progress = sum(
                        source_progress[index] * weights[index]
                        for index in range(3)
                    )
                    bridge_path_ids.append(path_id)
                    bridge_path_progress.append(progress)
                    path_sections.setdefault(path_id, {}).setdefault(
                        round(progress, 8),
                        [],
                    ).append((point[0], point[1]))

        material_index = old_mesh.polygons[triangle.polygon_index].material_index
        for first_step in range(segment_count):
            for second_step in range(segment_count - first_step):
                faces.append((
                    grid_indices[(first_step, second_step)],
                    grid_indices[(first_step + 1, second_step)],
                    grid_indices[(first_step, second_step + 1)],
                ))
                material_indices.append(material_index)
                if first_step + second_step < segment_count - 1:
                    faces.append((
                        grid_indices[(first_step + 1, second_step)],
                        grid_indices[(first_step + 1, second_step + 1)],
                        grid_indices[(first_step, second_step + 1)],
                    ))
                    material_indices.append(material_index)
        maximum_segment_length = max(
            maximum_segment_length,
            longest_edge / segment_count,
        )

    if not faces:
        raise ValueError(f"{obj.name} has no ribbon faces to densify.")
    if include_bridge_profile:
        for path_id, sections in path_sections.items():
            centers = [
                (
                    progress,
                    sum(point[0] for point in section) / len(section),
                    sum(point[1] for point in section) / len(section),
                )
                for progress, section in sections.items()
            ]
            centers.sort()
            path_length = sum(
                math.hypot(end[1] - start[1], end[2] - start[2])
                for start, end in zip(centers, centers[1:])
            )
            if path_length <= 1e-6:
                raise ValueError(f"{obj.name} contains an empty bridge path.")
            bridge_path_lengths[path_id] = path_length

    new_mesh = bpy.data.meshes.new(obj.name + "_terrain_draped_mesh")
    new_mesh.from_pydata(vertices, [], faces)
    for material in old_mesh.materials:
        new_mesh.materials.append(material)
    new_mesh.update()
    for polygon, material_index in zip(new_mesh.polygons, material_indices):
        polygon.material_index = material_index
    if include_bridge_profile:
        new_path_attribute = new_mesh.attributes.new(
            name="bridge_path_id",
            type="INT",
            domain="POINT",
        )
        new_progress_attribute = new_mesh.attributes.new(
            name="bridge_progress",
            type="FLOAT",
            domain="POINT",
        )
        for index, (path_id, progress) in enumerate(zip(
            bridge_path_ids,
            bridge_path_progress,
        )):
            new_path_attribute.data[index].value = path_id
            new_progress_attribute.data[index].value = progress
    obj.data = new_mesh
    if old_mesh.users == 0:
        bpy.data.meshes.remove(old_mesh)
    obj["terrain_max_segment_length_m"] = max_segment_length
    result = (len(vertices), len(faces), maximum_segment_length)
    if include_bridge_profile:
        return result + ({
            "path_ids": bridge_path_ids,
            "progress": bridge_path_progress,
            "path_lengths": bridge_path_lengths,
        },)
    return result


def minimum_ribbon_ground_clearance(obj, terrain_tree):
    return minimum_triangle_ground_clearance(obj, terrain_tree)


def densify_water_area_mesh(
    obj,
    sample_elevation,
    baseline_elevation,
    origin_lon,
    origin_lat,
    meters_per_lon,
    scale,
    vertical_scale,
):
    old_mesh = obj.data
    old_mesh.calc_loop_triangles()
    vertices = []
    faces = []
    material_indices = []
    vertex_indices = {}
    maximum_segment_length = 0.0
    parents = list(range(len(old_mesh.vertices)))

    def find_root(index):
        while parents[index] != index:
            parents[index] = parents[parents[index]]
            index = parents[index]
        return index

    def join_vertices(first, second):
        first_root = find_root(first)
        second_root = find_root(second)
        if first_root != second_root:
            parents[second_root] = first_root

    for polygon in old_mesh.polygons:
        indices = list(polygon.vertices)
        for index in indices[1:]:
            join_vertices(indices[0], index)

    face_components = {
        polygon.index: find_root(polygon.vertices[0])
        for polygon in old_mesh.polygons
    }
    vertex_xy = []
    vertex_components = []
    vertex_elevations = []
    component_elevations = {}

    for triangle in old_mesh.loop_triangles:
        component = face_components[triangle.polygon_index]
        points = [old_mesh.vertices[index].co for index in triangle.vertices]
        longest_edge = max(
            math.hypot(points[i].x - points[j].x, points[i].y - points[j].y)
            for i, j in ((0, 1), (1, 2), (2, 0))
        )
        segment_count = max(
            1,
            math.ceil(longest_edge / WATER_AREA_MAX_SEGMENT_LENGTH),
        )
        maximum_segment_length = max(
            maximum_segment_length,
            longest_edge / segment_count,
        )
        grid_indices = {}

        for first_step in range(segment_count + 1):
            for second_step in range(segment_count - first_step + 1):
                first_weight = first_step / segment_count
                second_weight = second_step / segment_count
                x = (
                    points[0].x
                    + (points[1].x - points[0].x) * first_weight
                    + (points[2].x - points[0].x) * second_weight
                )
                y = (
                    points[0].y
                    + (points[1].y - points[0].y) * first_weight
                    + (points[2].y - points[0].y) * second_weight
                )
                key = (component, round(x, 6), round(y, 6))
                vertex_index = vertex_indices.get(key)
                if vertex_index is None:
                    longitude = origin_lon + x / (meters_per_lon * scale)
                    latitude = origin_lat + y / (METERS_PER_LAT * scale)
                    elevation = sample_elevation(longitude, latitude)
                    vertex_index = len(vertices)
                    vertex_xy.append((x, y))
                    vertex_components.append(component)
                    vertex_elevations.append(elevation)
                    component_elevations.setdefault(component, []).append(elevation)
                    vertices.append((x, y, 0.0))
                    vertex_indices[key] = vertex_index
                grid_indices[(first_step, second_step)] = vertex_index

        material_index = old_mesh.polygons[triangle.polygon_index].material_index
        for first_step in range(segment_count):
            for second_step in range(segment_count - first_step):
                faces.append((
                    grid_indices[(first_step, second_step)],
                    grid_indices[(first_step + 1, second_step)],
                    grid_indices[(first_step, second_step + 1)],
                ))
                material_indices.append(material_index)
                if first_step + second_step < segment_count - 1:
                    faces.append((
                        grid_indices[(first_step + 1, second_step)],
                        grid_indices[(first_step + 1, second_step + 1)],
                        grid_indices[(first_step, second_step + 1)],
                    ))
                    material_indices.append(material_index)

    component_medians = {
        component: statistics.median(elevations)
        for component, elevations in component_elevations.items()
    }
    water_levels = {
        component: median + WATER_AREA_LEVEL_OFFSET
        for component, median in component_medians.items()
    }
    if not water_levels:
        raise ValueError(f"{obj.name} contains no water-area surfaces.")
    component_surface_elevations = {
        component: []
        for component in component_elevations
    }
    leveled_vertices = []
    for (x, y), component, terrain_elevation in zip(
        vertex_xy,
        vertex_components,
        vertex_elevations,
    ):
        surface_elevation = max(
            water_levels[component],
            terrain_elevation + WATER_AREA_TERRAIN_CLEARANCE,
        )
        component_surface_elevations[component].append(surface_elevation)
        leveled_vertices.append((
            x,
            y,
            (surface_elevation - baseline_elevation) * vertical_scale,
        ))
    vertices = leveled_vertices

    new_mesh = bpy.data.meshes.new(obj.name + "_leveled_mesh")
    new_mesh.from_pydata(vertices, [], faces)
    for material in old_mesh.materials:
        new_mesh.materials.append(material)
    new_mesh.update()
    for polygon, material_index in zip(new_mesh.polygons, material_indices):
        polygon.material_index = material_index
    obj.data = new_mesh
    if old_mesh.users == 0:
        bpy.data.meshes.remove(old_mesh)
    obj["terrain_max_segment_length_m"] = WATER_AREA_MAX_SEGMENT_LENGTH
    obj["water_area_height_mode"] = (
        "local terrain-clamped surface at per-component median DSM level"
    )
    obj["water_area_level_statistic"] = "median"
    obj["water_area_level_count"] = len(water_levels)
    obj["water_area_level_elevation_min_m"] = min(water_levels.values())
    obj["water_area_level_elevation_max_m"] = max(water_levels.values())
    obj["water_area_max_level_rise_above_median_m"] = max(
        max(surfaces) - component_medians[component]
        for component, surfaces in component_surface_elevations.items()
    )
    obj["water_area_max_local_terrain_lift_m"] = max(
        max(
            surface_elevation - water_levels[component]
            for surface_elevation in surfaces
        )
        for component, surfaces in component_surface_elevations.items()
    )
    obj["water_area_level_offset_m"] = (
        WATER_AREA_LEVEL_OFFSET * vertical_scale
    )
    obj["water_area_surface_clearance_m"] = (
        WATER_AREA_TERRAIN_CLEARANCE * vertical_scale
    )
    return len(vertices), len(faces), maximum_segment_length


def minimum_triangle_ground_clearance(obj, terrain_tree):
    mesh = obj.data
    mesh.calc_loop_triangles()
    minimum_clearance = float("inf")
    for triangle in mesh.loop_triangles:
        vertices = [mesh.vertices[index].co for index in triangle.vertices]
        x = sum(vertex.x for vertex in vertices) / 3.0
        y = sum(vertex.y for vertex in vertices) / 3.0
        z = sum(vertex.z for vertex in vertices) / 3.0
        hit = terrain_tree.ray_cast((x, y, 500.0), (0.0, 0.0, -1.0), 1000.0)[0]
        if hit is None:
            raise ValueError(f"Terrain does not cover {obj.name} triangle.")
        minimum_clearance = min(minimum_clearance, z - hit.z)
    return minimum_clearance


def mesh_face_topology(obj):
    return {
        "triangles": sum(polygon.loop_total == 3 for polygon in obj.data.polygons),
        "quads": sum(polygon.loop_total == 4 for polygon in obj.data.polygons),
        "other": sum(
            polygon.loop_total not in (3, 4)
            for polygon in obj.data.polygons
        ),
    }


def main():
    args = parse_arguments()
    if (
        not math.isfinite(args.ribbon_max_segment_length)
        or args.ribbon_max_segment_length <= 0.0
    ):
        raise ValueError("--ribbon-max-segment-length must be positive and finite.")
    if (
        not math.isfinite(args.road_surface_clearance)
        or args.road_surface_clearance <= 0.0
    ):
        raise ValueError("--road-surface-clearance must be positive and finite.")
    with open(args.input_manifest, encoding="utf-8-sig") as manifest_file:
        source_manifest = json.load(manifest_file)
    if args.conform_road_edges and not source_manifest.get(
        "road_surface_union",
        {},
    ).get("enabled", False):
        raise ValueError(
            "--conform-road-edges requires a source manifest with "
            "road_surface_union.enabled."
        )
    with open(args.grid_metadata, encoding="utf-8-sig") as metadata_file:
        metadata = json.load(metadata_file)

    scale = float(source_manifest["transform"]["distance_scale"])
    if not math.isfinite(scale) or scale <= 0:
        raise ValueError("The source manifest has an invalid horizontal scale.")
    vertical_scale = float(source_manifest["transform"]["vertical_scale"])
    if not math.isfinite(vertical_scale) or vertical_scale <= 0:
        raise ValueError("The source manifest has an invalid vertical scale.")
    origin = source_manifest["world_origin"]["wgs84"]
    origin_lon = float(origin["longitude"])
    origin_lat = float(origin["latitude"])
    gta_origin = source_manifest["world_origin"]["gta_world"]
    gta_origin_x = float(gta_origin["x"])
    gta_origin_y = float(gta_origin["y"])
    gta_origin_z = float(gta_origin["z"])
    meters_per_lon = METERS_PER_LAT * math.cos(math.radians(origin_lat))

    values, width, height = read_grid(args.grid_file, metadata)
    source_grid_min = min(values)
    source_grid_max = max(values)
    values = smooth_elevation_grid(
        values,
        width,
        height,
        args.terrain_smoothing_strength,
    )
    first_column = int(metadata["first_column"])
    first_row = int(metadata["first_row"])
    tile_left = float(metadata["tile_left_pixel_center_longitude"])
    tile_top = float(metadata["tile_top_pixel_center_latitude"])
    step_lon = float(metadata["pixel_step_longitude"])
    step_lat = float(metadata["pixel_step_latitude"])
    boundary = metadata["boundary_wgs84"]
    clip_bounds = None
    clip_coverage = None
    if args.clip_boundary_geojson:
        clip_bounds, clip_coverage = read_rectangular_clip_bounds(
            os.path.abspath(args.clip_boundary_geojson),
            origin_lon,
            origin_lat,
            meters_per_lon,
            scale,
        )
    if args.terrain_only and clip_bounds is None:
        raise ValueError(
            "--terrain-only requires --clip-boundary-geojson to define the collision bounds."
        )

    first_lon = tile_left + first_column * step_lon
    first_lat = tile_top - first_row * step_lat

    def sample_elevation(lon, lat):
        column = (lon - first_lon) / step_lon
        row = (first_lat - lat) / step_lat
        if column < -0.5 or row < -0.5 or column > width - 0.5 or row > height - 0.5:
            raise ValueError(
                f"Feature vertex falls outside the DEM grid: lon={lon}, lat={lat}."
            )
        column = min(max(column, 0.0), width - 1.0)
        row = min(max(row, 0.0), height - 1.0)
        return sample_grid_triangular(values, width, height, column, row)

    baseline_elevation = sample_elevation(origin_lon, origin_lat)
    grid_min = min(values)
    grid_max = max(values)

    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.input_blend))

    ground = bpy.data.objects.get("pilot_ground")
    if ground is None:
        raise ValueError("The source Blender scene has no pilot_ground mesh.")
    bpy.data.objects.remove(ground, do_unlink=True)

    terrain_width = (width - 1) * TERRAIN_MESH_SUBDIVISIONS + 1
    terrain_height = (height - 1) * TERRAIN_MESH_SUBDIVISIONS + 1
    terrain_vertices = []
    for row in range(terrain_height):
        latitude = first_lat - row * step_lat / TERRAIN_MESH_SUBDIVISIONS
        y = (latitude - origin_lat) * METERS_PER_LAT * scale
        for column in range(terrain_width):
            longitude = first_lon + column * step_lon / TERRAIN_MESH_SUBDIVISIONS
            x = (longitude - origin_lon) * meters_per_lon * scale
            elevation = sample_elevation(longitude, latitude)
            terrain_vertices.append((
                x,
                y,
                (elevation - baseline_elevation) * vertical_scale,
            ))

    terrain_faces = []
    for row in range(terrain_height - 1):
        for column in range(terrain_width - 1):
            top_left = row * terrain_width + column
            bottom_left = (row + 1) * terrain_width + column
            bottom_right = bottom_left + 1
            top_right = top_left + 1
            terrain_faces.append((top_left, bottom_left, bottom_right))
            terrain_faces.append((top_left, bottom_right, top_right))

    if clip_bounds is not None:
        terrain_vertices, terrain_faces = clip_terrain_mesh_to_bounds(
            terrain_vertices,
            terrain_faces,
            clip_bounds,
        )
        if not terrain_faces:
            raise ValueError("The clip boundary does not overlap the DEM terrain.")

    terrain_mesh = bpy.data.meshes.new("tula_terrain_preview_mesh")
    terrain_mesh.from_pydata(terrain_vertices, [], terrain_faces)
    terrain_mesh.update()
    for polygon in terrain_mesh.polygons:
        polygon.use_smooth = True
    terrain = bpy.data.objects.new("tula_terrain_preview", terrain_mesh)
    bpy.context.collection.objects.link(terrain)
    dem_product = metadata.get("dem_product", "Copernicus DEM GLO-90")
    resolution_m = int(metadata.get("source_resolution_m", 90))
    dem_url = metadata.get("source_url", DEM_TILE_URL)
    source_tile = metadata.get("source_tile", os.path.basename(DEM_TILE_URL))
    terrain["elevation_source"] = dem_product
    terrain["elevation_type"] = "Digital Surface Model"
    terrain["resolution_m"] = resolution_m
    terrain["baseline_elevation_m"] = baseline_elevation
    terrain["vertical_scale"] = vertical_scale
    terrain["smoothing_strength"] = args.terrain_smoothing_strength
    terrain["mesh_subdivisions_per_grid_cell"] = TERRAIN_MESH_SUBDIVISIONS
    if args.clip_boundary_geojson:
        terrain["clip_boundary_geojson"] = os.path.abspath(
            args.clip_boundary_geojson
        )
    terrain.color = (0.25, 0.34, 0.2, 1.0)
    material = bpy.data.materials.new("Tula terrain preview")
    material.diffuse_color = terrain.color
    terrain.data.materials.append(material)

    if args.terrain_only:
        for obj in list(bpy.context.scene.objects):
            if obj != terrain:
                bpy.data.objects.remove(obj, do_unlink=True)

        terrain_bounds = {
            "min_x": min(vertex[0] for vertex in terrain_vertices),
            "max_x": max(vertex[0] for vertex in terrain_vertices),
            "min_y": min(vertex[1] for vertex in terrain_vertices),
            "max_y": max(vertex[1] for vertex in terrain_vertices),
            "min_z": min(vertex[2] for vertex in terrain_vertices),
            "max_z": max(vertex[2] for vertex in terrain_vertices),
        }
        gta_terrain_bounds = {
            "min_x": terrain_bounds["min_x"] + gta_origin_x,
            "max_x": terrain_bounds["max_x"] + gta_origin_x,
            "min_y": terrain_bounds["min_y"] + gta_origin_y,
            "max_y": terrain_bounds["max_y"] + gta_origin_y,
            "min_z": terrain_bounds["min_z"] + gta_origin_z,
            "max_z": terrain_bounds["max_z"] + gta_origin_z,
        }
        approximate_gta_limits = {
            "min_x": -4000.0,
            "max_x": 4000.0,
            "min_y": -4000.0,
            "max_y": 8000.0,
        }
        within_approximate_gta_limits = (
            gta_terrain_bounds["min_x"] >= approximate_gta_limits["min_x"]
            and gta_terrain_bounds["max_x"] <= approximate_gta_limits["max_x"]
            and gta_terrain_bounds["min_y"] >= approximate_gta_limits["min_y"]
            and gta_terrain_bounds["max_y"] <= approximate_gta_limits["max_y"]
        )
        project_root = os.path.dirname(SCRIPT_DIR)
        output_blend = os.path.abspath(args.output_prefix + ".blend")
        output_manifest = os.path.abspath(args.output_prefix + "_manifest.json")
        dem_relative = os.path.relpath(
            os.path.join(SCRIPT_DIR, "source", source_tile),
            project_root,
        ).replace(os.sep, "/")
        grid_relative = os.path.relpath(args.grid_file, project_root).replace(os.sep, "/")
        clip_boundary_relative = (
            os.path.relpath(
                os.path.abspath(args.clip_boundary_geojson),
                project_root,
            ).replace(os.sep, "/")
            if args.clip_boundary_geojson
            else None
        )
        preview_manifest = {
            "name": "Tula isolated DEM terrain preview",
            "status": "terrain-preview-not-game-ready",
            "source": {
                "dem": dem_relative,
                "dem_url": dem_url,
                "dem_product": dem_product,
                "dem_type": "Digital Surface Model (DSM)",
                "resolution_m": resolution_m,
                "source_tile_md5": metadata.get("source_md5"),
                "cropped_grid": grid_relative,
                "attribution": "Contains modified Copernicus DEM data (2021).",
                "license": "Copernicus DEM licence; review terms before redistribution.",
                "clip_boundary_geojson": clip_boundary_relative,
                "base_city_manifest": os.path.relpath(
                    args.input_manifest,
                    project_root,
                ).replace(os.sep, "/"),
            },
            "world_origin": {
                "wgs84": {"longitude": origin_lon, "latitude": origin_lat},
                "gta_world": {
                    "x": gta_origin_x,
                    "y": gta_origin_y,
                    "z": gta_origin_z,
                    "spawn_changed": False,
                },
                "baseline_elevation_m": baseline_elevation,
            },
            "transform": {
                "horizontal_scale": scale,
                "vertical_scale": vertical_scale,
                "height_mode": (
                    "DEM elevation relative to the WGS84 origin sample, "
                    "multiplied by vertical_scale"
                ),
                "units": "metres",
                "axis": {"east": "+X", "north": "+Y", "up": "+Z"},
            },
            "coverage_wgs84": clip_coverage or boundary,
            "grid": {
                "width": width,
                "height": height,
                "sample_count": len(values),
                "pixel_step_degrees": {
                    "longitude": step_lon,
                    "latitude": step_lat,
                },
                "elevation_range_m": [grid_min, grid_max],
                "source_elevation_range_m": [source_grid_min, source_grid_max],
                "relative_relief_source_m": [
                    grid_min - baseline_elevation,
                    grid_max - baseline_elevation,
                ],
                "relative_relief_m": [
                    (grid_min - baseline_elevation) * vertical_scale,
                    (grid_max - baseline_elevation) * vertical_scale,
                ],
            },
            "terrain_smoothing": {
                "method": "one-pass 3x3 weighted low-pass blend with collision-matched triangular interpolation",
                "strength": args.terrain_smoothing_strength,
                "mesh_subdivisions_per_grid_cell": TERRAIN_MESH_SUBDIVISIONS,
                "visual_shading": "smooth",
            },
            "terrain_mesh": {
                "vertices": len(terrain_vertices),
                "faces": len(terrain_faces),
                "local_bounds_m": terrain_bounds,
                "clip_bounds_local": (
                    {
                        "min_x": clip_bounds[0],
                        "max_x": clip_bounds[1],
                        "min_y": clip_bounds[2],
                        "max_y": clip_bounds[3],
                    }
                    if clip_bounds is not None
                    else None
                ),
                "approximate_gta_bounds": gta_terrain_bounds,
                "inside_approximate_gta_xy_limits": within_approximate_gta_limits,
                "draped_feature_vertices": 0,
            },
            "outputs": {
                "blend": os.path.relpath(output_blend, project_root).replace(os.sep, "/")
            },
            "not_ready": [
                "bare-earth terrain; the source is a DSM and includes surface influence",
                "roads, bridges, water, and buildings are excluded from this isolated surface",
                "the separate collision POC has not been tested in-game",
            ],
        }

        os.makedirs(os.path.dirname(output_blend), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=output_blend)
        with open(output_manifest, "w", encoding="utf-8") as manifest_file:
            json.dump(preview_manifest, manifest_file, ensure_ascii=False, indent=2)
        print(
            "TULA_TERRAIN_ONLY_PREVIEW_OK",
            f"resolution={resolution_m}m",
            f"grid={width}x{height}",
            f"terrain_vertices={len(terrain_vertices)}",
            f"terrain_faces={len(terrain_faces)}",
            f"baseline={baseline_elevation:.2f}m",
        )
        return

    buildings = bpy.data.objects.get("pilot_buildings")
    if buildings is None or buildings.type != "MESH":
        raise ValueError("Expected the pilot_buildings mesh in the source scene.")
    foundation_count, foundation_vertices, foundation_clearance = level_building_foundations(
        buildings,
        sample_elevation,
        baseline_elevation,
        origin_lon,
        origin_lat,
        meters_per_lon,
        scale,
        vertical_scale,
    )
    expected_buildings = int(source_manifest["counts"]["buildings"])
    if int(buildings.get("building_count", -1)) != expected_buildings:
        raise ValueError(
            "The building mesh count does not match the source manifest."
        )
    if foundation_count < expected_buildings:
        raise ValueError("Not all building extrusion components were leveled.")

    draped_vertices = foundation_vertices
    expected_fortification_walls = int(
        source_manifest["counts"].get("fortification_wall_ways", 0)
    )
    fortifications = bpy.data.objects.get("pilot_fortifications")
    fortification_vertices = 0
    fortification_clearance = None
    if expected_fortification_walls:
        if fortifications is None or fortifications.type != "MESH":
            raise ValueError(
                "The source manifest expects Kremlin walls, but "
                "pilot_fortifications is missing."
            )
        if int(fortifications.get("wall_way_count", -1)) != expected_fortification_walls:
            raise ValueError(
                "The Kremlin wall-way count does not match the source manifest."
            )
        expected_building_parts = int(
            source_manifest["counts"].get("fortification_building_parts", 0)
        )
        if int(fortifications.get("building_part_count", -1)) != expected_building_parts:
            raise ValueError(
                "The Kremlin building-part count does not match the source manifest."
            )
        (
            fortification_vertices,
            fortification_clearance,
        ) = level_fortification_foundations(
            fortifications,
            sample_elevation,
            baseline_elevation,
            origin_lon,
            origin_lat,
            meters_per_lon,
            scale,
            vertical_scale,
        )
        draped_vertices += fortification_vertices
    elif fortifications is not None:
        raise ValueError(
            "The source scene contains Kremlin walls but the source manifest "
            "does not list them."
        )

    ribbon_faces = 0
    maximum_ribbon_segment = 0.0
    for object_name in ("pilot_roads", "pilot_water", "pilot_rail"):
        obj = bpy.data.objects.get(object_name)
        if obj is None or obj.type != "MESH":
            raise ValueError(f"Expected mesh object {object_name!r} in the source scene.")
        surface_clearance = (
            args.road_surface_clearance
            if object_name == "pilot_roads"
            else RIBBON_SURFACE_CLEARANCE
        )
        _, face_count, segment_length = densify_ribbon_mesh(
            obj,
            max_segment_length=args.ribbon_max_segment_length,
            conform_edges=(
                args.conform_road_edges
                and object_name == "pilot_roads"
            ),
            quad_faces=(
                args.quad_road_surfaces
                and object_name == "pilot_roads"
            ),
        )
        ribbon_faces += face_count
        maximum_ribbon_segment = max(maximum_ribbon_segment, segment_length)
        for vertex in obj.data.vertices:
            longitude = origin_lon + vertex.co.x / (meters_per_lon * scale)
            latitude = origin_lat + vertex.co.y / (METERS_PER_LAT * scale)
            draped_height = (
                sample_elevation(longitude, latitude)
                - baseline_elevation
                + surface_clearance
            ) * vertical_scale
            if object_name == "pilot_roads":
                vertex.co.z = draped_height
            else:
                vertex.co.z += draped_height
            draped_vertices += 1
        obj["terrain_surface_clearance_m"] = surface_clearance * vertical_scale
        obj.data.update()

    water_areas = bpy.data.objects.get("pilot_water_areas")
    if water_areas is None or water_areas.type != "MESH":
        raise ValueError("Expected the pilot_water_areas mesh in the source scene.")
    water_area_vertices, water_area_faces, maximum_water_area_segment = (
        densify_water_area_mesh(
            water_areas,
            sample_elevation,
            baseline_elevation,
            origin_lon,
            origin_lat,
            meters_per_lon,
            scale,
            vertical_scale,
        )
    )
    draped_vertices += water_area_vertices

    expected_bridge_surfaces = int(source_manifest["counts"].get("bridges", 0))
    bridges = bpy.data.objects.get("pilot_bridges")
    bridge_faces = 0
    maximum_bridge_segment = 0.0
    bridge_target_clearance = None
    bridge_ramp_length = None
    bridge_path_count = 0
    bridge_profile_component_count = 0
    if expected_bridge_surfaces:
        if bridges is None or bridges.type != "MESH":
            raise ValueError("The source manifest expects bridge geometry, but pilot_bridges is missing.")
        if int(bridges.get("bridge_surface_count", -1)) != expected_bridge_surfaces:
            raise ValueError("The bridge surface count does not match the source manifest.")

        bridge_base_clearance = float(bridges.get("bridge_base_clearance_m", float("nan")))
        bridge_target_clearance = float(bridges.get("bridge_target_clearance_m", float("nan")))
        bridge_ramp_length = float(bridges.get("bridge_ramp_length_m", float("nan")))
        if (
            not math.isfinite(bridge_base_clearance)
            or abs(
                bridge_base_clearance
                - RIBBON_SURFACE_CLEARANCE * vertical_scale
            ) > 1e-6
            or not math.isfinite(bridge_target_clearance)
            or bridge_target_clearance <= bridge_base_clearance
            or not math.isfinite(bridge_ramp_length)
            or bridge_ramp_length <= 0
        ):
            raise ValueError("The bridge preview profile has invalid clearance or ramp settings.")

        _, bridge_faces, maximum_bridge_segment, bridge_profile = (
            densify_ribbon_mesh(
                bridges,
                include_bridge_profile=True,
                max_segment_length=args.ribbon_max_segment_length,
                quad_faces=args.quad_road_surfaces,
            )
        )
        if len(bridge_profile["path_lengths"]) != expected_bridge_surfaces:
            raise ValueError(
                "The connected bridge path count does not match the source manifest."
            )
        bridge_path_count = len(bridge_profile["path_lengths"])
        maximum_bridge_rise = bridge_target_clearance - bridge_base_clearance
        path_samples = {
            path_id: [] for path_id in bridge_profile["path_lengths"]
        }
        path_cross_sections = {
            path_id: {} for path_id in bridge_profile["path_lengths"]
        }
        bridge_vertices = []
        for index, vertex in enumerate(bridges.data.vertices):
            profile_rise = vertex.co.z
            if profile_rise < -1e-6 or profile_rise > maximum_bridge_rise + 1e-6:
                raise ValueError("Bridge geometry contains an invalid vertical ramp offset.")
            longitude = origin_lon + vertex.co.x / (meters_per_lon * scale)
            latitude = origin_lat + vertex.co.y / (METERS_PER_LAT * scale)
            ground_elevation = (
                sample_elevation(longitude, latitude) - baseline_elevation
            ) * vertical_scale
            path_id = bridge_profile["path_ids"][index]
            progress = bridge_profile["progress"][index]
            path_samples[path_id].append((progress, ground_elevation, profile_rise))
            section = path_cross_sections[path_id].setdefault(round(progress, 8), [])
            section.append((vertex.co.x, vertex.co.y))
            bridge_vertices.append((vertex, path_id, progress, profile_rise, ground_elevation))
            draped_vertices += 1

        endpoint_elevations = {}
        for path_id, samples in path_samples.items():
            start_samples = [
                ground
                for progress, ground, _ in samples
                if progress <= BRIDGE_ENDPOINT_PROGRESS_TOLERANCE
            ]
            end_samples = [
                ground
                for progress, ground, _ in samples
                if progress >= 1.0 - BRIDGE_ENDPOINT_PROGRESS_TOLERANCE
            ]
            if not start_samples or not end_samples:
                raise ValueError(f"Bridge path {path_id} is missing endpoint elevation samples.")
            endpoint_elevations[path_id] = (
                sum(start_samples) / len(start_samples),
                sum(end_samples) / len(end_samples),
            )

        path_parents = {
            path_id: path_id for path_id in path_samples
        }

        def find_path_root(path_id):
            while path_parents[path_id] != path_id:
                path_parents[path_id] = path_parents[path_parents[path_id]]
                path_id = path_parents[path_id]
            return path_id

        def join_paths(first, second):
            first_root = find_path_root(first)
            second_root = find_path_root(second)
            if first_root != second_root:
                path_parents[second_root] = first_root

        shared_cross_sections = {}
        for path_id, sections in path_cross_sections.items():
            for vertices in sections.values():
                center_x = sum(point[0] for point in vertices) / len(vertices)
                center_y = sum(point[1] for point in vertices) / len(vertices)
                center_key = (round(center_x, 4), round(center_y, 4))
                shared_cross_sections.setdefault(center_key, set()).add(path_id)

        for path_ids in shared_cross_sections.values():
            path_ids = list(path_ids)
            for path_id in path_ids[1:]:
                join_paths(path_ids[0], path_id)

        path_minimum_clearances = {}
        for path_id, samples in path_samples.items():
            start_elevation, end_elevation = endpoint_elevations[path_id]
            minimum_clearance = min(
                start_elevation
                + (end_elevation - start_elevation) * progress
                + bridge_base_clearance
                + profile_rise
                - ground_elevation
                for progress, ground_elevation, profile_rise in samples
            )
            path_minimum_clearances[path_id] = minimum_clearance

        component_minimum_clearances = {}
        for path_id, minimum_clearance in path_minimum_clearances.items():
            root = find_path_root(path_id)
            component_minimum_clearances[root] = min(
                minimum_clearance,
                component_minimum_clearances.get(root, float("inf")),
            )
        path_clearance_adjustments = {
            path_id: max(
                0.0,
                bridge_base_clearance
                - component_minimum_clearances[find_path_root(path_id)],
            )
            for path_id in path_samples
        }
        bridge_profile_component_count = len(component_minimum_clearances)

        for vertex, path_id, progress, profile_rise, _ in bridge_vertices:
            start_elevation, end_elevation = endpoint_elevations[path_id]
            vertex.co.z = (
                start_elevation
                + (end_elevation - start_elevation) * progress
                + bridge_base_clearance
                + profile_rise
                + path_clearance_adjustments[path_id]
            )
        bridges["terrain_surface_clearance_m"] = bridge_target_clearance
        bridges["terrain_height_mode"] = (
            "connected network profile with per-component clearance adjustment"
        )
        bridges["bridge_profile_component_count"] = bridge_profile_component_count
        bridges.data.update()

    depsgraph = bpy.context.evaluated_depsgraph_get()
    terrain_tree = BVHTree.FromObject(terrain, depsgraph)
    minimum_ribbon_clearance = min(
        minimum_ribbon_ground_clearance(bpy.data.objects[name], terrain_tree)
        for name in ("pilot_roads", "pilot_water", "pilot_rail")
    )
    required_minimum_clearance = (
        MIN_RIBBON_GROUND_CLEARANCE * vertical_scale
    )
    if minimum_ribbon_clearance < required_minimum_clearance:
        raise ValueError(
            "Draped ribbon geometry intersects the terrain: "
            f"minimum triangle clearance is {minimum_ribbon_clearance:.3f} m."
        )
    minimum_bridge_clearance = None
    if bridges is not None:
        minimum_bridge_clearance = minimum_ribbon_ground_clearance(
            bridges,
            terrain_tree,
        )
        if minimum_bridge_clearance < required_minimum_clearance:
            raise ValueError(
                "Draped bridge geometry intersects the terrain: "
                f"minimum triangle clearance is {minimum_bridge_clearance:.3f} m."
            )
    minimum_water_area_clearance = minimum_triangle_ground_clearance(
        water_areas,
        terrain_tree,
    )
    if minimum_water_area_clearance < required_minimum_clearance:
        raise ValueError(
            "Estimated water-area geometry intersects the terrain: "
            f"minimum triangle clearance is {minimum_water_area_clearance:.3f} m."
        )

    terrain_bounds = {
        "min_x": min(vertex[0] for vertex in terrain_vertices),
        "max_x": max(vertex[0] for vertex in terrain_vertices),
        "min_y": min(vertex[1] for vertex in terrain_vertices),
        "max_y": max(vertex[1] for vertex in terrain_vertices),
        "min_z": min(vertex[2] for vertex in terrain_vertices),
        "max_z": max(vertex[2] for vertex in terrain_vertices),
    }
    gta_terrain_bounds = {
        "min_x": terrain_bounds["min_x"] + gta_origin_x,
        "max_x": terrain_bounds["max_x"] + gta_origin_x,
        "min_y": terrain_bounds["min_y"] + gta_origin_y,
        "max_y": terrain_bounds["max_y"] + gta_origin_y,
        "min_z": terrain_bounds["min_z"] + gta_origin_z,
        "max_z": terrain_bounds["max_z"] + gta_origin_z,
    }
    approximate_gta_limits = {
        "min_x": -4000.0,
        "max_x": 4000.0,
        "min_y": -4000.0,
        "max_y": 8000.0,
    }
    within_approximate_gta_limits = (
        gta_terrain_bounds["min_x"] >= approximate_gta_limits["min_x"]
        and gta_terrain_bounds["max_x"] <= approximate_gta_limits["max_x"]
        and gta_terrain_bounds["min_y"] >= approximate_gta_limits["min_y"]
        and gta_terrain_bounds["max_y"] <= approximate_gta_limits["max_y"]
    )

    output_blend = os.path.abspath(args.output_prefix + ".blend")
    output_manifest = os.path.abspath(args.output_prefix + "_manifest.json")
    project_root = os.path.dirname(SCRIPT_DIR)
    output_relative = os.path.relpath(output_blend, project_root).replace(os.sep, "/")
    dem_relative = os.path.relpath(
        os.path.join(SCRIPT_DIR, "source", source_tile),
        project_root,
    ).replace(os.sep, "/")
    grid_relative = os.path.relpath(args.grid_file, project_root).replace(os.sep, "/")
    clip_boundary_relative = (
        os.path.relpath(
            os.path.abspath(args.clip_boundary_geojson),
            project_root,
        ).replace(os.sep, "/")
        if args.clip_boundary_geojson
        else None
    )
    preview_manifest = {
        "name": (
            "Tula sector DEM terrain preview"
            if clip_boundary_relative
            else "Tula city DEM terrain preview"
        ),
        "status": "terrain-preview-not-game-ready",
        "source": {
            "dem": dem_relative,
            "dem_url": dem_url,
            "dem_product": dem_product,
            "dem_type": "Digital Surface Model (DSM)",
            "resolution_m": resolution_m,
            "source_tile_md5": metadata.get("source_md5"),
            "cropped_grid": grid_relative,
            "attribution": "Contains modified Copernicus DEM data (2021).",
            "license": "Copernicus DEM licence; review terms before redistribution.",
            "clip_boundary_geojson": clip_boundary_relative,
            "base_city_manifest": os.path.relpath(
                args.input_manifest,
                project_root,
            ).replace(os.sep, "/"),
        },
        "world_origin": {
            "wgs84": {"longitude": origin_lon, "latitude": origin_lat},
            "gta_world": {
                "x": gta_origin_x,
                "y": gta_origin_y,
                "z": gta_origin_z,
                "spawn_changed": False,
            },
            "baseline_elevation_m": baseline_elevation,
        },
        "transform": {
            "horizontal_scale": scale,
            "vertical_scale": vertical_scale,
            "height_mode": (
                "DEM elevation relative to the WGS84 origin sample, "
                "multiplied by vertical_scale"
            ),
            "units": "metres",
            "axis": {"east": "+X", "north": "+Y", "up": "+Z"},
        },
        "coverage_wgs84": clip_coverage or boundary,
        "grid": {
            "width": width,
            "height": height,
            "sample_count": len(values),
            "pixel_step_degrees": {
                "longitude": step_lon,
                "latitude": step_lat,
            },
            "elevation_range_m": [grid_min, grid_max],
            "source_elevation_range_m": [source_grid_min, source_grid_max],
            "relative_relief_source_m": [
                grid_min - baseline_elevation,
                grid_max - baseline_elevation,
            ],
            "relative_relief_m": [
                (grid_min - baseline_elevation) * vertical_scale,
                (grid_max - baseline_elevation) * vertical_scale,
            ],
        },
        "terrain_smoothing": {
            "method": "one-pass 3x3 weighted low-pass blend with collision-matched triangular interpolation",
            "strength": args.terrain_smoothing_strength,
            "mesh_subdivisions_per_grid_cell": TERRAIN_MESH_SUBDIVISIONS,
            "visual_shading": "smooth",
        },
        "terrain_mesh": {
            "vertices": len(terrain_vertices),
            "faces": len(terrain_faces),
            "local_bounds_m": terrain_bounds,
            "clip_bounds_local": (
                {
                    "min_x": clip_bounds[0],
                    "max_x": clip_bounds[1],
                    "min_y": clip_bounds[2],
                    "max_y": clip_bounds[3],
                }
                if clip_bounds is not None
                else None
            ),
            "approximate_gta_bounds": gta_terrain_bounds,
            "inside_approximate_gta_xy_limits": within_approximate_gta_limits,
            "draped_feature_vertices": draped_vertices,
            "ribbon_surface_clearance_m": (
                RIBBON_SURFACE_CLEARANCE * vertical_scale
            ),
            "road_surface_clearance_m": (
                args.road_surface_clearance * vertical_scale
            ),
            "building_foundation_clearance_m": (
                FOUNDATION_CLEARANCE * vertical_scale
            ),
            "ribbon_max_segment_length_m": maximum_ribbon_segment,
            "minimum_ribbon_triangle_clearance_m": minimum_ribbon_clearance,
            "required_ribbon_ground_clearance_m": required_minimum_clearance,
            "ribbon_faces_after_densification": ribbon_faces,
            "road_densification": {
                "method": (
                    "quad-grid subdivision"
                    if args.quad_road_surfaces
                    else (
                        "conforming shared-edge midpoint refinement"
                        if args.conform_road_edges
                        else "independent per-triangle grid subdivision"
                    )
                ),
                "face_topology": "quads" if args.quad_road_surfaces else "triangles",
                "maximum_segment_length_gta": float(
                    bpy.data.objects["pilot_roads"].get(
                        "terrain_max_segment_length_m",
                        0.0,
                    )
                ),
                "road_faces": mesh_face_topology(
                    bpy.data.objects["pilot_roads"]
                ),
                "bridge_faces": (
                    mesh_face_topology(bridges)
                    if bridges is not None
                    else None
                ),
                "source_degenerate_triangles_removed": int(
                    bpy.data.objects["pilot_roads"].get(
                        "terrain_dropped_degenerate_source_triangles",
                        0,
                    )
                ),
            },
            "water_area_faces_after_densification": water_area_faces,
            "water_area_max_segment_length_m": maximum_water_area_segment,
            "water_area_height_mode": water_areas.get(
                "water_area_height_mode",
                "unknown",
            ),
            "water_area_level_statistic": water_areas.get(
                "water_area_level_statistic",
                "unknown",
            ),
            "water_area_level_count": int(
                water_areas.get("water_area_level_count", 0)
            ),
            "water_area_level_elevation_range_m": [
                float(water_areas.get("water_area_level_elevation_min_m", 0.0)),
                float(water_areas.get("water_area_level_elevation_max_m", 0.0)),
            ],
            "water_area_max_level_rise_above_median_m": float(
                water_areas.get("water_area_max_level_rise_above_median_m", 0.0)
            ),
            "water_area_level_offset_m": (
                float(water_areas.get("water_area_level_offset_m", 0.0))
            ),
            "water_area_max_local_terrain_lift_m": float(
                water_areas.get("water_area_max_local_terrain_lift_m", 0.0)
            ),
            "minimum_water_area_triangle_clearance_m": minimum_water_area_clearance,
            "water_area_triangle_overlap_detected": (
                minimum_water_area_clearance < 0.0
            ),
            "bridge_surfaces": expected_bridge_surfaces,
            "bridge_faces_after_densification": bridge_faces,
            "bridge_max_segment_length_m": maximum_bridge_segment,
            "bridge_target_clearance_m": bridge_target_clearance,
            "bridge_ramp_length_m": bridge_ramp_length,
            "bridge_height_mode": (
                "connected network profile with per-component clearance adjustment"
            ),
            "bridge_path_count": bridge_path_count,
            "bridge_profile_component_count": bridge_profile_component_count,
            "minimum_bridge_triangle_clearance_m": minimum_bridge_clearance,
            "leveled_building_foundations": foundation_count,
            "minimum_building_foundation_clearance_m": foundation_clearance,
            "leveled_fortification_vertices": fortification_vertices,
            "fortification_foundation_clearance_m": fortification_clearance,
        },
        "outputs": {"blend": output_relative},
        "not_ready": [
            "bare-earth terrain; the source is a DSM and includes surface influence",
            "bridge and tunnel elevations",
            "collision",
            "LOD",
            "RAGE MP asset package",
            "replacement of the GTA V world",
        ],
    }

    os.makedirs(os.path.dirname(output_blend), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=output_blend)
    with open(output_manifest, "w", encoding="utf-8") as manifest_file:
        json.dump(preview_manifest, manifest_file, ensure_ascii=False, indent=2)

    print(
        "TULA_TERRAIN_PREVIEW_OK",
        f"grid={width}x{height}",
        f"elevation_range={grid_min:.2f}..{grid_max:.2f}m",
        f"baseline={baseline_elevation:.2f}m",
        f"terrain_vertices={len(terrain_vertices)}",
        f"draped_vertices={draped_vertices}",
        f"leveled_buildings={foundation_count}",
        f"fortification_vertices={fortification_vertices}",
        f"ribbon_max_segment={maximum_ribbon_segment:.2f}m",
        f"minimum_ribbon_clearance={minimum_ribbon_clearance:.2f}m",
        f"water_area_faces={water_area_faces}",
        f"water_area_max_segment={maximum_water_area_segment:.2f}m",
        f"minimum_water_area_clearance={minimum_water_area_clearance:.2f}m",
        f"bridge_surfaces={expected_bridge_surfaces}",
        f"bridge_faces={bridge_faces}",
        f"minimum_bridge_clearance={minimum_bridge_clearance}",
    )


if __name__ == "__main__":
    main()
