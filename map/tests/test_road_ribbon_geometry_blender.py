import math
import os
import sys

MAP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, MAP_DIR)

import build_tula_pilot_greybox


def main():
    builder = build_tula_pilot_greybox
    builder.DISTANCE_SCALE = 1.0

    vertices = []
    faces = []
    builder.append_ribbon(
        vertices,
        faces,
        [(0.0, 0.0), (10.0, 0.0), (10.0, 10.0)],
        4.0,
        0.0,
    )
    assert len(faces) == 2
    assert all(len(face) == 4 for face in faces)
    corner_width = (
        vertices[1][0] - vertices[4][0],
        vertices[1][1] - vertices[4][1],
    )
    assert math.isclose(abs(corner_width[0]), 4.0, abs_tol=1e-6)
    assert math.isclose(abs(corner_width[1]), 4.0, abs_tol=1e-6)

    vertices = []
    faces = []
    path_ids = []
    progress_values = []
    builder.append_ribbon(
        vertices,
        faces,
        [(0.0, 0.0), (1.0, 0.0), (1.0, 0.0), (2.0, 0.0)],
        4.0,
        0.0,
        z_offsets=[0.0, 0.1, 0.1, 0.2],
        bridge_path_id=7,
        path_progress=[0.0, 0.4, 0.4, 1.0],
        bridge_vertex_path_ids=path_ids,
        bridge_vertex_progress=progress_values,
    )
    assert len(vertices) == 6
    assert len(faces) == 2
    assert len(path_ids) == len(vertices)
    assert progress_values == [0.0, 0.4, 1.0, 0.0, 0.4, 1.0]

    turn_radians = math.radians(170.0)
    vertices = []
    faces = []
    builder.append_ribbon(
        vertices,
        faces,
        [
            (0.0, 0.0),
            (10.0, 0.0),
            (10.0 + 10.0 * math.cos(turn_radians),
             10.0 * math.sin(turn_radians)),
        ],
        4.0,
        0.0,
    )
    corner_offset = math.hypot(
        vertices[1][0] - 10.0,
        vertices[1][1],
    )
    assert corner_offset <= 8.0 + 1e-6
    assert all(math.isfinite(value) for vertex in vertices for value in vertex)
    print("ROAD_RIBBON_GEOMETRY_TEST_OK")


if __name__ == "__main__":
    main()
