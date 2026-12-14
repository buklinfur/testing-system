# OL: prints 1 MB of digits; the output limit is 64 KB. Bounded by itself: 128 lines of 8 KB, then stops.
import sys
a, b = map(int, input().split())
line = "9" * 8191 + "\n"
for _ in range(128):
    sys.stdout.write(line)
