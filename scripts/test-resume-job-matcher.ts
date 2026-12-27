import { matchResume } from '../src/mastra/match-resume.ts';

const resume = `
Jane Doe
Frontend Engineer

Experience:
- Built React and TypeScript dashboards for 4 years
- Created reusable component libraries with React, HTML, and CSS
- Integrated REST APIs and wrote unit tests with Jest
- Collaborated with designers using Figma

Skills: React, TypeScript, JavaScript, HTML, CSS, Jest, REST APIs, Git
Education: B.S. Computer Science
`;

const jobDescription = `
React Developer

We are hiring a React Developer to build customer-facing web applications.

Requirements:
- 3+ years of experience with React and TypeScript
- Strong HTML, CSS, and modern JavaScript
- Experience with REST APIs and Git
- Familiarity with Next.js and state management using Redux
- Ability to write accessible, responsive UI
`;

const result = await matchResume(resume, jobDescription);

console.log(JSON.stringify(result, null, 2));
