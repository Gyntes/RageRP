import collections
import math
import os
import sys

import bpy


MAP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, MAP_DIR)

import build_tula_terrain_preview


def main():
    legacy_mesh = bpy.data.meshes.new("legacy_road_test_mesh")
    legacy_mesh.from_pydata(
        [
            (0.0, 0.0, 0.0),
            (4.0, 0.0, 0.0),
            (2.0, 3.0, 0.0),
        ],
        [],
        [(0, 1, 2)],
    )
    legacy_obj = bpy.data.objects.new("legacy_road_test", legacy_mesh)
    bpy.context.scene.collection.objects.link(legacy_obj)
    legacy_result = build_tula_terrain_preview.densify_ribbon_mesh(
        legacy_obj,
        max_segment_length=1.0,
    )
    assert legacy_result == (15, 16, 1.0)

    mesh = bpy.data.meshes.new("conforming_road_test_mesh")
    mesh.from_pydata(
        [
            (0.0, 0.0, 0.0),
            (4.0, 0.0, 0.0),
            (0.0, 1.0, 0.0),
            (4.0, -100.0, 0.0),
        ],
        [],
        [(0, 1, 2), (1, 0, 3)],
    )
    obj = bpy.data.objects.new("conforming_road_test", mesh)
    bpy.context.scene.collection.objects.link(obj)

    build_tula_terrain_preview.densify_ribbon_mesh(
        obj,
        max_segment_length=1.0,
        conform_edges=True,
    )

    edge_face_counts = collections.Counter(
        tuple(sorted(edge))
        for polygon in obj.data.polygons
        for edge in polygon.edge_keys
    )
    shared_boundary = []
    maximum_edge_length = 0.0
    for (first_index, second_index), face_count in edge_face_counts.items():
        first = obj.data.vertices[first_index].co
        second = obj.data.vertices[second_index].co
        edge_length = math.hypot(first.x - second.x, first.y - second.y)
        maximum_edge_length = max(maximum_edge_length, edge_length)
        if (
            abs(first.y) < 1e-7
            and abs(second.y) < 1e-7
            and min(first.x, second.x) >= -1e-7
            and max(first.x, second.x) <= 4.0000001
        ):
            shared_boundary.append(face_count)

    total_area = sum(polygon.area for polygon in obj.data.polygons)
    assert shared_boundary and all(count == 2 for count in shared_boundary)
    assert all(count <= 2 for count in edge_face_counts.values())
    assert maximum_edge_length <= 1.000001
    assert abs(total_area - 202.0) < 1e-3
    print("CONFORMING_RIBBON_TEST_OK")


if __name__ == "__main__":
    main()
