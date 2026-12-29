import copy
import json
import sys
from pathlib import Path

SOLUTIONS = Path(__file__).parent / "solutions"
sys.path.insert(0, str(SOLUTIONS))

from coin_change import coin_change
from daily_temperatures import daily_temperatures
from group_anagrams import group_anagrams
from longest_substring import length_of_longest_substring
from num_islands import num_islands


def normalized_groups(groups):
    return sorted(sorted(group) for group in groups)


tests = {
    "group_anagrams": [
        ((["eat", "tea", "tan", "ate", "nat", "bat"],), [["bat"], ["nat", "tan"], ["ate", "eat", "tea"]]),
        (([""],), [[""]]),
        ((["a"],), [["a"]]),
        ((["", ""],), [["", ""]]),
    ],
    "longest_substring": [
        (("abcabcbb",), 3),
        (("bbbbb",), 1),
        (("pwwkew",), 3),
        (("",), 0),
        ((" ",), 1),
        (("dvdf",), 3),
    ],
    "daily_temperatures": [
        (([73, 74, 75, 71, 69, 72, 76, 73],), [1, 1, 4, 2, 1, 1, 0, 0]),
        (([30, 40, 50, 60],), [1, 1, 1, 0]),
        (([30, 60, 90],), [1, 1, 0]),
        (([90, 80, 70],), [0, 0, 0]),
    ],
    "num_islands": [
        (
            ([
                ["1", "1", "1", "1", "0"],
                ["1", "1", "0", "1", "0"],
                ["1", "1", "0", "0", "0"],
                ["0", "0", "0", "0", "0"],
            ],),
            1,
        ),
        (
            ([
                ["1", "1", "0", "0", "0"],
                ["1", "1", "0", "0", "0"],
                ["0", "0", "1", "0", "0"],
                ["0", "0", "0", "1", "1"],
            ],),
            3,
        ),
        (([["0"]],), 0),
        (([["1"]],), 1),
    ],
    "coin_change": [
        (([1, 2, 5], 11), 3),
        (([2], 3), -1),
        (([1], 0), 0),
        (([1], 2), 2),
        (([186, 419, 83, 408], 6249), 20),
    ],
}

results = []
failures = 0
for name, cases in tests.items():
    for index, (args, expected) in enumerate(cases, 1):
        args_copy = copy.deepcopy(args)
        if name == "group_anagrams":
            actual = normalized_groups(group_anagrams(*args_copy))
            expected_normalized = normalized_groups(expected)
            passed = actual == expected_normalized
        elif name == "longest_substring":
            actual = length_of_longest_substring(*args_copy)
            passed = actual == expected
        elif name == "daily_temperatures":
            actual = daily_temperatures(*args_copy)
            passed = actual == expected
        elif name == "num_islands":
            grid_copy = copy.deepcopy(args_copy[0])
            actual = num_islands(grid_copy)
            passed = actual == expected
        else:
            actual = coin_change(*args_copy)
            passed = actual == expected
        if not passed:
            failures += 1
        results.append({
            "problem": name,
            "case": index,
            "passed": passed,
            "expected": expected,
            "actual": actual,
            "marked": "simulated",
        })

output = {
    "marked": "simulated",
    "total_cases": len(results),
    "passed": len(results) - failures,
    "failed": failures,
    "results": results,
}
(Path(__file__).parent / "solution-tests.json").write_text(json.dumps(output, indent=2), encoding="utf-8")
print(json.dumps({k: output[k] for k in ("marked", "total_cases", "passed", "failed")}, indent=2))
if failures:
    raise SystemExit(1)
