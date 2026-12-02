import { useState, useEffect, useCallback } from 'react';
import type { HermesData, HermesOffer, HistoryEntry } from './types/hermes';
import { sampleData } from './data/sample';
import { normalizeHermesData } from './utils/normalizer';
import KPICards from './components/KPICards';
import DerivedKPIs from './components/DerivedKPIs';
import OffersTable from './components/OffersTable';
import Charts from './components/Charts';
import Pipeline from './components/Pipeline';
import Alerts from './components/Alerts';
import Recommendations from './components/Recommendations';
import JsonLoader from './components/JsonLoader';
import OnboardingPage from './components/OnboardingPage';
import { BarChart2, List, TrendingUp, GitBranch, Bell, Lightbulb, Upload, RefreshCw, Loader2 } from 'lucide-react';

type Tab = 'kpi' | 'offers' | 'charts' | 'pipeline' | 'alerts' | 'recommendations';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'kpi', label: 'KPI', icon: BarChart2 },
  { id: 'offers', label: 'Offres', icon: List },
  { id: 'charts', label: 'Graphiques', icon: TrendingUp },
  { id: 'pipeline', label: 'Pipeline', icon: GitBranch },
  { id: 'alerts', label: 'Alertes', icon: Bell },
  { id: 'recommendations', label: 'Recommandations', icon: Lightbulb },
];

const LS_SENT_KEY    = 'hermes_application_sent';
const LS_HIST_RESET  = 'hermes_history_reset_date';
const LS_STATUS_KEY  = 'hermes_application_status';

function loadSentMap(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(LS_SENT_KEY) ?? '{}'); }
  catch { return {}; }
}

function loadStatusMap(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(LS_STATUS_KEY) ?? '{}'); }
  catch { return {}; }
}

function loadHistoryResetDate(): string | undefined {
  try { return localStorage.getItem(LS_HIST_RESET) ?? undefined; }
  catch { return undefined; }
}

