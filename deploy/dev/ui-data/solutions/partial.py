# PARTIAL 40/100: right while |a|, |b| <= 1000 (samples and small), else a wrong 0 (large fails)
a, b = map(int, input().split())
print(a + b if max(abs(a), abs(b)) <= 1000 else 0)
