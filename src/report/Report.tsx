import type { FitInput, FitResult } from '../fit/types'
import { formatDeg, formatMm, formatNumber } from '../format'

export function Report({
  input,
  fit,
  onCamera,
  onEdit,
}: {
  input: FitInput
  fit: FitResult
  onCamera: () => void
  onEdit: () => void
}) {
  const cautious = input.complaint === 'knee' || input.complaint === 'back'
  return (
    <section className="panel">
      <p className="kicker">Je afstelling</p>
      <h1>Vier maten om na te meten</h1>
      <p className="lead">
        Zet eerst de schoenplaat, dan het zadel, dan het stuur. Een langere crank vraagt een evenveel lager zadel, en
        het stuur evenveel lager als je dezelfde drop wilt houden.
      </p>

      {fit.warnings.length > 0 && (
        <ul className="warnings">
          {fit.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      <div className="stats">
        <Stat
          letter="A"
          label="Zadelhoogte"
          value={formatMm(fit.saddleHeightMm)}
          detail={`Van het midden van de trapas tot de bovenkant van het zadel, langs de zitbuis. Uit een binnenbeen van ${formatNumber(input.body.inseamCm)} cm, een crank van ${formatNumber(input.bike.crankMm)} mm en schoenmaat ${formatNumber(input.body.shoeEu)}.`}
        />
        <Stat
          letter="B"
          label="Setback"
          value={formatMm(fit.setbackMm)}
          detail="Horizontaal van de trapas tot de voorkant van het zadel. Positief: de neus ligt achter de trapas. Zet het achterwiel tegen een muur, meet muur–trapas en muur–zadelneus, en trek de tweede van de eerste af."
        />
        <Stat
          letter="C"
          label="Afstand zadel–stuur"
          value={formatMm(fit.saddleToBarMm)}
          detail="Horizontaal van de voorkant van het zadel tot het midden van het stuur."
        />
        <Stat
          letter="D"
          label="Drop"
          value={formatMm(fit.dropMm)}
          detail="Hoogte van de bovenkant van het zadel tot de grond, min de hoogte van de bovenkant van het stuur. Positief betekent dat het stuur lager staat dan het zadel."
        />
      </div>

      <div className="note">
        <h2>In kleine stappen</h2>
        <p>
          Verander de zadelhoogte met hooguit {fit.saddleStepMm} mm per keer
          {cautious ? ', omdat je knie- of rugklachten opgaf' : ''}. Rijd een paar keer voordat je verder draait. Het
          stuur of de stuurpen hooguit {fit.barStepMm} mm per keer.
        </p>
      </div>

      <div className="note">
        <h2>Wat de camera controleert</h2>
        <ul>
          <li>Knie in de onderste stand: {formatDeg(fit.knee.min)} tot {formatDeg(fit.knee.max)}</li>
          <li>
            Rughoek: {formatDeg(fit.backAngle.min)} tot {formatDeg(fit.backAngle.max)}, doel {formatDeg(fit.backAngle.target)}
          </li>
          <li>Enkel: {formatDeg(fit.ankle.min)} tot {formatDeg(fit.ankle.max)}</li>
          <li>Elleboog: {formatDeg(fit.elbow.min)} tot {formatDeg(fit.elbow.max)}</li>
        </ul>
      </div>

      <div className="dock">
        <button type="button" className="primary" onClick={onCamera}>
          Controleer met de camera
        </button>
        <button type="button" className="ghost" onClick={onEdit}>
          Antwoorden aanpassen
        </button>
      </div>

      <p className="disclaimer">
        Dit is geen medisch advies en geen vervanging van een studiofit. Bij aanhoudende pijn of een duidelijk
        beenlengteverschil is een fitter nodig.
      </p>
    </section>
  )
}

function Stat({ letter, label, value, detail }: { letter: string; label: string; value: string; detail: string }) {
  return (
    <article className="stat">
      <span className="letter">{letter}</span>
      <div>
        <h2>{label}</h2>
        <p className="value">{value}</p>
        <p>{detail}</p>
      </div>
    </article>
  )
}
