export const DEFAULT_LANGUAGES = [
  { key: 'python', label: 'Python (3.12)' },
  { key: 'cpp', label: 'C++ (GCC 14)' },
  { key: 'java', label: 'Java (JDK 17)' },
];

export const CODE_TEMPLATES = {
  python: `import sys

def solve():
    data = sys.stdin.read().strip()
    # Write your solution here
    print(data)

if __name__ == "__main__":
    solve()
`,
  cpp: `#include <iostream>
#include <string>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Read input from stdin and write output to stdout
    return 0;
}
`,
  java: `import java.io.BufferedReader;
import java.io.InputStreamReader;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        // Read input from stdin and print output to stdout
    }
}
`,
};

const VERDICT_MAP = {
  accepted: { label: 'Accepted', tone: 'success' },
  'wrong-answer': { label: 'Wrong Answer', tone: 'danger' },
  'time-limit-exceeded': { label: 'Time Limit Exceeded', tone: 'warning' },
  'runtime-error': { label: 'Runtime Error', tone: 'danger' },
  'compile-error': { label: 'Compilation Error', tone: 'danger' },
  pending: { label: 'Pending', tone: 'gray' },
};

export function getVerdictDisplay(status) {
  return VERDICT_MAP[status] || { label: status || 'Unknown', tone: 'gray' };
}

export function formatExecutionTime(ms) {
  if (ms === null || ms === undefined || Number.isNaN(Number(ms))) return '—';
  return `${Math.round(Number(ms))} ms`;
}

export function formatMemoryKb(kb) {
  if (kb === null || kb === undefined || Number.isNaN(Number(kb))) return '—';
  const num = Number(kb);
  if (num >= 1024) return `${(num / 1024).toFixed(1)} MB`;
  return `${Math.round(num)} KB`;
}
