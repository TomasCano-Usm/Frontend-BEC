import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock3, RotateCcw } from 'lucide-react';
import { BackButton } from '../components/Chrome';
import type { LibraryState, LoanRecord } from '../types';

interface ReturnResult {
  loan: LoanRecord;
  overdue: number;
  sanctionEndsAt?: string;
}

export function ReturnsPage({ library, loading, error, onRetry, onHome, onReturn, onAdvanceTime, onConfirmRestock }: {
  library: LibraryState | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onHome: () => void;
  onReturn: (copyId: string) => Promise<ReturnResult | null>;
  onAdvanceTime: (minutes: number) => Promise<boolean>;
  onConfirmRestock: (copyId: string) => Promise<boolean>;
}) {
  const [copyId, setCopyId] = useState('');
  const [result, setResult] = useState<ReturnResult | null>(null);
  const [submittedId, setSubmittedId] = useState('');
  const [busy, setBusy] = useState(false);
  const activeCopies = useMemo(() => (library?.documents ?? []).flatMap((document) => document.copies
    .filter((copy) => copy.status === 'room-loan' || copy.status === 'home-loan')
    .map((copy) => ({ copy, document }))), [library]);
  const selected = useMemo(() => (library?.documents ?? []).flatMap((document) => document.copies.map((copy) => ({ copy, document })))
    .find(({ copy }) => copy.id.toUpperCase() === submittedId.toUpperCase()), [library, submittedId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setSubmittedId(copyId.trim().toUpperCase());
    const returned = await onReturn(copyId);
    setResult(returned);
    setBusy(false);
  }

  async function advanceClock() {
    setBusy(true);
    await onAdvanceTime(30);
    setBusy(false);
  }

  async function confirmRestock() {
    setBusy(true);
    const success = await onConfirmRestock(submittedId);
    setBusy(false);
    if (success) setResult(null);
  }

  if (loading) return <main id="main-content" className="page"><div className="state-card"><span className="spinner" aria-hidden="true" /> Cargando préstamos…</div></main>;
  if (error) return <main id="main-content" className="page"><div className="state-card state-error" role="alert"><p>{error}</p><button className="button button-dark" type="button" onClick={onRetry}>Reintentar</button></div></main>;

  return (
    <main id="main-content" className="page returns-page">
      <BackButton onClick={onHome} />
      <div className="requests-heading"><div><p className="eyebrow">Atención de devoluciones</p><h2>Ingresar devolución</h2><p>Busca el código del ejemplar para calcular atrasos y programar su reposición.</p></div></div>
      <div className="return-layout">
        <section className="panel return-entry-panel">
          <h3>Identificación de ejemplar</h3>
          <form onSubmit={(event) => void submit(event)}>
            <label className="field"><span>Código de ejemplar</span><input autoFocus value={copyId} onChange={(event) => setCopyId(event.target.value)} placeholder="Ej. EJ-00006" required aria-describedby="return-help" /></label>
            <p id="return-help" className="field-hint">Los ejemplares prestados incluidos en esta simulación aparecen abajo.</p>
            <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Buscando…' : 'Registrar devolución'}</button>
          </form>
          <div className="active-copy-list"><h4>Préstamos activos ({activeCopies.length})</h4>{activeCopies.length ? activeCopies.map(({ copy, document }) => <button className="active-copy-row" key={copy.id} type="button" onClick={() => setCopyId(copy.id)}><span><strong>{copy.id}</strong><small>{document.title}</small></span><span>{copy.status === 'home-loan' ? 'Domicilio' : 'Sala'}</span></button>) : <p>No hay ejemplares prestados actualmente.</p>}</div>
        </section>
        <section className="panel return-result-panel" aria-live="polite">
          {!result ? <div className="return-placeholder"><RotateCcw size={28} aria-hidden="true" /><h3>Resultado de la devolución</h3><p>Al ingresar un ejemplar verás aquí su estado, el plazo de reposición y cualquier sanción asociada.</p></div> : (
            <div className="return-summary">
              <span className="success-mark"><CheckCircle2 size={28} aria-hidden="true" /></span>
              <p className="eyebrow">Devolución registrada</p>
              <h3>{selected?.document.title ?? 'Ejemplar recibido'}</h3>
              <p><strong>{submittedId}</strong> · Préstamo {result.loan.id}</p>
              {result.overdue > 0 ? <div className="sanction-notice"><strong>Atraso de {result.overdue} día{result.overdue === 1 ? '' : 's'}</strong><span>Sanción de {result.overdue} día{result.overdue === 1 ? '' : 's'}, hasta el {result.sanctionEndsAt ? new Date(result.sanctionEndsAt).toLocaleDateString('es-CL') : '—'}.</span></div> : <div className="on-time-notice">Devolución dentro de plazo. No se genera una sanción.</div>}
              <div className="restock-step"><div className="restock-title"><Clock3 size={19} aria-hidden="true" /><strong>Reposición en estantería</strong></div>
                {selected?.copy.status === 'processing' ? <><p>El material pasa por revisión y limpieza antes de estar disponible.</p><p className="restock-status">Pendiente · simulación restante: 30 minutos</p><button className="button button-outline" type="button" onClick={() => void advanceClock()} disabled={busy}>{busy ? 'Actualizando…' : 'Simular avance de +30 minutos'}</button></> : null}
                {selected?.copy.status === 'restock-ready' ? <><p>El período de revisión terminó. Confirma que el ejemplar volvió a su estante.</p><button className="button button-dark" type="button" onClick={() => void confirmRestock()} disabled={busy}>{busy ? 'Guardando…' : 'Confirmar reposición'}</button></> : null}
                {selected?.copy.status === 'available' ? <p className="restock-status">Ejemplar disponible en la colección.</p> : null}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
