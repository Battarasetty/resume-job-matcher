import { registerApiRoute } from '@mastra/core/server';
import { z } from 'zod';
import { matchResume } from '../match-resume';

const matchRequestSchema = z.object({
  resume: z.string().trim().min(1, 'resume must be a non-empty string'),
  jobDescription: z
    .string()
    .trim()
    .min(1, 'jobDescription must be a non-empty string'),
});

export const matchRoute = registerApiRoute('/match', {
  method: 'POST',
  handler: async c => {
    let body: unknown;

    try {
      body = await c.req.json();
    } catch {
      return c.json(
        { error: 'Request body must be valid JSON with resume and jobDescription.' },
        400,
      );
    }

    const parsed = matchRequestSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        {
          error:
            'resume and jobDescription are required and must be non-empty strings.',
        },
        400,
      );
    }

    try {
      const result = await matchResume(
        parsed.data.resume,
        parsed.data.jobDescription,
      );

      return c.json(result);
    } catch {
      return c.json({ error: 'Failed to match the resume to the job description.' }, 500);
    }
  },
});
