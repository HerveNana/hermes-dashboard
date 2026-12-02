import type { HermesOffer } from '../types/hermes';
import { Send, Building2, Zap } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer,
} from 'recharts';

interface Props { offers: HermesOffer[]; }

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316'];

export default function DerivedKPIs({ offers }: Props) {
  if (!offers.length) return null;

  // 1. Taux de réponse : envoyées / (envoyées + à candidater)
  const sent      = offers.filter(o => o.application_sent).length;
  const toCandid  = offers.filter(o => o.application_status === 'to_apply').length;
  const pool      = sent + toCandid;
  const responseRate = pool > 0 ? Math.round((sent / pool) * 100) : null;

  // 3. Score moyen par source
  const bySource: Record<string, { total: number; count: number }> = {};
  for (const o of offers) {
    if (!o.source) continue;
    if (!bySource[o.source]) bySource[o.source] = { total: 0, count: 0 };
    bySource[o.source].total += o.ai_score ?? 0;
    bySource[o.source].count += 1;
  }
  const scoreBySource = Object.entries(bySource)
    .map(([label, { total, count }]) => ({ label, value: Math.round(total / count) }))
    .sort((a, b) => b.value - a.value);

  // 5. Concentration employeurs (top 5)
  const byCompany: Record<string, number> = {};
  for (const o of offers) {
    if (!o.company || o.company === 'Non précisé') continue;
    byCompany[o.company] = (byCompany[o.company] ?? 0) + 1;
  }
  const top5 = Object.entries(byCompany)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const top5Total = top5.reduce((s, [, n]) => s + n, 0);
  const concentration = offers.length > 0 ? Math.round((top5Total / offers.length) * 100) : 0;

  return (
    <section className="mt-2">
      <h2 className="text-lg font-semibold text-gray-700 mb-4">Métriques de suivi</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* KPI 1 — Taux de réponse */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-start gap-4 mb-3">
            <div className="p-3 rounded-lg bg-indigo-500">
              <Send size={18} className="text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Taux de réponse</p>
              <p className="text-2xl font-bold text-gray-800 mt-0.5">
                {responseRate !== null ? `${responseRate}%` : '—'}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {sent} envoyée{sent > 1 ? 's' : ''} · {toCandid} en attente
              </p>
            </div>
          </div>
          {pool > 0 && (
            <div className="w-full bg-gray-100 rounded-full h-2 mt-1">
              <div
                className="bg-indigo-500 h-2 rounded-full transition-all"
                style={{ width: `${responseRate}%` }}
              />
            </div>
          )}
          {pool === 0 && (
            <p className="text-xs text-gray-300 italic">Marquez des offres "À candidater" ou "Envoyée" pour suivre votre taux</p>
          )}
        </div>

        {/* KPI 5 — Concentration employeurs */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-start gap-4 mb-3">
            <div className="p-3 rounded-lg bg-emerald-500">
              <Building2 size={18} className="text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Concentration Top 5</p>
              <p className="text-2xl font-bold text-gray-800 mt-0.5">{concentration}%</p>
              <p className="text-xs text-gray-400 mt-0.5">des offres chez {top5.length} employeurs</p>
            </div>
          </div>
          <ul className="space-y-1 mt-2">
            {top5.map(([name, count]) => (
              <li key={name} className="flex items-center justify-between text-xs text-gray-600">
                <span className="truncate max-w-[75%]">{name}</span>
                <span className="font-medium text-gray-500 shrink-0">{count} offre{count > 1 ? 's' : ''}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* KPI 3 — Score moyen par source */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-start gap-4 mb-3">
            <div className="p-3 rounded-lg bg-amber-500">
              <Zap size={18} className="text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Score moyen par source</p>
              <p className="text-xs text-gray-400 mt-1">Qualité IA des offres remontées</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={scoreBySource} layout="vertical" margin={{ left: 0, right: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
              <YAxis dataKey="label" type="category" tick={{ fontSize: 10 }} width={80} />
              <Tooltip formatter={(v: number) => [`${v} / 100`, 'Score moyen']} />
              <Bar dataKey="value" radius={[0, 3, 3, 0]}>
                {scoreBySource.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

      </div>
    </section>
  );
}
