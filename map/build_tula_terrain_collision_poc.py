import argparse
from array import array
import json
import math
import os
import struct
import sys

import bpy


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PREVIEW_BLEND = os.path.join(
    SCRIPT_DIR,
    "tula_city_tiles",
    "center",
    "tula_city_sector_center_terrain_preview.blend",
)
PREVIEW_MANIFEST = os.path.join(
    SCRIPT_DIR,
    "tula_city_tiles",
    "center",
    "tula_city_sector_center_terrain_preview_manifest.json",
)
OUTPUT_DIR = os.path.join(SCRIPT_DIR, "tula_city_tiles", "center", "terrain_collision_poc")
ASSET_NAME = "tula_center_terrain_collision_poc_v1"
MAX_BOUND_VERTICES = 32767
TERRAIN_TEXTURE_SIZE = 512
TERRAIN_TEXTURE_REPEAT_UNITS = 24.0
TERRAIN_LOD_DISTANCE = 1500.0


def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-blend", default=PREVIEW_BLEND)
    parser.add_argument("--input-manifest", default=PREVIEW_MANIFEST)
    parser.add_argument("--output-dir", default=OUTPUT_DIR)
    parser.add_argument("--asset-name", default=ASSET_NAME)
    return parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


def read_json(path):
    with open(path, "r", encoding="utf-8") as file:
        return json.load(file)


def mesh_bounds(mesh):
    coordinates = [vertex.co for vertex in mesh.vertices]
    return {
        "min_x": min(vertex.x for vertex in coordinates),
        "max_x": max(vertex.x for vertex in coordinates),
        "min_y": min(vertex.y for vertex in coordinates),
        "max_y": max(vertex.y for vertex in coordinates),
        "min_z": min(vertex.z for vertex in coordinates),
        "max_z": max(vertex.z for vertex in coordinates),
    }


