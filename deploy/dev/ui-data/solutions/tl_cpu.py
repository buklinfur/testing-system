# TL (CPU): counts in a loop; the limit is 1 s CPU (RLIMIT_CPU / isolate kill it first). Bounded by itself:
# stops after 5 s of its own CPU time and prints the answer.
import time
a, b = map(int, input().split())
x = 0
while time.process_time() < 5:
    x += 1
print(a + b)
