import collections
import math
import os
import sys
import unittest


MAP_DIRECTORY = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "map",
)
sys.path.insert(0, MAP_DIRECTORY)

import build_tula_pilot_greybox as generator


def area_of_triangles(points, triangles):
    return sum(
        abs(
            (points[b][0] - points[a][0]) * (points[c][1] - points[a][1])
            - (points[b][1] - points[a][1]) * (points[c][0] - points[a][0])
        ) * 0.5
        for a, b, c in triangles
    )


class TulaBoundaryClipTests(unittest.TestCase):
    def setUp(self):
        self.boundary = generator.build_boundary_geometry([
            [
                [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)],
                [(4, 4), (6, 4), (6, 6), (4, 6), (4, 4)],
            ],
            [
                [(20, 0), (30, 0), (30, 10), (20, 10), (20, 0)],
            ],
        ])

    def test_point_classification_respects_components_and_holes(self):
        self.assertTrue(generator.point_in_boundary((2, 2), self.boundary))
        self.assertFalse(generator.point_in_boundary((5, 5), self.boundary))
        self.assertTrue(generator.point_in_boundary((25, 5), self.boundary))
        self.assertFalse(generator.point_in_boundary((15, 5), self.boundary))

    def test_polyline_is_split_at_component_and_hole_edges(self):
        paths = generator.clip_polyline_to_boundary(
            [(-1, 5), (11, 5)],
            self.boundary,
        )
        self.assertEqual(len(paths), 2)
        expected = [
            [(0, 5), (4, 5)],
            [(6, 5), (10, 5)],
        ]
        for actual_path, expected_path in zip(paths, expected):
            self.assertEqual(len(actual_path), len(expected_path))
            for actual, expected_point in zip(actual_path, expected_path):
                self.assertAlmostEqual(actual[0], expected_point[0])
                self.assertAlmostEqual(actual[1], expected_point[1])

        second_component = generator.clip_polyline_to_boundary(
            [(15, 5), (25, 5)],
            self.boundary,
        )
        self.assertEqual(len(second_component), 1)
        self.assertAlmostEqual(second_component[0][0][0], 20)
        self.assertAlmostEqual(second_component[0][-1][0], 25)

    def test_polygon_intersection_preserves_holes_and_exact_edges(self):
        clipped = generator.clip_polygon_region_to_boundary(
            [(2, 2), (8, 2), (8, 8), (2, 8)],
            [],
            self.boundary,
        )
        self.assertIsNotNone(clipped)
        self.assertAlmostEqual(area_of_triangles(*clipped), 32.0, places=5)

        clipped_at_edge = generator.clip_polygon_region_to_boundary(
            [(-1, 2), (5, 2), (5, 8), (-1, 8)],
            [],
            self.boundary,
        )
        self.assertIsNotNone(clipped_at_edge)
        self.assertAlmostEqual(
            area_of_triangles(*clipped_at_edge),
            28.0,
            places=5,
        )

    def test_polygon_enclosing_components_keeps_only_boundary_area(self):
        clipped = generator.clip_polygon_region_to_boundary(
            [(-1, -1), (31, -1), (31, 11), (-1, 11)],
            [],
            self.boundary,
        )
        self.assertIsNotNone(clipped)
        self.assertAlmostEqual(area_of_triangles(*clipped), 196.0, places=5)

    def test_clipped_water_area_preserves_its_inner_ring(self):
        clipped = generator.clip_polygon_region_to_boundary(
            [(-1, 2), (8, 2), (8, 8), (-1, 8)],
            [[(1, 4), (3, 4), (3, 6), (1, 6)]],
            self.boundary,
        )
        self.assertIsNotNone(clipped)
        self.assertAlmostEqual(area_of_triangles(*clipped), 40.0, places=5)

    def test_clipped_extrusion_has_no_open_or_internal_edges(self):
        clipped = generator.clip_polygon_region_to_boundary(
            [(2, 2), (8, 2), (8, 8), (2, 8)],
            [],
            self.boundary,
        )
        vertices = []
        faces = []
        generator.append_extruded_triangles(
            vertices,
            faces,
            clipped[0],
            clipped[1],
            3.0,
        )
        edge_counts = collections.Counter()
        for face in faces:
            for start, end in zip(face, face[1:] + face[:1]):
                edge_counts[tuple(sorted((start, end)))] += 1
        self.assertTrue(edge_counts)
        self.assertTrue(all(count == 2 for count in edge_counts.values()))

    def test_ribbon_surface_is_clipped_at_outer_boundary_and_hole(self):
        vertices = []
        faces = []
        generator.append_ribbon(
            vertices,
            faces,
            [(1, 0), (9, 0)],
            4.0,
            0.0,
            boundary=self.boundary,
        )
        self.assertTrue(faces)
        self.assertTrue(all(
            generator.point_in_boundary((vertex[0], vertex[1]), self.boundary)
            for vertex in vertices
        ))

        vertices = []
        faces = []
        generator.append_ribbon(
            vertices,
            faces,
            [(2, 5), (8, 5)],
            2.0,
            0.0,
            [0.0, 6.0],
            self.boundary,
        )
        self.assertTrue(faces)
        for face in faces:
            centroid = (
                sum(vertices[index][0] for index in face) / len(face),
                sum(vertices[index][1] for index in face) / len(face),
            )
            self.assertTrue(generator.point_in_boundary(centroid, self.boundary))
        self.assertTrue(all(math.isfinite(vertex[2]) for vertex in vertices))


if __name__ == "__main__":
    unittest.main(argv=[sys.argv[0]])
