#include <cstdio>
#include "geometry.h"
int main() {
    long long x1, y1, x2, y2, x3, y3;
    if (scanf("%lld %lld %lld %lld %lld %lld", &x1, &y1, &x2, &y2, &x3, &y3) != 6) return 1;
    printf("%.6f\n", area(x1, y1, x2, y2, x3, y3));
}
