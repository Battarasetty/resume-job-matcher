import { agent } from './agents/agent.ts';
import { matchResultSchema, type MatchResult } from './schemas/match-result.ts';

export async function matchResume(
  resume: string,
  jobDescription: string,
): Promise<MatchResult> {
  const prompt = `Compare this candidate resume with the job description and return the structured match result.

Resume:
${resume}

Job description:
${jobDescription}
`;

  const response = await agent.generate(prompt, {
    structuredOutput: { schema: matchResultSchema },
  });

  return response.object as MatchResult;
}
