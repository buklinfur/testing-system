// RE by a signal: writes through a null pointer (SIGSEGV)
#include <cstdio>
int main() {
    long long a, b;
    if (scanf("%lld %lld", &a, &b) != 2) return 0;
    volatile int* p = nullptr;
    *p = (int)(a + b);
    printf("%lld\n", a + b);
}
