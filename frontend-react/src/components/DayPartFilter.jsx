import Segments from './Segments.jsx';
import { DAY_PART_SEGMENTS } from '../utils/dayParts.js';

// Filtro «Franja» (F10): Todo / Mañana / Tarde, con el mismo control segmentado que el de sección.
function DayPartFilter({ value, onChange, className = '' }) {
    return <Segments options={DAY_PART_SEGMENTS} value={value} onChange={onChange} label="Franja del día" className={`d-inline-flex panel-daypart ${className}`.trim()} />;
}

export default DayPartFilter;
