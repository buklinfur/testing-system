# The usual mistake in a file problem: reads standard input (empty here) - EOFError, RE
n = int(input())
a = list(map(int, input().split()))
print(sum(x * x for x in a))
