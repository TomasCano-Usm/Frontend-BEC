import { useMemo, useState, type FormEvent } from 'react';
import { BadgeCheck, Fingerprint, Plus, Printer } from 'lucide-react';
import { BackButton, Modal } from '../components/Chrome';
import type { LibraryState, LoanMode, LoanRecord } from '../types';
import { dueDateFor, isValidRut, normalizeRut } from '../services/domain';

export function LoanPage({ library, initialRequestId, loading, error, onRetry, onHome, onRegister }: {
  library: LibraryState | null;
  initialRequestId: string;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onHome: () => void;
  onRegister: (input: { copyIds: string[]; rut: string; mode: LoanMode; requestId?: string }) => Promise<LoanRecord | null>;
}) {
  const request = library?.requests.find((candidate) => candidate.id === initialRequestId && candidate.status === 'waiting');
  const [copyCodes, setCopyCodes] = useState(() => request?.copyId ?? '');
  const [rut, setRut] = useState(() => request?.rut ?? '');
  const [mode, setMode] = useState<LoanMode>('sala');
  const [fingerprint, setFingerprint] = useState<'idle' | 'error' | 'success'>('idle');
  const [failFingerprint, setFailFingerprint] = useState(false);
  const [fingerprintAttempts, setFingerprintAttempts] = useState(0);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loan, setLoan] = useState<LoanRecord | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const ids = useMemo(() => Array.from(new Set(copyCodes.split(/[\s,;]+/).map((value) => value.trim().toUpperCase()).filter(Boolean))), [copyCodes]);
  const availableCopies = useMemo(() => (library?.documents ?? []).flatMap((document) => document.copies
    .filter((copy) => copy.status === 'available')
    .map((copy) => ({ copy, document }))), [library]);
  const activeSanction = useMemo(() => library?.sanctions.find((sanction) => normalizeRut(sanction.rut) === normalizeRut(rut) && new Date(sanction.endsAt).getTime() > Date.now()), [library, rut]);

  function appendCopy(copyId: string) {
    const next = [...ids, copyId].join(', ');
    setCopyCodes(next);
    setFingerprint('idle');
    setFormError('');
  }

  function validateIdentity() {
    if (!isValidRut(rut)) return 'Ingresa un RUT válido con su dígito verificador.';
    if (activeSanction) return `El lector tiene una sanción vigente hasta el ${new Date(activeSanction.endsAt).toLocaleDateString('es-CL')}.`;
    if (ids.length === 0) return 'Agrega al menos un código de ejemplar.';
    const selected = ids.map((id) => availableCopies.find((entry) => entry.copy.id.toUpperCase() === id));
    if (selected.some((entry, index) => !entry && !(request && ids[index] === request.copyId.toUpperCase()))) {
      return 'Verifica que cada código exista y tenga disponibilidad.';
    }
    return '';
  }

  function verifyFingerprint() {
    const invalid = validateIdentity();
    if (invalid) {
      setFormError(invalid);
      setFingerprint('error');
      return;
    }
    if (failFingerprint && fingerprintAttempts === 0) {
      setFingerprintAttempts(1);
      setFingerprint('error');
      setFormError('No se pudo validar la huella simulada. Limpia el sensor e inténtalo de nuevo.');
      return;
    }
    setFingerprint('success');
    setFormError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validateIdentity();
    if (invalid) {
      setFormError(invalid);
      return;
    }
    if (fingerprint !== 'success') {
      setFormError('Valida la huella del lector antes de registrar el préstamo.');
      return;
    }
    setBusy(true);
    const result = await onRegister({ copyIds: ids, rut: rut.trim(), mode, requestId: request?.id });
    setBusy(false);
    if (result) {
      setLoan(result);
      if (mode === 'domicilio') setReceiptOpen(true);
    }
  }

  const dueText = (date: string) => new Date(date).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' });
  const selectedDocuments = ids.map((id) => library?.documents.find((document) => document.copies.some((copy) => copy.id.toUpperCase() === id))).filter((document) => document !== undefined);
  const estimatedDue = ids.length ? dueDateFor(mode, selectedDocuments.some((document) => document.type === 'Multimedia') ? 'Multimedia' : 'Libro') : null;

  if (loading) return <main id="main-content" className="page"><div className="state-card"><span className="spinner" aria-hidden="true" /> Cargando información de préstamos…</div></main>;
  if (error) return <main id="main-content" className="page"><div className="state-card state-error" role="alert"><p>{error}</p><button className="button button-dark" type="button" onClick={onRetry}>Reintentar</button></div></main>;
  if (initialRequestId && !request && !loan) return <main id="main-content" className="page"><BackButton onClick={onHome} /><div className="state-card state-error"><h2>Solicitud no disponible</h2><p>La solicitud debe estar preparada y esperando en mesón antes de registrar el préstamo.</p></div></main>;

  if (loan) {
    return (
      <main id="main-content" className="page loan-success-page">
        <section className="success-card" aria-labelledby="loan-success-title">
          <span className="success-mark"><BadgeCheck size={30} aria-hidden="true" /></span>
          <p className="eyebrow">Préstamo registrado</p>
          <h2 id="loan-success-title">{loan.mode === 'sala' ? 'Ejemplar asignado para uso en sala' : 'Préstamo a domicilio listo'}</h2>
          <dl className="receipt-details"><div><dt>Número de préstamo</dt><dd>{loan.id}</dd></div><div><dt>Ejemplares</dt><dd>{loan.copyIds.join(', ')}</dd></div><div><dt>RUT lector</dt><dd>{loan.rut}</dd></div><div><dt>Devolución programada</dt><dd>{dueText(loan.dueAt)}</dd></div></dl>
          {loan.mode === 'domicilio' ? <button className="button button-outline" type="button" onClick={() => setReceiptOpen(true)}><Printer size={16} aria-hidden="true" /> Ver comprobante</button> : null}
          <div className="button-row"><button className="button button-dark" type="button" onClick={onHome}>Confirmar entrega y volver al menú</button></div>
        </section>
        {receiptOpen ? <Modal title="Comprobante de préstamo" onClose={() => setReceiptOpen(false)} actions={<button className="button button-dark" type="button" onClick={() => setReceiptOpen(false)}>Listo</button>}>
          <div className="print-receipt"><p><strong>Biblioteca Municipal · Estación Central</strong></p><p>Préstamo {loan.id}</p><p>Ejemplar(es): {loan.copyIds.join(', ')}</p><p>RUT: {loan.rut}</p><p>Devolver antes de: {dueText(loan.dueAt)}</p><p>Guarda este comprobante para tu registro.</p></div>
        </Modal> : null}
      </main>
    );
  }

  return (
    <main id="main-content" className="page loan-page">
      <BackButton onClick={onHome} />
      <div className="requests-heading"><div><p className="eyebrow">Atención de lectores</p><h2>Registrar préstamo</h2><p>Identifica los ejemplares, valida al lector y confirma la modalidad.</p></div></div>
      <div className="loan-layout">
        <section className="panel loan-copy-panel">
          <h3>1. Identificación de ejemplares</h3>
          <label className="field"><span>Códigos de ejemplar *</span><textarea rows={2} value={copyCodes} onChange={(event) => { setCopyCodes(event.target.value); setFingerprint('idle'); setFormError(''); }} placeholder="Ej. EJ-00001" aria-describedby="copy-help" required /></label>
          <p id="copy-help" className="field-hint">Puedes ingresar varios códigos separados por coma. Las solicitudes preparadas aparecen ya seleccionadas.</p>
          <details className="available-copy-picker">
            <summary>Ver ejemplares disponibles ({availableCopies.length})</summary>
            <div className="available-copy-list">{availableCopies.map(({ copy, document }) => <button type="button" key={copy.id} onClick={() => appendCopy(copy.id)} disabled={ids.includes(copy.id)}><span><strong>{copy.id}</strong> · {document.title}</span><Plus size={15} aria-hidden="true" /></button>)}</div>
          </details>
          {ids.length > 0 ? <div className="selected-copy-list" aria-label="Ejemplares seleccionados">{ids.map((id) => <span className="copy-chip" key={id}>{id}</span>)}</div> : null}
          <div className="mode-selector" role="group" aria-labelledby="mode-label"><span id="mode-label">Modalidad de préstamo</span><label className={mode === 'sala' ? 'mode-option selected' : 'mode-option'}><input type="radio" name="mode" value="sala" checked={mode === 'sala'} onChange={() => setMode('sala')} /> En sala <small>2 horas</small></label><label className={mode === 'domicilio' ? 'mode-option selected' : 'mode-option'}><input type="radio" name="mode" value="domicilio" checked={mode === 'domicilio'} onChange={() => setMode('domicilio')} /> A domicilio <small>14 días libros · 3 días multimedia</small></label></div>
          {estimatedDue ? <p className="due-estimate">Devolución estimada: <strong>{dueText(estimatedDue.toISOString())}</strong></p> : null}
        </section>
        <section className="panel reader-panel">
          <h3>2. Validación del lector</h3>
          <form onSubmit={(event) => void submit(event)}>
            <label className="field"><span>RUT *</span><input value={rut} onChange={(event) => { setRut(event.target.value); setFingerprint('idle'); setFormError(''); }} placeholder="12.345.678-5" autoComplete="off" required aria-describedby="rut-help" /></label>
            <p id="rut-help" className="field-hint">La validación del dígito verificador se ejecuta localmente.</p>
            <div className={`fingerprint-state fingerprint-${fingerprint}`}><Fingerprint size={22} aria-hidden="true" /><div><strong>{fingerprint === 'success' ? 'Huella verificada' : fingerprint === 'error' ? 'Verificación pendiente' : 'Lector biométrico'}</strong><span>{fingerprint === 'success' ? 'Identidad confirmada en esta simulación.' : 'Simula la lectura antes de continuar.'}</span></div></div>
            <button className="button button-outline button-wide" type="button" onClick={verifyFingerprint}><Fingerprint size={17} aria-hidden="true" /> {fingerprint === 'error' ? 'Reintentar lectura' : 'Validar huella simulada'}</button>
            <details className="demo-switch"><summary>Opciones de prueba</summary><label><input type="checkbox" checked={failFingerprint} onChange={(event) => { setFailFingerprint(event.target.checked); setFingerprintAttempts(0); setFingerprint('idle'); }} /> Simular fallo en el primer intento</label></details>
            {formError ? <p className="inline-message error-message" role="alert">{formError}</p> : null}
            <button className="button button-dark button-wide" type="submit" disabled={busy}>{busy ? 'Registrando…' : 'Registrar préstamo'}</button>
          </form>
        </section>
      </div>
    </main>
  );
}
