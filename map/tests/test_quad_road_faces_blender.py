import math
import os
import sys

import bpy


MAP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, MAP_DIR)

import build_tula_pilot_greybox
import build_tula_terrain_preview


def polygon_area_2d(vertices, face):
    return abs(sum(
        vertices[face[index]][0] * vertices[face[(index + 1) % len(face)]][1]
        - vertices[face[(index + 1) % len(face)]][0] * vertices[face[index]][1]
        for index in range(len(face))
    )) * 0.5


def main():
    source_vertices = [
        (0.0, 0.0, 0.0),
        (2.0, 0.0, 0.0),
        (0.0, 2.0, 0.0),
        (3.0, 0.0, 0.0),
        (3.0, 3.0, 0.0),
        (0.0, 3.0, 0.0),
    ]
    source_faces = [(0, 1, 2), (3, 4, 5, 2)]
    source_area = sum(
        polygon_area_2d(source_vertices, face)
        for face in source_faces
    )
    bridge_attributes = {
        "bridge_path_id": [7] * len(source_vertices),
        "bridge_progress": [0.0, 0.5, 1.0, 0.0, 0.0, 1.0],
    }
    quad_vertices, quad_faces, quad_attributes = (
        build_tula_pilot_greybox.quadify_triangle_faces(
            source_vertices,
            source_faces,
            bridge_attributes,
        )
    )
    assert all(len(face) == 4 for face in quad_faces)
    assert math.isclose(
        sum(polygon_area_2d(quad_vertices, face) for face in quad_faces),
        source_area,
        abs_tol=1e-8,
    )
    assert len(quad_attributes["bridge_path_id"]) == len(quad_vertices)
    assert set(quad_attributes["bridge_path_id"]) == {7}

    mesh = bpy.data.meshes.new("quad_road_test_mesh")
    mesh.from_pydata(
        [
            (0.0, 0.0, 0.0),
            (0.0, 2.0, 0.0),
            (4.0, 2.0, 0.0),
            (4.0, 0.0, 0.0),
        ],
        [],
        [(0, 1, 2, 3)],
    )
    path_ids = mesh.attributes.new(
        name="bridge_path_id",
        type="INT",
        domain="POINT",
    )
    progress = mesh.attributes.new(
        name="bridge_progress",
        type="FLOAT",
        domain="POINT",
    )
    for index, value in enumerate((7, 7, 7, 7)):
        path_ids.data[index].value = value
    for index, value in enumerate((0.0, 0.0, 1.0, 1.0)):
        progress.data[index].value = value
    obj = bpy.data.objects.new("quad_road_test", mesh)
    bpy.context.scene.collection.objects.link(obj)

    result = build_tula_terrain_preview.densify_quad_ribbon_mesh(
        obj,
        max_segment_length=1.0,
        include_bridge_profile=True,
    )
    assert result[1] == len(obj.data.polygons)
    assert all(polygon.loop_total == 4 for polygon in obj.data.polygons)
    assert result[2] <= 1.000001
    assert result[3]["path_ids"]
    assert set(result[3]["path_ids"]) == {7}
    assert math.isclose(result[3]["path_lengths"][7], 4.0, abs_tol=1e-6)
    assert math.isclose(
        sum(polygon.area for polygon in obj.data.polygons),
        8.0,
        abs_tol=1e-6,
    )
    print("QUAD_ROAD_FACES_TEST_OK")


if __name__ == "__main__":
    main()
