import { useCallback, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import * as db from './lib/db';
import { newId } from './lib/id';
import { monthLabel } from './lib/money';
import { cloneInput, emptyInput, nextMonth, sampleInput } from './lib/sample';
import type { CalcResult, Draft, MonthInput, MonthRecord } from './lib/types';
import { Home } from './screens/Home';
import { History } from './screens/History';
import { Compare } from './screens/Compare';
import { Settings } from './screens/Settings';

type Tab = 'home' | 'history' | 'compare' | 'settings';
interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<unknown>; }

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: 'Inicio', icon: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  { id: 'history', label: 'Historial', icon: 'M12 7v5l3 2M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9z' },
  { id: 'compare', label: 'Comparaciones', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { id: 'settings', label: 'Configuración', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [months, setMonths] = useState<MonthRecord[]>([]);
  const [toast, setToast] = useState('');
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [homeKey, setHomeKey] = useState(0);
  const saveTimer = useRef<number | undefined>(undefined);

  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

  const flash = useCallback((m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2800); }, []);
  const reload = useCallback(async () => setMonths(await db.listMonths()), []);

  useEffect(() => {
    (async () => {
      let d = await db.getDraft();
      if (!d) {
        // Primera vez: precargamos el ejemplo obligatorio para verificar los cálculos.
        d = { input: sampleInput() };
        await db.saveDraft(d);
      }
      setDraft(d);
      await reload();
      setPersisted(await db.requestPersistence());
    })();
    const onBip = (e: Event) => { e.preventDefault(); setBip(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => window.removeEventListener('beforeinstallprompt', onBip);
  }, [reload]);

  // El borrador se guarda solo, así no se pierde nada al cerrar la app.
  const updateDraft = useCallback((d: Draft) => {
    setDraft(d);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => db.saveDraft(d), 250);
  }, []);

  const replaceDraft = (d: Draft, msg?: string) => {
    window.clearTimeout(saveTimer.current);
    setDraft(d); db.saveDraft(d); setHomeKey((k) => k + 1); setTab('home'); window.scrollTo({ top: 0 });
    if (msg) flash(msg);
  };

  const onSave = async (input: MonthInput, result: CalcResult): Promise<boolean> => {
    const now = new Date().toISOString();
    const editing = draft?.editingId ? months.find((m) => m.id === draft.editingId) : undefined;
    const clash = months.find((m) => m.year === input.year && m.month === input.month && m.id !== editing?.id);
    if (clash && !confirm(`Ya hay un cálculo guardado para ${monthLabel(input.year, input.month)}. ¿Reemplazarlo por este?`)) return false;
    const id = editing?.id ?? clash?.id ?? newId();
    if (clash && editing) await db.deleteMonth(clash.id);
    const rec: MonthRecord = { ...input, id, result, createdAt: editing?.createdAt ?? clash?.createdAt ?? now, updatedAt: now };
    await db.putMonth(rec);
    await reload();
    updateDraft({ input, editingId: id });
    flash(`${monthLabel(input.year, input.month)} guardado en el historial ✓`);
    return true;
  };

  const duplicate = (src: MonthRecord | MonthInput) => {
    const nm = nextMonth(src.year, src.month);
    if (!confirm(`Se va a crear ${monthLabel(nm.year, nm.month)} copiando los conceptos e importes de ${monthLabel(src.year, src.month)}. Lo que tengas cargado en Inicio se reemplaza (el historial no se toca). ¿Seguir?`)) return;
    replaceDraft({ input: cloneInput(src, nm.year, nm.month) }, `Nuevo mes: ${monthLabel(nm.year, nm.month)}. Actualizá los importes que cambiaron.`);
  };

  if (!draft) return <div className="loading">Cargando…</div>;
  const editingRec = draft.editingId ? months.find((m) => m.id === draft.editingId) : undefined;

  return (
    <div className="app">
      {needRefresh && (
        <div className="update-bar">
          Hay una versión nueva de la app.
          <button className="btn btn--sm" onClick={() => updateServiceWorker(true)}>Actualizar</button>
        </div>
      )}
      {tab === 'home' && (
        <Home key={homeKey} draft={draft} editingLabel={editingRec ? monthLabel(editingRec.year, editingRec.month) : undefined}
          setInput={(input) => updateDraft({ ...draft, input })}
          onSave={onSave}
          onCancelEdit={() => replaceDraft({ input: draft.input })}
          onNewFromLast={() => (months[0] ? duplicate(months[0]) : flash('Todavía no hay meses guardados para copiar.'))}
          onNewEmpty={() => {
            const base = months[0] ?? draft.input;
            const nm = nextMonth(base.year, base.month);
            if (confirm(`¿Empezar ${monthLabel(nm.year, nm.month)} vacío? Lo cargado en Inicio se reemplaza (el historial no se toca).`)) {
              replaceDraft({ input: emptyInput(nm.year, nm.month) });
            }
          }}
        />
      )}
      {tab === 'history' && (
        <History months={months}
          onEdit={(m) => replaceDraft({ input: JSON.parse(JSON.stringify(m)), editingId: m.id }, `Editando ${monthLabel(m.year, m.month)}`)}
          onDuplicate={duplicate}
          onDelete={async (m) => {
            await db.deleteMonth(m.id); await reload();
            if (draft.editingId === m.id) updateDraft({ input: draft.input });
            flash('Mes eliminado');
          }}
        />
      )}
      {tab === 'compare' && <Compare months={months} />}
      {tab === 'settings' && (
        <Settings months={months} persisted={persisted} isStandalone={isStandalone}
          installPrompt={bip ? async () => { await bip.prompt(); setBip(null); } : null}
          onImport={async (list) => {
            const current = await db.listMonths();
            for (const m of list) {
              const same = current.find((c) => c.year === m.year && c.month === m.month);
              if (same && same.id !== m.id) await db.deleteMonth(same.id);
              await db.putMonth(m);
            }
            await reload();
          }}
          onLoadSample={() => replaceDraft({ input: sampleInput() }, 'Datos de ejemplo cargados')}
          onClearHistory={async () => { await db.clearMonths(); await reload(); if (draft.editingId) updateDraft({ input: draft.input }); }}
        />
      )}
      {toast && <div className="toast toast--global" role="status">{toast}</div>}
      <nav className="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => { setTab(t.id); window.scrollTo({ top: 0 }); }}>
            <svg viewBox="0 0 24 24" aria-hidden><path d={t.icon} /></svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