export default function App() {
  const [data, setData] = useState<HermesData>(sampleData);
  const [tab, setTab] = useState<Tab>('kpi');
  const [showLoader, setShowLoader] = useState(false);
  const [dataSource, setDataSource] = useState<'demo' | 'emploi' | 'hermes'>('demo');
  const [loading, setLoading] = useState(true);
  // Onboarding : true = afficher le dashboard, false = afficher l'onboarding
  const [showDashboard, setShowDashboard] = useState(false);
  // Persistance localStorage : offre_key → candidature envoyée
  const [sentMap, setSentMap]           = useState<Record<string, boolean>>(loadSentMap);
  const [statusMap, setStatusMap]       = useState<Record<string, string>>(loadStatusMap);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyResetDate, setHistoryResetDate] = useState<string | undefined>(loadHistoryResetDate);

  // Chargement automatique de emploi.json, history.json et sent.json au démarrage
  useEffect(() => {
    fetch('/emploi.json')
      .then(r => {
        if (!r.ok) throw new Error('emploi.json non trouvé');
        return r.json();
      })
      .then((json: unknown) => {
        setData(normalizeHermesData(json));
        setDataSource('emploi');
      })
      .catch(() => {
        setDataSource('demo');
      })
      .finally(() => setLoading(false));

    fetch('/history.json')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((h: unknown) => {
        const entries = (h as { entries?: HistoryEntry[] }).entries;
        if (Array.isArray(entries)) setHistoryEntries(entries);
      })
      .catch(() => { /* pas d'historique */ });

    // Charger les candidatures envoyées depuis le serveur (priorité sur localStorage)
    fetch('/api/sent')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((map: unknown) => {
        if (map && typeof map === 'object') setSentMap(map as Record<string, boolean>);
      })
      .catch(() => { /* garder le localStorage comme fallback */ });

    // Charger les statuts d'offres depuis le serveur (priorité sur localStorage)
    fetch('/api/statuses')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((map: unknown) => {
        if (map && typeof map === 'object') setStatusMap(map as Record<string, string>);
      })
      .catch(() => { /* garder le localStorage comme fallback */ });
  }, []);

  // Toggle "candidature envoyée" — sauvegarde côté serveur
  const toggleSent = useCallback((offerKey: string) => {
    setSentMap(prev => {
      const next = { ...prev, [offerKey]: !prev[offerKey] };
      fetch('/api/sent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => { /* silencieux */ });
      return next;
    });
  }, []);

  // Changer le statut d'une offre — sauvegarde côté serveur
  const changeStatus = useCallback((offerKey: string, status: string) => {
    setStatusMap(prev => {
      const next = { ...prev, [offerKey]: status };
      fetch('/api/statuses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => { /* silencieux */ });
      return next;
    });
  }, []);

  // Fusionner les états persistés avec les offres chargées
  const offersWithSent = data.offers.map(o => {
    const key = o.url && o.url !== '#' ? o.url : o.id;
    return {
      ...o,
      application_sent: sentMap[key] ?? o.application_sent,
      application_status: (statusMap[key] ?? o.application_status) as HermesOffer['application_status'],
    };
  });

  // Archive : télécharge history.json tel quel
  const handleArchiveHistory = useCallback(() => {
    const blob = new Blob([JSON.stringify({ entries: historyEntries }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hermes_history_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [historyEntries]);

  // Réinitialiser la vue (conserve le fichier, masque les données antérieures)
  const handleResetHistory = useCallback(() => {
    const count = historyEntries.length;
    const oldest = historyEntries[0]?.date ?? '';
    const msg = `Réinitialiser la vue de l'historique ?\n\nCela masquera les ${count} relevé${count > 1 ? 's' : ''} enregistrés depuis le ${oldest}.\nLe fichier history.json est conservé — une archive peut être téléchargée avant.`;
    if (!window.confirm(msg)) return;
    const today = new Date().toISOString().slice(0, 10);
    try { localStorage.setItem(LS_HIST_RESET, today); } catch { /* ignore */ }
    setHistoryResetDate(today);
  }, [historyEntries]);

  const criticalCount = data.alerts.filter(a => a.severity === 'critical').length;

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <Loader2 size={32} className="animate-spin text-indigo-500 mx-auto mb-3" />
        <p className="text-sm text-gray-500">Chargement des données…</p>
      </div>
    </div>
  );

  if (!showDashboard) return <OnboardingPage onEnterDashboard={() => setShowDashboard(true)} />;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-40 shadow-sm">
        <div className="max-w-screen-xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-lg flex items-center justify-center">
              <span className="text-white text-xs font-bold">H</span>
            </div>
            <div>
              <h1 className="text-base font-bold text-gray-800">emploi-recherche</h1>
              <p className="text-xs text-gray-400 hidden sm:block">Veille emploi intelligente · RSI / DPO / RSSI / DSI</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Badge source des données */}
            {dataSource === 'emploi' && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-medium">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full inline-block"></span>
                Données réelles · emploi.json
              </span>
            )}
            {dataSource === 'hermes' && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full font-medium">
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full inline-block"></span>
                JSON HERMES chargé
              </span>
            )}
            {dataSource === 'demo' && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-medium">
                <span className="w-1.5 h-1.5 bg-amber-400 rounded-full inline-block"></span>
                Données de démonstration
              </span>
            )}
            <span className="text-xs text-gray-400 hidden lg:block">
              {data.offers.length} offres · {data.search_period}
            </span>
            <button
              onClick={() => setShowLoader(!showLoader)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors font-medium"
            >
              <Upload size={14} /> Charger JSON
            </button>
          </div>
        </div>

        {/* JSON Loader Panel */}
        {showLoader && (
          <div className="border-t border-gray-100 bg-gray-50 px-4 py-4 max-w-screen-xl mx-auto">
            <JsonLoader onLoad={d => { setData(d); setDataSource('hermes'); setShowLoader(false); }} />
            <div className="flex justify-center gap-4 mt-2">
              <button
                onClick={() => {
                  fetch('/emploi.json')
                    .then(r => r.ok ? r.json() : Promise.reject())
                    .then((json: unknown) => { setData(normalizeHermesData(json)); setDataSource('emploi'); setShowLoader(false); })
                    .catch(() => alert('emploi.json non trouvé. Lancez d\'abord : npm run fetch-jobs'));
                }}
                className="text-xs text-emerald-600 hover:text-emerald-800 inline-flex items-center gap-1"
              >
                <RefreshCw size={10} /> Recharger emploi.json
              </button>
              <button onClick={() => { setData(sampleData); setDataSource('demo'); setShowLoader(false); }}
                className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-1">
                <RefreshCw size={10} /> Données de démonstration
              </button>
            </div>
          </div>
        )}

        {/* Navigation tabs */}
        <nav className="max-w-screen-xl mx-auto px-4 flex overflow-x-auto border-t border-gray-100">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors relative ${
                tab === id
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'
              }`}
            >
              <Icon size={14} />
              {label}
              {id === 'alerts' && criticalCount > 0 && (
                <span className="absolute -top-0.5 right-1 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center leading-none">
                  {criticalCount}
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>

      {/* Content */}
      <main className="max-w-screen-xl mx-auto px-4 py-6 space-y-8">
        {tab === 'kpi' && (
          <>
            <KPICards kpis={data.kpis} generatedAt={data.generated_at} searchPeriod={data.search_period} />
            <DerivedKPIs offers={offersWithSent} />
            <Alerts alerts={data.alerts.filter(a => a.severity === 'critical')} />
          </>
        )}
        {tab === 'offers' && <OffersTable offers={offersWithSent} onToggleSent={toggleSent} onChangeStatus={changeStatus} />}
        {tab === 'charts' && (
          <Charts
            charts={data.charts}
            historyEntries={historyEntries}
            historyResetDate={historyResetDate}
            onArchiveHistory={handleArchiveHistory}
            onResetHistory={handleResetHistory}
          />
        )}
        {tab === 'pipeline' && <Pipeline pipeline={data.pipeline} />}
        {tab === 'alerts' && <Alerts alerts={data.alerts} />}
        {tab === 'recommendations' && <Recommendations recommendations={data.recommendations} />}
      </main>

      <footer className="max-w-screen-xl mx-auto px-4 py-6 mt-4 border-t border-gray-100">
        <p className="text-xs text-gray-300 text-center">
          HERMES Dashboard · Données générées le {new Date(data.generated_at).toLocaleDateString('fr-FR')} · Veille emploi RSI / DPO / RSSI / DSI — Grenoble · Isère · AuRA
        </p>
      </footer>
    </div>
  );
}
