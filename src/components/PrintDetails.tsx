import { fmt, fmtSigned, type ReservoirRow, type TermValue } from '../lib/calc.ts'
import { checkMessage } from './TrendBadge.tsx'

const SOURCE_TEXT: Record<TermValue['source'], string> = { gauge: 'Gauge', override: 'Manual', missing: 'Needs input' }

function Terms({ title, terms, total }: { title: string; terms: TermValue[]; total: number | undefined }) {
  return (
    <table className="pd-terms">
      <thead>
        <tr>
          <th>{title}</th>
          <th className="num">cfs</th>
          <th>Source</th>
        </tr>
      </thead>
      <tbody>
        {terms.map((t) => (
          <tr key={t.term.key} className={t.source === 'missing' ? 'pd-missing' : undefined}>
            <td>{t.term.label}</td>
            <td className="num">{fmt(t.raw, 1)}</td>
            <td>
              {SOURCE_TEXT[t.source]}
              {t.stale ? ' (stale)' : ''}
            </td>
          </tr>
        ))}
        <tr className="pd-total">
          <td>Total</td>
          <td className="num">{fmt(total, 1)}</td>
          <td>{total === undefined ? 'incomplete' : ''}</td>
        </tr>
      </tbody>
    </table>
  )
}

/**
 * Print-only: the inflow / outflow terms and water balance behind each summary row, so the printout
 * shows how every estimate was built. Hidden on screen (see .print-details in index.css).
 */
export function PrintDetails({ rows }: { rows: ReservoirRow[] }) {
  return (
    <section className="print-only print-details" aria-hidden>
      <h2>Water balance detail</h2>
      <div className="pd-grid">
        {rows.map((row) => (
          <article key={row.reservoir.id} className="pd-card">
            <header>
              <strong>{row.reservoir.name}</strong>
              <span>
                {row.pctFull === undefined ? 'No volume data' : `${fmt(row.pctFull, 1)}% full · ${fmt(row.volumeAf)} of ${fmt(row.reservoir.maxAf)} Ac-Ft`}
              </span>
            </header>
            <Terms title="Inflow" terms={row.inflow} total={row.inflowCfs} />
            <Terms title="Outflow" terms={row.outflow} total={row.outflowCfs} />
            <p className="pd-balance">
              <span>
                Est. rate of change: <strong>{fmtSigned(row.netAfDay)}</strong> Ac-Ft/day
              </span>
              <span>
                Observed 24 h change: <strong>{fmtSigned(row.change24hAf)}</strong> Ac-Ft
              </span>
              <span>
                {row.netAfDay !== undefined && row.netAfDay < 0 ? 'Days to min' : 'Days to full'}:{' '}
                <strong>{fmt(row.netAfDay !== undefined && row.netAfDay < 0 ? row.drawdownDays : row.fillDays)}</strong>
              </span>
            </p>
            {row.missing.length > 0 && <p className="pd-note">Incomplete. Needed: {row.missing.join('; ')}.</p>}
            {row.checkReason && <p className="pd-note">Check: {checkMessage(row)}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}
