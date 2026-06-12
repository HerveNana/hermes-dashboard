import type { HermesAlert } from '../types/hermes';
import { AlertTriangle, Info, Zap } from 'lucide-react';

interface Props { alerts: HermesAlert[]; }

const SEVERITY_CONFIG = {
  critical: {
    icon: Zap,
    bg: 'bg-red-50 border-red-200',
    icon_color: 'text-red-500',
    badge: 'bg-red-100 text-red-700',
    label: 'Critique',
  },
  warning: {
    icon: AlertTriangle,
    bg: 'bg-amber-50 border-amber-200',
    icon_color: 'text-amber-500',
    badge: 'bg-amber-100 text-amber-700',
    label: 'Attention',
  },
  info: {
    icon: Info,
    bg: 'bg-blue-50 border-blue-200',
    icon_color: 'text-blue-400',
    badge: 'bg-blue-100 text-blue-700',
    label: 'Info',
  },
};

export default function Alerts({ alerts }: Props) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-lg font-semibold text-gray-700">Alertes IA</h2>
        <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
          {alerts.filter(a => a.severity === 'critical').length}
        </span>
      </div>
      <div className="space-y-3">
        {alerts.map((alert, i) => {
          const cfg = SEVERITY_CONFIG[alert.severity];
          const Icon = cfg.icon;
          return (
            <div key={i} className={`flex items-start gap-3 p-4 rounded-xl border ${cfg.bg}`}>
              <Icon size={16} className={`mt-0.5 shrink-0 ${cfg.icon_color}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.badge}`}>
                    {cfg.label}
                  </span>
                  {alert.company && <span className="text-xs text-gray-500">{alert.company}</span>}
                </div>
                <p className="text-sm text-gray-700">{alert.message}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
