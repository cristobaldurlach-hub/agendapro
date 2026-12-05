import { useRef, useState } from 'react';
import { backupFileName, buildBackup, parseBackup } from '../lib/backup';
import type { MonthRecord } from '../lib/types';

interface Props {
  months: MonthRecord[];
  persisted: boolean | null;
  onImport: (months: MonthRecord[]) => Promise<void>;
  onLoadSample: () => void;
  onClearHistory: () => Promise<void>;
  installPrompt: (() => Promise<void>) | null;
  isStandalone: boolean;
}

export function Settings({ months, persisted, onImport, onLoadSample, onClearHistory, installPrompt, isStandalone }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(buildBackup(months), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = backupFileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg({ kind: 'ok', text: `Copia descargada con ${months.length} meses.` });
  };

  const importBackup = async (file: File) => {
    const res = parseBackup(await file.text());
    if (!res.ok) { setMsg({ kind: 'error', text: 'No se importó nada. ' + res.error }); return; }
    const existing = new Set(months.map((m) => `${m.year}-${m.month}`));
    const overlap = res.months.filter((m) => existing.has(`${m.year}-${m.month}`)).length;
    const text = `La copia tiene ${res.months.length} meses.` + (overlap ? ` ${overlap} ya existen y se van a reemplazar por los de la copia.` : '') + ' ¿Importar?';
    if (!confirm(text)) return;
    await onImport(res.months);
    setMsg({ kind: 'ok', text: `Importados ${res.months.length} meses.` });
  };

  return (
    <main className="screen">
      <header className="page-head"><h1>Configuración</h1></header>
      {msg && <p className={'notice ' + (msg.kind === 'error' ? 'notice--error' : 'notice--ok')} role="status">{msg.text}</p>}

      <section className="card">
        <h2 className="card__title">Instalar la app</h2>
        {isStandalone ? <p>✓ Ya estás usando la app instalada.</p> : installPrompt ? (
          <button className="btn btn--primary btn--block" onClick={installPrompt}>Instalar Expensas Cobal &amp; Clari</button>
        ) : isIOS ? (
          <p>En iPhone: abrí esta página en <strong>Safari</strong>, tocá el botón <strong>Compartir</strong> (cuadrado con flecha) y elegí <strong>“Agregar a pantalla de inicio”</strong>.</p>
        ) : (
          <p>En Android: abrí esta página en <strong>Chrome</strong>, tocá el menú <strong>⋮</strong> y elegí <strong>“Instalar aplicación”</strong> o “Agregar a la pantalla principal”.</p>
        )}
      </section>

      <section className="card">
        <h2 className="card__title">Copia de seguridad</h2>
        <p className="small muted">Tus datos quedan solo en este dispositivo. Bajá una copia de vez en cuando (y antes de cambiar de celular). Para pasar los datos a otro celular: exportá acá e importá allá.</p>
        <div className="btn-row btn-row--wide">
          <button className="btn btn--dark" onClick={exportBackup} disabled={!months.length}>Exportar copia ({months.length} meses)</button>
          <button className="btn btn--ghost" onClick={() => fileRef.current?.click()}>Importar copia</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden data-testid="import-file"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importBackup(f); e.target.value = ''; }} />
        <p className="small muted">
          Almacenamiento: {persisted === null ? '…' : persisted ? 'protegido (el navegador no lo borra solo).' : 'estándar. Instalá la app para que quede más protegido, y guardá copias.'}
        </p>
      </section>

      <section className="card">
        <h2 className="card__title">Reglas de cálculo</h2>
        <ol className="small rules">
          <li>Ingresos netos = ingresos en $ + ingresos en USD × MEP − gastos en $ − gastos en USD × MEP.</li>
          <li>Baulera y cochera son ingresos de Clari: se suman a sus ingresos. Nunca se restan de las expensas.</li>
          <li>Participación = neto de cada uno ÷ suma de ambos netos.</li>
          <li>Parte de expensas = total × participación. Se redondea solo al final y siempre cierra al centavo.</li>
          <li>Quien no pagó le transfiere su parte a quien pagó el 100%.</li>
        </ol>
      </section>

      <section className="card">
        <h2 className="card__title">Datos</h2>
        <div className="btn-row btn-row--wide">
          <button className="btn btn--ghost" onClick={() => { if (confirm('Esto reemplaza lo que tenés cargado en Inicio por los datos de ejemplo (Diciembre 2026). El historial no se toca. ¿Seguir?')) onLoadSample(); }}>
            Cargar datos de ejemplo
          </button>
          <button className="btn btn--danger" disabled={!months.length} onClick={async () => {
            if (confirm(`¿Borrar TODO el historial (${months.length} meses)? No se puede deshacer. Te conviene exportar una copia antes.`) &&
                confirm('Confirmá de nuevo: ¿borrar todo el historial?')) {
              await onClearHistory(); setMsg({ kind: 'ok', text: 'Historial borrado.' });
            }
          }}>Borrar historial</button>
        </div>
      </section>
      <p className="small muted center">Expensas Cobal &amp; Clari · v{__APP_VERSION__}</p>
    </main>
  );
}
