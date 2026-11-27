import { useCallback, useEffect, useRef, useState } from 'react';
import { CollectionPage } from './pages/CollectionPage';
import { CatalogPage } from './pages/CatalogPage';
import { DocumentForm } from './pages/DocumentForm';
import { LoginPage } from './pages/LoginPage';
import { LoanPage } from './pages/LoanPage';
import { RequestsPage } from './pages/RequestsPage';
import { ReturnsPage } from './pages/ReturnsPage';
import { Dashboard, Header, Toast } from './components/Chrome';
import { libraryService } from './services/libraryService';
import type { DocumentDraft, DocumentRecord, LibraryState, LoanMode, LoanRecord, View } from './types';
import './styles.css';

const pageTitles: Partial<Record<View, string>> = {
  'public-catalog': 'Biblioteca Municipal Estación Central',
  dashboard: 'Menú principal',
  collection: 'Colección de documentos',
  'document-form': 'Administración de colección',
  catalog: 'Consultar catálogo',
  requests: 'Solicitudes de documentos',
  loan: 'Registrar préstamo',
  returns: 'Ingresar devolución',
};

function getMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}

export default function App() {
  const [view, setView] = useState<View>('public-catalog');
  const [authenticated, setAuthenticated] = useState(false);
  const [library, setLibrary] = useState<LibraryState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [operationBusy, setOperationBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState<'success' | 'error'>('success');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [activeDocument, setActiveDocument] = useState<DocumentRecord | null>(null);
  const [activeRequestId, setActiveRequestId] = useState('');
  const announcerRef = useRef<HTMLDivElement | null>(null);

  const announce = useCallback((next: string, tone: 'success' | 'error' = 'success') => {
    setMessage(next);
    setMessageTone(tone);
  }, []);

  const refreshLibrary = useCallback(async (quiet = false): Promise<boolean> => {
    if (!quiet) setLoading(true);
    try {
      const next = await libraryService.getState();
      setLibrary(next);
      setLoadError('');
      return true;
    } catch (error) {
      setLoadError(getMessage(error));
      return false;
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  useEffect(() => {
    const announcer = document.createElement('div');
    announcer.id = 'bec-live-announcer';
    announcer.classList.add('visually-hidden');
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    document.querySelector('body')?.appendChild(announcer);
    announcerRef.current = announcer;
    return () => {
      announcer.remove();
      announcerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (announcerRef.current) announcerRef.current.textContent = message;
  }, [message]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 5200);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('#main-content');
    const firstControl = main?.querySelector<HTMLElement>('input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled])');
    if (firstControl && view !== 'public-catalog') firstControl.focus({ preventScroll: true });
  }, [view]);

  useEffect(() => {
    const handleGlobalKey = (event: KeyboardEvent) => {
      if (event.altKey && event.key === 'Home') {
        event.preventDefault();
        setView(authenticated ? 'dashboard' : 'public-catalog');
      }
    };
    document.addEventListener('keydown', handleGlobalKey);
    return () => document.removeEventListener('keydown', handleGlobalKey);
  }, [authenticated]);

  async function perform<T>(action: () => Promise<T>, successMessage: string): Promise<T | null> {
    setOperationBusy(true);
    try {
      const value = await action();
      await refreshLibrary(true);
      announce(successMessage);
      return value;
    } catch (error) {
      announce(getMessage(error), 'error');
      return null;
    } finally {
      setOperationBusy(false);
    }
  }

  async function login(email: string, password: string): Promise<void> {
    setLoginBusy(true);
    setLoginError('');
    await new Promise((resolve) => window.setTimeout(resolve, 320));
    if (email.trim().toLowerCase() === 'bibliotecario@bec.cl' && password === 'biblioteca') {
      setAuthenticated(true);
      setView('dashboard');
      announce('Sesión de bibliotecario iniciada.');
    } else {
      setLoginError('Correo o contraseña incorrectos. Revisa las credenciales de demostración e inténtalo otra vez.');
    }
    setLoginBusy(false);
  }

  function logout() {
    setAuthenticated(false);
    setActiveRequestId('');
    setActiveDocument(null);
    setView('public-catalog');
    announce('Sesión cerrada.');
  }

  async function resetData(): Promise<void> {
    setOperationBusy(true);
    try {
      const state = await libraryService.resetDemoData();
      setLibrary(state);
      setLoadError('');
      announce('Datos de demostración restablecidos.');
    } catch (error) {
      announce(getMessage(error), 'error');
    } finally {
      setOperationBusy(false);
    }
  }

  async function forceNextFailure(): Promise<void> {
    await libraryService.simulateNextFailure();
    announce('La próxima operación del servicio mostrará un error recuperable.');
  }

  async function saveDocument(draft: DocumentDraft, documentId?: string): Promise<boolean> {
    const result = await perform(
      () => documentId ? libraryService.updateDocument(documentId, draft) : libraryService.addDocument(draft),
      documentId ? 'Cambios de colección guardados.' : 'Documento agregado a la colección.',
    );
    if (!result) return false;
    setActiveDocument(null);
    setView('collection');
    return true;
  }

  async function deleteDocument(documentId: string): Promise<boolean> {
    const result = await perform(() => libraryService.deleteDocument(documentId), 'Documento eliminado de la colección y del catálogo.');
    return result !== null;
  }

  async function prepareRequest(requestId: string): Promise<boolean> {
    const result = await perform(() => libraryService.prepareRequest(requestId), 'Solicitud en preparación. Ubica el ejemplar en la estantería.');
    return result !== null;
  }

  async function confirmPreparation(requestId: string): Promise<boolean> {
    const result = await perform(() => libraryService.confirmRequestPreparation(requestId), 'Preparación confirmada. El lector ya puede pasar al mesón.');
    return result !== null;
  }

  async function registerLoan(input: { copyIds: string[]; rut: string; mode: LoanMode; requestId?: string }): Promise<LoanRecord | null> {
    return perform(() => libraryService.createLoan(input), 'Préstamo registrado correctamente.');
  }

  async function registerReturn(copyId: string) {
    return perform(() => libraryService.registerReturn(copyId), 'Devolución registrada; el material pasa a revisión.');
  }

  async function advanceClock(minutes: number): Promise<boolean> {
    const result = await perform(() => libraryService.advanceDemoClock(minutes), 'Han transcurrido 30 minutos de simulación. El ejemplar puede volver al estante.');
    return result !== null;
  }

  async function confirmRestock(copyId: string): Promise<boolean> {
    const result = await perform(() => libraryService.confirmRestock(copyId), 'Reposición confirmada; el ejemplar vuelve a estar disponible.');
    return result !== null;
  }

  function navigate(next: View) {
    if (!authenticated) {
      setView('login');
      return;
    }
    setActiveRequestId('');
    setView(next);
  }

  const pageTitle = pageTitles[view] ?? 'Biblioteca Municipal Estación Central';

  return (
    <>
      {view === 'login' ? (
        <LoginPage busy={loginBusy} error={loginError} onSubmit={login} onHome={() => { setLoginError(''); setView('public-catalog'); }} />
      ) : (
        <>
          <Header title={pageTitle} signedIn={authenticated} onHome={() => setView(authenticated ? 'dashboard' : 'public-catalog')} onLogin={() => { setLoginError(''); setView('login'); }} onLogout={logout} />
          {view === 'public-catalog' ? <CatalogPage library={library} publicMode loading={loading} error={loadError} onRetry={() => void refreshLibrary()} onHome={() => setView('public-catalog')} onMessage={(text) => announce(text)} /> : null}
          {view === 'dashboard' && authenticated ? <Dashboard onNavigate={navigate} onForceFailure={forceNextFailure} onReset={resetData} /> : null}
          {view === 'collection' && authenticated ? <CollectionPage library={library} loading={loading} error={loadError} onRetry={() => void refreshLibrary()} onAdd={() => { setActiveDocument(null); setView('document-form'); }} onEdit={(document) => { setActiveDocument(document); setView('document-form'); }} onDelete={deleteDocument} /> : null}
          {view === 'document-form' && authenticated ? <DocumentForm key={activeDocument?.id ?? 'new'} document={activeDocument} onBack={() => setView('collection')} onSave={saveDocument} busy={operationBusy} /> : null}
          {view === 'catalog' && authenticated ? <CatalogPage library={library} loading={loading} error={loadError} onRetry={() => void refreshLibrary()} onHome={() => setView('dashboard')} onMessage={(text) => announce(text)} /> : null}
          {view === 'requests' && authenticated ? <RequestsPage library={library} loading={loading} error={loadError} onRetry={() => void refreshLibrary()} onHome={() => setView('dashboard')} onPrepare={prepareRequest} onConfirmPreparation={confirmPreparation} onContinue={(id) => { setActiveRequestId(id); setView('loan'); }} /> : null}
          {view === 'loan' && authenticated ? <LoanPage library={library} initialRequestId={activeRequestId} loading={loading} error={loadError} onRetry={() => void refreshLibrary()} onHome={() => { setActiveRequestId(''); setView('dashboard'); }} onRegister={registerLoan} /> : null}
          {view === 'returns' && authenticated ? <ReturnsPage library={library} loading={loading} error={loadError} onRetry={() => void refreshLibrary()} onHome={() => setView('dashboard')} onReturn={registerReturn} onAdvanceTime={advanceClock} onConfirmRestock={confirmRestock} /> : null}
        </>
      )}
      <Toast message={message} tone={messageTone} />
    </>
  );
}
