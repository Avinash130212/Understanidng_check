import "dotenv/config";
import { generateInterviewPlan, toPublicQuestion } from "../src/interview-plan.js";

const submission = {
  problem: `Two Sum: Given an integer array nums and an integer target, return the indices of the two numbers such that they add up to target. You may assume that each input has exactly one solution, and you may not use the same element twice.`,
  language: "C++",
  code: `vector<int> twoSum(vector<int>& nums, int target) {
    for (int i = 0; i < nums.size(); i++) {
        for (int j = i + 1; j < nums.size(); j++) {
            if (nums[i] + nums[j] == target) {
                return {i, j};
            }
        }
    }
    return {};
}`,
};

const plan = await generateInterviewPlan(submission);
console.log(JSON.stringify({
  problemSummary: plan.problemSummary,
  assumptions: plan.assumptions,
  questions: plan.interviewQuestions.map(toPublicQuestion),
}, null, 2));
