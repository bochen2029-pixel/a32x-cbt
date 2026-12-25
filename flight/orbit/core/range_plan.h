// range_plan.h — where the Range is and how the way through it runs (handoff/MOUNTAINS.md): the numbers the tool that makes the mountains
// (tools/range_make.cpp) and the core that has them share. Everything in it is chosen. MIT.
//
// The Range has a level map of its own: x east and y north of its middle, m, a place's by the plumb line onto the plane that touches the sphere
// there. Thirty kilometres out that is 11 cm from the ground's own measure, and nobody else has to know.
#pragma once

namespace oc {

constexpr double RANGE_LAT = 37.5, RANGE_LON = -105.5;   // deg: the high country between the Rio Grande and the plains, 930 km from 17C
constexpr int RANGE_CELLS = 2048;                        // the table's side
constexpr double RANGE_CELL = 32;                        // m between its places
constexpr double RANGE_HALF = RANGE_CELLS / 2 * RANGE_CELL;   // m: the table's first column stands this far west of the middle, its first row this far south
constexpr double RANGE_OUT = 31000;                      // m from the middle: beyond it there is nothing but the plain

// The Way through, a loop: up the broad valley, through the gorge, over the lake, up past the glacier to the pass, and down the long valley to where
// it began. The line is a river's, but over the pass. It is drawn toward these places and not through them (a cubic B-spline), so that its bends are
// as even as a flight's: none tighter than some nine hundred metres. Each place's height is the water's (or the ground's), its floor half as wide as the
// valley's level ground, its rim how high over the water the walls of an inner gorge go, and over how far, before the mountain leans back.
struct RangePlace { double x, y, z, floor, rim, run; };
const RangePlace RANGE_WAY[] = {
    // the broad valley, north along its river
    {9080, -6240, 284, 900, 0, 0},
    {8870, -5260, 289, 883, 0, 0},
    {8750, -4280, 294, 866, 0, 0},
    {8610, -3280, 299, 849, 0, 0},
    {8470, -2310, 304, 832, 0, 0},
    {8330, -1320, 310, 800, 8, 19},
    {8190, -320, 316, 729, 37, 83},
    {8050, 650, 323, 660, 66, 146},
    {7920, 1650, 329, 584, 104, 201},
    {7770, 2620, 338, 482, 195, 204},
    {7670, 3610, 346, 378, 287, 208},
    // the narrows, and the gorge: four bends of nine hundred metres
    {7370, 4630, 357, 263, 426, 185},
    {8040, 5440, 372, 167, 567, 147},
    {8660, 6280, 395, 157, 595, 137},
    {8270, 7350, 418, 148, 623, 128},
    {7220, 7550, 441, 144, 635, 123},
    {6220, 7510, 463, 142, 641, 120},
    {5390, 8240, 486, 141, 647, 116},
    {5430, 9280, 509, 141, 641, 116},
    {5620, 10280, 531, 142, 625, 117},
    {4860, 11150, 553, 144, 609, 119},
    {3820, 10920, 575, 150, 570, 127},
    {2990, 10240, 599, 162, 497, 146},
    {1990, 10580, 619, 247, 351, 184},
    // the lake, behind its sill
    {1030, 10800, 700, 443, 207, 243},
    {10, 10830, 700, 517, 164, 254},
    {-960, 10690, 700, 572, 136, 260},
    {-1920, 10360, 700, 600, 127, 260},
    {-2790, 9890, 700, 592, 123, 258},
    {-3570, 9260, 700, 501, 135, 253},
    {-4220, 8490, 710, 397, 188, 250},
    // up past the glacier
    {-4740, 7650, 769, 337, 234, 255},
    {-5190, 6750, 844, 290, 272, 261},
    {-5550, 5830, 1001, 285, 290, 270},
    {-5820, 4870, 1160, 281, 308, 279},
    {-6000, 3880, 1383, 276, 298, 276},
    {-6090, 2900, 1612, 272, 285, 272},
    {-6080, 1890, 1864, 251, 235, 255},
    {-5980, 910, 2123, 223, 167, 232},
    // the pass between two peaks
    {-5790, -80, 2321, 180, 59, 170},
    // the pass between two peaks, and over it
    {-5480, -1020, 2273, 169, 64, 161},
    {-5120, -1950, 2017, 156, 102, 167},
    {-4610, -2820, 1744, 150, 126, 173},
    {-3920, -3540, 1461, 150, 137, 178},
    {-3070, -4080, 1239, 156, 144, 184},
    {-2160, -4460, 1043, 164, 149, 189},
    // down the long valley
    {-1220, -4820, 926, 178, 143, 197},
    {-370, -5350, 821, 192, 135, 205},
    {490, -5830, 729, 207, 125, 212},
    {1450, -6170, 656, 223, 113, 216},
    {2410, -6350, 584, 239, 101, 220},
    {3410, -6510, 526, 275, 85, 220},
    {4360, -6780, 469, 311, 68, 220},
    {5280, -7190, 422, 356, 48, 177},
    {6180, -7630, 386, 408, 24, 87},
    // and round into the broad one
    {7110, -7970, 350, 462, 0, 0},
    {8140, -7970, 322, 622, 0, 0},
    {8950, -7270, 300, 767, 0, 0},
};
const int RANGE_WAY_PLACES = sizeof RANGE_WAY / sizeof RANGE_WAY[0];
// And the river's way on from the broad valley, out of the mountains to the plain.
const RangePlace RANGE_OUTLET[] = {
    {8900, -5300, 288, 880, 0, 0},
    {9500, -8300, 280, 1000, 0, 0},
    {11900, -11700, 246, 1200, 0, 0},
    {15400, -15900, 182, 1500, 0, 0},
    {20000, -20200, 88, 2200, 0, 0},
    {25800, -24600, 8, 3200, 0, 0},
};
const int RANGE_OUTLET_PLACES = sizeof RANGE_OUTLET / sizeof RANGE_OUTLET[0];
constexpr double RANGE_START_X = 13050, RANGE_START_Y = -13060, RANGE_AHEAD_X = 9500, RANGE_AHEAD_Y = -7700;   // m: where a flight through it starts, in the valley's mouth, and what it flies at
constexpr double RANGE_LAKE = 700;                       // m: the lake's water

}   // namespace oc
