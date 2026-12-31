import copy
import json
import sys
from pathlib import Path

SOLUTIONS = Path(__file__).parent / "solutions"
sys.path.insert(0, str(SOLUTIONS))

from kth_largest import find_kth_largest
from linked_list_cycle import ListNode, has_cycle
from lowest_common_ancestor_bst import TreeNode, lowest_common_ancestor
from search_rotated import search
from subsets import subsets


def build_list(values, pos):
    if not values:
        return None
    nodes = [ListNode(value) for value in values]
    for i in range(len(nodes) - 1):
        nodes[i].next = nodes[i + 1]
    if pos >= 0:
        nodes[-1].next = nodes[pos]
    return nodes[0]


def build_tree(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    nodes = {0: root}
    queue = [0]
    head = 0
    index = 1
    while head < len(queue) and index < len(values):
        parent_index = queue[head]
        head += 1
        parent = nodes[parent_index]
        if index < len(values) and values[index] is not None:
            parent.left = TreeNode(values[index])
            nodes[index] = parent.left
            queue.append(index)
        index += 1
        if index < len(values) and values[index] is not None:
            parent.right = TreeNode(values[index])
            nodes[index] = parent.right
            queue.append(index)
        index += 1
    return root, nodes


def normalized_subsets(groups):
    return sorted(sorted(group) for group in groups)


tests = {
    "search_rotated": [
        (([4, 5, 6, 7, 0, 1, 2], 0), 4),
        (([4, 5, 6, 7, 0, 1, 2], 3), -1),
        (([1], 0), -1),
        (([1], 1), 0),
        (([3, 1], 1), 1),
        (([5, 1, 3], 5), 0),
    ],
    "linked_list_cycle": [
        ((["3", "2", "0", "-4"], 1), True),
        ((["1", "2"], 0), True),
        ((["1"], -1), False),
        (([], -1), False),
        ((["1", "2", "3"], 2), True),
    ],
    "lowest_common_ancestor_bst": [
        (([6, 2, 8, 0, 4, 7, 9, None, None, 3, 5], 1, 2), 6),
        (([6, 2, 8, 0, 4, 7, 9, None, None, 3, 5], 1, 4), 2),
        (([2, 1], 0, 1), 2),
        (([5, 3, 7, None, 4], 4, 2), 5),
    ],
    "kth_largest": [
        (([3, 2, 1, 5, 6, 4], 2), 5),
        (([3, 2, 3, 1, 2, 4, 5, 5, 6], 4), 4),
        (([1], 1), 1),
        (([-1, -2, -3], 2), -2),
        (([7, 7, 7], 2), 7),
    ],
    "subsets": [
        (([1, 2, 3],), [[], [1], [2], [1, 2], [3], [1, 3], [2, 3], [1, 2, 3]]),
        (([0],), [[], [0]]),
        (([1, 2],), [[], [1], [2], [1, 2]]),
        (([-1, 5],), [[], [-1], [5], [-1, 5]]),
    ],
}

results = []
failures = 0
for name, cases in tests.items():
    for index, (args, expected) in enumerate(cases, 1):
        args_copy = copy.deepcopy(args)
        if name == "search_rotated":
            nums, target = args_copy
            actual = search(nums, target)
            passed = actual == expected
        elif name == "linked_list_cycle":
            values, pos = args_copy
            head = build_list(values, pos)
            actual = has_cycle(head)
            passed = actual == expected
        elif name == "lowest_common_ancestor_bst":
            values, p_index, q_index = args_copy
            root, nodes = build_tree(values)
            actual = lowest_common_ancestor(root, nodes[p_index], nodes[q_index]).val
            passed = actual == expected
        elif name == "kth_largest":
            nums, k = args_copy
            actual = find_kth_largest(nums, k)
            passed = actual == expected
        else:
            (nums,) = args_copy
            actual = normalized_subsets(subsets(nums))
            passed = actual == normalized_subsets(expected)
        if not passed:
            failures += 1
        results.append({
            "problem": name,
            "case": index,
            "passed": passed,
            "expected": expected if name != "subsets" else normalized_subsets(expected),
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