def encode_dxt1_block(pixels, width, height, block_x, block_y):
    block = []
    for y in range(4):
        source_y = min(block_y * 4 + y, height - 1)
        for x in range(4):
            source_x = min(block_x * 4 + x, width - 1)
            offset = (source_y * width + source_x) * 3
            block.append(tuple(pixels[offset:offset + 3]))

    luminance = [color[0] * 30 + color[1] * 59 + color[2] * 11 for color in block]
    minimum = block[luminance.index(min(luminance))]
    maximum = block[luminance.index(max(luminance))]

    def to_565(color):
        red, green, blue = color
        return (
            (((red * 31 + 127) // 255) << 11)
            | (((green * 63 + 127) // 255) << 5)
            | ((blue * 31 + 127) // 255)
        )

    def from_565(color):
        red = (color >> 11) & 31
        green = (color >> 5) & 63
        blue = color & 31
        return (red * 255 // 31, green * 255 // 63, blue * 255 // 31)

    color0 = to_565(maximum)
    color1 = to_565(minimum)
    if color0 <= color1:
        if color1 < 0xFFFF:
            color0 = color1 + 1
        else:
            color1 = color0 - 1

    endpoint0 = from_565(color0)
    endpoint1 = from_565(color1)
    palette = (
        endpoint0,
        endpoint1,
        tuple((2 * endpoint0[channel] + endpoint1[channel]) // 3 for channel in range(3)),
        tuple((endpoint0[channel] + 2 * endpoint1[channel]) // 3 for channel in range(3)),
    )
    indices = 0
    for index, color in enumerate(block):
        choice = min(
            range(4),
            key=lambda palette_index: sum(
                (color[channel] - palette[palette_index][channel]) ** 2
                for channel in range(3)
            ),
        )
        indices |= choice << (index * 2)

    return struct.pack("<HHI", color0, color1, indices)


def write_dxt1_dds(path, float_pixels, size):
    def to_srgb_byte(value):
        value = min(1.0, max(0.0, value))
        srgb = value * 12.92 if value <= 0.0031308 else 1.055 * value ** (1.0 / 2.4) - 0.055
        return min(255, max(0, int(srgb * 255.0 + 0.5)))

    current_width = size
    current_height = size
    current_pixels = bytearray(current_width * current_height * 3)
    for pixel_index in range(current_width * current_height):
        for channel in range(3):
            current_pixels[pixel_index * 3 + channel] = to_srgb_byte(
                float_pixels[pixel_index * 4 + channel]
            )

    mip_levels = []
    while True:
        mip_levels.append((current_width, current_height, current_pixels))
        if current_width == 1 and current_height == 1:
            break
        next_width = max(1, current_width // 2)
        next_height = max(1, current_height // 2)
        next_pixels = bytearray(next_width * next_height * 3)
        for y in range(next_height):
            for x in range(next_width):
                samples = [
                    ((min(current_height - 1, y * 2 + dy) * current_width
                      + min(current_width - 1, x * 2 + dx)) * 3)
                    for dy in range(2)
                    for dx in range(2)
                ]
                target = (y * next_width + x) * 3
                for channel in range(3):
                    next_pixels[target + channel] = sum(
                        current_pixels[source + channel] for source in samples
                    ) // len(samples)
        current_width, current_height, current_pixels = next_width, next_height, next_pixels

    base_width, base_height, _ = mip_levels[0]
    mip_count = len(mip_levels)
    flags = 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000
    linear_size = max(1, (base_width + 3) // 4) * max(1, (base_height + 3) // 4) * 8
    header = (
        b"DDS "
        + struct.pack("<7I", 124, flags, base_height, base_width, linear_size, mip_count, 0)
        + bytes(44)
        + struct.pack("<8I", 32, 0x4, 0x31545844, 0, 0, 0, 0, 0)
        + struct.pack("<5I", 0x1000 | 0x8 | 0x400000, 0, 0, 0, 0)
    )
    with open(path, "wb") as file:
        file.write(header)
        for width, height, pixels in mip_levels:
            blocks_x = max(1, (width + 3) // 4)
            blocks_y = max(1, (height + 3) // 4)
            for block_y in range(blocks_y):
                for block_x in range(blocks_x):
                    file.write(encode_dxt1_block(pixels, width, height, block_x, block_y))


def create_terrain_diffuse_image(asset_name, output_dir):
    size = TERRAIN_TEXTURE_SIZE
    texture_name = f"{asset_name}_ground"
    texture_source_dir = os.path.join(output_dir, "texture_sources")
    os.makedirs(texture_source_dir, exist_ok=True)
    texture_source_path = os.path.join(texture_source_dir, f"{texture_name}.png")
    dds_path = os.path.join(texture_source_dir, f"{texture_name}.dds")
    image = bpy.data.images.new(texture_name, width=size, height=size, alpha=True)
    pixels = array("f")

    def smoothstep(value):
        return value * value * (3.0 - 2.0 * value)

    def lattice_value(x, y, period):
        value = (x * 374761393 + y * 668265263 + period * 1442695041) & 0xFFFFFFFF
        value = ((value ^ (value >> 13)) * 1274126177) & 0xFFFFFFFF
        value ^= value >> 16
        return value / 4294967295.0

    def value_noise(x, y, period):
        x0 = int(x * period) % period
        y0 = int(y * period) % period
        tx = smoothstep((x * period) % 1.0)
        ty = smoothstep((y * period) % 1.0)
        x1 = (x0 + 1) % period
        y1 = (y0 + 1) % period
        top = lattice_value(x0, y0, period) * (1.0 - tx) + lattice_value(x1, y0, period) * tx
        bottom = lattice_value(x0, y1, period) * (1.0 - tx) + lattice_value(x1, y1, period) * tx
        return top * (1.0 - ty) + bottom * ty

    for y in range(size):
        v = (0 if y == size - 1 else y) / (size - 1)
        for x in range(size):
            u = (0 if x == size - 1 else x) / (size - 1)
            broad = value_noise(u, v, 4)
            medium = value_noise(u, v, 18)
            fine = value_noise(u, v, 72)
            detail = value_noise(u, v, 216)
            soil = min(0.5, max(0.0, (0.43 - broad) * 0.8 + (0.5 - medium) * 0.34))
            brightness = 0.82 + medium * 0.22 + fine * 0.12 + detail * 0.06
            grass_rgb = (0.25, 0.34, 0.19)
            soil_rgb = (0.36, 0.30, 0.21)
            for grass_channel, soil_channel in zip(grass_rgb, soil_rgb):
                pixels.append((grass_channel * (1.0 - soil) + soil_channel * soil) * brightness)
            pixels.append(1.0)

    image.pixels.foreach_set(pixels)
    image.update()
    image.filepath_raw = texture_source_path
    image.file_format = "PNG"
    image.save()

    try:
        write_dxt1_dds(dds_path, pixels, size)
    except Exception:
        os.remove(dds_path)
        raise

    bpy.data.images.remove(image)
    image = bpy.data.images.load(texture_source_path, check_existing=False)
    image.name = texture_name
    return image, texture_source_path, dds_path


def validate_terrain_mesh(mesh, expected):
    if not mesh.vertices or not mesh.polygons:
        raise ValueError("The terrain mesh is empty.")
    if len(mesh.vertices) > MAX_BOUND_VERTICES:
        raise ValueError(
            f"Terrain has {len(mesh.vertices)} vertices; collision bounds support at most "
            f"{MAX_BOUND_VERTICES} per mesh."
        )
    if any(len(polygon.vertices) != 3 for polygon in mesh.polygons):
        raise ValueError("Terrain collision must be triangulated.")
    if any(not all(math.isfinite(value) for value in vertex.co) for vertex in mesh.vertices):
        raise ValueError("Terrain mesh contains a non-finite vertex.")
    mesh.update()
    if any(polygon.area <= 1e-8 for polygon in mesh.polygons):
        raise ValueError("Terrain mesh contains degenerate triangles.")
    if any(polygon.normal.z <= 0.0 for polygon in mesh.polygons):
        raise ValueError("Terrain has downward-facing triangles.")

    bounds = mesh_bounds(mesh)
    expected_bounds = expected["clip_bounds_local"]
    for axis in ("x", "y"):
        if abs(bounds[f"min_{axis}"] - expected_bounds[f"min_{axis}"]) > 0.01:
            raise ValueError(f"Terrain min_{axis} does not match the clipped sector boundary.")
        if abs(bounds[f"max_{axis}"] - expected_bounds[f"max_{axis}"]) > 0.01:
            raise ValueError(f"Terrain max_{axis} does not match the clipped sector boundary.")

    return bounds


def create_empty(name, sollum_type, collection):
    obj = bpy.data.objects.new(name, None)
    obj.sollum_type = sollum_type
    collection.objects.link(obj)
    return obj


def build_scene(input_blend, input_manifest, output_dir, asset_name):
    from Sollumz.sollumz_properties import SollumType, LODLevel, ArchetypeType, AssetType, MaterialType
    from Sollumz.ydr.gta5.shader_materials import create_shader
    from Sollumz.ybn.collision_materials import create_collision_material_from_index
    from Sollumz.tools.boundhelper import apply_flag_preset
    from Sollumz.ymap_next.properties.map import get_maps

    manifest = read_json(input_manifest)
    if manifest.get("status") != "terrain-preview-not-game-ready":
        raise ValueError("Input manifest is not a terrain-preview manifest.")

    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(input_blend))
    source = bpy.data.objects.get("tula_terrain_preview")
    if source is None or source.type != "MESH":
        raise ValueError("The input Blender scene has no tula_terrain_preview mesh.")

    terrain_mesh = source.data.copy()
    terrain_mesh.transform(source.matrix_world)
    terrain_mesh.update()
    mesh_metrics = validate_terrain_mesh(terrain_mesh, manifest["terrain_mesh"])
    if len(terrain_mesh.vertices) != manifest["terrain_mesh"]["vertices"]:
        raise ValueError("Terrain vertex count does not match the preview manifest.")
    if len(terrain_mesh.polygons) != manifest["terrain_mesh"]["faces"]:
        raise ValueError("Terrain face count does not match the preview manifest.")
    terrain_vertex_count = len(terrain_mesh.vertices)
    terrain_triangle_count = len(terrain_mesh.polygons)

    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    collection = bpy.context.scene.collection
    root = create_empty(asset_name, SollumType.DRAWABLE, collection)

    visual_mesh = terrain_mesh.copy()
    visual_mesh.name = f"{asset_name}_visual_mesh"
    visual = bpy.data.objects.new(f"{asset_name}_visual", visual_mesh)
    collection.objects.link(visual)
    visual.sollum_type = SollumType.DRAWABLE_MODEL
    visual.parent = root
    visual.location = (0.0, 0.0, 0.0)
    visual.sz_lods.active_lod_level = "sollumz_veryhigh"
    visual.sz_lods.active_lod_level = "sollumz_high"
    visual.sz_lods.get_lod(LODLevel.HIGH).mesh = visual_mesh
    visual_material = create_shader("gta_default.sps")
    visual_material.name = f"{asset_name}_grey"
    visual_mesh.materials.clear()
    visual_mesh.materials.append(visual_material)
    diffuse_node = visual_material.node_tree.nodes.get("DiffuseSampler")
    if diffuse_node is None:
        raise ValueError("Sollumz's gta_default.sps shader has no DiffuseSampler node.")
    terrain_texture_name = f"{asset_name}_ground"
    terrain_image, texture_source_path, dds_path = create_terrain_diffuse_image(asset_name, output_dir)
    terrain_image.filepath = texture_source_path
    diffuse_node.image = terrain_image
    diffuse_node.texture_properties.embedded = True
    if not visual_mesh.uv_layers:
        uv_layer = visual_mesh.uv_layers.new(name="UVMap 0")
    else:
        uv_layer = visual_mesh.uv_layers.get("UVMap 0")
        if uv_layer is None:
            uv_layer = visual_mesh.uv_layers[0]
            uv_layer.name = "UVMap 0"
    for loop in visual_mesh.loops:
        coordinate = visual_mesh.vertices[loop.vertex_index].co
        uv_layer.data[loop.index].uv = (
            coordinate.x / TERRAIN_TEXTURE_REPEAT_UNITS,
            coordinate.y / TERRAIN_TEXTURE_REPEAT_UNITS,
        )
    if visual_mesh.color_attributes.get("Color 1") is None:
        visual_mesh.color_attributes.new(name="Color 1", type="BYTE_COLOR", domain="CORNER")
    for polygon in visual_mesh.polygons:
        polygon.use_smooth = True

    collision_asset_name = asset_name
    bound_root = create_empty(f"{asset_name}_bounds", SollumType.BOUND_COMPOSITE, collection)
    bound_root.parent = root
    bound_root.location = (0.0, 0.0, 0.0)
    bvh = create_empty(f"{collision_asset_name}_terrain_bvh", SollumType.BOUND_GEOMETRYBVH, collection)
    bvh.parent = bound_root
    bvh.location = (0.0, 0.0, 0.0)
    if not apply_flag_preset(bvh, "General (Default)"):
        raise ValueError("Sollumz's General (Default) collision flag preset is unavailable.")
    if not bvh.composite_flags2.ped:
        raise ValueError("Terrain collision must include player-ped collision.")

    collision_mesh = terrain_mesh.copy()
    collision_mesh.name = f"{collision_asset_name}_mesh"
    collision_mesh.materials.clear()
    collision_material = create_collision_material_from_index(1)
    collision_material.name = f"{collision_asset_name}_concrete"
    collision_material.sollum_type = MaterialType.COLLISION
    collision_mesh.materials.append(collision_material)
    for polygon in collision_mesh.polygons:
        polygon.material_index = 0
        polygon.use_smooth = False

    collision = bpy.data.objects.new(f"{collision_asset_name}_terrain_poly", collision_mesh)
    collection.objects.link(collision)
    collision.sollum_type = SollumType.BOUND_POLY_TRIANGLE
    collision.parent = bvh
    collision.location = (0.0, 0.0, 0.0)

    origin = manifest["world_origin"]["gta_world"]
    gta_origin = (float(origin["x"]), float(origin["y"]), float(origin["z"]))
    if manifest["world_origin"].get("spawn_changed"):
        raise ValueError("The source manifest unexpectedly indicates that spawn changed.")

    ytyp = bpy.context.scene.ytyps.add()
    ytyp.name = asset_name
    archetype = ytyp.new_archetype(ArchetypeType.BASE)
    archetype.name = asset_name
    archetype.asset = root
    archetype.asset_type = AssetType.DRAWABLE
    archetype.asset_name = asset_name
    archetype.physics_dictionary = collision_asset_name
    archetype.texture_dictionary = asset_name
    archetype.lod_dist = TERRAIN_LOD_DISTANCE

    maps = get_maps(bpy.context, create_if_missing=True)
    map_group = maps.new_group()
    map_group.name = asset_name
    map_data = map_group.new_map()
    map_data.name = asset_name
    entity = map_group.new_entity()
    entity.map_data_uuid = map_data.uuid
    entity.archetype_name = asset_name
    entity.position = gta_origin
    entity.lod_dist = TERRAIN_LOD_DISTANCE
    entity.rotation = (1.0, 0.0, 0.0, 0.0)
    entity.lod_level = "HD"
    entity.priority_level = "REQUIRED"
    world_bounds_min = tuple(
        gta_origin[index] + mesh_metrics[f"min_{axis}"]
        for index, axis in enumerate(("x", "y", "z"))
    )
    world_bounds_max = tuple(
        gta_origin[index] + mesh_metrics[f"max_{axis}"]
        for index, axis in enumerate(("x", "y", "z"))
    )
    map_data.entities_extents_min = world_bounds_min
    map_data.entities_extents_max = world_bounds_max
    map_data.streaming_extents_min = tuple(
        value - TERRAIN_LOD_DISTANCE for value in world_bounds_min
    )
    map_data.streaming_extents_max = tuple(
        value + TERRAIN_LOD_DISTANCE for value in world_bounds_max
    )
    map_data.extents_manual = True

    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    bound_root.select_set(True)
    bpy.context.view_layer.objects.active = root

    os.makedirs(output_dir, exist_ok=True)
    game_asset_dir = os.path.join(output_dir, "game_asset")
    os.makedirs(game_asset_dir, exist_ok=True)
    blend_path = os.path.join(output_dir, f"{asset_name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    texture_source_relative = "//texture_sources/" + os.path.basename(texture_source_path)
    terrain_image.filepath = texture_source_relative
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    terrain_image.filepath = dds_path
    try:
        result = bpy.ops.sollumz.export_assets(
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
        terrain_image.filepath = texture_source_relative
        if os.path.isfile(dds_path):
            os.remove(dds_path)
    if result != {"FINISHED"}:
        raise RuntimeError(f"Sollumz drawable export failed: {result}")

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
        raise RuntimeError(f"Sollumz map-data export failed: ytyp={ytyp_result}, ymap={ymap_result}")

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

    roundtrip = verify_exported_collision(
        outputs["gen8"],
        asset_name,
        terrain_texture_name,
        terrain_triangle_count,
        mesh_metrics,
        gta_origin,
    )
    result_manifest = {
        "name": "Tula center terrain collision POC",
        "status": "exported-not-game-tested",
        "source": {
            "preview_blend": os.path.relpath(input_blend, SCRIPT_DIR),
            "preview_manifest": os.path.relpath(input_manifest, SCRIPT_DIR),
            "dem_product": manifest["source"]["dem_product"],
            "dem_resolution_m": manifest["source"]["resolution_m"],
            "boundary_geojson": manifest["source"]["clip_boundary_geojson"],
        },
        "asset": {
            "name": asset_name,
            "format": "YDR drawable with embedded BoundComposite / BoundGeometryBVH",
            "collision_material": "CONCRETE",
            "physics_dictionary": asset_name,
            "texture": {
                "mode": "embedded in YDR",
                "name": terrain_texture_name,
                "resolution": [TERRAIN_TEXTURE_SIZE, TERRAIN_TEXTURE_SIZE],
                "repeat_world_units": TERRAIN_TEXTURE_REPEAT_UNITS,
            },
            "entity_origin_gta": list(gta_origin),
            "spawn_changed": False,
            "source_mesh_vertices": terrain_vertex_count,
            "source_mesh_triangles": terrain_triangle_count,
            "source_mesh_bounds_local": mesh_metrics,
            "roundtrip_validation": roundtrip,
        },
        "outputs": {
            "blend": os.path.relpath(blend_path, SCRIPT_DIR),
            "texture_source": os.path.relpath(texture_source_path, SCRIPT_DIR),
            "gen8": {key: os.path.relpath(path, SCRIPT_DIR) for key, path in outputs["gen8"].items()},
            "gen9": {key: os.path.relpath(path, SCRIPT_DIR) for key, path in outputs["gen9"].items()},
        },
        "not_ready": [
            (
                f"{manifest['source']['dem_product']} at "
                f"{manifest['source']['resolution_m']} m is a DSM, "
                "not surveyed bare-earth terrain"
            ),
            "single CONCRETE collision material is a placeholder for this test",
            "terrain mesh is a coarse open surface and has no collision wall at the sector edge",
            "roads, bridges, water, buildings, and their collision are not included",
            "in-game character movement, streaming, and surface behavior have not been tested",
        ],
    }
    manifest_path = os.path.join(output_dir, f"{asset_name}_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as file:
        json.dump(result_manifest, file, ensure_ascii=False, indent=2)
        file.write("\n")

    print("TERRAIN_COLLISION_POC_OK")
    print("TERRAIN_MESH", terrain_vertex_count, "vertices", terrain_triangle_count, "triangles")
    print("TERRAIN_BOUNDS", json.dumps(mesh_metrics, sort_keys=True))
    print("ROUNDTRIP", json.dumps(roundtrip, sort_keys=True))
    print("OUTPUT", output_dir)


def verify_exported_collision(
    output_files,
    asset_name,
    texture_name,
    expected_triangles,
    expected_bounds,
    expected_origin,
    expected_collision_mesh_count=1,
    require_vehicle_collision=False,
    expected_collision_material_index=None,
    expected_texture_size=TERRAIN_TEXTURE_SIZE,
    expected_collision_bound_type="BOUND_GEOMETRYBVH",
):
    import addon_utils

    game_asset_dir = os.path.dirname(output_files["ydr"])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable("Sollumz", default_set=True, persistent=True)
    from Sollumz.sollumz_properties import AssetType, MaterialType, SollumType
    from Sollumz.ymap_next.properties.map import get_maps
    if expected_collision_bound_type not in {
        "BOUND_GEOMETRY",
        "BOUND_GEOMETRYBVH",
    }:
        raise ValueError(
            f"Unsupported collision bound type: {expected_collision_bound_type}."
        )
    expected_bound_type = getattr(SollumType, expected_collision_bound_type)
    vehicle_collision_flag = (
        "vehicle_bvh"
        if expected_collision_bound_type == "BOUND_GEOMETRYBVH"
        else "vehicle_not_bvh"
    )

    result = bpy.ops.sollumz.import_assets(
        directory=game_asset_dir,
        files=[{"name": os.path.basename(output_files["ydr"])}],
        use_custom_settings=True,
        import_as_asset=False,
        split_by_group=True,
        dwd_import_external_skeleton="NO",
        dwd_import_external_skeleton_saved_path="",
        frag_import_vehicle_windows=False,
        ymap_skip_missing_entities=True,
        ymap_exclude_entities=False,
        ymap_box_occluders=False,
        ymap_model_occluders=False,
        ymap_car_generators=False,
        ymap_instance_entities=True,
        ytyp_mlo_instance_entities=True,
        textures_mode="PACK",
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Sollumz embedded-collision round-trip import failed: {result}")

    roots = [
        obj for obj in bpy.context.scene.objects
        if obj.sollum_type == SollumType.DRAWABLE and obj.name == asset_name
    ]
    if len(roots) != 1:
        raise RuntimeError(f"Expected one imported drawable '{asset_name}', found {len(roots)}.")
    bound_roots = [
        obj for obj in roots[0].children_recursive
        if obj.sollum_type == SollumType.BOUND_COMPOSITE
    ]
    if len(bound_roots) != 1:
        raise RuntimeError(f"Expected one embedded BoundComposite, found {len(bound_roots)}.")
    bound_root = bound_roots[0]
    # GTA stores collision flags on composite child entries, not the container.
    collision_bounds = [
        obj for obj in bound_root.children_recursive
        if obj.sollum_type == expected_bound_type
    ]
    if len(collision_bounds) != expected_collision_mesh_count:
        raise RuntimeError(
            f"Expected {expected_collision_mesh_count} embedded "
            f"{expected_collision_bound_type} bounds, found {len(collision_bounds)}."
        )
    if any(not bound.composite_flags2.ped for bound in collision_bounds):
        raise RuntimeError("Embedded-collision round-trip lost the ped collision include flag.")
    if require_vehicle_collision and any(
        not bound.composite_flags1.map_vehicle for bound in collision_bounds
    ):
        raise RuntimeError(
            "Embedded-collision round-trip lost the map vehicle collision type flag."
        )
    if require_vehicle_collision and any(
        not getattr(bound.composite_flags2, vehicle_collision_flag)
        for bound in collision_bounds
    ):
        raise RuntimeError(
            "Embedded-collision round-trip lost the "
            f"{vehicle_collision_flag} collision include flag."
        )
    if (
        expected_collision_bound_type == "BOUND_GEOMETRY"
        and any(bound.composite_flags2.vehicle_bvh for bound in collision_bounds)
    ):
        raise RuntimeError(
            "Non-BVH collision unexpectedly includes the vehicle BVH collision flag."
        )

    collision_meshes = [
        obj for obj in roots[0].children_recursive
        if obj.type == "MESH"
        and (
            obj.sollum_type == expected_bound_type
            if expected_collision_bound_type == "BOUND_GEOMETRY"
            else obj.sollum_type == SollumType.BOUND_POLY_TRIANGLE
        )
    ]
    if len(collision_meshes) != expected_collision_mesh_count:
        raise RuntimeError(
            f"Expected {expected_collision_mesh_count} collision meshes, "
            f"found {len(collision_meshes)}."
        )

    material_nodes = [
        node
        for obj in roots[0].children_recursive
        if obj.type == "MESH"
        for material in obj.data.materials
        if material and material.node_tree
        for node in material.node_tree.nodes
    ]
    embedded_diffuse_nodes = [
        node
        for node in material_nodes
        if node.type == "TEX_IMAGE"
        and node.sollumz_texture_name == texture_name
        and node.image is not None
        and node.texture_properties.embedded
    ]
    if not embedded_diffuse_nodes:
        raise RuntimeError(
            f"Expected an embedded texture '{texture_name}', but none was found."
        )
    expected_image_size = (expected_texture_size, expected_texture_size)
    if any(
        tuple(node.image.size) != expected_image_size
        for node in embedded_diffuse_nodes
    ):
        raise RuntimeError("An embedded texture has unexpected dimensions.")

    triangle_count = sum(len(mesh.data.polygons) for mesh in collision_meshes)
    if triangle_count != expected_triangles:
        raise RuntimeError(
            f"Collision round-trip changed triangle count: {triangle_count} != {expected_triangles}."
        )
    imported_coordinates = [
        collision_mesh.matrix_world @ vertex.co
        for collision_mesh in collision_meshes
        for vertex in collision_mesh.data.vertices
    ]
    imported_bounds = {
        "min_x": min(vertex.x for vertex in imported_coordinates),
        "max_x": max(vertex.x for vertex in imported_coordinates),
        "min_y": min(vertex.y for vertex in imported_coordinates),
        "max_y": max(vertex.y for vertex in imported_coordinates),
        "min_z": min(vertex.z for vertex in imported_coordinates),
        "max_z": max(vertex.z for vertex in imported_coordinates),
    }
    for key, expected_value in expected_bounds.items():
        if abs(imported_bounds[key] - expected_value) > 0.05:
            raise RuntimeError(
                f"Collision round-trip changed {key}: {imported_bounds[key]} != {expected_value}."
            )
    for mesh in collision_meshes:
        if len(mesh.data.vertices) > MAX_BOUND_VERTICES:
            raise RuntimeError(
                f"Collision mesh has {len(mesh.data.vertices)} vertices; "
                f"maximum is {MAX_BOUND_VERTICES}."
            )
        if any(len(polygon.vertices) != 3 for polygon in mesh.data.polygons):
            raise RuntimeError("Collision round-trip contains non-triangle faces.")
        if not mesh.data.materials or any(
            material.sollum_type != MaterialType.COLLISION
            for material in mesh.data.materials
        ):
            raise RuntimeError("Unexpected collision mesh material state.")
        if expected_collision_material_index is not None and any(
            material.collision_properties.collision_index != expected_collision_material_index
            for material in mesh.data.materials
        ):
            raise RuntimeError("Collision round-trip changed the material index.")

    result = bpy.ops.sollumz.import_assets(
        directory=game_asset_dir,
        files=[{"name": os.path.basename(output_files["ytyp"])}],
        use_custom_settings=True,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Sollumz YTYP round-trip import failed: {result}")
    ytyps = [ytyp for ytyp in bpy.context.scene.ytyps if ytyp.name == asset_name]
    if len(ytyps) != 1:
        raise RuntimeError(f"Expected one imported YTYP '{asset_name}', found {len(ytyps)}.")
    archetypes = [item for item in ytyps[0].archetypes if item.name == asset_name]
    if len(archetypes) != 1:
        raise RuntimeError(f"Expected one imported archetype '{asset_name}', found {len(archetypes)}.")
    if (
        archetypes[0].asset_type != AssetType.DRAWABLE
        or archetypes[0].physics_dictionary != asset_name
        or archetypes[0].texture_dictionary != asset_name
    ):
        raise RuntimeError("YTYP does not link the drawable's embedded collision and texture dictionaries.")

    result = bpy.ops.sollumz.import_assets(
        directory=game_asset_dir,
        files=[{"name": os.path.basename(output_files["ymap"])}],
        use_custom_settings=True,
        ymap_skip_missing_entities=False,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Sollumz YMAP round-trip import failed: {result}")
    maps = get_maps(bpy.context)
    map_groups = [group for group in maps.groups if group.name == asset_name]
    entities = [entity for group in map_groups for entity in group.entities if entity.archetype_name == asset_name]
    if len(entities) != 1:
        raise RuntimeError(f"Expected one imported YMAP entity for '{asset_name}', found {len(entities)}.")
    if any(abs(entities[0].position[index] - expected_origin[index]) > 0.01 for index in range(3)):
        raise RuntimeError(f"YMAP entity origin does not match the terrain origin: {tuple(entities[0].position)}.")
    map_data = next(
        (
            map_data
            for group in map_groups
            for map_data in group.maps
            if map_data.uuid == entities[0].map_data_uuid
        ),
        None,
    )
    if map_data is None:
        raise RuntimeError(f"Could not find map data for YMAP entity '{asset_name}'.")
    expected_entities_min = tuple(
        expected_origin[index] + expected_bounds[f"min_{axis}"]
        for index, axis in enumerate(("x", "y", "z"))
    )
    expected_entities_max = tuple(
        expected_origin[index] + expected_bounds[f"max_{axis}"]
        for index, axis in enumerate(("x", "y", "z"))
    )
    expected_streaming_min = tuple(
        value - TERRAIN_LOD_DISTANCE for value in expected_entities_min
    )
    expected_streaming_max = tuple(
        value + TERRAIN_LOD_DISTANCE for value in expected_entities_max
    )
    for actual, expected, label in (
        (map_data.entities_extents_min, expected_entities_min, "entities_extents_min"),
        (map_data.entities_extents_max, expected_entities_max, "entities_extents_max"),
        (map_data.streaming_extents_min, expected_streaming_min, "streaming_extents_min"),
        (map_data.streaming_extents_max, expected_streaming_max, "streaming_extents_max"),
    ):
        if any(abs(actual[index] - expected[index]) > 0.01 for index in range(3)):
            raise RuntimeError(
                f"YMAP {label} does not cover the terrain: {tuple(actual)} != {expected}."
            )

    return {
        "passed": True,
        "bound_type": f"embedded {expected_collision_bound_type}",
        "collision_child_flags": {
            "map_vehicle": all(
                bound.composite_flags1.map_vehicle for bound in collision_bounds
            ),
            "ped": all(bound.composite_flags2.ped for bound in collision_bounds),
            "vehicle_bvh": all(
                bound.composite_flags2.vehicle_bvh for bound in collision_bounds
            ),
            "vehicle_not_bvh": all(
                bound.composite_flags2.vehicle_not_bvh
                for bound in collision_bounds
            ),
        },
        "vehicle_collision_flag": vehicle_collision_flag,
        "ped_collision_enabled": all(
            bound.composite_flags2.ped for bound in collision_bounds
        ),
        "vehicle_collision_enabled": all(
            getattr(bound.composite_flags2, vehicle_collision_flag)
            for bound in collision_bounds
        ),
        "vehicle_bvh_collision_enabled": all(
            bound.composite_flags2.vehicle_bvh for bound in collision_bounds
        ),
        "bound_count": len(collision_bounds),
        "collision_mesh_count": len(collision_meshes),
        "triangle_count": triangle_count,
        "bounds_local": imported_bounds,
        "physics_dictionary": archetypes[0].physics_dictionary,
        "embedded_texture": {
            "name": embedded_diffuse_nodes[0].sollumz_texture_name,
            "resolution": list(embedded_diffuse_nodes[0].image.size),
            "texture_dictionary": archetypes[0].texture_dictionary,
            "material_node_count": len(embedded_diffuse_nodes),
        },
        "ymap_entity_origin_gta": list(entities[0].position),
        "ymap_entities_extents": {
            "min": list(map_data.entities_extents_min),
            "max": list(map_data.entities_extents_max),
        },
    }


def main():
    args = parse_arguments()
    input_blend = os.path.abspath(args.input_blend)
    input_manifest = os.path.abspath(args.input_manifest)
    output_dir = os.path.abspath(args.output_dir)

    if not os.path.isfile(input_blend):
        raise FileNotFoundError(f"Terrain preview blend not found: {input_blend}")
    if not os.path.isfile(input_manifest):
        raise FileNotFoundError(f"Terrain preview manifest not found: {input_manifest}")

    sys.path.insert(0, os.path.abspath(os.path.join(SCRIPT_DIR, "..", "tools")))
    import addon_utils
    addon_utils.enable("Sollumz", default_set=True, persistent=True)
    build_scene(input_blend, input_manifest, output_dir, args.asset_name)


if __name__ == "__main__":
    main()
