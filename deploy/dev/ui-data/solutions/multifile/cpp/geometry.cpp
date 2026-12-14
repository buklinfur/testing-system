#include "geometry.h"
#include <cstdlib>
double area(long long x1, long long y1, long long x2, long long y2, long long x3, long long y3) {
    return std::llabs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2.0;
}
