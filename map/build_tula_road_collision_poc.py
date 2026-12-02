import argparse
from array import array
import bmesh
from collections import defaultdict
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

import build_tula_terrain_collision_poc as terrain_collision


INPUT_BLEND = os.path.join(
    SCRIPT_DIR,
    "tula_city_tiles",
    "center",
    "tula_city_sector_center_vehwide_glo30_smooth_v4_integrated.blend",
)
INPUT_MANIFEST = os.path.join(
    SCRIPT_DIR,
    "tula_city_tiles",
    "center",
    "tula_city_sector_center_vehwide_glo30_smooth_v4_integrated_manifest.json",
)
OUTPUT_DIR = os.path.join(
    SCRIPT_DIR,
    "tula_city_tiles",
    "center",
    "road_collision_poc_vehwide_glo30_smooth_v7",
)
ASSET_NAME = "tula_center_roads_vehwide_glo30_smooth_v7"
ROAD_OBJECT_NAME = "pilot_roads"
TILE_DIVISIONS = 8
ROAD_DISSOLVE_ANGLE_DEGREES = 0.5
ROAD_VISUAL_DISSOLVE_ANGLE_DEGREES = 0.25
ROAD_WELD_TOLERANCE = 0.01
ROAD_CLEARANCE_REDUCTION = 0.08
MIN_ROAD_GROUND_CLEARANCE = 0.05
MAX_BOUND_VERTICES = terrain_collision.MAX_BOUND_VERTICES
MIN_COLLISION_FACE_AREA = 1e-3
ROAD_TEXTURE_SIZE = 256
ROAD_TEXTURE_REPEAT_UNITS = 16.0
ROAD_LOD_DISTANCE = 1500.0
TARMAC_MATERIAL_INDEX = 4


def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-blend", default=INPUT_BLEND)
    parser.add_argument("--input-manifest", default=INPUT_MANIFEST)
    parser.add_argument("--output-dir", default=OUTPUT_DIR)
    parser.add_argument("--asset-name", default=ASSET_NAME)
    parser.add_argument("--tile-divisions", type=int, default=TILE_DIVISIONS)
    parser.add_argument(
        "--collision-bound-type",
        choices=("bvh", "geometry"),
        default="bvh",
        help="Use a BVH or a plain BoundGeometry for each collision tile.",
    )
    parser.add_argument(
        "--road-clearance-reduction",
        type=float,
        default=ROAD_CLEARANCE_REDUCTION,
    )
    parser.add_argument(
        "--minimum-road-ground-clearance",
        type=float,
        default=MIN_ROAD_GROUND_CLEARANCE,
    )
    parser.add_argument(
        "--road-dissolve-angle",
        type=float,
        default=ROAD_DISSOLVE_ANGLE_DEGREES,
    )
    parser.add_argument(
        "--road-visual-dissolve-angle",
        type=float,
        default=ROAD_VISUAL_DISSOLVE_ANGLE_DEGREES,
    )
    parser.add_argument(
        "--road-smoothing-iterations",
        type=int,
        default=0,
    )
    parser.add_argument(
        "--road-height-offset-gta",
        type=float,
        default=0.0,
    )
    return parser.parse_args(
        sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    )


def read_json(path):
    with open(path, "r", encoding="utf-8") as file:
        return json.load(file)


def partition_road_faces(vertices, faces, bounds, divisions=TILE_DIVISIONS):
    min_x, max_x, min_y, max_y = bounds
    if divisions < 1 or max_x <= min_x or max_y <= min_y:
        raise ValueError("Road collision tile bounds or divisions are invalid.")

    tiles = {}
    for face_index, face in enumerate(faces):
        if len(face) != 3:
            raise ValueError("Road source mesh must be triangulated.")
        center_x = sum(vertices[index][0] for index in face) / 3.0
        center_y = sum(vertices[index][1] for index in face) / 3.0
        if (
            center_x < min_x - 0.01
            or center_x > max_x + 0.01
            or center_y < min_y - 0.01
            or center_y > max_y + 0.01
        ):
            raise ValueError("Road triangle centroid falls outside the sector bounds.")
        tile_x = min(
            divisions - 1,
            max(0, int((center_x - min_x) / (max_x - min_x) * divisions)),
        )
        tile_y = min(
            divisions - 1,
            max(0, int((center_y - min_y) / (max_y - min_y) * divisions)),
        )
        tiles.setdefault((tile_x, tile_y), []).append(face_index)

    if sum(len(face_indices) for face_indices in tiles.values()) != len(faces):
        raise RuntimeError("Road collision partitioning dropped source faces.")
    return tiles


def smooth_road_vertex_elevation(vertices, faces, iterations):
    if iterations <= 0:
        return
    neighbors = [[] for _ in vertices]
    for face in faces:
        for start_index, end_index in (
            (face[0], face[1]),
            (face[1], face[2]),
            (face[2], face[0]),
        ):
            neighbors[start_index].append(end_index)
            neighbors[end_index].append(start_index)
    for _ in range(iterations):
        smoothed = list(vertices)
        for vertex_index, neighbor_indices in enumerate(neighbors):
            if not neighbor_indices:
                continue
            average_z = sum(
                vertices[neighbor_index][2]
                for neighbor_index in neighbor_indices
            ) / len(neighbor_indices)
            current_x, current_y, current_z = vertices[vertex_index]
            smoothed[vertex_index] = (
                current_x,
                current_y,
                current_z + (average_z - current_z) * 0.5,
            )
        vertices[:] = smoothed


