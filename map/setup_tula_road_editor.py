import argparse
import bmesh
import os
import sys

import bpy
from mathutils import Euler, Vector


def repair_road_mesh(obj):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.normal_update()

    degenerate_area_limit = 1e-10
    removed_faces = 0
    degenerate_faces = [
        face for face in bm.faces if face.calc_area() < degenerate_area_limit
    ]
    if degenerate_faces:
        bmesh.ops.delete(bm, geom=degenerate_faces, context="FACES_ONLY")
        removed_faces += len(degenerate_faces)

    faces_to_triangulate = [face for face in bm.faces if len(face.verts) > 3]
    triangulated_faces = len(faces_to_triangulate)
    if faces_to_triangulate:
        bmesh.ops.triangulate(
            bm,
            faces=faces_to_triangulate,
            quad_method="BEAUTY",
            ngon_method="BEAUTY",
        )

    bm.normal_update()
    degenerate_faces = [
        face for face in bm.faces if face.calc_area() < degenerate_area_limit
    ]
    if degenerate_faces:
        bmesh.ops.delete(bm, geom=degenerate_faces, context="FACES_ONLY")
        removed_faces += len(degenerate_faces)

    flipped_faces = 0
    for face in bm.faces:
        if face.normal.z < 0.0:
            face.normal_flip()
            flipped_faces += 1
        face.smooth = True
    bm.normal_update()

    degenerate_faces = [
        face for face in bm.faces if face.calc_area() < degenerate_area_limit
    ]
    if degenerate_faces:
        bmesh.ops.delete(bm, geom=degenerate_faces, context="FACES_ONLY")
        removed_faces += len(degenerate_faces)
        bm.normal_update()

    loose_edges = [edge for edge in bm.edges if not edge.link_faces]
    loose_vertices = [
        vertex
        for vertex in bm.verts
        if not vertex.link_faces
        and all(not edge.link_faces for edge in vertex.link_edges)
    ]
    if loose_edges:
        bmesh.ops.delete(bm, geom=loose_edges, context="EDGES")
    remaining_loose_vertices = [
        vertex for vertex in bm.verts if not vertex.link_edges
    ]
    if remaining_loose_vertices:
        bmesh.ops.delete(bm, geom=remaining_loose_vertices, context="VERTS")

    invalid_faces = [
        face
        for face in bm.faces
        if len(face.verts) != 3
        or face.calc_area() < degenerate_area_limit
        or face.normal.z < -1e-6
    ]
    if invalid_faces:
        non_triangles = sum(1 for face in invalid_faces if len(face.verts) != 3)
        degenerate = sum(
            1
            for face in invalid_faces
            if face.calc_area() < degenerate_area_limit
        )
        downward = sum(1 for face in invalid_faces if face.normal.z < -1e-6)
        bm.free()
        raise ValueError(
            "Road mesh repair left "
            f"{len(invalid_faces)} invalid faces "
            f"(non-triangles={non_triangles}, degenerate={degenerate}, "
            f"downward={downward})."
        )

    bm.to_mesh(mesh)
    mesh.update()
    bm.free()
    return {
        "removed_degenerate_faces": removed_faces,
        "triangulated_faces": triangulated_faces,
        "removed_loose_edges": len(loose_edges),
        "removed_loose_vertices": len(loose_vertices),
        "flipped_faces": flipped_faces,
    }


def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-blend", required=True)
    parser.add_argument("--output-blend", required=True)
    return parser.parse_args(
        sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    )


def main():
    args = parse_arguments()
    source_path = os.path.abspath(args.source_blend)
    output_path = os.path.abspath(args.output_blend)

    if not os.path.isfile(source_path):
        raise FileNotFoundError(f"Road source blend not found: {source_path}")
    if os.path.exists(output_path):
        raise FileExistsError(f"Refusing to overwrite editor blend: {output_path}")

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=source_path)

    scene = bpy.context.scene
    roads = bpy.data.objects.get("pilot_roads")
    terrain = bpy.data.objects.get("tula_terrain_preview")
    if roads is None or roads.type != "MESH" or not roads.data.polygons:
        raise ValueError("Source blend must contain a non-empty pilot_roads mesh.")
    if terrain is None or terrain.type != "MESH":
        raise ValueError("Source blend must contain tula_terrain_preview.")

    repair_counts = repair_road_mesh(roads)

    edit_collection = bpy.data.collections.new("EDIT | Road surface")
    terrain_collection = bpy.data.collections.new("REFERENCE | Terrain")
    context_collection = bpy.data.collections.new("REFERENCE | City context")
    scene.collection.children.link(edit_collection)
    scene.collection.children.link(terrain_collection)
    scene.collection.children.link(context_collection)

    for obj in list(scene.objects):
        target_collection = (
            edit_collection
            if obj == roads
            else terrain_collection
            if obj == terrain
            else context_collection
        )
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
        target_collection.objects.link(obj)

        if obj != roads:
            obj.hide_select = True

    roads.hide_select = False
    terrain_collection.hide_select = True
    context_collection.hide_select = True
    context_collection.hide_viewport = True

    scene.unit_settings.system = "NONE"
    scene.unit_settings.scale_length = 1.0
    scene.cursor.location = (0.0, 0.0, 0.0)

    world_bounds = [
        roads.matrix_world @ Vector(corner)
        for corner in roads.bound_box
    ]
    view_center = sum(world_bounds, Vector()) / len(world_bounds)
    view_distance = max(
        max(point[index] for point in world_bounds)
        - min(point[index] for point in world_bounds)
        for index in range(3)
    ) * 1.25

    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            space.region_3d.view_location = view_center
            space.region_3d.view_rotation = Euler((0.0, 0.0, 0.0)).to_quaternion()
            space.region_3d.view_distance = view_distance
            space.region_3d.view_perspective = "ORTHO"
            space.overlay.show_floor = True
            space.overlay.show_axis_x = True
            space.overlay.show_axis_y = True
            space.shading.type = "SOLID"
            space.shading.color_type = "MATERIAL"
            space.shading.light = "STUDIO"

    bpy.ops.object.select_all(action="DESELECT")
    roads.select_set(True)
    bpy.context.view_layer.objects.active = roads
    roads["editor_note"] = (
        "Edit this mesh in Edit Mode. Keep the object name and object transforms."
    )
    scene["editor_note"] = (
        "Local Blender/GTA units are 1:1. Terrain and city context are references only."
    )

    bpy.ops.wm.save_as_mainfile(filepath=output_path)
    print(
        "ROAD_EDITOR_READY",
        output_path,
        "vertices",
        len(roads.data.vertices),
        "triangles",
        len(roads.data.polygons),
        "repair",
        repair_counts,
    )


if __name__ == "__main__":
    main()
