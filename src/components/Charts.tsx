import type { HermesCharts, HistoryEntry } from '../types/hermes';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell
} from 'recharts';
import { Download, RotateCcw } from 'lucide-react';

interface Props {
  charts: HermesCharts;
  historyEntries?: HistoryEntry[];
  historyResetDate?: string;
  onArchiveHistory?: () => void;
  onResetHistory?: () => void;
}

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316'];

// Carte de graphique avec en-tête optionnel d'actions
function ChartCard({ title, children, actions }: {
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-600">{title}</h3>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tooltipFmt = (v: any) => [v, 'Offres'];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const salaryFmt = (v: any) => [v >= 1000 ? `${Math.round(v / 1000)}k€` : `${v}€`, ''];

export default function Charts({
  charts,
  historyEntries,
  historyResetDate,
  onArchiveHistory,
  onResetHistory,
}: Props) {

  // Préparer les données d'évolution :
  // Si historyEntries disponible et non vide → utiliser l'historique (filtré par resetDate)
  // Sinon → fallback sur les données du JSON courant
  const evolutionData = (() => {
    if (historyEntries && historyEntries.length > 0) {
      const filtered = historyResetDate
        ? historyEntries.filter(e => e.date >= historyResetDate)
        : historyEntries;
      // Garder les 90 derniers jours au maximum
      const last90 = filtered.slice(-90);
      return last90.map(e => ({ date: e.date, value: e.total, priority: e.priority, relevant: e.relevant }));
    }
    return charts.offers_evolution;
  })();

  const historyCount = historyEntries ? historyEntries.length : 0;
  const displayCount = evolutionData.length;

  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-700 mb-4">Analyses graphiques</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* 1. Évolution — avec boutons Archive et Réinitialiser */}
        <ChartCard
          title={`Évolution du volume d'offres${displayCount > 7 ? ` (${displayCount} relevés)` : ' (30 derniers jours)'}`}
          actions={
            <>
              {onArchiveHistory && historyCount > 0 && (
                <button
                  onClick={onArchiveHistory}
                  title={`Archiver l'historique (${historyCount} relevés)`}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-gray-500 border border-gray-200 rounded-md hover:bg-gray-50 hover:text-gray-700 transition-colors"
                >
                  <Download size={11} /> Archive
                </button>
              )}
              {onResetHistory && historyCount > 0 && (
                <button
                  onClick={onResetHistory}
                  title="Réinitialiser la vue de l'historique (masque les données antérieures)"
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-gray-400 border border-gray-200 rounded-md hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                >
                  <RotateCcw size={11} /> Réinit.
                </button>
              )}
            </>
          }
        >
          {historyResetDate && (
            <p className="text-xs text-amber-600 mb-2 flex items-center gap-1">
              <RotateCcw size={10} /> Vue depuis le {historyResetDate} · <span className="text-gray-400">historique complet préservé</span>
            </p>
          )}
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={evolutionData} margin={{ right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={v => String(v).slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={tooltipFmt} labelFormatter={l => `Date : ${l}`} />
              <Line type="monotone" dataKey="value" name="Total" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              {evolutionData[0] && 'priority' in evolutionData[0] && (
                <Line type="monotone" dataKey="priority" name="Prioritaires" stroke="#dc2626" strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
              )}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Par métier */}
        <ChartCard title="Répartition par famille de métier">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={charts.jobs_distribution} margin={{ right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={tooltipFmt} />
              <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]}>
                {charts.jobs_distribution.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Géographie */}
        <ChartCard title="Répartition géographique des offres">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={charts.geographic_distribution} layout="vertical" margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis dataKey="label" type="category" tick={{ fontSize: 11 }} width={110} />
              <Tooltip formatter={tooltipFmt} />
              <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]}>
                {charts.geographic_distribution.map((_, i) => (
                  <Cell key={i} fill={COLORS[(i + 2) % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Salaires */}
        <ChartCard title="Analyse salariale par métier (€)">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={charts.salary_analysis} margin={{ right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${v / 1000}k`} />
              <Tooltip formatter={salaryFmt} />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="min" name="Min" fill="#e0e7ff" radius={[2, 2, 0, 0]} />
              <Bar dataKey="avg" name="Moy." fill="#6366f1" radius={[2, 2, 0, 0]} />
              <Bar dataKey="max" name="Max" fill="#312e81" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 6. Compétences */}
        <ChartCard title="Top 20 compétences demandées">
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={charts.top_skills.slice(0, 20)} layout="vertical" margin={{ left: 10, right: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="label" type="category" tick={{ fontSize: 10 }} width={130} />
              <Tooltip formatter={tooltipFmt} />
              <Bar dataKey="value" fill="#8b5cf6" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 7. Certifications */}
        <ChartCard title="Top 10 certifications demandées">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={charts.top_certifications} layout="vertical" margin={{ left: 10, right: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="label" type="category" tick={{ fontSize: 10 }} width={140} />
              <Tooltip formatter={tooltipFmt} />
              <Bar dataKey="value" fill="#f59e0b" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 8. Entreprises */}
        <ChartCard title="Top 10 employeurs les plus actifs">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={charts.top_companies} layout="vertical" margin={{ left: 10, right: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="label" type="category" tick={{ fontSize: 10 }} width={150} />
              <Tooltip formatter={tooltipFmt} />
              <Bar dataKey="value" fill="#10b981" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

      </div>
    </section>
  );
}
