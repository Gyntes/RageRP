import os
import sys

import bpy

MAP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, MAP_DIR)

import build_tula_road_collision_poc


def point_in_triangle_2d(point, first, second, third):
    denominator = (
        (second.y - third.y) * (first.x - third.x)
        + (third.x - second.x) * (first.y - third.y)
    )
    if abs(denominator) <= 1e-12:
        return False
    alpha = (
        (second.y - third.y) * (point[0] - third.x)
        + (third.x - second.x) * (point[1] - third.y)
    ) / denominator
    beta = (
        (third.y - first.y) * (point[0] - third.x)
        + (first.x - third.x) * (point[1] - third.y)
    ) / denominator
    gamma = 1.0 - alpha - beta
    return min(alpha, beta, gamma) >= -1e-7


def mesh_covers_point(mesh_objects, point):
    for obj in mesh_objects:
        mesh = obj.data
        for polygon in mesh.polygons:
            vertices = [
                mesh.vertices[index].co
                for index in polygon.vertices
            ]
            if point_in_triangle_2d(point, *vertices):
                return True
    return False


def main():
    vertices = [
        (x, y, 0.01 * max(0, x - 1))
        for y in range(3)
        for x in range(3)
    ]
    faces = []
    for y in range(2):
        for x in range(2):
            bottom_left = y * 3 + x
            bottom_right = bottom_left + 1
            top_left = bottom_left + 3
            top_right = top_left + 1
            faces.extend([
                (bottom_left, bottom_right, top_right),
                (bottom_left, top_right, top_left),
            ])

    source_mesh = bpy.data.meshes.new("visual_topology_source")
    source_mesh.from_pydata(vertices, [], faces)
    source_mesh.update()
    source_area = sum(polygon.area for polygon in source_mesh.polygons)

    visual_tiles = build_tula_road_collision_poc.build_visual_road_tiles(
        vertices,
        faces,
        source_mesh,
        bounds=(0.0, 2.0, 0.0, 2.0),
        divisions=2,
        collection=bpy.context.scene.collection,
        dissolve_angle_degrees=0.25,
    )
    visual_area = sum(
        polygon.area
        for obj in visual_tiles
        for polygon in obj.data.polygons
    )
    assert abs(visual_area - source_area) < 1e-5

    for x in (0.25, 0.75, 0.999999, 1.0, 1.000001, 1.25, 1.75):
        for y in (0.25, 0.75, 1.0, 1.25, 1.75):
            assert mesh_covers_point(visual_tiles, (x, y)), (x, y)

    for obj in visual_tiles:
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    bpy.data.meshes.remove(source_mesh)
    print("VISUAL_TILE_TOPOLOGY_TEST_OK")


if __name__ == "__main__":
    main()
