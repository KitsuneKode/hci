import { startTransition, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type Phase =
  | 'briefing'
  | 'memorize'
  | 'recall'
  | 'recognition'
  | 'reactionIntro'
  | 'reactionRun'
  | 'complete'
type ReactionStatus = 'idle' | 'waiting' | 'ready' | 'done'

type RecallResult = {
  correctItems: string[]
  incorrectEntries: string[]
  missedItems: string[]
}

type RecognitionResult = {
  correctSelections: string[]
  missedItems: string[]
  falseSelections: string[]
}

type ReactionTrial = {
  trial: number
  stimulus: string
  timeMs: number
}

const MEMORY_DURATION_SECONDS = 15
const MEMORY_ITEM_COUNT = 10
const RECOGNITION_LURE_COUNT = 6
const REACTION_TRIALS = 5
const REACTION_DELAY_MIN_MS = 1200
const REACTION_DELAY_MAX_MS = 2600

const MEMORY_BANK = [
  'Lantern',
  'River',
  'Button',
  'Mirror',
  'Ticket',
  'Pencil',
  'Garden',
  'Cloud',
  'Compass',
  'Bottle',
  'Notebook',
  'Anchor',
  'Window',
  'Pocket',
  'Feather',
  'Candle',
  'Orange',
  'Helmet',
  'Bridge',
  'Teacup',
]

const REACTION_STIMULI = ['FLASH', 'TAP', 'PRESS', 'MOVE', 'GO']

const FLOW_STEPS = ['Setup', 'Memory', 'Recall', 'Recognition', 'Response', 'Results']

function shuffleItems(items: string[]) {
  const copy = [...items]

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }

  return copy
}

function selectMemoryItems() {
  return shuffleItems(MEMORY_BANK).slice(0, MEMORY_ITEM_COUNT)
}

function buildRecognitionOptions(memoryItems: string[]) {
  const lureItems = shuffleItems(
    MEMORY_BANK.filter((item) => !memoryItems.includes(item)),
  ).slice(0, RECOGNITION_LURE_COUNT)

  return shuffleItems([...memoryItems, ...lureItems])
}

function pickReactionStimulus() {
  return REACTION_STIMULI[Math.floor(Math.random() * REACTION_STIMULI.length)]
}

function normalizeEntry(value: string) {
  return value.toLowerCase().replace(/[^a-z\s]/g, '').trim()
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0
  }

  return Math.round(values.reduce((total, value) => total + value, 0) / values.length)
}

