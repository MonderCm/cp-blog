import type { PlatformIdentity } from "./platform";

export type SubmissionVerdict =
  | "accepted"
  | "wrong_answer"
  | "time_limit"
  | "memory_limit"
  | "runtime_error"
  | "compile_error"
  | "pending"
  | "other";

export interface Submission {
  id: string;
  identity: PlatformIdentity;
  problemId: string;
  problemName: string;
  problemUrl: string;
  contestId: string | null;
  submittedAt: string;
  verdict: SubmissionVerdict;
  rawVerdict: string;
  language: string;
  score: number | null;
  difficulty: number | null;
  tags: string[];
}
