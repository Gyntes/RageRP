import math
import os
import shutil

import bpy
import bmesh
from mathutils import Vector


ROOT = os.path.dirname(os.path.abspath(__file__))
OBJ_PATH = os.path.join(ROOT, "army_uniform_base.obj")
MTL_PATH = os.path.join(ROOT, "army_uniform_base.mtl")
BLEND_PATH = os.path.join(ROOT, "army_uniform_preview.blend")
RENDER_PATH = os.path.join(ROOT, "army_uniform_preview.png")
MALE_RENDER_PATH = os.path.join(ROOT, "army_uniform_preview_male.png")
FEMALE_RENDER_PATH = os.path.join(ROOT, "army_uniform_preview_female.png")
OBJ_EXPORT_PATH = os.path.join(ROOT, "army_uniform_preview.obj")

DIVISION_NAMES = {
    "military_police": "ВОЕННАЯ ПОЛИЦИЯ",
    "military_commissariat": "ВОЕНКОМАТ",
    "airborne": "ВДВ",
    "medical_service": "МЕДСЛУЖБА",
}

STYLE_NAMES = {
    "service": "СЛУЖЕБНАЯ",
    "field": "ПОЛЕВАЯ",
}

PATCH_CODES = {
      "military_police": "ВП",
      "military_commissariat": "ВК",
      "airborne": "ВДВ",
      "medical_service": "МС",
}


def parse_mtl(path):
    materials = {}
    current_name = None
    with open(path, "r", encoding="utf-8") as material_file:
        for line in material_file:
            parts = line.strip().split()
            if not parts:
                continue
            if parts[0] == "newmtl":
                current_name = parts[1]
                materials[current_name] = (0.5, 0.5, 0.5, 1)
            elif parts[0] == "Kd" and current_name:
                materials[current_name] = tuple(float(value) for value in parts[1:4]) + (1,)
    return materials


def parse_obj(path):
    vertices = []
    groups = {}
    current_group = "default"
    current_material = None
    with open(path, "r", encoding="utf-8") as obj_file:
        for line in obj_file:
            parts = line.strip().split()
            if not parts:
                continue
            if parts[0] == "v":
                vertices.append(tuple(float(value) for value in parts[1:4]))
            elif parts[0] == "g":
                current_group = parts[1]
                groups.setdefault(current_group, [])
            elif parts[0] == "usemtl":
                current_material = parts[1]
            elif parts[0] == "f":
                if current_material is None:
                    raise ValueError("OBJ face is missing a material assignment.")
                face = [int(value.split("/")[0]) - 1 for value in parts[1:]]
                groups.setdefault(current_group, []).append((face, current_material))
    return vertices, groups


def make_materials(material_colors):
    result = {}
    for name, color in material_colors.items():
        material = bpy.data.materials.new(name=name)
        material.diffuse_color = color
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = color
        shader.inputs["Roughness"].default_value = 0.78
        result[name] = material
    return result