def mesh_bounds(meshes):
    coordinates = [
        vertex.co
        for mesh in meshes
        for vertex in mesh.vertices
    ]
    if not coordinates:
        raise ValueError("Road collision mesh has no vertices.")
    return {
        "min_x": min(vertex.x for vertex in coordinates),
        "max_x": max(vertex.x for vertex in coordinates),
        "min_y": min(vertex.y for vertex in coordinates),
        "max_y": max(vertex.y for vertex in coordinates),
        "min_z": min(vertex.z for vertex in coordinates),
        "max_z": max(vertex.z for vertex in coordinates),
    }


def orient_mesh_up(mesh):
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        bm.normal_update()
        downward = [face for face in bm.faces if face.normal.z < 0.0]
        if downward:
            bmesh.ops.reverse_faces(bm, faces=downward)
        bm.normal_update()
        bm.to_mesh(mesh)
    finally:
        bm.free()
    mesh.update()


def create_road_tile_mesh(name, vertices, faces, source_mesh):
    used_vertices = sorted({
        vertex_index
        for face_index in faces
        for vertex_index in source_mesh.polygons[face_index].vertices
    })
    vertex_remap = {
        source_index: output_index
        for output_index, source_index in enumerate(used_vertices)
    }
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(
        [vertices[index] for index in used_vertices],
        [],
        [
            tuple(vertex_remap[index] for index in source_mesh.polygons[face_index].vertices)
            for face_index in faces
        ],
    )
    mesh.update()
    return mesh


def minimum_ground_clearance(mesh_objects, terrain_tree):
    minimum_clearance = float("inf")

    def ground_height(x, y, obj_name, sample_kind):
        hit = terrain_tree.ray_cast(
            (x, y, 500.0),
            (0.0, 0.0, -1.0),
            1000.0,
        )[0]
        if hit is None:
            # BVHTree may miss a vertical query exactly on the clipped sector edge.
            epsilon = 0.001
            hit = terrain_tree.ray_cast(
                (
                    x - math.copysign(epsilon, x) if x else x,
                    y - math.copysign(epsilon, y) if y else y,
                    500.0,
                ),
                (0.0, 0.0, -1.0),
                1000.0,
            )[0]
        if hit is None:
            raise ValueError(
                f"Terrain does not cover {obj_name} {sample_kind} "
                f"at ({x:.6f}, {y:.6f})."
            )
        return hit.z

    for obj in mesh_objects:
        mesh = obj.data
        for vertex in mesh.vertices:
            point = obj.matrix_world @ vertex.co
            ground_z = ground_height(point.x, point.y, obj.name, "vertex")
            minimum_clearance = min(minimum_clearance, point.z - ground_z)
        mesh.calc_loop_triangles()
        for triangle in mesh.loop_triangles:
            vertices = [
                obj.matrix_world @ mesh.vertices[index].co
                for index in triangle.vertices
            ]
            x = sum(vertex.x for vertex in vertices) / 3.0
            y = sum(vertex.y for vertex in vertices) / 3.0
            z = sum(vertex.z for vertex in vertices) / 3.0
            ground_z = ground_height(x, y, obj.name, "triangle")
            minimum_clearance = min(minimum_clearance, z - ground_z)
    if not math.isfinite(minimum_clearance):
        raise ValueError("Road meshes have no triangles to validate against terrain.")
    return minimum_clearance


