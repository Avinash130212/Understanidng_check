import "dotenv/config";
import { generateInterviewPlan } from "../src/interview-plan.js";

const submission = {
  problem: "Two Sum: Given an integer array nums and an integer target, return the indices of the two numbers such that they add up to target. Each input has exactly one solution, and you may not use the same element twice.",
  language: "C++",
  code: "vector<int> twoSum(vector<int>& nums, int target) {\\n    for (int i = 0; i < nums.size(); i++) {\\n        for (int j = i + 1; j < nums.size(); j++) {\\n            if (nums[i] + nums[j] == target) {\\n                return {i, j};\\n            }\\n        }\\n    }\\n    return {};\\n}",
};

try {
  const plan = await generateInterviewPlan(submission);
  console.log(JSON.stringify(plan.interviewQuestions.map(({ answerKey, ...q }) => q), null, 2));
} catch (error) {
  console.error("FAILED:", error.message);
  process.exitCode = 1;
}
