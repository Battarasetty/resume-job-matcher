# Resume + Job Matcher

Resume + Job Matcher is a TypeScript application that compares a candidate resume with a job description and returns a structured match report. It is built with Mastra and Google Gemini, and it is intended as a simple starting point for resume screening and job-fit analysis.

## Overview

The project accepts two text inputs:

- a candidate resume
- a job description

It then asks a Mastra Agent to analyze both documents and return a consistent result object. The current version is a backend-only V1 implementation. It includes the matching Agent, a Zod output schema, a reusable matching function, and a local test script.

## Technologies

- **TypeScript** for application code and type safety
- **Mastra** for the Agent runtime and local development server
- **Google Gemini** (`google/gemini-3.5-flash-lite`) for resume and job analysis
- **Zod** for the structured output schema and TypeScript result type

## How it works

1. The caller provides a resume and a job description as strings.
2. `matchResume()` sends both texts to the Mastra Agent.
3. Gemini compares the resume with the job requirements.
4. Mastra validates the model response against the Zod schema.
5. The function returns a structured matching result.

The reusable entry point is `matchResume()` in `src/mastra/match-resume.ts`.

## Output fields

Every successful match returns these six fields:

| Field | Type | Description |
| --- | --- | --- |
| `matchScore` | number | Overall fit from `0` to `100` |
| `matchingSkills` | string array | Skills found in both the resume and the job description |
| `missingSkills` | string array | Job requirements that are not clearly present in the resume |
| `resumeSummary` | string | Short summary of the candidate's background |
| `coverLetter` | string | Cover letter tailored to the job description |
| `suggestions` | string array | Practical improvements the candidate can make |

## Project structure

```text
resume-job-matcher/
├── scripts/
│   └── test-resume-job-matcher.ts   # Local test with a sample resume and job description
├── src/mastra/
│   ├── agents/
│   │   └── agent.ts                 # Resume Job Matcher Agent
│   ├── schemas/
│   │   └── match-result.ts          # Zod schema and MatchResult type
│   ├── match-resume.ts              # Reusable matching function
│   └── index.ts                     # Mastra app registration
├── .env.example                     # Required environment variable names
├── package.json
└── tsconfig.json
```

## Installation and setup

### Requirements

- Node.js `22.13.0` or later
- npm
- A Google Gemini API key

### Install dependencies

```bash
npm install
```

## Configure the API key

Copy the example environment file and add your key.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux:

```bash
cp .env.example .env
```

Then edit `.env` and set:

```env
GOOGLE_GENERATIVE_AI_API_KEY=your_api_key_here
```

Keep `.env` private. Do not commit API keys or share them in screenshots, issues, or chat.

## Run the development server

Start Mastra Studio and the local development server:

```bash
npm run dev
```

Open [http://localhost:4111](http://localhost:4111) in your browser. In Studio, select the **Resume Job Matcher** Agent and paste a resume plus a job description to try a match.

Studio chat currently returns a text response unless the request asks for structured output. The test script below requests the structured six-field result.

## Run the test script

The test script uses a sample frontend resume and a React Developer job description. From the project root, run:

```bash
node --env-file=.env scripts/test-resume-job-matcher.ts
```

The script calls `matchResume()` and prints the structured result as JSON.

You can also type-check the project with:

```bash
npx tsc --noEmit
```

## Current status

This repository currently includes:

- a Mastra Agent configured for resume and job matching
- a Zod schema for the six output fields
- a reusable `matchResume()` function
- a local test script with sample inputs
- Mastra Studio support through `npm run dev`

This version does not include a frontend, a production API, file upload, or a multi-agent workflow.

## Future improvements

Possible next steps:

- add a simple web interface for pasting or uploading resumes and job descriptions
- add a dedicated application API around `matchResume()`
- support PDF and DOCX resume uploads
- save match history for later review
- add automated tests for schema validation and matching behavior