def simplify_road_tile(
    mesh,
    name,
    collection,
    dissolve_angle_degrees=ROAD_DISSOLVE_ANGLE_DEGREES,
    max_vertices=MAX_BOUND_VERTICES,
):
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    orient_mesh_up(mesh)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    dissolve = obj.modifiers.new(f"{name}_dissolve", "DECIMATE")
    dissolve.decimate_type = "DISSOLVE"
    dissolve.angle_limit = math.radians(dissolve_angle_degrees)
    bpy.ops.object.modifier_apply(modifier=dissolve.name)

    triangulate = obj.modifiers.new("road_collision_triangulate", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=triangulate.name)
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(
            bm,
            verts=bm.verts,
            dist=ROAD_WELD_TOLERANCE,
        )
        bm.to_mesh(mesh)
    finally:
        bm.free()
    degenerate_count = 0
    non_walkable_count = 0
    while True:
        orient_mesh_up(mesh)
        degenerate_faces = [
            polygon.index
            for polygon in mesh.polygons
            if polygon.area <= MIN_COLLISION_FACE_AREA
        ]
        non_walkable_faces = [
            polygon.index
            for polygon in mesh.polygons
            if polygon.normal.z <= 1e-8
        ]
        invalid_face_indices = set(degenerate_faces) | set(non_walkable_faces)
        if not invalid_face_indices:
            break
        degenerate_count += len(degenerate_faces)
        non_walkable_count += len(non_walkable_faces)
        bm = bmesh.new()
        try:
            bm.from_mesh(mesh)
            bm.faces.ensure_lookup_table()
            bm.faces.index_update()
            invalid_geometry = [
                face for face in bm.faces
                if face.index in invalid_face_indices
            ]
            if len(invalid_geometry) != len(invalid_face_indices):
                raise RuntimeError(f"Could not resolve invalid faces in {name}.")
            face_count_before = len(bm.faces)
            bmesh.ops.delete(bm, geom=invalid_geometry, context="FACES_ONLY")
            if len(bm.faces) >= face_count_before:
                raise RuntimeError(f"Could not remove invalid faces from {name}.")
            loose_edges = [edge for edge in bm.edges if not edge.link_faces]
            if loose_edges:
                bmesh.ops.delete(bm, geom=loose_edges, context="EDGES")
            loose_vertices = [vertex for vertex in bm.verts if not vertex.link_edges]
            if loose_vertices:
                bmesh.ops.delete(bm, geom=loose_vertices, context="VERTS")
            bm.to_mesh(mesh)
        finally:
            bm.free()
        if not mesh.polygons:
            raise ValueError(f"Road collision tile {name} has no walkable triangles.")
    obj["degenerate_triangles_removed"] = degenerate_count
    obj["non_walkable_triangles_removed"] = non_walkable_count
    obj["dissolve_angle_degrees"] = dissolve_angle_degrees

    if not mesh.vertices or not mesh.polygons:
        raise ValueError(f"Road collision tile {name} became empty.")
    if max_vertices is not None and len(mesh.vertices) > max_vertices:
        raise ValueError(
            f"Road mesh tile {name} has {len(mesh.vertices)} vertices; "
            f"maximum is {max_vertices}."
        )
    if (
        name.startswith("road_collision_tile_")
        and len(mesh.polygons) > MAX_BOUND_VERTICES
    ):
        raise ValueError(
            f"Road collision tile {name} has {len(mesh.polygons)} triangles; "
            f"maximum is {MAX_BOUND_VERTICES}."
        )
    if any(len(polygon.vertices) != 3 for polygon in mesh.polygons):
        raise ValueError(f"Road collision tile {name} is not triangulated.")
    if any(not all(math.isfinite(value) for value in vertex.co) for vertex in mesh.vertices):
        raise ValueError(f"Road collision tile {name} has a non-finite vertex.")
    if any(polygon.area <= MIN_COLLISION_FACE_AREA for polygon in mesh.polygons):
        raise ValueError(f"Road collision tile {name} has a degenerate triangle.")
    non_upward = [
        polygon.normal.z
        for polygon in mesh.polygons
        if polygon.normal.z <= 0.0
    ]
    if non_upward:
        raise ValueError(
            f"Road collision tile {name} has {len(non_upward)} non-upward triangles "
            f"(minimum normal.z={min(non_upward):.8g})."
        )
    return obj


def build_visual_road_tiles(
    vertices,
    faces,
    source_mesh,
    bounds,
    divisions,
    collection,
    dissolve_angle_degrees,
):
    if len(faces) != len(source_mesh.polygons):
        raise ValueError("Visual road faces do not match the source mesh topology.")

    full_mesh = create_road_tile_mesh(
        "road_visual_global_mesh",
        vertices,
        range(len(faces)),
        source_mesh,
    )
    full_object = simplify_road_tile(
        full_mesh,
        "road_visual_global",
        collection,
        dissolve_angle_degrees,
        max_vertices=None,
    )
    simplified_mesh = full_object.data
    simplified_vertices = [
        tuple(vertex.co)
        for vertex in simplified_mesh.vertices
    ]
    simplified_faces = [
        tuple(polygon.vertices)
        for polygon in simplified_mesh.polygons
    ]
    tiles = partition_road_faces(
        simplified_vertices,
        simplified_faces,
        bounds,
        divisions=divisions,
    )
    if sum(len(face_indices) for face_indices in tiles.values()) != len(simplified_faces):
        raise RuntimeError("Visual road partitioning dropped simplified faces.")

    tile_objects = []
    try:
        for tile_x, tile_y in sorted(tiles):
            tile_name = f"road_visual_tile_{tile_x}_{tile_y}"
            tile_mesh = create_road_tile_mesh(
                tile_name,
                simplified_vertices,
                tiles[(tile_x, tile_y)],
                simplified_mesh,
            )
            tile_object = bpy.data.objects.new(tile_name, tile_mesh)
            collection.objects.link(tile_object)
            tile_objects.append(tile_object)
    finally:
        bpy.data.objects.remove(full_object, do_unlink=True)
        bpy.data.meshes.remove(simplified_mesh)

    return tile_objects


def create_asphalt_texture(asset_name, output_dir):
    texture_name = f"{asset_name}_asphalt"
    texture_source_dir = os.path.join(output_dir, "texture_sources")
    os.makedirs(texture_source_dir, exist_ok=True)
    texture_source_path = os.path.join(texture_source_dir, f"{texture_name}.png")
    dds_path = os.path.join(texture_source_dir, f"{texture_name}.dds")
    image = bpy.data.images.new(
        texture_name,
        width=ROAD_TEXTURE_SIZE,
        height=ROAD_TEXTURE_SIZE,
        alpha=True,
    )
    pixels = array("f")
    noise = random.Random(20261128)
    for y in range(ROAD_TEXTURE_SIZE):
        for x in range(ROAD_TEXTURE_SIZE):
            gray = 0.12 + noise.random() * 0.035
            pixels.extend((gray, gray, gray, 1.0))
    image.pixels.foreach_set(pixels)
    image.update()
    image.filepath_raw = texture_source_path
    image.file_format = "PNG"
    image.save()

    try:
        terrain_collision.write_dxt1_dds(dds_path, pixels, ROAD_TEXTURE_SIZE)
    except Exception:
        if os.path.isfile(dds_path):
            os.remove(dds_path)
        raise

    bpy.data.images.remove(image)
    image = bpy.data.images.load(texture_source_path, check_existing=False)
    image.name = texture_name
    return image, texture_source_path, dds_path


