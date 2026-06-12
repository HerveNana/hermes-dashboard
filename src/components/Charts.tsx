import type { HermesCharts } from '../types/hermes';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

interface Props { charts: HermesCharts; }

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316'];
const SCORE_COLORS = ['#dc2626', '#f97316', '#eab308', '#3b82f6', '#9ca3af'];

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <h3 className="text-sm font-semibold text-gray-600 mb-4">{title}</h3>
      {children}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tooltipFmt = (v: any) => [v, 'Offres'];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const salaryFmt = (v: any) => [v >= 1000 ? `${Math.round(v / 1000)}k€` : `${v}€`, ''];

export default function Charts({ charts }: Props) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-700 mb-4">Analyses graphiques</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* 1. Évolution */}
        <ChartCard title="Évolution du volume d'offres (30 derniers jours)">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={charts.offers_evolution} margin={{ right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={v => String(v).slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={tooltipFmt} labelFormatter={l => `Date : ${l}`} />
              <Line type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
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

        {/* 4. Score IA */}
        <ChartCard title="Distribution des scores IA">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={charts.score_distribution}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({ label: lbl, percent }: { label?: string; percent?: number }) =>
                  `${String(lbl ?? '').split(' ')[0]} ${((percent ?? 0) * 100).toFixed(0)}%`
                }
                labelLine={false}
              >
                {charts.score_distribution.map((_, i) => (
                  <Cell key={i} fill={SCORE_COLORS[i]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 5. Salaires */}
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
            <BarChart
              data={charts.top_skills.slice(0, 20)}
              layout="vertical"
              margin={{ left: 10, right: 30 }}
            >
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
            <BarChart
              data={charts.top_certifications}
              layout="vertical"
              margin={{ left: 10, right: 30 }}
            >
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
            <BarChart
              data={charts.top_companies}
              layout="vertical"
              margin={{ left: 10, right: 30 }}
            >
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
