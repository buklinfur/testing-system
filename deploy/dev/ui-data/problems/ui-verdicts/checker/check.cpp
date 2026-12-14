// Checker protocol v1: check <input> <output> <answer>. 0 OK, 1 WA, 2 PE (not exactly one integer), 3 FAIL.
#include <cctype>
#include <fstream>
#include <iostream>
#include <string>
using namespace std;

static bool integer(const string& s) {
    size_t i = (!s.empty() && s[0] == '-') ? 1 : 0;
    if (i >= s.size()) return false;
    for (; i < s.size(); i++) if (!isdigit((unsigned char)s[i])) return false;
    return true;
}

int main(int argc, char** argv) {
    if (argc < 4) { cerr << "usage: check <input> <output> <answer>\n"; return 3; }
    ifstream out(argv[2]), ans(argv[3]);
    string expected, got, extra;
    if (!(ans >> expected)) { cerr << "no answer file\n"; return 3; }
    if (!(out >> got) || !integer(got) || (out >> extra)) {
        cerr << "expected exactly one integer\n"; return 2;
    }
    if (got != expected) { cerr << "got " << got.substr(0, 40) << ", expected " << expected << "\n"; return 1; }
    cerr << "ok\n";
    return 0;
}
