import math
import os
import sys

MAP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, MAP_DIR)

import build_tula_pilot_greybox


def main():
    builder = build_tula_pilot_greybox
    assert builder.ARGS.vehicle_road_width_scale == 1.0
    builder.DISTANCE_SCALE = 0.44

    builder.VEHICLE_ROAD_WIDTH_SCALE = 1.0
    original_width = (
        builder.road_width({"highway": "residential"})
        * builder.DISTANCE_SCALE
    )
    assert math.isclose(original_width, 6.0)

    builder.VEHICLE_ROAD_WIDTH_SCALE = 0.65
    default_width = (
        builder.road_width({"highway": "residential"})
        * builder.DISTANCE_SCALE
    )
    tagged_width = (
        builder.road_width({"highway": "primary", "width": "12"})
        * builder.DISTANCE_SCALE
    )
    footway_width = (
        builder.road_width({"highway": "footway"})
        * builder.DISTANCE_SCALE
    )
    assert math.isclose(default_width, 3.9)
    assert math.isclose(tagged_width, 7.8)
    assert math.isclose(footway_width, 0.88)
    print("VEHICLE_ROAD_WIDTH_SCALE_TEST_OK")


if __name__ == "__main__":
    main()
