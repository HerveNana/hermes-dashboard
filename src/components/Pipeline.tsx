import type { HermesPipeline } from '../types/hermes';

interface Props { pipeline: HermesPipeline; }

const STAGES = [
  { key: 'detected', label: 'Détectées', color: 'bg-gray-200 text-gray-700' },
  { key: 'selected', label: 'Retenues', color: 'bg-indigo-100 text-indigo-700' },
  { key: 'to_apply', label: 'À candidater', color: 'bg-blue-100 text-blue-700' },
  { key: 'applications_sent', label: 'Envoyées', color: 'bg-violet-100 text-violet-700' },
  { key: 'interviews', label: 'Entretiens', color: 'bg-amber-100 text-amber-700' },
  { key: 'final_interviews', label: 'Entretiens finaux', color: 'bg-orange-100 text-orange-700' },
  { key: 'offers_received', label: 'Offres reçues', color: 'bg-emerald-100 text-emerald-700' },
] as const;

function pct(a: number, b: number) {
  if (!b) return '0%';
  return `${Math.round(a / b * 100)}%`;
}

export default function Pipeline({ pipeline }: Props) {
  const maxVal = pipeline.detected;

  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-700 mb-4">Pipeline de candidature</h2>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">

        {/* Funnel */}
        <div className="space-y-2 mb-8">
          {STAGES.map(({ key, label, color }) => {
            const val = pipeline[key];
            const width = maxVal > 0 ? Math.max(8, Math.round(val / maxVal * 100)) : 8;
            return (
              <div key={key} className="flex items-center gap-4">
                <span className="text-xs text-gray-500 w-32 text-right shrink-0">{label}</span>
                <div className="flex-1 bg-gray-50 rounded-full h-8 overflow-hidden">
                  <div
                    className={`h-full rounded-full flex items-center justify-end pr-3 transition-all duration-700 ${color}`}
                    style={{ width: `${width}%` }}
                  >
                    <span className="text-sm font-bold">{val}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Taux */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-gray-100 pt-5">
          <div className="text-center">
            <p className="text-2xl font-bold text-indigo-600">{pct(pipeline.applications_sent, pipeline.selected)}</p>
            <p className="text-xs text-gray-500 mt-1">Taux de candidature</p>
            <p className="text-xs text-gray-400">(envoyées / retenues)</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-amber-600">{pct(pipeline.interviews, pipeline.applications_sent)}</p>
            <p className="text-xs text-gray-500 mt-1">Taux d'entretien</p>
            <p className="text-xs text-gray-400">(entretiens / envoyées)</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-emerald-600">{pct(pipeline.offers_received, pipeline.applications_sent)}</p>
            <p className="text-xs text-gray-500 mt-1">Taux de transformation</p>
            <p className="text-xs text-gray-400">(offres / envoyées)</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-gray-600">{pipeline.to_apply}</p>
            <p className="text-xs text-gray-500 mt-1">En attente d'envoi</p>
            <p className="text-xs text-gray-400">(candidatures à préparer)</p>
          </div>
        </div>
      </div>
    </section>
  );
}
