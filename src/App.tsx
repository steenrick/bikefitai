import { useEffect, useState } from 'react'
import { Capture } from './capture/Capture'
import { calculateFit } from './fit/model'
import { draftToInput, loadDraft, saveDraft, type Draft } from './questionnaire/storage'
import { Wizard } from './questionnaire/Wizard'
import { Report } from './report/Report'

type Screen = 'wizard' | 'report' | 'capture'

export function App() {
  const [draft, setDraft] = useState<Draft>(loadDraft)
  const [screen, setScreen] = useState<Screen>(() => (draftToInput(loadDraft()) ? 'report' : 'wizard'))

  useEffect(() => {
    saveDraft(draft)
  }, [draft])

  const input = draftToInput(draft)
  const fit = input ? calculateFit(input) : null
  const showWizard = screen === 'wizard' || !input || !fit

  return (
    <div className="app">
      <header className="topbar">
        <p className="brand">BikeFit</p>
        <p className="brand-sub">Racefiets</p>
      </header>
      {showWizard ? (
        <Wizard draft={draft} onChange={setDraft} onDone={() => setScreen('report')} />
      ) : screen === 'capture' ? (
        <Capture input={input} fit={fit} onBack={() => setScreen('report')} />
      ) : (
        <Report input={input} fit={fit} onCamera={() => setScreen('capture')} onEdit={() => setScreen('wizard')} />
      )}
    </div>
  )
}
