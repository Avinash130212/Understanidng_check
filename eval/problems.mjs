import { readFile } from "node:fs/promises";

const base = new URL("./", import.meta.url);

async function codeFor(file) {
  return (await readFile(new URL(`solutions/${file}`, base), "utf8")).trim();
}

export const problems = [
  {
    id: "group-anagrams",
    title: "Group Anagrams",
    topic: "Arrays and Hashing",
    language: "Python",
    statement: `Given an array of strings strs, group the anagrams together. You may return the answer in any order.

An anagram is a word formed by rearranging the letters of another word, using all the original letters exactly once.

Example 1:
Input: strs = ["eat","tea","tan","ate","nat","bat"]
Output: [["bat"],["nat","tan"],["ate","eat","tea"]]

Example 2:
Input: strs = [""]
Output: [[""]]

Example 3:
Input: strs = ["a"]
Output: [["a"]]

Constraints:
1 <= strs.length <= 10^4
0 <= strs[i].length <= 100
strs[i] consists of lowercase English letters.`,
    code: await codeFor("group_anagrams.py"),
  },
  {
    id: "longest-substring",
    title: "Longest Substring Without Repeating Characters",
    topic: "Sliding Window",
    language: "Python",
    statement: `Given a string s, find the length of the longest substring without duplicate characters.

Example 1:
Input: s = "abcabcbb"
Output: 3
Explanation: The answer is "abc", with the length of 3.

Example 2:
Input: s = "bbbbb"
Output: 1
Explanation: The answer is "b", with the length of 1.

Example 3:
Input: s = "pwwkew"
Output: 3
Explanation: The answer is "wke", with the length of 3.

Constraints:
0 <= s.length <= 5 * 10^4
s consists of English letters, digits, symbols, and spaces.`,
    code: await codeFor("longest_substring.py"),
  },
  {
    id: "daily-temperatures",
    title: "Daily Temperatures",
    topic: "Monotonic Stack",
    language: "Python",
    statement: `Given an array of integers temperatures representing the daily temperatures, return an array answer such that answer[i] is the number of days you have to wait after the ith day to get a warmer temperature. If there is no future day for which this is possible, keep answer[i] == 0.

Example 1:
Input: temperatures = [73,74,75,71,69,72,76,73]
Output: [1,1,4,2,1,1,0,0]

Example 2:
Input: temperatures = [30,40,50,60]
Output: [1,1,1,0]

Example 3:
Input: temperatures = [30,60,90]
Output: [1,1,0]

Constraints:
1 <= temperatures.length <= 10^5
30 <= temperatures[i] <= 100`,
    code: await codeFor("daily_temperatures.py"),
  },
  {
    id: "number-of-islands",
    title: "Number of Islands",
    topic: "Graphs and Grid Traversal",
    language: "Python",
    statement: `Given an m x n 2D binary grid grid which represents a map of '1's (land) and '0's (water), return the number of islands.

An island is surrounded by water and is formed by connecting adjacent lands horizontally or vertically. You may assume all four edges of the grid are all surrounded by water.

Example 1:
Input: grid = [
  ["1","1","1","1","0"],
  ["1","1","0","1","0"],
  ["1","1","0","0","0"],
  ["0","0","0","0","0"]
]
Output: 1

Example 2:
Input: grid = [
  ["1","1","0","0","0"],
  ["1","1","0","0","0"],
  ["0","0","1","0","0"],
  ["0","0","0","1","1"]
]
Output: 3

Constraints:
m == grid.length
n == grid[i].length
1 <= m, n <= 300
grid[i][j] is '0' or '1'.`,
    code: await codeFor("num_islands.py"),
  },
  {
    id: "coin-change",
    title: "Coin Change",
    topic: "Dynamic Programming",
    language: "Python",
    statement: `You are given an integer array coins representing coin denominations and an integer amount representing a total amount of money. Return the fewest number of coins that you need to make up that amount. If that amount of money cannot be made up by any combination of the coins, return -1.

You may assume that you have an infinite number of each kind of coin.

Example 1:
Input: coins = [1,2,5], amount = 11
Output: 3
Explanation: 11 = 5 + 5 + 1

Example 2:
Input: coins = [2], amount = 3
Output: -1

Example 3:
Input: coins = [1], amount = 0
Output: 0

Constraints:
1 <= coins.length <= 12
1 <= coins[i] <= 2^31 - 1
0 <= amount <= 10^4`,
    code: await codeFor("coin_change.py"),
  },
];

export const expectedVerdictByStyle = {
  strong: "understood",
  memorized: "memorized",
  short: "partially_understood",
};
