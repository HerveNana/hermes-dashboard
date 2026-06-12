import { useState } from 'react';
import type { HermesData } from './types/hermes';
import { sampleData } from './data/sample';
import KPICards from './components/KPICards';
import OffersTable from './components/OffersTable';
import Charts from './components/Charts';
import Pipeline from './components/Pipeline';
import Alerts from './components/Alerts';
import Recommendations from './components/Recommendations';
import JsonLoader from './components/JsonLoader';
import { BarChart2, List, TrendingUp, GitBranch, Bell, Lightbulb, Upload, RefreshCw } from 'lucide-react';

type Tab = 'kpi' | 'offers' | 'charts' | 'pipeline' | 'alerts' | 'recommendations';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'kpi', label: 'KPI', icon: BarChart2 },
  { id: 'offers', label: 'Offres', icon: List },
  { id: 'charts', label: 'Graphiques', icon: TrendingUp },
  { id: 'pipeline', label: 'Pipeline', icon: GitBranch },
  { id: 'alerts', label: 'Alertes', icon: Bell },
  { id: 'recommendations', label: 'Recommandations', icon: Lightbulb },
];

export default function App() {
  const [data, setData] = useState<HermesData>(sampleData);
  const [tab, setTab] = useState<Tab>('kpi');
  const [showLoader, setShowLoader] = useState(false);

  const criticalCount = data.alerts.filter(a => a.severity === 'critical').length;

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
              <h1 className="text-base font-bold text-gray-800">HERMES Dashboard</h1>
              <p className="text-xs text-gray-400 hidden sm:block">Veille emploi intelligente · RSI / DPO / RSSI / DSI</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 hidden md:block">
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
            <JsonLoader onLoad={d => { setData(d); setShowLoader(false); }} />
            <p className="text-center mt-2">
              <button onClick={() => { setData(sampleData); setShowLoader(false); }}
                className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-1">
                <RefreshCw size={10} /> Réinitialiser avec les données de démonstration
              </button>
            </p>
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
            <Alerts alerts={data.alerts.filter(a => a.severity === 'critical')} />
          </>
        )}
        {tab === 'offers' && <OffersTable offers={data.offers} />}
        {tab === 'charts' && <Charts charts={data.charts} />}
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
