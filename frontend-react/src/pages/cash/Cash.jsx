import { useMemo, useState } from 'react';
import { format, startOfDay } from 'date-fns';
import FieldDropdown from '../../components/FieldDropdown.jsx';
import ExpensesPick from '../expenses/ExpensesPick.jsx';
import CashBlock from './CashBlock.jsx';
import PendingBlock from './PendingBlock.jsx';
import { DATABASE_TABLES, DATES_ONLY } from '../../config/database.js';
import { useFetch } from '../../hooks/useFetch.js';
import { cashParams, cashRange, cashState, pendingParams } from '../../utils/cash.js';
import { chosenPeriod, datesNotice, periodMenu, periodText, startedPeriods } from '../../utils/expenses.js';
import { useIsMobile } from '../../utils/useIsMobile.js';

const LISTS = { campaign: 'campaigns', season: 'seasons' };

function Cash({ title }) {
    const today = useMemo(() => startOfDay(new Date()), []);
    const isMobile = useIsMobile();
    const [kind, setKind] = useState('year');
    const [picks, setPicks] = useState({ campaign: '', season: '' });
    const [dates, setDates] = useState(() => ({ key: 'custom', from: `${today.getFullYear()}-01-01`, to: format(today, 'yyyy-MM-dd'), bad: [] }));
    const [shown, setShown] = useState(null);
    const [older, setOlder] = useState(false);
    const list = useFetch(LISTS[kind] ? DATABASE_TABLES[LISTS[kind]].endpoint : null, DATES_ONLY);
    const started = useMemo(() => startedPeriods(list.data, today), [list.data, today]);
    const item = LISTS[kind] ? chosenPeriod(started, picks[kind], today) : null;
    const candidate = useMemo(() => {
        const range = cashRange(kind, { item, dates }, today);
        return range ? { ...range, text: periodText(kind, range, item?.name) } : null;
    }, [kind, item, dates, today]);
    const candidateKey = candidate ? `${candidate.from}|${candidate.to}|${candidate.text}` : null;
    if (candidateKey && shown?.key !== candidateKey) setShown({ key: candidateKey, period: candidate, kind });
    const period = candidate ?? shown?.period ?? null;
    const cash = useFetch(period ? DATABASE_TABLES.statistics.cash : null, cashParams(period) ?? undefined);
    const pending = useFetch(DATABASE_TABLES.statistics.pending, pendingParams(older));
    const data = cash.settled && !cash.loading ? cash.data : null;
    const waiting = Boolean(LISTS[kind]) && list.loading;
    const state = cashState({ data: waiting ? null : data, error: cash.error || (LISTS[kind] ? list.error : null) });
    const yearText = periodText('year', cashRange('year', {}, today));
    const menuText = candidate?.text ?? (shown?.kind === kind ? shown.period.text : null);
    const menu = periodMenu(kind, menuText, yearText);
    const pendingReady = pending.settled && !pending.loading;
    return (
        <div className="cash-page">
            <div className="expenses-head">
                <header className="d-flex flex-column panel-heading">
                    <span className="panel-period">Lo que ha entrado en caja y lo que falta por cobrar</span>
                    <h1 className="m-0 panel-title">{title}</h1>
                </header>
                <div className="expenses-tools">
                    <FieldDropdown label="Periodo" value={kind} options={menu} onChange={setKind} className="expenses-period" large={isMobile} />
                </div>
            </div>
            <ExpensesPick
                kind={kind}
                items={started}
                loading={list.loading}
                value={String(item?.id ?? '')}
                onChange={(id) => setPicks((prev) => ({ ...prev, [kind]: id }))}
                dates={dates}
                onDatesChange={setDates}
                notice={datesNotice(kind, dates)}
                large={isMobile}
            />
            <CashBlock
                key={candidateKey}
                state={state}
                data={data}
                today={today}
                note={period?.text}
                compact={isMobile}
                onRetry={list.error ? list.refetch : cash.refetch}
            />
            <PendingBlock
                data={pendingReady ? pending.data : null}
                loading={!pendingReady}
                error={pending.error}
                all={older}
                onToggleAll={() => setOlder((value) => !value)}
                compact={isMobile}
                onRetry={pending.refetch}
            />
        </div>
    );
}

export default Cash;
