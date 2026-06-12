import type { HermesRecommendation } from '../types/hermes';
import { Lightbulb } from 'lucide-react';

interface Props { recommendations: HermesRecommendation[]; }

const CAT_COLORS: Record<string, string> = {
  'Métiers porteurs': 'bg-indigo-100 text-indigo-700',
  'Zones géographiques': 'bg-emerald-100 text-emerald-700',
  'Compétences à renforcer': 'bg-amber-100 text-amber-700',
  'Certifications utiles': 'bg-orange-100 text-orange-700',
  'Niveaux salariaux': 'bg-violet-100 text-violet-700',
  'Offres prioritaires': 'bg-red-100 text-red-700',
};

export default function Recommendations({ recommendations }: Props) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4">
        <Lightbulb size={18} className="text-amber-500" />
        <h2 className="text-lg font-semibold text-gray-700">Recommandations stratégiques</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {recommendations.map((rec, i) => {
          const colorClass = CAT_COLORS[rec.category] ?? 'bg-gray-100 text-gray-600';
          return (
            <div key={i} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${colorClass}`}>
                {rec.category}
              </span>
              <h3 className="text-sm font-semibold text-gray-800 mt-3 mb-2">{rec.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{rec.content}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
