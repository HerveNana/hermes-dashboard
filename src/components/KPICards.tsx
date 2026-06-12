import type { HermesKPIs } from '../types/hermes';
import {
  Briefcase, TrendingUp, Star, Building2, Wifi, Euro, Clock, AlertCircle
} from 'lucide-react';

interface Props { kpis: HermesKPIs; generatedAt: string; searchPeriod: string; }

function KPICard({
  icon: Icon, label, value, sub, color
}: { icon: React.ElementType; label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-start gap-4">
      <div className={`p-3 rounded-lg ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-800 mt-0.5">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function KPICards({ kpis, generatedAt, searchPeriod }: Props) {
  const fmt = (n: number) => n.toLocaleString('fr-FR');
  const fmtK = (n: number) => n >= 1000 ? `${Math.round(n / 1000)}k€` : `${n}€`;

  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-700">Indicateurs clés</h2>
        <span className="text-xs text-gray-400">
          Généré le {new Date(generatedAt).toLocaleString('fr-FR')} · Période : {searchPeriod}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPICard icon={Briefcase} label="Offres détectées" value={fmt(kpis.total_offers)} color="bg-indigo-500" />
        <KPICard icon={Clock} label="Nouvelles 24h" value={kpis.new_24h} sub={`${kpis.new_7d} sur 7j`} color="bg-blue-500" />
        <KPICard icon={Star} label="Offres pertinentes" value={kpis.relevant_offers} sub={`${kpis.priority_offers} prioritaires`} color="bg-amber-500" />
        <KPICard icon={Building2} label="Entreprises" value={kpis.distinct_companies} color="bg-emerald-500" />
        <KPICard icon={Wifi} label="Avec télétravail" value={kpis.remote_offers} sub={`${Math.round(kpis.remote_offers / kpis.total_offers * 100)}% des offres`} color="bg-cyan-500" />
        <KPICard icon={Euro} label="Salaire moyen" value={fmtK(kpis.average_salary)} sub={`Médiane : ${fmtK(kpis.median_salary)}`} color="bg-violet-500" />
        <KPICard
          icon={TrendingUp}
          label="Évolution marché 30j"
          value={`+${kpis.market_growth_30d}%`}
          color="bg-rose-500"
        />
        <KPICard icon={AlertCircle} label="Prioritaires" value={kpis.priority_offers} sub="Score ≥ 90" color="bg-orange-500" />
      </div>
    </section>
  );
}
