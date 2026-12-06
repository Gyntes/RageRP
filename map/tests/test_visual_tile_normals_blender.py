import math
import os
import sys

import bpy
from mathutils import Vector

MAP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, MAP_DIR)

import build_tula_road_collision_poc


def create_tile(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.update()
    return mesh


def normal_at(mesh, coordinate):
    for loop in mesh.loops:
        vertex = mesh.vertices[loop.vertex_index]
        if (vertex.co - Vector(coordinate)).length < 1e-6:
            return mesh.corner_normals[loop.index].vector.copy()
    raise AssertionError(f"Shared vertex not found: {coordinate}")


def main():
    left = create_tile(
        "normal_test_left",
        [(-1, 0, 0), (0, 0, 0), (0, 1, 0), (-1, 1, 0), (-2, -2, 0)],
        [(0, 1, 2, 3)],
    )
    right = create_tile(
        "normal_test_right",
        [(0, 0, 0), (1, 0, 0.5), (1, 1, 0.5), (0, 1, 0)],
        [(0, 1, 2, 3)],
    )

    before_angle = math.degrees(normal_at(left, (0, 0, 0)).angle(
        normal_at(right, (0, 0, 0))
    ))
    assert before_angle > 1.0

    build_tula_road_collision_poc.set_shared_visual_tile_normals([left, right])

    for coordinate in ((0, 0, 0), (0, 1, 0)):
        left_normal = normal_at(left, coordinate)
        right_normal = normal_at(right, coordinate)
        assert math.degrees(left_normal.angle(right_normal)) < 0.01
    print("VISUAL_TILE_NORMALS_TEST_OK")


if __name__ == "__main__":
    main()
