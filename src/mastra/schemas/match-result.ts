import { z } from 'zod';

export const matchResultSchema = z.object({
  matchScore: z.number().min(0).max(100),
  matchingSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  resumeSummary: z.string(),
  coverLetter: z.string(),
  suggestions: z.array(z.string()),
});

export type MatchResult = z.infer<typeof matchResultSchema>;
