import array
import math
import os
import sys
import unittest

import bpy


MAP_DIRECTORY = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "map",
)
sys.path.insert(0, MAP_DIRECTORY)

import build_tula_pilot_greybox as generator
import build_tula_road_collision_poc as road_collision
import build_tula_terrain_preview as preview


class TulaTerrainPreviewTests(unittest.TestCase):
    def setUp(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)

    def test_dem_smoothing_blunts_an_isolated_peak(self):
        elevations = array.array("f", [100.0] * 9)
        elevations[4] = 110.0

        smoothed = preview.smooth_elevation_grid(elevations, 3, 3, 0.5)

        self.assertAlmostEqual(smoothed[4], 106.25)
        self.assertAlmostEqual(smoothed[1], 100.625)
        self.assertAlmostEqual(smoothed[0], 100.3125)
        self.assertEqual(elevations[4], 110.0)

    def test_dem_smoothing_rejects_out_of_range_strength(self):
        with self.assertRaises(ValueError):
            preview.smooth_elevation_grid([1.0, 2.0, 3.0, 4.0], 2, 2, 1.1)

    def test_road_smoothing_reduces_local_height_spikes_without_moving_xy(self):
        vertices = [
            (0.0, 0.0, 0.0),
            (1.0, 0.0, 0.0),
            (1.0, 1.0, 10.0),
            (0.0, 1.0, 0.0),
        ]
        original_xy = [(vertex[0], vertex[1]) for vertex in vertices]
        faces = [(0, 1, 2), (0, 2, 3)]

        road_collision.smooth_road_vertex_elevation(vertices, faces, 2)

        self.assertLess(vertices[2][2], 10.0)
        self.assertEqual(
            [(vertex[0], vertex[1]) for vertex in vertices],
            original_xy,
        )

    def test_triangle_elevation_sampling_matches_mesh_diagonal(self):
        elevation = preview.sample_grid_triangular(
            [0.0, 10.0, 20.0, 30.0],
            2,
            2,
            0.25,
            0.75,
        )

        self.assertAlmostEqual(elevation, 17.5)

    def test_road_visual_mesh_retains_more_detail_than_collision(self):
        size = 8
        vertices = [
            (
                float(column),
                float(row),
                0.01 * math.sin(column * 0.7) * math.sin(row * 0.6),
            )
            for row in range(size)
            for column in range(size)
        ]
        faces = []
        for row in range(size - 1):
            for column in range(size - 1):
                top_left = row * size + column
                bottom_left = (row + 1) * size + column
                bottom_right = bottom_left + 1
                top_right = top_left + 1
                faces.append((top_left, bottom_left, bottom_right, top_right))

        visual_mesh = bpy.data.meshes.new("road_visual_detail_test_mesh")
        visual_mesh.from_pydata(vertices, [], faces)
        visual_mesh.update()
        collision_mesh = visual_mesh.copy()
        visual = road_collision.simplify_road_tile(
            visual_mesh,
            "road_visual_detail_test",
            bpy.context.collection,
            road_collision.ROAD_VISUAL_DISSOLVE_ANGLE_DEGREES,
        )
        collision = road_collision.simplify_road_tile(
            collision_mesh,
            "road_collision_detail_test",
            bpy.context.collection,
            road_collision.ROAD_DISSOLVE_ANGLE_DEGREES,
        )

        self.assertGreater(
            len(visual.data.polygons),
            len(collision.data.polygons),
        )

    def test_terrain_triangles_clip_to_sector_bounds_with_interpolated_heights(self):
        vertices, faces = preview.clip_terrain_mesh_to_bounds(
            [
                (-1.0, 0.0, 0.0),
                (2.0, 0.0, 3.0),
                (2.0, 2.0, 5.0),
            ],
            [(0, 1, 2)],
            (0.0, 1.0, 0.0, 1.0),
        )

        self.assertEqual(len(faces), 3)
        self.assertTrue(all(
            0.0 <= vertex[0] <= 1.0 and 0.0 <= vertex[1] <= 1.0
            for vertex in vertices
        ))
        area = 0.0
        for face in faces:
            first, second, third = (vertices[index] for index in face)
            area += abs(
                (second[0] - first[0]) * (third[1] - first[1])
                - (second[1] - first[1]) * (third[0] - first[0])
            ) / 2.0
        self.assertAlmostEqual(area, 11.0 / 12.0)
        corner_heights = {
            (round(vertex[0], 6), round(vertex[1], 6)): vertex[2]
            for vertex in vertices
        }
        self.assertAlmostEqual(corner_heights[(0.0, 0.0)], 1.0)
        self.assertAlmostEqual(corner_heights[(1.0, 1.0)], 3.0)

        outside_vertices, outside_faces = preview.clip_terrain_mesh_to_bounds(
            vertices,
            faces,
            (3.0, 4.0, 0.0, 1.0),
        )
        self.assertEqual(outside_vertices, [])
        self.assertEqual(outside_faces, [])

    def test_building_foundations_accept_triangulated_clipped_caps(self):
        boundary = generator.build_boundary_geometry([[
            [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)],
        ]])
        vertices = []
        faces = []
        generator.append_clipped_extruded_polygon(
            vertices,
            faces,
            [(-1, 2), (5, 2), (5, 8), (-1, 8)],
            [],
            12.0,
            boundary,
        )
        mesh = bpy.data.meshes.new("clipped_building_test_mesh")
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        obj = bpy.data.objects.new("clipped_building_test", mesh)
        bpy.context.collection.objects.link(obj)
        obj["building_count"] = 1

        def sample_elevation(longitude, latitude):
            return longitude * preview.METERS_PER_LAT + latitude * preview.METERS_PER_LAT

        count, vertex_count, clearance = preview.level_building_foundations(
            obj,
            sample_elevation,
            0.0,
            0.0,
            0.0,
            preview.METERS_PER_LAT,
            1.0,
            1.0,
        )

        self.assertEqual(count, 1)
        self.assertGreater(vertex_count, 0)
        self.assertAlmostEqual(clearance, preview.FOUNDATION_CLEARANCE)
        self.assertTrue(all(
            len(polygon.vertices) in (3, 4)
            for polygon in mesh.polygons
        ))

    def test_ribbon_densification_preserves_bridge_metadata_for_mixed_faces(self):
        vertices = [
            (0.0, 0.0, 0.0),
            (0.0, 2.0, 0.0),
            (12.0, 2.0, 1.0),
            (12.0, 0.0, 1.0),
            (14.0, 1.0, 1.5),
        ]
        faces = [(0, 1, 2, 3), (3, 2, 4)]
        mesh = bpy.data.meshes.new("mixed_ribbon_test_mesh")
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        path_attribute = mesh.attributes.new(
            name="bridge_path_id",
            type="INT",
            domain="POINT",
        )
        progress_attribute = mesh.attributes.new(
            name="bridge_progress",
            type="FLOAT",
            domain="POINT",
        )
        for index, (path_id, progress) in enumerate(zip(
            (7, 7, 7, 7, 7),
            (0.0, 0.0, 12.0 / 14.0, 12.0 / 14.0, 1.0),
        )):
            path_attribute.data[index].value = path_id
            progress_attribute.data[index].value = progress
        obj = bpy.data.objects.new("mixed_ribbon_test", mesh)
        bpy.context.collection.objects.link(obj)

        _, face_count, segment_length, profile = preview.densify_ribbon_mesh(
            obj,
            include_bridge_profile=True,
        )

        self.assertGreater(face_count, 0)
        self.assertGreater(segment_length, 0.0)
        self.assertTrue(all(len(polygon.vertices) == 3 for polygon in obj.data.polygons))
        self.assertEqual(len(profile["path_ids"]), len(obj.data.vertices))
        self.assertEqual(set(profile["path_ids"]), {7})
        self.assertAlmostEqual(min(profile["progress"]), 0.0)
        self.assertAlmostEqual(max(profile["progress"]), 1.0)
        self.assertGreater(profile["path_lengths"][7], 0.0)

    def test_ribbon_densification_respects_custom_segment_length(self):
        mesh = bpy.data.meshes.new("ribbon_segment_length_test_mesh")
        mesh.from_pydata(
            [(0.0, 0.0, 0.0), (12.0, 0.0, 0.0), (0.0, 4.0, 0.0)],
            [],
            [(0, 1, 2)],
        )
        mesh.update()
        obj = bpy.data.objects.new("ribbon_segment_length_test", mesh)
        bpy.context.collection.objects.link(obj)

        _, face_count, maximum_segment_length = preview.densify_ribbon_mesh(
            obj,
            max_segment_length=2.0,
        )

        self.assertGreater(face_count, 1)
        self.assertLessEqual(maximum_segment_length, 2.0)

    def test_water_areas_use_component_medians_and_local_terrain_clamp(self):
        mesh = bpy.data.meshes.new("two_water_areas_test_mesh")
        mesh.from_pydata(
            [
                (0.0, 0.0, 0.0),
                (6.0, 0.0, 0.0),
                (6.0, 6.0, 0.0),
                (0.0, 6.0, 0.0),
                (100.0, 0.0, 0.0),
                (106.0, 0.0, 0.0),
                (106.0, 6.0, 0.0),
                (100.0, 6.0, 0.0),
            ],
            [],
            [(0, 1, 2, 3), (4, 5, 6, 7)],
        )
        mesh.update()
        obj = bpy.data.objects.new("two_water_areas_test", mesh)
        bpy.context.collection.objects.link(obj)

        vertex_count, face_count, segment_length = preview.densify_water_area_mesh(
            obj,
            lambda longitude, latitude: longitude,
            0.0,
            0.0,
            0.0,
            1.0,
            1.0,
            1.0,
        )

        self.assertEqual(vertex_count, len(obj.data.vertices))
        self.assertGreater(face_count, 0)
        self.assertGreater(segment_length, 0.0)
        first_area_heights = {
            round(vertex.co.z, 6)
            for vertex in obj.data.vertices
            if vertex.co.x < 50.0
        }
        second_area_heights = {
            round(vertex.co.z, 6)
            for vertex in obj.data.vertices
            if vertex.co.x > 50.0
        }
        self.assertEqual(len(first_area_heights), 2)
        self.assertEqual(len(second_area_heights), 2)
        for actual, expected in zip(sorted(first_area_heights), (4.0, 7.0)):
            self.assertAlmostEqual(actual, expected, places=5)
        for actual, expected in zip(sorted(second_area_heights), (104.0, 107.0)):
            self.assertAlmostEqual(actual, expected, places=5)
        self.assertEqual(obj["water_area_level_count"], 2)
        self.assertEqual(obj["water_area_level_statistic"], "median")
        self.assertAlmostEqual(obj["water_area_max_local_terrain_lift_m"], 3.0)


if __name__ == "__main__":
    unittest.main(argv=[sys.argv[0]])
