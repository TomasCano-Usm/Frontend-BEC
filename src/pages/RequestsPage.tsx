import { useMemo, useState } from 'react';
import { Check, PackageCheck } from 'lucide-react';
import { BackButton } from '../components/Chrome';
import type { LibraryState, RequestRecord } from '../types';

const labels: Record<RequestRecord['status'], string> = {
  pending: 'Pendiente',
  preparing: 'En preparación',
  waiting: 'Esperando en mesón',
  completed: 'Completada',
};

function statusTone(status: RequestRecord['status']): string {
  if (status === 'waiting' || status === 'completed') return 'available';
  if (status === 'preparing') return 'incoming';
  return 'pending';
}

export function RequestsPage({ library, loading, error, onRetry, onHome, onPrepare, onConfirmPreparation, onContinue }: {
  library: LibraryState | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onHome: () => void;
  onPrepare: (requestId: string) => Promise<boolean>;
  onConfirmPreparation: (requestId: string) => Promise<boolean>;
  onContinue: (requestId: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | RequestRecord['status']>('all');
  const [workingId, setWorkingId] = useState('');
  const requests = useMemo(() => (library?.requests ?? []).filter((request) => filter === 'all' || request.status === filter), [library, filter]);
  const documentFor = (request: RequestRecord) => library?.documents.find((document) => document.id === request.documentId);

  async function run(action: (id: string) => Promise<boolean>, id: string) {
    setWorkingId(id);
    await action(id);
    setWorkingId('');
  }

  function actionFor(request: RequestRecord) {
    if (request.status === 'pending') return <button className="button button-dark button-small" type="button" onClick={() => void run(onPrepare, request.id)} disabled={workingId === request.id}>{workingId === request.id ? 'Preparando…' : 'Ubicar y preparar'}</button>;
    if (request.status === 'preparing') return <button className="button button-dark button-small" type="button" onClick={() => void run(onConfirmPreparation, request.id)} disabled={workingId === request.id}><PackageCheck size={15} aria-hidden="true" /> {workingId === request.id ? 'Confirmando…' : 'Confirmar preparación'}</button>;
    if (request.status === 'waiting') return <button className="button button-dark button-small" type="button" onClick={() => onContinue(request.id)}>Continuar al préstamo</button>;
    return <span className="completion-label"><Check size={15} aria-hidden="true" /> Atendida</span>;
  }

  return (
    <main id="main-content" className="page requests-page">
      <BackButton onClick={onHome} />
      <div className="requests-heading"><div><p className="eyebrow">Atención en tótem</p><h2>Solicitudes de documentos</h2><p>Localiza el ejemplar solicitado y avanza el proceso hasta el mesón.</p></div>
        <label className="field compact-field"><span>Mostrar</span><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">Todos los estados</option><option value="pending">Pendientes</option><option value="preparing">En preparación</option><option value="waiting">En mesón</option><option value="completed">Completadas</option></select></label>
      </div>
      {loading ? <div className="state-card"><span className="spinner" aria-hidden="true" /> Cargando solicitudes…</div> : null}
      {!loading && error ? <div className="state-card state-error" role="alert"><p>{error}</p><button className="button button-dark" type="button" onClick={onRetry}>Reintentar</button></div> : null}
      {!loading && !error && requests.length === 0 ? <div className="state-card empty-state"><h2>No hay solicitudes en este estado</h2><p>Las nuevas solicitudes de tótem aparecerán aquí.</p></div> : null}
      {!loading && !error && requests.length > 0 ? (
        <>
          <div className="table-frame desktop-table-frame">
            <table className="data-table requests-table"><thead><tr><th>Solicitud</th><th>Documento</th><th>Ejemplar</th><th>Lector</th><th>RUT</th><th>Ubicación</th><th>Estado</th><th>Acción</th></tr></thead>
              <tbody>{requests.map((request) => <tr key={request.id}><td data-label="Solicitud"><strong>{request.id}</strong></td><td data-label="Documento">{documentFor(request)?.title ?? 'Documento no encontrado'}</td><td data-label="Ejemplar">{request.copyId}</td><td data-label="Lector">{request.readerName}</td><td data-label="RUT">{request.rut}</td><td data-label="Ubicación">{request.location}</td><td data-label="Estado"><span className={`status-badge status-${statusTone(request.status)}`}>{labels[request.status]}</span></td><td data-label="Acción">{actionFor(request)}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="request-card-list">
            {requests.map((request) => (
              <article className="request-card" key={request.id}>
                <div className="collection-card-top"><span className="record-code">{request.id}</span><span className={`status-badge status-${statusTone(request.status)}`}>{labels[request.status]}</span></div>
                <h2>{documentFor(request)?.title ?? 'Documento no encontrado'}</h2>
                <dl className="collection-card-meta"><div><dt>Ejemplar</dt><dd>{request.copyId}</dd></div><div><dt>Lector</dt><dd>{request.readerName}</dd></div><div><dt>RUT</dt><dd>{request.rut}</dd></div><div><dt>Ubicación</dt><dd>{request.location}</dd></div></dl>
                {actionFor(request)}
              </article>
            ))}
          </div>
        </>
      ) : null}
    </main>
  );
}
