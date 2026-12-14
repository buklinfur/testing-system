# TL (wall): waits without using CPU, like a program waiting for input that never comes; the wall limit is 3 s.
# Bounded by itself: sleeps 5 s, then answers.
import time
a, b = map(int, input().split())
time.sleep(5)
print(a + b)
