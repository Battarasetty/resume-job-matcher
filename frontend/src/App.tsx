import { useState } from 'react'
import './App.css'

type MatchResult = {
  matchScore: number
  matchingSkills: string[]
  missingSkills: string[]
  resumeSummary: string
  coverLetter: string
  suggestions: string[]
}

const MATCH_URL = 'http://localhost:4111/match'
const MATCH_FILE_URL = 'http://localhost:4111/match-file'
const MAX_RESUME_FILE_BYTES = 4 * 1024 * 1024
const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.docx']

function isMatchResult(value: unknown): value is MatchResult {
  if (!value || typeof value !== 'object') {
    return false
  }

  const result = value as Record<string, unknown>

  return (
    typeof result.matchScore === 'number' &&
    Array.isArray(result.matchingSkills) &&
    Array.isArray(result.missingSkills) &&
    typeof result.resumeSummary === 'string' &&
    typeof result.coverLetter === 'string' &&
    Array.isArray(result.suggestions)
  )
}

function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.')
  return lastDot >= 0 ? filename.slice(lastDot).toLowerCase() : ''
}

function getResponseError(data: unknown, fallback: string): string {
  if (
    data &&
    typeof data === 'object' &&
    'error' in data &&
    typeof data.error === 'string' &&
    data.error.trim().length > 0
  ) {
    return data.error
  }

  return fallback
}

function App() {
  const [resume, setResume] = useState('')
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [jobDescription, setJobDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<MatchResult | null>(null)

  const hasResumeInput = resumeFile !== null || resume.trim().length > 0
  const canAnalyze =
    hasResumeInput && jobDescription.trim().length > 0 && !isLoading

  function handleFileChange(fileList: FileList | null) {
    const file = fileList?.[0] ?? null

    if (!file) {
      setResumeFile(null)
      return
    }

    const extension = getFileExtension(file.name)

    if (!ALLOWED_RESUME_EXTENSIONS.includes(extension)) {
      setResumeFile(null)
      setError('Please upload a PDF or DOCX resume.')
      return
    }

    if (file.size === 0) {
      setResumeFile(null)
      setError('The selected resume file is empty.')
      return
    }

    if (file.size > MAX_RESUME_FILE_BYTES) {
      setResumeFile(null)
      setError('Resume file must be 4 MB or smaller.')
      return
    }

    setError('')
    setResumeFile(file)
  }

  async function handleAnalyze() {
    if (!canAnalyze) {
      return
    }

    setIsLoading(true)
    setError('')

    try {
      let response: Response

      if (resumeFile) {
        const formData = new FormData()
        formData.append('resume', resumeFile)
        formData.append('jobDescription', jobDescription)
        response = await fetch(MATCH_FILE_URL, {
          method: 'POST',
          body: formData,
        })
      } else {
        response = await fetch(MATCH_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            resume,
            jobDescription,
          }),
        })
      }

      const data: unknown = await response.json().catch(() => null)

      if (!response.ok) {
        setResult(null)
        setError(
          resumeFile
            ? getResponseError(
                data,
                response.status === 400
                  ? 'The resume file could not be processed. Please check the file and try again.'
                  : 'Matching failed. Please try again.',
              )
            : response.status === 400
              ? 'Please provide both a resume and a job description.'
              : 'Matching failed. Please try again.',
        )
        return
      }

      if (!isMatchResult(data)) {
        setResult(null)
        setError('The server returned an unexpected response.')
        return
      }

      setResult(data)
    } catch {
      setResult(null)
      setError('Unable to reach the matching service. Make sure the backend is running.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="eyebrow">AI career assistant</p>
        <h1>Resume Job Matcher</h1>
        <p className="subtitle">
          Compare your resume with a job description using AI.
        </p>
      </header>

      <main className="app-main">
        <section className="card input-card" aria-labelledby="input-heading">
          <div className="section-heading">
            <h2 id="input-heading">Match inputs</h2>
            <p>Paste both documents, or upload a PDF or DOCX resume.</p>
          </div>

          <form
            className="input-grid"
            onSubmit={(event) => {
              event.preventDefault()
              void handleAnalyze()
            }}
          >
            <label className="field">
              <span>Your Resume</span>
              <textarea
                value={resume}
                onChange={(event) => setResume(event.target.value)}
                placeholder="Paste your resume here, including experience, skills, and education."
                rows={12}
                disabled={isLoading}
              />
              <div className="file-picker">
                <span className="file-picker-label">Or upload a PDF or DOCX</span>
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  disabled={isLoading}
                  onChange={(event) => {
                    handleFileChange(event.target.files)
                    event.target.value = ''
                  }}
                />
                {resumeFile ? (
                  <div className="file-selected">
                    <p>
                      Selected file: {resumeFile.name}. The uploaded file will be
                      used instead of pasted text.
                    </p>
                    <button
                      type="button"
                      className="file-clear"
                      disabled={isLoading}
                      onClick={() => setResumeFile(null)}
                    >
                      Remove file
                    </button>
                  </div>
                ) : null}
              </div>
            </label>

            <label className="field">
              <span>Job Description</span>
              <textarea
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                placeholder="Paste the job description here, including responsibilities and required skills."
                rows={12}
                disabled={isLoading}
              />
            </label>

            <div className="actions">
              <button type="submit" className="analyze-button" disabled={!canAnalyze}>
                {isLoading ? 'Analyzing...' : 'Analyze Resume'}
              </button>
            </div>
          </form>
        </section>

        <section className="card results-card" aria-labelledby="results-heading">
          <div className="section-heading">
            <h2 id="results-heading">Analysis results</h2>
            <p>Match score, skills, summary, cover letter, and suggestions will show here.</p>
          </div>

          {error ? (
            <div className="results-error" role="alert">
              <p>{error}</p>
            </div>
          ) : null}

          {isLoading ? (
            <div className="results-empty">
              <p>Analyzing...</p>
            </div>
          ) : null}

          {!isLoading && !result && !error ? (
            <div className="results-empty">
              <p>Your analysis will appear here.</p>
            </div>
          ) : null}

          {!isLoading && result ? (
            <div className="results-layout">
              <article className="result-panel score-panel">
                <h3>Match score</h3>
                <p className="score-value">{result.matchScore}</p>
              </article>
              <article className="result-panel">
                <h3>Matching skills</h3>
                <SkillList items={result.matchingSkills} emptyLabel="No matching skills found." />
              </article>
              <article className="result-panel">
                <h3>Missing skills</h3>
                <SkillList items={result.missingSkills} emptyLabel="No missing skills found." />
              </article>
              <article className="result-panel wide-panel">
                <h3>Resume summary</h3>
                <p className="result-copy">{result.resumeSummary}</p>
              </article>
              <article className="result-panel wide-panel">
                <h3>Cover letter</h3>
                <p className="result-copy">{result.coverLetter}</p>
              </article>
              <article className="result-panel wide-panel">
                <h3>Suggestions</h3>
                <SkillList items={result.suggestions} emptyLabel="No suggestions returned." />
              </article>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  )
}

function SkillList({
  items,
  emptyLabel,
}: {
  items: string[]
  emptyLabel: string
}) {
  if (items.length === 0) {
    return <p className="placeholder-copy">{emptyLabel}</p>
  }

  return (
    <ul className="skill-list">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

export default App
