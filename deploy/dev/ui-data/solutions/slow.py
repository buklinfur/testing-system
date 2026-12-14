# OK, slowly: 0.7 s of sleep per test (no CPU), so the submission stays «judging» for several seconds
import time
a, b = map(int, input().split())
time.sleep(0.7)
print(a + b)
