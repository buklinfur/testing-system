# ML: allocates 8 MB blocks (touched, so they are real memory) until 256 MB; the limit is 128 MB, so the
# allocation fails at ~128 MB with MemoryError (RLIMIT_AS locally, the cgroup in isolate). Bounded by itself:
# never more than 256 MB even without any limit, then a wrong answer.
blocks = []
a, b = map(int, input().split())
for _ in range(32):
    blocks.append(bytearray(8 * 1024 * 1024))
print(0)
