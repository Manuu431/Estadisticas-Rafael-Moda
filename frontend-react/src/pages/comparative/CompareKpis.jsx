import DeltaPill from '../../components/DeltaPill.jsx';
import { capitalize, formatEuros, formatNumber } from '../../utils/format.js';

const NO_VALUE = '—';
const FORMATS = { money: formatEuros, number: formatNumber };
const show = (format, value) => (value === null ? NO_VALUE : format(value));

function CompareKpis({ kpis, shortB, inB = `en ${shortB}`, isMobile }) {
    return (
        <div className="compare-kpis">
            {kpis.map((kpi) => {
                const format = FORMATS[kpi.kind];
                return (
                    <section className="compare-kpi" key={kpi.key} aria-label={kpi.label}>
                        <span className="compare-kpi-label">{kpi.label}</span>
                        <span className="compare-kpi-delta"><DeltaPill value={kpi.delta} /></span>
                        <span className="compare-kpi-value">{show(format, kpi.a)}</span>
                        <span className="compare-kpi-note">
                            {isMobile ? `${shortB}: ${show(format, kpi.b)}` : `frente a ${show(format, kpi.b)} ${inB}`}
                            {kpi.margin && <span className="compare-kpi-margin">{`${capitalize(kpi.margin.a)} · ${shortB}: ${kpi.margin.b}`}</span>}
                        </span>
                    </section>
                );
            })}
        </div>
    );
}

export default CompareKpis;