function App() {
  const [phase, setPhase] = useState<Phase>('briefing')
  const [memoryItems, setMemoryItems] = useState<string[]>(() => selectMemoryItems())
  const [countdown, setCountdown] = useState(MEMORY_DURATION_SECONDS)
  const [recallText, setRecallText] = useState('')
  const [recallResult, setRecallResult] = useState<RecallResult | null>(null)
  const [recognitionOptions, setRecognitionOptions] = useState<string[]>([])
  const [selectedRecognitionItems, setSelectedRecognitionItems] = useState<string[]>([])
  const [recognitionResult, setRecognitionResult] = useState<RecognitionResult | null>(null)
  const [reactionStatus, setReactionStatus] = useState<ReactionStatus>('idle')
  const [trialIndex, setTrialIndex] = useState(0)
  const [currentReactionStimulus, setCurrentReactionStimulus] = useState<string | null>(null)
  const [reactionTimes, setReactionTimes] = useState<ReactionTrial[]>([])
  const [falseStarts, setFalseStarts] = useState(0)
  const [reactionFeedback, setReactionFeedback] = useState(
    'When the signal appears, click the panel or press Space as fast as you can.',
  )

  const waitTimeoutRef = useRef<number | null>(null)
  const shownAtRef = useRef<number | null>(null)

  const clearWaitTimeout = () => {
    if (waitTimeoutRef.current !== null) {
      window.clearTimeout(waitTimeoutRef.current)
      waitTimeoutRef.current = null
    }
  }

  const scheduleReactionTrial = (nextTrialIndex: number) => {
    clearWaitTimeout()
    shownAtRef.current = null
    setTrialIndex(nextTrialIndex)
    setReactionStatus('waiting')
    setCurrentReactionStimulus(null)
    setReactionFeedback('Wait for the signal. Early clicks restart the same trial.')

    const nextStimulus = pickReactionStimulus()
    const delay =
      REACTION_DELAY_MIN_MS +
      Math.floor(Math.random() * (REACTION_DELAY_MAX_MS - REACTION_DELAY_MIN_MS + 1))

    waitTimeoutRef.current = window.setTimeout(() => {
      shownAtRef.current = window.performance.now()
      setReactionStatus('ready')
      setCurrentReactionStimulus(nextStimulus)
      setReactionFeedback('Respond now.')
    }, delay)
  }

  const resetMemoryFlow = (nextPhase: Phase) => {
    const nextMemoryItems = selectMemoryItems()

    setMemoryItems(nextMemoryItems)
    setRecognitionOptions(buildRecognitionOptions(nextMemoryItems))
    setCountdown(MEMORY_DURATION_SECONDS)
    setRecallText('')
    setRecallResult(null)
    setSelectedRecognitionItems([])
    setRecognitionResult(null)
    startTransition(() => setPhase(nextPhase))
  }

  const resetExperiment = () => {
    clearWaitTimeout()
    shownAtRef.current = null
    setReactionStatus('idle')
    setTrialIndex(0)
    setCurrentReactionStimulus(null)
    setReactionTimes([])
    setFalseStarts(0)
    setReactionFeedback('When the signal appears, click the panel or press Space as fast as you can.')
    resetMemoryFlow('briefing')
  }

  const beginExperiment = () => {
    clearWaitTimeout()
    shownAtRef.current = null
    setReactionStatus('idle')
    setTrialIndex(0)
    setCurrentReactionStimulus(null)
    setReactionTimes([])
    setFalseStarts(0)
    setReactionFeedback('When the signal appears, click the panel or press Space as fast as you can.')
    resetMemoryFlow('memorize')
  }

  useEffect(() => {
    if (phase !== 'memorize') {
      return undefined
    }

    const endTime = window.performance.now() + MEMORY_DURATION_SECONDS * 1000

    const intervalId = window.setInterval(() => {
      const secondsLeft = Math.max(
        0,
        Math.ceil((endTime - window.performance.now()) / 1000),
      )

      setCountdown(secondsLeft)

      if (secondsLeft === 0) {
        window.clearInterval(intervalId)
        startTransition(() => setPhase('recall'))
      }
    }, 150)

    return () => window.clearInterval(intervalId)
  }, [phase])

  useEffect(() => {
    return () => {
      if (waitTimeoutRef.current !== null) {
        window.clearTimeout(waitTimeoutRef.current)
      }
    }
  }, [])

  const handleReactionAttempt = () => {
    if (phase !== 'reactionRun') {
      return
    }

    if (reactionStatus === 'waiting') {
      clearWaitTimeout()
      shownAtRef.current = null
      setReactionStatus('idle')
      setCurrentReactionStimulus(null)
      setFalseStarts((current) => current + 1)
      setReactionFeedback('Too soon. Wait for the next cue.')
      waitTimeoutRef.current = window.setTimeout(() => {
        scheduleReactionTrial(trialIndex)
      }, 900)
      return
    }

    if (
      reactionStatus !== 'ready' ||
      currentReactionStimulus === null ||
      shownAtRef.current === null
    ) {
      return
    }

    clearWaitTimeout()

    const elapsed = Math.round(window.performance.now() - shownAtRef.current)
    const completedTrial = trialIndex + 1

    shownAtRef.current = null
    setReactionStatus('idle')
    setCurrentReactionStimulus(null)
    setReactionTimes((current) => [
      ...current,
      {
        trial: completedTrial,
        stimulus: currentReactionStimulus,
        timeMs: elapsed,
      },
    ])

    if (completedTrial >= REACTION_TRIALS) {
      setReactionFeedback(`Trial ${completedTrial} recorded at ${elapsed} ms.`)
      waitTimeoutRef.current = window.setTimeout(() => {
        setReactionStatus('done')
        startTransition(() => setPhase('complete'))
      }, 700)
      return
    }

    setReactionFeedback(`Trial ${completedTrial} recorded at ${elapsed} ms. Next cue loading.`)
    waitTimeoutRef.current = window.setTimeout(() => {
      scheduleReactionTrial(completedTrial)
    }, 900)
  }

  const handleReactionKeydown = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== 'Space' && event.code !== 'Enter') {
      return
    }

    event.preventDefault()
    handleReactionAttempt()
  })

  useEffect(() => {
    window.addEventListener('keydown', handleReactionKeydown)
    return () => window.removeEventListener('keydown', handleReactionKeydown)
  }, [])

  const handleRecallSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const submittedEntries = Array.from(
      new Set(
        recallText
          .split(/[\n,]+/)
          .map((entry) => normalizeEntry(entry))
          .filter(Boolean),
      ),
    )

    const correctItems = memoryItems.filter((item) =>
      submittedEntries.includes(normalizeEntry(item)),
    )
    const incorrectEntries = submittedEntries.filter(
      (entry) => !memoryItems.some((item) => normalizeEntry(item) === entry),
    )
    const missedItems = memoryItems.filter(
      (item) => !correctItems.some((correctItem) => correctItem === item),
    )

    setRecallResult({
      correctItems,
      incorrectEntries,
      missedItems,
    })

    setSelectedRecognitionItems([])

    startTransition(() => setPhase('recognition'))
  }

  const toggleRecognitionItem = (item: string) => {
    setSelectedRecognitionItems((current) =>
      current.includes(item)
        ? current.filter((entry) => entry !== item)
        : [...current, item],
    )
  }

  const handleRecognitionSubmit = () => {
    const correctSelections = selectedRecognitionItems.filter((item) =>
      memoryItems.includes(item),
    )
    const falseSelections = selectedRecognitionItems.filter(
      (item) => !memoryItems.includes(item),
    )
    const missedItems = memoryItems.filter(
      (item) => !selectedRecognitionItems.includes(item),
    )

    setRecognitionResult({
      correctSelections,
      missedItems,
      falseSelections,
    })

    startTransition(() => setPhase('reactionIntro'))
  }

  const startReactionTest = () => {
    clearWaitTimeout()
    shownAtRef.current = null
    setReactionStatus('idle')
    setTrialIndex(0)
    setCurrentReactionStimulus(null)
    setReactionTimes([])
    setFalseStarts(0)
    setReactionFeedback('Get ready. The first cue will appear after a short random delay.')
    startTransition(() => setPhase('reactionRun'))
    waitTimeoutRef.current = window.setTimeout(() => {
      scheduleReactionTrial(0)
    }, 500)
  }

  const phaseStepIndex =
    phase === 'briefing'
      ? 0
      : phase === 'memorize'
        ? 1
        : phase === 'recall'
          ? 2
          : phase === 'recognition'
            ? 3
            : phase === 'reactionIntro' || phase === 'reactionRun'
              ? 4
              : 5

  const recallScore = recallResult?.correctItems.length ?? 0
  const recallAccuracy = Math.round((recallScore / memoryItems.length) * 100)
  const recognitionScore = recognitionResult?.correctSelections.length ?? 0
  const recognitionAccuracy = Math.round((recognitionScore / memoryItems.length) * 100)
  const averageReactionTime = average(reactionTimes.map((trial) => trial.timeMs))

  const memoryInterpretation =
    recallAccuracy >= 80
      ? 'Strong short-term recall for this participant.'
      : recallAccuracy >= 50
        ? 'Moderate recall with some items retained and some missed.'
        : 'Lower recall, suggesting the memory load was demanding.'

  const speedInterpretation =
    averageReactionTime <= 320
      ? 'Very fast response speed.'
      : averageReactionTime <= 450
        ? 'Typical and steady response speed.'
        : 'Slower response speed, possibly due to caution or distraction.'

  return (
    <main className="screen-shell">
      <section className="lab-frame">
        <header className="lab-header">
          <div>
            <p className="eyebrow">Cognitive Processing Test</p>
            <h1>Memory Recall and Response Time</h1>
          </div>

          <button className="ghost-button" type="button" onClick={resetExperiment}>
            Reset
          </button>
        </header>

        <div className="progress-strip" aria-label="Experiment progress">
          {FLOW_STEPS.map((step, index) => (
            <div
              key={step}
              className={`progress-step ${
                index < phaseStepIndex
                  ? 'progress-step-done'
                  : index === phaseStepIndex
                    ? 'progress-step-current'
                    : ''
              }`}
            >
              <span>{index + 1}</span>
              <strong>{step}</strong>
            </div>
          ))}
        </div>

        <section className="stage-panel">
          {phase === 'briefing' && (
            <div className="stage-stack">
              <p className="section-label">Experiment setup</p>
              <h2>One focused flow, no extra sections.</h2>
              <p className="lead-text">
                The participant will see 10 words for 15 seconds, type the words they
                remember, complete a recognition check, then do 5 quick response trials.
              </p>

              <div className="stat-row">
                <article className="stat-chip">
                  <span>Words</span>
                  <strong>10</strong>
                </article>
                <article className="stat-chip">
                  <span>Exposure</span>
                  <strong>15 s</strong>
                </article>
                <article className="stat-chip">
                  <span>Recognition</span>
                  <strong>16 options</strong>
                </article>
                <article className="stat-chip">
                  <span>Trials</span>
                  <strong>5</strong>
                </article>
              </div>

              <p className="micro-note">
                Results recorded: recall score, recognition score, missed words, false
                selections, reaction times, and average response time.
              </p>

              <button className="primary-button" type="button" onClick={beginExperiment}>
                Start experiment
              </button>
            </div>
          )}

          {phase === 'memorize' && (
            <div className="stage-stack">
              <div className="stage-top">
                <div>
                  <p className="section-label">Memory stage</p>
                  <h2>Memorize the words before the timer ends.</h2>
                </div>
                <div className="countdown-badge">{countdown}s</div>
              </div>

              <div className="memory-grid">
                {memoryItems.map((item) => (
                  <div className="memory-item" key={item}>
                    {item}
                  </div>
                ))}
              </div>
            </div>
          )}

          {phase === 'recall' && (
            <div className="stage-stack">
              <p className="section-label">Recall stage</p>
              <h2>Write the words you remember.</h2>
              <p className="micro-note">Separate answers with commas or new lines.</p>

              <form className="recall-form" onSubmit={handleRecallSubmit}>
                <label className="sr-only" htmlFor="recall">
                  Recall input
                </label>
                <textarea
                  id="recall"
                  rows={8}
                  value={recallText}
                  onChange={(event) => setRecallText(event.target.value)}
                  placeholder="Example: lantern, mirror, river"
                />
                <button className="primary-button" type="submit" disabled={!recallText.trim()}>
                  Score recall
                </button>
              </form>
            </div>
          )}

          {phase === 'reactionIntro' && recallResult && recognitionResult && (
            <div className="stage-stack">
              <p className="section-label">Memory scores recorded</p>
              <h2>Now measure response speed.</h2>

              <div className="result-row">
                <article className="stat-chip">
                  <span>Correct</span>
                  <strong>{recallResult.correctItems.length}</strong>
                </article>
                <article className="stat-chip">
                  <span>Recognition</span>
                  <strong>{recognitionScore}</strong>
                </article>
                <article className="stat-chip">
                  <span>False selects</span>
                  <strong>{recognitionResult?.falseSelections.length ?? 0}</strong>
                </article>
              </div>

              <p className="micro-note">
                Wait for the cue. Click the panel or press Space only after it appears.
              </p>

              <button className="primary-button" type="button" onClick={startReactionTest}>
                Start response test
              </button>
            </div>
          )}

          {phase === 'recognition' && (
            <div className="stage-stack">
              <p className="section-label">Recognition stage</p>
              <h2>Select the words that appeared in the memory list.</h2>
              <p className="micro-note">
                Pick every word you remember seeing before. Leave new words unselected.
              </p>

              <div className="recognition-grid">
                {recognitionOptions.map((item) => {
                  const isSelected = selectedRecognitionItems.includes(item)

                  return (
                    <button
                      key={item}
                      className={`recognition-chip ${
                        isSelected ? 'recognition-chip-selected' : ''
                      }`}
                      type="button"
                      onClick={() => toggleRecognitionItem(item)}
                    >
                      {item}
                    </button>
                  )
                })}
              </div>

              <div className="recognition-actions">
                <p className="micro-note">
                  Selected: {selectedRecognitionItems.length} of {recognitionOptions.length}
                </p>
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleRecognitionSubmit}
                >
                  Score recognition
                </button>
              </div>
            </div>
          )}

          {phase === 'reactionRun' && (
            <div className="stage-stack reaction-stage">
              <div className="stage-top">
                <div>
                  <p className="section-label">Response stage</p>
                  <h2>React as soon as the cue appears.</h2>
                </div>
                <div className="countdown-badge">
                  Trial {Math.min(trialIndex + 1, REACTION_TRIALS)}/{REACTION_TRIALS}
                </div>
              </div>

              <button
                className={`reaction-board ${
                  reactionStatus === 'ready' ? 'reaction-board-active' : ''
                }`}
                type="button"
                onClick={handleReactionAttempt}
              >
                <span>{reactionStatus === 'ready' ? 'Respond now' : 'Wait'}</span>
                <strong>{currentReactionStimulus ?? '...'}</strong>
              </button>

              <div className="reaction-footer">
                <p>{reactionFeedback}</p>
                <div className="reaction-mini">
                  <span>Completed: {reactionTimes.length}</span>
                  <span>False starts: {falseStarts}</span>
                  <span>
                    Average:{' '}
                    {reactionTimes.length > 0 ? `${averageReactionTime} ms` : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {phase === 'complete' && recallResult && (
            <div className="stage-stack results-stage">
              <p className="section-label">Experiment complete</p>
              <h2>Results ready for the worksheet.</h2>

              <div className="result-row">
                <article className="stat-chip">
                  <span>Recall score</span>
                  <strong>
                    {recallScore}/{MEMORY_ITEM_COUNT}
                  </strong>
                </article>
                <article className="stat-chip">
                  <span>Recognition</span>
                  <strong>
                    {recognitionScore}/{MEMORY_ITEM_COUNT}
                  </strong>
                </article>
                <article className="stat-chip">
                  <span>Accuracy</span>
                  <strong>{recallAccuracy}%</strong>
                </article>
                <article className="stat-chip">
                  <span>Average time</span>
                  <strong>{averageReactionTime} ms</strong>
                </article>
              </div>

              <div className="summary-text">
                <p>{memoryInterpretation}</p>
                <p>Recognition accuracy: {recognitionAccuracy}%.</p>
                <p>{speedInterpretation}</p>
                <p>False starts recorded: {falseStarts}</p>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Trial</th>
                      <th>Stimulus</th>
                      <th>Response time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reactionTimes.map((trial) => (
                      <tr key={trial.trial}>
                        <td>{trial.trial}</td>
                        <td>{trial.stimulus}</td>
                        <td>{trial.timeMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button className="primary-button" type="button" onClick={beginExperiment}>
                Run again
              </button>
            </div>
          )}
        </section>
      </section>
    </main>
  )
}

export default App