def set_shared_visual_tile_normals(meshes):
    normal_sums = defaultdict(lambda: Vector((0.0, 0.0, 0.0)))

    def position_key(coordinate):
        return tuple(round(float(value), 3) for value in coordinate)

    for mesh in meshes:
        mesh.update()
        for polygon in mesh.polygons:
            weighted_normal = polygon.normal * polygon.area
            for vertex_index in polygon.vertices:
                key = position_key(mesh.vertices[vertex_index].co)
                normal_sums[key] += weighted_normal

    for mesh in meshes:
        normals = []
        for vertex in mesh.vertices:
            key = position_key(vertex.co)
            normal = normal_sums.get(key)
            if normal is None:
                normals.append(Vector((0.0, 0.0, 1.0)))
                continue
            if normal.length_squared <= 1e-16:
                raise ValueError(
                    "Visual road tiles have cancelling face normals at "
                    f"{key}."
                )
            normals.append(normal.normalized())
        mesh.normals_split_custom_set_from_vertices(normals)
        mesh.update()


def create_visual_mesh(tile_objects, asset_name, collection, texture_image):
    from Sollumz.sollumz_properties import LODLevel, SollumType
    from Sollumz.ydr.gta5.shader_materials import create_shader

    material = create_shader("gta_default.sps")
    material.name = f"{asset_name}_asphalt_visual"
    diffuse_node = material.node_tree.nodes.get("DiffuseSampler")
    if diffuse_node is None:
        raise ValueError("Sollumz's gta_default.sps shader has no DiffuseSampler node.")
    diffuse_node.image = texture_image
    diffuse_node.texture_properties.embedded = True

    visual_meshes = []
    for index, tile in enumerate(tile_objects):
        mesh = tile.data.copy()
        mesh.name = f"{asset_name}_visual_tile_{index:02d}_mesh"
        mesh.materials.append(material)
        mesh.color_attributes.new(name="Color 1", type="BYTE_COLOR", domain="CORNER")
        for polygon in mesh.polygons:
            polygon.use_smooth = True

        uv_layer = mesh.uv_layers.new(name="UVMap 0")
        for loop in mesh.loops:
            coordinate = mesh.vertices[loop.vertex_index].co
            uv_layer.data[loop.index].uv = (
                coordinate.x / ROAD_TEXTURE_REPEAT_UNITS,
                coordinate.y / ROAD_TEXTURE_REPEAT_UNITS,
            )

        visual = bpy.data.objects.new(
            f"{asset_name}_visual_tile_{index:02d}",
            mesh,
        )
        collection.objects.link(visual)
        visual.sollum_type = SollumType.DRAWABLE_MODEL
        visual.parent = bpy.data.objects[asset_name]
        visual.location = (0.0, 0.0, 0.0)
        visual.sz_lods.active_lod_level = "sollumz_veryhigh"
        visual.sz_lods.active_lod_level = "sollumz_high"
        visual.sz_lods.get_lod(LODLevel.HIGH).mesh = mesh
        visual_meshes.append(mesh)

    set_shared_visual_tile_normals(visual_meshes)
    return visual_meshes


