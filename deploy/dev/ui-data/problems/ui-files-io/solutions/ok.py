with open("input.txt") as f:
    n = int(f.readline())
    a = list(map(int, f.readline().split()))
with open("output.txt", "w") as f:
    print(sum(x * x for x in a), file=f)
