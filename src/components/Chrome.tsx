import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, BookOpen, LogIn, LogOut, RotateCcw, ShieldCheck, Star } from 'lucide-react';
import type { View } from '../types';

const tasks: Array<{ title: string; description: string; view: View; icon: typeof BookOpen }> = [
  { title: 'Administrar colección', description: 'Añadir, editar y organizar documentos.', view: 'collection', icon: BookOpen },
  { title: 'Consultar catálogo', description: 'Buscar por nombre, autor o categoría y revisar disponibilidad.', view: 'catalog', icon: BookOpen },
  { title: 'Revisar solicitudes', description: 'Preparar solicitudes recibidas desde los tótems.', view: 'requests', icon: BookOpen },
  { title: 'Registrar préstamo', description: 'Validar al lector y registrar préstamos en sala o a domicilio.', view: 'loan', icon: BookOpen },
  { title: 'Ingresar devolución', description: 'Devolver ejemplares y calcular atrasos o sanciones.', view: 'returns', icon: BookOpen },
];

export function Header({
  title,
  signedIn,
  onHome,
  onLogin,
  onLogout,
}: {
  title: string;
  signedIn: boolean;
  onHome: () => void;
  onLogin: () => void;
  onLogout: () => void;
}) {
  return (
    <header className="topbar">
      <button className="brand-button" type="button" aria-label="Ir al menú principal" onClick={onHome}>
        <img className="brand-logo" src="/assets/municipalidad.png" alt="Municipalidad de Estación Central" />
      </button>
      <h1 className="topbar-title">{title}</h1>
      {signedIn ? (
        <button className="button button-dark topbar-action" type="button" onClick={onLogout}>
          <Star size={16} aria-hidden="true" />
          <span>Cerrar sesión</span>
          <LogOut className="mobile-action-icon" size={16} aria-hidden="true" />
        </button>
      ) : (
        <button className="button button-dark topbar-action" type="button" onClick={onLogin}>
          <Star size={16} aria-hidden="true" />
          <span>Iniciar sesión</span>
          <LogIn className="mobile-action-icon" size={16} aria-hidden="true" />
        </button>
      )}
    </header>
  );
}

export function Dashboard({ onNavigate, onForceFailure, onReset }: {
  onNavigate: (view: View) => void;
  onForceFailure: () => Promise<void>;
  onReset: () => Promise<void>;
}) {
  return (
    <main id="main-content" className="page dashboard-page">
      <p className="page-intro">Selecciona una tarea para continuar con el flujo de atención bibliotecaria.</p>
      <div className="task-grid">
        {tasks.map(({ title, description, view, icon: Icon }) => (
          <article className="task-card" key={view}>
            <div className="task-card-heading">
              <span className="task-icon"><Icon size={20} aria-hidden="true" /></span>
              <h2>{title}</h2>
            </div>
            <p>{description}</p>
            <button className="link-button task-link" type="button" onClick={() => onNavigate(view)}>
              Continuar <ArrowRight size={16} aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
      <details className="demo-tools">
        <summary><ShieldCheck size={17} aria-hidden="true" /> Herramientas de simulación</summary>
        <p>Estas acciones sirven para comprobar errores recuperables y restablecer los datos de muestra.</p>
        <div className="button-row">
          <button className="button button-outline" type="button" onClick={() => void onForceFailure()}>
            Simular error en la próxima operación
          </button>
          <button className="button button-outline" type="button" onClick={() => void onReset()}>
            <RotateCcw size={16} aria-hidden="true" /> Restablecer datos
          </button>
        </div>
      </details>
    </main>
  );
}

export function Toast({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  return message ? <div className={`toast toast-${tone}`} role="status">{message}</div> : null;
}

export function Modal({
  title,
  children,
  onClose,
  actions,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  actions?: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    );
    focusable.item(0)?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === 'Tab' && focusable.length > 0) {
        const first = focusable.item(0);
        const last = focusable.item(focusable.length - 1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    dialog.addEventListener('keydown', handleKeyDown);
    return () => {
      dialog.removeEventListener('keydown', handleKeyDown);
      previous?.focus();
    };
  }, []);

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={dialogRef} className="dialog-panel" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1}>
        <h2 id="dialog-title">{title}</h2>
        <div className="dialog-content">{children}</div>
        {actions ? <div className="dialog-actions">{actions}</div> : null}
      </div>
    </div>
  );
}

export function BackButton({ onClick, label = 'Volver al menú' }: { onClick: () => void; label?: string }) {
  return <button className="button button-light back-button" type="button" onClick={onClick}>{label}</button>;
}
