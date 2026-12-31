import { readFile } from "node:fs/promises";

const base = new URL("./", import.meta.url);

async function codeFor(file) {
  return (await readFile(new URL(`solutions/${file}`, base), "utf8")).trim();
}

export const problems = [
  {
    id: "search-rotated",
    title: "Search in Rotated Sorted Array",
    topic: "Binary Search",
    language: "Python",
    statement: `There is an integer array nums sorted in ascending order (with distinct values), possibly rotated at an unknown pivot index. Given the array nums after the possible rotation and an integer target, return the index of target if it is in nums, or -1 if it is not in nums.

Example 1:
Input: nums = [4,5,6,7,0,1,2], target = 0
Output: 4

Example 2:
Input: nums = [4,5,6,7,0,1,2], target = 3
Output: -1

Example 3:
Input: nums = [1], target = 0
Output: -1

Constraints:
1 <= nums.length <= 10^4
-10^4 <= nums[i] <= 10^4
All values of nums are unique.
-10^4 <= target <= 10^4`,
    code: await codeFor("search_rotated.py"),
  },
  {
    id: "linked-list-cycle",
    title: "Linked List Cycle",
    topic: "Linked Lists",
    language: "Python",
    statement: `Given head, the head of a linked list, determine if the linked list has a cycle in it.

There is a cycle in a linked list if some node in the list can be reached again by continuously following the next pointer. Return true if there is a cycle in the linked list, otherwise return false.

The ListNode class is defined as:
class ListNode:
    def __init__(self, x):
        self.val = x
        self.next = None

Example 1:
Input: head = [3,2,0,-4], pos = 1
Output: true
Explanation: The tail connects to the node at index 1.

Example 2:
Input: head = [1,2], pos = 0
Output: true

Example 3:
Input: head = [1], pos = -1
Output: false

Constraints:
The number of nodes is in the range [0, 10^4].
-10^5 <= Node.val <= 10^5
pos is -1 or a valid index in the linked list.`,
    code: await codeFor("linked_list_cycle.py"),
  },
  {
    id: "lca-bst",
    title: "Lowest Common Ancestor of a Binary Search Tree",
    topic: "Trees and Recursion",
    language: "Python",
    statement: `Given a binary search tree (BST) and two nodes p and q in the tree, return their lowest common ancestor (LCA).

The lowest common ancestor is the lowest node in the tree that has both p and q as descendants, where a node is allowed to be a descendant of itself.

The TreeNode class is defined as:
class TreeNode:
    def __init__(self, x):
        self.val = x
        self.left = None
        self.right = None

Example 1:
Input: root = [6,2,8,0,4,7,9,null,null,3,5], p = 2, q = 8
Output: 6
Explanation: The LCA of nodes 2 and 8 is 6.

Example 2:
Input: root = [6,2,8,0,4,7,9,null,null,3,5], p = 2, q = 4
Output: 2
Explanation: The LCA of nodes 2 and 4 is 2, since a node can be a descendant of itself.

Example 3:
Input: root = [2,1], p = 2, q = 1
Output: 2

Constraints:
The number of nodes is in [2, 10^5].
-10^9 <= Node.val <= 10^9
All Node.val values are unique.
p != q and both p and q exist in the BST.`,
    code: await codeFor("lowest_common_ancestor_bst.py"),
  },
  {
    id: "kth-largest",
    title: "Kth Largest Element in an Array",
    topic: "Heaps and Priority Queues",
    language: "Python",
    statement: `Given an integer array nums and an integer k, return the kth largest element in the array.

Note that it is the kth largest element in sorted order, not the kth distinct element.

Example 1:
Input: nums = [3,2,1,5,6,4], k = 2
Output: 5

Example 2:
Input: nums = [3,2,3,1,2,4,5,5,6], k = 4
Output: 4

Example 3:
Input: nums = [1], k = 1
Output: 1

Constraints:
1 <= k <= nums.length <= 10^5
-10^4 <= nums[i] <= 10^4`,
    code: await codeFor("kth_largest.py"),
  },
  {
    id: "subsets",
    title: "Subsets",
    topic: "Backtracking",
    language: "Python",
    statement: `Given an integer array nums of unique elements, return all possible subsets (the power set).

The solution set must not contain duplicate subsets. Return the subsets in any order.

Example 1:
Input: nums = [1,2,3]
Output: [[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]]

Example 2:
Input: nums = [0]
Output: [[],[0]]

Constraints:
1 <= nums.length <= 10
-10 <= nums[i] <= 10
All the numbers in nums are unique.`,
    code: await codeFor("subsets.py"),
  },
];

export const expectedVerdictByStyle = {
  strong: "understood",
  memorized: "memorized",
  short: "understood",
};
