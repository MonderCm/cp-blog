import { formatShanghaiDateTime } from "@/lib/date-time";

export interface SubmissionShapeInput {
  submitTime: Date;
  problemId: string;
  problemName: string;
  problemUrl: string;
  tags: string[];
  score: number;
  language: string;
  verdict: string;
}

export interface SubmissionShapeDay {
  date: string;
  problems: Array<{
    id: string;
    name: string;
    url: string;
    score: number;
    tags: string[];
    time: string;
    language: string;
    verdict: string;
  }>;
}

export function groupSubmissions(submissions: SubmissionShapeInput[]): SubmissionShapeDay[] {
  const grouped: Record<string, SubmissionShapeDay["problems"]> = {};
  for (const submission of submissions) {
    const { date, time } = formatShanghaiDateTime(submission.submitTime);
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push({
      id: submission.problemId,
      name: submission.problemName,
      url: submission.problemUrl,
      score: submission.score,
      tags: submission.tags,
      time,
      language: submission.language,
      verdict: submission.verdict,
    });
  }
  return Object.entries(grouped)
    .map(([date, problems]) => ({ date, problems }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
