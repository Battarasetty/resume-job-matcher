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

function App() {
  const [resume, setResume] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<MatchResult | null>(null)

  const canAnalyze =
    resume.trim().length > 0 && jobDescription.trim().length > 0 && !isLoading

  async function handleAnalyze() {
    if (!canAnalyze) {
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const response = await fetch(MATCH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resume,
          jobDescription,
        }),
      })

      const data: unknown = await response.json().catch(() => null)

      if (!response.ok) {
        setResult(null)
        setError(
          response.status === 400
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
            <p>Paste both documents, then analyze how well they fit.</p>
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
