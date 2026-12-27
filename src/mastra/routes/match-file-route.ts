import { registerApiRoute } from '@mastra/core/server';
import {
  extractResumeText,
  MAX_RESUME_FILE_BYTES,
  ResumeFileError,
} from '../extract-resume-text';
import { matchResume } from '../match-resume';

function isUploadFile(value: unknown): value is File {
  return typeof File !== 'undefined' && value instanceof File;
}

export const matchFileRoute = registerApiRoute('/match-file', {
  method: 'POST',
  handler: async c => {
    let body: Record<string, string | File | (string | File)[]>;

    try {
      body = await c.req.parseBody();
    } catch {
      return c.json(
        {
          error:
            'Request body must be multipart FormData with a resume file and jobDescription.',
        },
        400,
      );
    }

    const resumeValue = body.resume;
    const jobDescriptionValue = body.jobDescription;

    if (!isUploadFile(resumeValue)) {
      return c.json({ error: 'A PDF or DOCX resume file is required.' }, 400);
    }

    if (
      typeof jobDescriptionValue !== 'string' ||
      jobDescriptionValue.trim().length === 0
    ) {
      return c.json(
        {
          error: 'jobDescription is required and must be a non-empty string.',
        },
        400,
      );
    }

    if (resumeValue.size === 0) {
      return c.json({ error: 'The uploaded resume file is empty.' }, 400);
    }

    if (resumeValue.size > MAX_RESUME_FILE_BYTES) {
      return c.json({ error: 'Resume file must be 4 MB or smaller.' }, 400);
    }

    try {
      const bytes = new Uint8Array(await resumeValue.arrayBuffer());
      const extractedText = await extractResumeText({
        filename: resumeValue.name,
        mimeType: resumeValue.type,
        bytes,
      });

      const result = await matchResume(
        extractedText,
        jobDescriptionValue.trim(),
      );

      return c.json(result);
    } catch (error) {
      if (error instanceof ResumeFileError) {
        return c.json({ error: error.message }, 400);
      }

      return c.json(
        { error: 'Failed to match the resume to the job description.' },
        500,
      );
    }
  },
});