def add_field_camo(material):
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    coordinates = nodes.new("ShaderNodeTexCoord")
    pattern = nodes.new("ShaderNodeTexVoronoi")
    pattern.inputs["Scale"].default_value = 42
    pattern.inputs["Randomness"].default_value = 0.9

    separate = nodes.new("ShaderNodeSeparateColor")
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    palette = [
        (0.0, (0.035, 0.055, 0.04, 1)),
        (0.26, (0.085, 0.13, 0.075, 1)),
        (0.52, (0.19, 0.24, 0.13, 1)),
        (0.76, (0.32, 0.34, 0.20, 1)),
    ]
    elements = ramp.color_ramp.elements
    for index, (position, color) in enumerate(palette):
        element = elements[index] if index < 2 else elements.new(position)
        element.position = position
        element.color = color

    links = material.node_tree.links
    links.new(coordinates.outputs["Generated"], pattern.inputs["Vector"])
    links.new(pattern.outputs["Color"], separate.inputs["Color"])
    links.new(separate.outputs["Red"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.9


def make_mesh_object(name, vertices, faces_and_materials, materials, collection):
    used_vertex_ids = sorted({index for face, _ in faces_and_materials for index in face})
    vertex_map = {old_index: new_index for new_index, old_index in enumerate(used_vertex_ids)}
    local_vertices = [vertices[index] for index in used_vertex_ids]
    local_faces = [[vertex_map[index] for index in face] for face, _ in faces_and_materials]

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(local_vertices, [], local_faces)
    mesh.update()

    material_names = []
    for _, material_name in faces_and_materials:
        if material_name not in material_names:
            material_names.append(material_name)
    for material_name in material_names:
        mesh.materials.append(materials[material_name])
    material_indices = {name: index for index, name in enumerate(material_names)}
    for polygon, (_, material_name) in zip(mesh.polygons, faces_and_materials):
        polygon.material_index = material_indices[material_name]

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    add_edge_modifiers(obj)
    return obj


def add_edge_modifiers(obj):
    bevel = obj.modifiers.new("Soft garment edges", "BEVEL")
    bevel.width = 0.006
    bevel.segments = 2
    bevel.limit_method = "ANGLE"
    bevel.angle_limit = math.radians(35)
    normal = obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    normal.keep_sharp = True


def set_collection_render_visible(collection, visible):
    for obj in collection.all_objects:
        obj.hide_render = not visible


def make_female_copy(source, group_name, center_x, row_offset, collection):
    mesh = source.data.copy()
    mesh.name = f"female_{group_name}"
    for vertex in mesh.vertices:
        z = vertex.co.z
        if z > 1.15:
            width_scale = 0.93
        elif z > 0.38:
            width_scale = 1.04
        else:
            width_scale = 0.98
        vertex.co.x = center_x + (vertex.co.x - center_x) * width_scale + 0.35
        vertex.co.y += row_offset
        vertex.co.z *= 0.95
    obj = bpy.data.objects.new(f"female_{group_name}", mesh)
    collection.objects.link(obj)
    add_edge_modifiers(obj)
    return obj


def point_camera(camera, target):
    direction = Vector(target) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def add_text(body, location, size, material, collection):
    curve = bpy.data.curves.new(f"label_{body}", "FONT")
    curve.body = body
    curve.size = size
    curve.align_x = "CENTER"
    curve.extrude = 0.001
    text = bpy.data.objects.new(f"label_{body}", curve)
    collection.objects.link(text)
    text.location = location
    text.rotation_euler = (math.radians(90), 0, 0)
    text.data.materials.append(material)
    return text


def add_area_light(name, location, energy, size, target):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    light = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(light)
    light.location = location
    point_camera(light, target)
    return light


def main():
    if not os.path.isfile(OBJ_PATH) or not os.path.isfile(MTL_PATH):
        raise FileNotFoundError("Run generate_army_uniform_preview.js first.")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    colors = parse_mtl(MTL_PATH)
    vertices, groups = parse_obj(OBJ_PATH)
    materials = make_materials(colors)
    add_field_camo(materials["field_olive"])
    add_field_camo(materials["field_trousers"])

    extra_materials = make_materials({
        "unit_text": (0.90, 0.86, 0.70, 1),
        "name_text": (0.84, 0.65, 0.25, 1),
        "preview_labels": (0.012, 0.015, 0.013, 1),
        "preview_ground": (0.20, 0.23, 0.21, 1),
    })
    materials.update(extra_materials)

    male_root = bpy.data.collections.new("Мужской манекен — предпросмотр")
    female_root = bpy.data.collections.new("Женский манекен — предпросмотр")
    bpy.context.scene.collection.children.link(male_root)
    bpy.context.scene.collection.children.link(female_root)

    male_styles = {}
    female_styles = {}
    male_labels = {}
    female_labels = {}
    for style, label in STYLE_NAMES.items():
        male_style = bpy.data.collections.new(f"Мужской — {label.lower()}")
        female_style = bpy.data.collections.new(f"Женский — {label.lower()}")
        male_label = bpy.data.collections.new(f"Подписи мужских — {label.lower()}")
        female_label = bpy.data.collections.new(f"Подписи женских — {label.lower()}")
        male_root.children.link(male_style)
        female_root.children.link(female_style)
        male_root.children.link(male_label)
        female_root.children.link(female_label)
        male_styles[style] = male_style
        female_styles[style] = female_style
        male_labels[style] = male_label
        female_labels[style] = female_label

    centers = [-6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3]
    row_offset = 3.2
    for index, (group_name, faces) in enumerate(groups.items()):
        if not faces:
            continue
        style, division = group_name.split("_", 1)
        center_x = centers[index]
        male_obj = make_mesh_object(
            group_name, vertices, faces, materials, male_styles[style]
        )
        make_female_copy(
            male_obj,
            group_name,
            center_x,
            row_offset,
            female_styles[style]
        )

        patch_text_x = center_x - 0.33
        add_text(
            PATCH_CODES[division],
            (patch_text_x, -0.145, 1.305),
            0.036,
            materials["unit_text"],
            male_styles[style]
        )
        add_text(
            "ИВАНОВ И.",
            (
                center_x - 0.105,
                -0.218 if style == "field" else -0.185,
                1.407
            ),
            0.024,
            materials["name_text"],
            male_styles[style]
        )
        add_text(
            f"{DIVISION_NAMES[division]}\n{STYLE_NAMES[style]}",
            (center_x, -0.05, 2.35),
            0.14,
            materials["preview_labels"],
            male_labels[style]
        )

        female_center = center_x + 0.35
        add_text(
            PATCH_CODES[division],
            (female_center - 0.33, row_offset - 0.145, 1.305 * 0.95),
            0.034,
            materials["unit_text"],
            female_styles[style]
        )
        add_text(
            "ИВАНОВ И.",
            (
                female_center - 0.105,
                row_offset + (-0.218 if style == "field" else -0.185),
                1.407 * 0.95
            ),
            0.023,
            materials["name_text"],
            female_styles[style]
        )
        add_text(
            f"{DIVISION_NAMES[division]}\n{STYLE_NAMES[style]}",
            (female_center, row_offset - 0.05, 2.35 * 0.95),
            0.13,
            materials["preview_labels"],
            female_labels[style]
        )

    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.005))
    ground = bpy.context.object
    ground.name = "Preview_Ground"
    ground.data.materials.append(materials["preview_ground"])

    camera_data = bpy.data.cameras.new("Uniform_Preview_Camera")
    camera = bpy.data.objects.new("Uniform_Preview_Camera", camera_data)
    bpy.context.scene.collection.objects.link(camera)
    camera_data.type = "ORTHO"
    bpy.context.scene.camera = camera

    add_area_light("Key_Light", (0, -7, 9), 1100, 9, (0, 0, 1))
    add_area_light("Fill_Light", (7, -3, 5), 600, 7, (0, 0, 1))
    add_area_light("Rim_Light", (-6, 4, 7), 750, 6, (0, 1, 1))

    world = bpy.data.worlds.new("Uniform_Preview_World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.18, 0.21, 0.19, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.4
    bpy.context.scene.world = world

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 48
    scene.render.resolution_x = 2200
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = RENDER_PATH
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.camera.data.lens = 50
    scene.render.image_settings.color_mode = "RGBA"

    def render_view(
        target_y,
        target_z,
        camera_y,
        camera_z,
        scale,
        filepath,
        width,
        height,
        target_x=0
    ):
        camera.location = (target_x, camera_y, camera_z)
        point_camera(camera, (target_x, target_y, target_z))
        camera_data.ortho_scale = scale
        scene.render.filepath = filepath
        scene.render.resolution_x = width
        scene.render.resolution_y = height
        bpy.ops.render.render(write_still=True)

    set_collection_render_visible(female_root, False)
    render_view(0, 1.05, -17, 4.2, 14.8, MALE_RENDER_PATH, 2200, 720)
    set_collection_render_visible(male_root, False)
    set_collection_render_visible(female_root, True)
    render_view(row_offset, 1.0, row_offset - 17, 4.2, 14.8, FEMALE_RENDER_PATH, 2200, 720)
    set_collection_render_visible(male_root, True)
    set_collection_render_visible(female_root, False)
    shutil.copyfile(MALE_RENDER_PATH, RENDER_PATH)

    set_collection_render_visible(male_styles["service"], False)
    set_collection_render_visible(male_labels["service"], False)
    set_collection_render_visible(male_styles["field"], True)
    set_collection_render_visible(male_labels["field"], True)
    render_view(
        0, 1.05, -10, 4.2, 8.5,
        os.path.join(ROOT, "army_uniform_rmrp_field_front.png"),
        1800, 1000, target_x=3.6
    )
    set_collection_render_visible(male_labels["field"], False)
    render_view(
        0, 1.05, 10, 4.2, 8.5,
        os.path.join(ROOT, "army_uniform_rmrp_field_back.png"),
        1800, 1000, target_x=3.6
    )

    set_collection_render_visible(male_styles["service"], True)
    set_collection_render_visible(male_labels["service"], True)
    set_collection_render_visible(male_labels["field"], True)
    set_collection_render_visible(female_root, True)
    scene.render.resolution_x = 2200
    scene.render.resolution_y = 720
    scene.render.filepath = RENDER_PATH

    bpy.ops.object.select_all(action="DESELECT")
    model_objects = [
        obj
        for collection in (male_root, female_root)
        for obj in collection.all_objects
        if obj.type == "MESH"
    ]
    for obj in model_objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = model_objects[0]
    bpy.ops.wm.obj_export(
        filepath=OBJ_EXPORT_PATH,
        forward_axis="NEGATIVE_Y",
        up_axis="Z",
        export_selected_objects=True,
        export_materials=True,
        apply_modifiers=True
    )

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(
        f"Saved Blender scene with {len(groups) * 2} static variants, "
        f"{len(vertices)} source vertices and {sum(len(faces) for faces in groups.values())} faces."
    )


if __name__ == "__main__":
    main()
