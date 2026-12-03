import { Private } from '../../../components/PrivateData.jsx';
import { useMemo } from 'react';
import { format, differenceInCalendarDays, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { campaignProgress, currentCampaign, nextCampaigns, previousEdition, remainingLabel } from '../../../utils/campaigns.js';
import { formatEurosSigned } from '../../../utils/format.js';
import { SECTION_LABELS } from '../../../config/labels.js';
import { CardError, Skeleton } from './CardState.jsx';

// Una sola lista de campañas por fecha (11/11/2026): la que está en curso, si la hay, primero y marcada «En curso»;
// después las siguientes hasta LIST_SIZE. Las ediciones del año que viene ya existen (el servidor las crea), así que
// en diciembre también salen las de enero.
const LIST_SIZE = 4;

function daysAway(days) {
    if (days === 0) return 'empieza hoy';
    if (days === 1) return 'mañana';
    return `en ${days} días`;
}

function CampaignsSkeleton() {
    return (
        <div className="d-flex flex-column gap-3 flex-grow-1">
            {Array.from({ length: LIST_SIZE }, (_, slot) => <Skeleton key={slot} className="is-stat" />)}
        </div>
    );
}

function DateChip({ date }) {
    return (
        <span className="d-flex flex-column align-items-center justify-content-center panel-date-chip">
            <span className="fw-semibold lh-1">{format(parseISO(date), 'd')}</span>
            <span className="mt-1 panel-label">{format(parseISO(date), 'MMM', { locale: es })}</span>
        </span>
    );
}

function Row({ item, last }) {
    const { campaign, current, previous, days, progress } = item;
    return (
        <div className={`d-flex align-items-center gap-3 py-3${last ? ' pb-0' : ' panel-divider-bottom'}`}>
            <DateChip date={campaign.start_date} />
            <span className="d-flex flex-column gap-1 flex-grow-1 overflow-hidden">
                <span className="fw-semibold text-truncate">{campaign.type_name}</span>
                {/* Se parte en dos líneas en vez de cortarse: con la pastilla «En curso» al lado, a 1440 px «hasta hoy» se perdía. */}
                <span className="panel-muted">
                    {current ? (
                        <>{remainingLabel(progress.remaining)} · <Private>{formatEurosSigned(campaign.profits, { round: true })}</Private><span className="d-none d-lg-inline"> de beneficio hasta hoy</span></>
                    ) : previous ? (
                        <>La última vez: <Private>{formatEurosSigned(previous.profits, { round: true })}</Private><span className="d-none d-lg-inline"> de beneficio</span></>
                    ) : 'Primera edición'}
                </span>
            </span>
            {current ? (
                <span className="d-inline-flex align-items-center gap-2 flex-shrink-0 campaign-pill">
                    <span className="campaign-dot" />En curso
                </span>
            ) : (
                <span className="text-nowrap panel-muted">{daysAway(days)}</span>
            )}
        </div>
    );
}

export default function Campaigns({ campaigns, today, section, dayPart, error, onRetry }) {
    const items = useMemo(() => {
        if (!campaigns) return null;
        const current = currentCampaign(campaigns, today);
        const next = nextCampaigns(campaigns, today, LIST_SIZE - (current ? 1 : 0));
        return [
            ...(current ? [{ campaign: current, current: true, progress: campaignProgress(current, today) }] : []),
            ...next.map((campaign) => ({
                campaign,
                current: false,
                previous: previousEdition(campaigns, campaign),
                days: differenceInCalendarDays(parseISO(campaign.start_date), today)
            }))
        ];
    }, [campaigns, today]);
    if (error) return <CardError onRetry={onRetry} />;
    if (!items) return <CampaignsSkeleton />;
    if (items.length === 0) return <p className="m-0 panel-muted">No hay campañas próximas.</p>;
    const hasCurrent = items[0].current;
    return (
        <div className="d-flex flex-column flex-grow-1">
            <div className="d-flex flex-column">
                {items.map((item, index) => <Row key={item.campaign.id} item={item} last={index === items.length - 1} />)}
            </div>
            {section && hasCurrent ? (
                <span className="mt-3 panel-muted">Solo {SECTION_LABELS[section]}: el beneficio de la campaña en curso es el de esa sección.</span>
            ) : null}
            {dayPart && hasCurrent ? (
                <span className="mt-3 panel-muted">Las campañas no se filtran por franja: sus gastos son del día entero.</span>
            ) : null}
        </div>
    );
}
