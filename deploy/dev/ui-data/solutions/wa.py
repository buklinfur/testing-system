# WA: off by one on every test; the large group is then SKIPPED (it depends on small)
a, b = map(int, input().split())
print(a + b + 1)
