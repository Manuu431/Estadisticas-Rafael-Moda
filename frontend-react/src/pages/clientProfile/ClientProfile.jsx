import { Link, useLocation, useParams } from 'react-router-dom';
import { useFetch } from '../../hooks/useFetch.js';
import { useIsMobile } from '../../utils/useIsMobile.js';
import { CardError, Skeleton } from '../controlPanel/cards/CardState.jsx';
import { ProfileFavourites, ProfileKpis, ProfileYears } from './ProfileBlocks.jsx';
import ProfileTickets from './ProfileTickets.jsx';
import { profileHeader, profileState, profileUrl } from '../../utils/clientProfile.js';

// Se vuelve a la pestaña de la que se vino (la lista o «Se pierden»); si se llega con un enlace guardado, a la lista.
const BACK = { '/clientes/se-pierden': 'Se pierden' };

function BackLink() {
    const { state } = useLocation();
    const from = typeof state?.from === 'string' && Object.hasOwn(BACK, state.from) ? state.from : '/clientes';
    return (
        <Link className="d-inline-flex align-items-center align-self-start gap-1 panel-link profile-back" to={from}>
            <i className="bi bi-chevron-left" aria-hidden="true" />
            {BACK[from] ?? 'Clientes'}
        </Link>
    );
}

function LoadingProfile() {
    return (
        <>
            <div className="d-flex flex-column gap-2 panel-heading" role="status" aria-label="Cargando la ficha">
                <Skeleton className="w-25" />
                <Skeleton className="is-hero w-50" />
            </div>
            <section className="panel-card profile-kpis-card">
                <div className="profile-kpis">
                    {[0, 1, 2, 3].map((slot) => <Skeleton key={slot} className="is-stat" />)}
                </div>
            </section>
            <div className="row g-4">
                <div className="col-12 col-xl-6"><section className="panel-card"><Skeleton className="is-chart" /></section></div>
                <div className="col-12 col-xl-6"><section className="panel-card"><Skeleton className="is-chart" /></section></div>
            </div>
        </>
    );
}

function ClientProfile() {
    const { id } = useParams();
    const isMobile = useIsMobile();
    const url = profileUrl(id);
    const { data, error, refetch } = useFetch(url);
    const state = url ? profileState({ data, error }) : { kind: 'missing' };
    let body;
    if (state.kind === 'loading') {
        body = <LoadingProfile />;
    } else if (state.kind === 'missing') {
        body = (
            <>
                <h1 className="m-0 panel-title">Ficha de clienta</h1>
                <section className="panel-card"><p className="m-0 panel-note">Esta clienta no existe.</p></section>
            </>
        );
    } else if (state.kind === 'error') {
        body = (
            <>
                <h1 className="m-0 panel-title">Ficha de clienta</h1>
                <section className="panel-card"><CardError onRetry={refetch} /></section>
            </>
        );
    } else {
        const header = profileHeader(data);
        const hasPurchases = data.summary.tickets > 0 || data.tickets.length > 0;
        body = (
            <>
                <header className="d-flex flex-column panel-heading">
                    {header.place ? <span className="panel-period">{header.place}</span> : null}
                    <h1 className="m-0 panel-title">{header.name}</h1>
                    {header.status || header.since ? (
                        <div className="d-flex flex-wrap align-items-center profile-meta">
                            {header.status ? <span className={header.status.className}>{header.status.label}</span> : null}
                            {header.since ? <span>{header.since}</span> : null}
                        </div>
                    ) : null}
                </header>
                {hasPurchases ? (
                    <>
                        <ProfileKpis summary={data.summary} pending={data.pending} today={new Date()} />
                        <div className="row g-4">
                            <div className="col-12 col-xl-6"><ProfileYears years={data.years} tickets={data.tickets} /></div>
                            <div className="col-12 col-xl-6"><ProfileFavourites sections={data.sections} favourites={data.favourites} /></div>
                        </div>
                        <ProfileTickets tickets={data.tickets} mobile={isMobile} />
                    </>
                ) : (
                    <section className="panel-card"><p className="m-0 panel-note">Esta clienta no tiene compras.</p></section>
                )}
            </>
        );
    }
    return (
        <div className="d-flex flex-column profile-page">
            <BackLink />
            {body}
        </div>
    );
}

export default ClientProfile;