def create_asset(
    collision_tile_objects,
    visual_tile_objects,
    terrain_tree,
    output_dir,
    asset_name,
    texture_image,
    texture_source_path,
    dds_path,
    manifest,
    road_clearance_reduction,
    minimum_road_ground_clearance,
    collision_bound_type,
):
    from Sollumz.sollumz_properties import (
        AssetType,
        ArchetypeType,
        MaterialType,
        SollumType,
    )
    from Sollumz.ybn.collision_materials import create_collision_material_from_index
    from Sollumz.tools.boundhelper import apply_flag_preset
    from Sollumz.ymap_next.properties.map import get_maps

    scene_collection = bpy.context.scene.collection
    root = terrain_collision.create_empty(asset_name, SollumType.DRAWABLE, scene_collection)
    visual_meshes = create_visual_mesh(
        visual_tile_objects,
        asset_name,
        scene_collection,
        texture_image,
    )
    visual_objects = [
        bpy.data.objects[f"{asset_name}_visual_tile_{index:02d}"]
        for index in range(len(visual_meshes))
    ]
    minimum_visual_clearance = minimum_ground_clearance(visual_objects, terrain_tree)
    minimum_collision_clearance = minimum_ground_clearance(
        collision_tile_objects,
        terrain_tree,
    )
    if (
        min(minimum_visual_clearance, minimum_collision_clearance)
        < minimum_road_ground_clearance
    ):
        raise ValueError(
            "Road meshes are too close to or intersect the terrain: "
            f"visual={minimum_visual_clearance:.3f}, "
            f"collision={minimum_collision_clearance:.3f}, "
            f"required={minimum_road_ground_clearance:.3f} GTA units."
        )

    bounds = terrain_collision.create_empty(
        f"{asset_name}_bounds",
        SollumType.BOUND_COMPOSITE,
        scene_collection,
    )
    bounds.parent = root
    bounds.location = (0.0, 0.0, 0.0)

    collision_material = create_collision_material_from_index(TARMAC_MATERIAL_INDEX)
    collision_material.name = f"{asset_name}_tarmac"
    collision_material.sollum_type = MaterialType.COLLISION
    collision_meshes = []
    if collision_bound_type not in {"bvh", "geometry"}:
        raise ValueError(f"Unsupported collision bound type: {collision_bound_type}.")
    for index, tile in enumerate(collision_tile_objects):
        mesh = tile.data.copy()
        mesh.name = f"{asset_name}_tile_{index:02d}_mesh"
        mesh.materials.clear()
        mesh.materials.append(collision_material)
        for polygon in mesh.polygons:
            polygon.material_index = 0
            polygon.use_smooth = False

        if collision_bound_type == "bvh":
            collision_bound = terrain_collision.create_empty(
                f"{asset_name}_tile_{index:02d}_bvh",
                SollumType.BOUND_GEOMETRYBVH,
                scene_collection,
            )
        else:
            collision_bound = bpy.data.objects.new(
                f"{asset_name}_tile_{index:02d}_geometry",
                mesh,
            )
            scene_collection.objects.link(collision_bound)
            collision_bound.sollum_type = SollumType.BOUND_GEOMETRY
        collision_bound.parent = bounds
        collision_bound.location = (0.0, 0.0, 0.0)
        if not apply_flag_preset(collision_bound, "General (Default)"):
            raise ValueError("Sollumz's General (Default) collision flag preset is unavailable.")
        if collision_bound_type == "geometry":
            collision_bound.composite_flags2.vehicle_bvh = False
            collision_bound.composite_flags2.vehicle_not_bvh = True
        vehicle_flag_name = (
            "vehicle_bvh"
            if collision_bound_type == "bvh"
            else "vehicle_not_bvh"
        )
        vehicle_flag = getattr(collision_bound.composite_flags2, vehicle_flag_name)
        if (
            not collision_bound.composite_flags1.map_vehicle
            or not collision_bound.composite_flags2.ped
            or not vehicle_flag
            or (
                collision_bound_type == "geometry"
                and collision_bound.composite_flags2.vehicle_bvh
            )
        ):
            raise ValueError(
                "Road collision bounds must include map-vehicle, pedestrian, "
                f"and {collision_bound_type}-appropriate vehicle flags."
            )

        if collision_bound_type == "bvh":
            collision = bpy.data.objects.new(
                f"{asset_name}_tile_{index:02d}_poly",
                mesh,
            )
            scene_collection.objects.link(collision)
            collision.sollum_type = SollumType.BOUND_POLY_TRIANGLE
            collision.parent = collision_bound
            collision.location = (0.0, 0.0, 0.0)
        collision_meshes.append(mesh)

    source_origin = manifest["world_origin"]["gta_world"]
    gta_origin = (
        float(source_origin["x"]),
        float(source_origin["y"]),
        float(source_origin["z"]),
    )
    if source_origin.get("spawn_changed"):
        raise ValueError("The source manifest unexpectedly indicates that spawn changed.")
    bounds_local = mesh_bounds(collision_meshes)
    clip_bounds = manifest["terrain_mesh"]["clip_bounds_local"]
    for axis in ("x", "y"):
        if bounds_local[f"min_{axis}"] < clip_bounds[f"min_{axis}"] - 0.05:
            raise ValueError(f"Road collision extends beyond the sector min_{axis}.")
        if bounds_local[f"max_{axis}"] > clip_bounds[f"max_{axis}"] + 0.05:
            raise ValueError(f"Road collision extends beyond the sector max_{axis}.")
    triangle_count = sum(len(mesh.polygons) for mesh in collision_meshes)
    tile_metrics = [
        {
            "name": f"tile_{index:02d}",
            "vertices": len(mesh.vertices),
            "triangles": len(mesh.polygons),
            "degenerate_triangles_removed": int(
                collision_tile_objects[index].get("degenerate_triangles_removed", 0)
            ),
            "non_walkable_triangles_removed": int(
                collision_tile_objects[index].get("non_walkable_triangles_removed", 0)
            ),
            "bounds_local": terrain_collision.mesh_bounds(mesh),
        }
        for index, mesh in enumerate(collision_meshes)
    ]
    collision_mesh_count = len(collision_meshes)
    visual_triangle_count = sum(len(mesh.polygons) for mesh in visual_meshes)
    if visual_triangle_count <= triangle_count:
        raise RuntimeError(
            "Road visuals must retain more detail than the collision meshes."
        )

    ytyp = bpy.context.scene.ytyps.add()
    ytyp.name = asset_name
    archetype = ytyp.new_archetype(ArchetypeType.BASE)
    archetype.name = asset_name
    archetype.asset = root
    archetype.asset_type = AssetType.DRAWABLE
    archetype.asset_name = asset_name
    archetype.physics_dictionary = asset_name
    archetype.texture_dictionary = asset_name
    archetype.lod_dist = ROAD_LOD_DISTANCE

    maps = get_maps(bpy.context, create_if_missing=True)
    map_group = maps.new_group()
    map_group.name = asset_name
    map_data = map_group.new_map()
    map_data.name = asset_name
    entity = map_group.new_entity()
    entity.map_data_uuid = map_data.uuid
    entity.archetype_name = asset_name
    entity.position = gta_origin
    entity.lod_dist = ROAD_LOD_DISTANCE
    entity.rotation = (1.0, 0.0, 0.0, 0.0)
    entity.lod_level = "HD"
    entity.priority_level = "REQUIRED"
    world_bounds_min = tuple(
        gta_origin[index] + bounds_local[f"min_{axis}"]
        for index, axis in enumerate(("x", "y", "z"))
    )
    world_bounds_max = tuple(
        gta_origin[index] + bounds_local[f"max_{axis}"]
        for index, axis in enumerate(("x", "y", "z"))
    )
    map_data.entities_extents_min = world_bounds_min
    map_data.entities_extents_max = world_bounds_max
    map_data.streaming_extents_min = tuple(
        value - ROAD_LOD_DISTANCE for value in world_bounds_min
    )
    map_data.streaming_extents_max = tuple(
        value + ROAD_LOD_DISTANCE for value in world_bounds_max
    )
    map_data.extents_manual = True

    for tile in collision_tile_objects + visual_tile_objects:
        bpy.data.objects.remove(tile, do_unlink=True)

    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    bounds.select_set(True)
    bpy.context.view_layer.objects.active = root

    os.makedirs(output_dir, exist_ok=True)
    game_asset_dir = os.path.join(output_dir, "game_asset")
    os.makedirs(game_asset_dir, exist_ok=True)
    blend_path = os.path.join(output_dir, f"{asset_name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    texture_relative = "//texture_sources/" + os.path.basename(texture_source_path)
    texture_image.filepath = texture_relative
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    texture_image.filepath = dds_path
    try:
        export_result = bpy.ops.sollumz.export_assets(
            directory=game_asset_dir,
            direct_export=True,
            use_custom_settings=True,
            target_formats={"NATIVE"},
            target_versions={"GEN8", "GEN9"},
            limit_to_selected=True,
            exclude_skeleton=False,
            apply_transforms=False,
            mesh_domain="FACE_CORNER",
        )
    finally:
        texture_image.filepath = texture_relative
        if os.path.isfile(dds_path):
            os.remove(dds_path)
    if export_result != {"FINISHED"}:
        raise RuntimeError(f"Sollumz drawable export failed: {export_result}")

    ytyp_result = bpy.ops.sollumz.export_ytyp_io(
        directory=game_asset_dir,
        direct_export=True,
        use_custom_settings=True,
        target_formats={"NATIVE"},
        target_versions={"GEN8", "GEN9"},
    )
    ymap_result = bpy.ops.sollumz.export_ymap(
        directory=game_asset_dir,
        direct_export=True,
        use_custom_settings=True,
        target_formats={"NATIVE"},
        target_versions={"GEN8", "GEN9"},
    )
    if ytyp_result != {"FINISHED"} or ymap_result != {"FINISHED"}:
        raise RuntimeError(
            f"Sollumz map-data export failed: ytyp={ytyp_result}, ymap={ymap_result}"
        )

    outputs = {}
    for version in ("gen8", "gen9"):
        version_dir = os.path.join(game_asset_dir, version)
        expected_files = {
            "ydr": os.path.join(version_dir, f"{asset_name}.ydr"),
            "ytyp": os.path.join(version_dir, f"{asset_name}.ytyp"),
            "ymap": os.path.join(version_dir, f"{asset_name}.ymap"),
        }
        missing = [path for path in expected_files.values() if not os.path.isfile(path)]
        if missing:
            raise FileNotFoundError(f"Missing Sollumz {version} outputs: {missing}")
        outputs[version] = expected_files

    visual_mesh_count = len(visual_meshes)
    visual_vertex_count = sum(len(mesh.vertices) for mesh in visual_meshes)
    roundtrip = terrain_collision.verify_exported_collision(
        outputs["gen8"],
        asset_name,
        texture_image.name,
        triangle_count,
        bounds_local,
        gta_origin,
        expected_collision_mesh_count=collision_mesh_count,
        require_vehicle_collision=True,
        expected_collision_material_index=TARMAC_MATERIAL_INDEX,
        expected_texture_size=ROAD_TEXTURE_SIZE,
        expected_collision_bound_type=(
            "BOUND_GEOMETRYBVH"
            if collision_bound_type == "bvh"
            else "BOUND_GEOMETRY"
        ),
    )
    return {
        "blend": blend_path,
        "texture_source": texture_source_path,
        "outputs": outputs,
        "roundtrip": roundtrip,
        "bounds_local": bounds_local,
        "minimum_visual_ground_clearance": minimum_visual_clearance,
        "minimum_collision_ground_clearance": minimum_collision_clearance,
        "triangle_count": triangle_count,
        "tile_metrics": tile_metrics,
        "visual_mesh_count": visual_mesh_count,
        "visual_vertex_count": visual_vertex_count,
        "visual_triangle_count": visual_triangle_count,
        "collision_bound_type": collision_bound_type,
    }


def build_scene(
    input_blend,
    input_manifest,
    output_dir,
    asset_name,
    road_clearance_reduction,
    minimum_road_ground_clearance,
    road_dissolve_angle,
    road_visual_dissolve_angle,
    road_smoothing_iterations,
    road_height_offset_gta,
    tile_divisions,
    collision_bound_type,
):
    manifest = read_json(input_manifest)
    if manifest.get("status") != "terrain-preview-not-game-ready":
        raise ValueError("Input manifest is not a terrain-preview manifest.")
    if not os.path.isfile(input_blend):
        raise FileNotFoundError(f"Road preview blend not found: {input_blend}")

    base_manifest_path = os.path.join(
        os.path.dirname(SCRIPT_DIR),
        manifest["source"]["base_city_manifest"],
    )
    base_manifest = read_json(base_manifest_path)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(input_blend))
    source = bpy.data.objects.get(ROAD_OBJECT_NAME)
    if source is None or source.type != "MESH":
        raise ValueError(f"The input Blender scene has no {ROAD_OBJECT_NAME} mesh.")
    if not source.data.polygons:
        raise ValueError("The road source mesh is empty.")
    terrain = bpy.data.objects.get("tula_terrain_preview")
    if terrain is None or terrain.type != "MESH":
        raise ValueError("The input Blender scene has no tula_terrain_preview mesh.")
    terrain_tree = BVHTree.FromObject(
        terrain,
        bpy.context.evaluated_depsgraph_get(),
    )

    origin = manifest["world_origin"]["gta_world"]
    if origin.get("spawn_changed"):
        raise ValueError("The source manifest unexpectedly indicates that spawn changed.")
    clip = manifest["terrain_mesh"]["clip_bounds_local"]
    bounds = (
        float(clip["min_x"]),
        float(clip["max_x"]),
        float(clip["min_y"]),
        float(clip["max_y"]),
    )
    source_vertices = [
        tuple(
            source.matrix_world @ vertex.co
            - Vector((0.0, 0.0, road_clearance_reduction))
        )
        for vertex in source.data.vertices
    ]
    source_faces = [
        tuple(polygon.vertices)
        for polygon in source.data.polygons
    ]
    smooth_road_vertex_elevation(
        source_vertices,
        source_faces,
        road_smoothing_iterations,
    )
    source_vertices = [
        (x, y, z + road_height_offset_gta)
        for x, y, z in source_vertices
    ]
    for x, y, z in source_vertices:
        if not all(math.isfinite(value) for value in (x, y, z)):
            raise ValueError("Road source mesh contains a non-finite vertex.")
        if (
            x < bounds[0] - 0.05
            or x > bounds[1] + 0.05
            or y < bounds[2] - 0.05
            or y > bounds[3] + 0.05
        ):
            raise ValueError("Road source mesh extends beyond the sector clip boundary.")

    tiles = partition_road_faces(
        source_vertices,
        source_faces,
        bounds,
        divisions=tile_divisions,
    )
    if sum(len(faces) for faces in tiles.values()) != len(source_faces):
        raise RuntimeError("Road collision partitioning dropped source faces.")
    collection = bpy.context.scene.collection
    collision_tile_objects = []
    visual_tile_objects = build_visual_road_tiles(
        source_vertices,
        source_faces,
        source.data,
        bounds,
        tile_divisions,
        collection,
        road_visual_dissolve_angle,
    )
    for tile_x, tile_y in sorted(tiles):
        face_indices = tiles[(tile_x, tile_y)]
        collision_name = f"road_collision_tile_{tile_x}_{tile_y}"
        collision_mesh = create_road_tile_mesh(
            collision_name,
            source_vertices,
            face_indices,
            source.data,
        )
        collision_tile_objects.append(
            simplify_road_tile(
                collision_mesh,
                collision_name,
                collection,
                road_dissolve_angle,
            )
        )

    retained_tiles = collision_tile_objects + visual_tile_objects
    for obj in list(bpy.context.scene.objects):
        if obj not in retained_tiles:
            bpy.data.objects.remove(obj, do_unlink=True)

    sys.path.insert(0, os.path.abspath(os.path.join(SCRIPT_DIR, "..", "tools")))
    import addon_utils
    addon_utils.enable("Sollumz", default_set=True, persistent=True)
    from Sollumz.sollumz_properties import SollumType

    texture_image, texture_source_path, dds_path = create_asphalt_texture(
        asset_name,
        output_dir,
    )
    texture_name = texture_image.name
    results = create_asset(
        collision_tile_objects,
        visual_tile_objects,
        terrain_tree,
        output_dir,
        asset_name,
        texture_image,
        texture_source_path,
        dds_path,
        manifest,
        road_clearance_reduction,
        minimum_road_ground_clearance,
        collision_bound_type,
    )

    result_manifest = {
        "name": "Tula center road collision POC",
        "status": "exported-not-game-tested",
        "source": {
            "preview_blend": os.path.relpath(input_blend, SCRIPT_DIR),
            "preview_manifest": os.path.relpath(input_manifest, SCRIPT_DIR),
            "dem_product": manifest["source"]["dem_product"],
            "dem_resolution_m": manifest["source"]["resolution_m"],
            "boundary_geojson": manifest["source"]["clip_boundary_geojson"],
            "road_object": ROAD_OBJECT_NAME,
            "base_manifest": os.path.relpath(base_manifest_path, os.path.dirname(SCRIPT_DIR)),
            "road_way_count": int(base_manifest["counts"]["roads"]),
            "bridge_ways_excluded": True,
            "attribution": base_manifest["source"]["attribution"],
            "license": base_manifest["source"]["license"],
        },
        "asset": {
            "name": asset_name,
            "format": (
                "YDR drawable with tiled embedded BoundComposite / "
                + (
                    "BoundGeometryBVH"
                    if collision_bound_type == "bvh"
                    else "BoundGeometry"
                )
                + " collision"
            ),
            "collision_bound_type": (
                "BOUND_GEOMETRYBVH"
                if collision_bound_type == "bvh"
                else "BOUND_GEOMETRY"
            ),
            "collision_material": "TARMAC",
            "ped_collision_enabled": True,
            "vehicle_collision_enabled": True,
            "vehicle_collision_flag": (
                "vehicle_bvh"
                if collision_bound_type == "bvh"
                else "vehicle_not_bvh"
            ),
            "vehicle_bvh_collision_enabled": collision_bound_type == "bvh",
            "entity_origin_gta": [
                float(origin["x"]),
                float(origin["y"]),
                float(origin["z"]),
            ],
            "spawn_changed": False,
            "source_mesh_vertices": len(source_vertices),
            "source_mesh_triangles": len(source_faces),
            "simplified_collision_triangles": results["triangle_count"],
            "collision_mesh_count": len(results["tile_metrics"]),
            "tile_divisions": tile_divisions,
            "dissolve_angle_degrees": road_dissolve_angle,
            "visual_mesh_count": results["visual_mesh_count"],
            "visual_mesh_vertices": results["visual_vertex_count"],
            "visual_mesh_triangles": results["visual_triangle_count"],
            "visual_dissolve_angle_degrees": road_visual_dissolve_angle,
            "visual_simplification_scope": "global-before-tile-partition",
            "visual_smooth_shading": True,
            "visual_normal_policy": "area-weighted-across-tiles-by-position",
            "vertex_weld_tolerance": ROAD_WELD_TOLERANCE,
            "road_clearance_reduction_gta": road_clearance_reduction,
            "road_smoothing_iterations": road_smoothing_iterations,
            "road_height_offset_gta": road_height_offset_gta,
            "minimum_required_ground_clearance_gta": (
                minimum_road_ground_clearance
            ),
            "minimum_visual_ground_clearance_gta": results[
                "minimum_visual_ground_clearance"
            ],
            "minimum_collision_ground_clearance_gta": results[
                "minimum_collision_ground_clearance"
            ],
            "maximum_collision_vertices_per_mesh": MAX_BOUND_VERTICES,
            "bounds_local": results["bounds_local"],
            "tiles": results["tile_metrics"],
            "roundtrip_validation": results["roundtrip"],
            "texture": {
                "mode": "embedded in YDR",
                "name": texture_name,
                "resolution": [ROAD_TEXTURE_SIZE, ROAD_TEXTURE_SIZE],
                "repeat_world_units": ROAD_TEXTURE_REPEAT_UNITS,
            },
        },
        "outputs": {
            "blend": os.path.relpath(results["blend"], SCRIPT_DIR),
            "texture_source": os.path.relpath(results["texture_source"], SCRIPT_DIR),
            "gen8": {
                key: os.path.relpath(path, SCRIPT_DIR)
                for key, path in results["outputs"]["gen8"].items()
            },
            "gen9": {
                key: os.path.relpath(path, SCRIPT_DIR)
                for key, path in results["outputs"]["gen9"].items()
            },
        },
        "not_ready": [
            "road collision has only been checked through offline Sollumz round-trip validation",
            "driving, tire grip, pedestrian movement, and streaming require an in-game test",
            "bridge decks are intentionally excluded and need their own collision stage",
            "the road network is OSM-derived and is not a lane-level or surveyed road surface",
            "the source terrain is a Copernicus DSM, not bare-earth survey data",
        ],
    }
    manifest_path = os.path.join(output_dir, f"{asset_name}_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as file:
        json.dump(result_manifest, file, ensure_ascii=False, indent=2)
        file.write("\n")

    print("ROAD_COLLISION_POC_OK")
    print("SOURCE_ROADS", len(source_vertices), "vertices", len(source_faces), "triangles")
    print(
        "ROAD_COLLISION",
        results["triangle_count"],
        "triangles",
        len(results["tile_metrics"]),
        "tiles",
    )
    print(
        "ROAD_VISUAL",
        results["visual_triangle_count"],
        "triangles",
        results["visual_mesh_count"],
        "meshes",
    )
    print("ROUNDTRIP", json.dumps(results["roundtrip"], sort_keys=True))
    print("OUTPUT", output_dir)


def main():
    args = parse_arguments()
    input_blend = os.path.abspath(args.input_blend)
    input_manifest = os.path.abspath(args.input_manifest)
    output_dir = os.path.abspath(args.output_dir)
    if (
        not math.isfinite(args.road_clearance_reduction)
        or args.road_clearance_reduction < 0.0
    ):
        raise ValueError("--road-clearance-reduction must be non-negative and finite.")
    if (
        not math.isfinite(args.minimum_road_ground_clearance)
        or args.minimum_road_ground_clearance <= 0.0
    ):
        raise ValueError(
            "--minimum-road-ground-clearance must be positive and finite."
        )
    if (
        not math.isfinite(args.road_dissolve_angle)
        or args.road_dissolve_angle <= 0.0
        or not math.isfinite(args.road_visual_dissolve_angle)
        or args.road_visual_dissolve_angle <= 0.0
    ):
        raise ValueError("Road dissolve angles must be positive and finite.")
    if args.road_smoothing_iterations < 0:
        raise ValueError("--road-smoothing-iterations must not be negative.")
    if not 1 <= args.tile_divisions <= 32:
        raise ValueError("--tile-divisions must be between 1 and 32.")
    if (
        not math.isfinite(args.road_height_offset_gta)
        or args.road_height_offset_gta < 0.0
    ):
        raise ValueError("--road-height-offset-gta must be non-negative and finite.")
    if not os.path.isfile(input_manifest):
        raise FileNotFoundError(f"Road preview manifest not found: {input_manifest}")

    sys.path.insert(0, os.path.abspath(os.path.join(SCRIPT_DIR, "..", "tools")))
    import addon_utils
    addon_utils.enable("Sollumz", default_set=True, persistent=True)
    build_scene(
        input_blend,
        input_manifest,
        output_dir,
        args.asset_name,
        args.road_clearance_reduction,
        args.minimum_road_ground_clearance,
        args.road_dissolve_angle,
        args.road_visual_dissolve_angle,
        args.road_smoothing_iterations,
        args.road_height_offset_gta,
        args.tile_divisions,
        args.collision_bound_type,
    )


if __name__ == "__main__":
    main()
