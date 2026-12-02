export interface HermesOffer {
  id: string;
  title: string;
  company: string;
  location: string;
  contract_type: string;
  salary_min?: number;
  salary_max?: number;
  salary_display?: string;
  remote: boolean;
  remote_type?: string;
  published_at: string;
  deadline?: string;
  url: string;
  source: string;
  description: string;
  skills: string[];
  certifications: string[];
  experience_level: string;
  sector: string;
  application_status: 'none' | 'to_apply' | 'sent' | 'interview' | 'final' | 'offer' | 'rejected' | 'closed';
  application_sent: boolean;
  ai_score: number;
  score_level: 'priority' | 'very_relevant' | 'relevant' | 'to_examine' | 'low';
  strengths: string[];
  weaknesses: string[];
  score_reason: string;
  recommendation: 'apply' | 'watch' | 'ignore';
}

export interface HermesKPIs {
  total_offers: number;
  new_24h: number;
  new_7d: number;
  relevant_offers: number;
  priority_offers: number;
  distinct_companies: number;
  average_salary: number;
  median_salary: number;
  remote_offers: number;
  market_growth_30d: number;
}

export interface ChartPoint {
  date?: string;
  label?: string;
  name?: string;
  value?: number;
  min?: number;
  max?: number;
  avg?: number;
  median?: number;
  [key: string]: string | number | undefined;
}

export interface HermesCharts {
  offers_evolution: ChartPoint[];
  jobs_distribution: ChartPoint[];
  geographic_distribution: ChartPoint[];
  score_distribution: ChartPoint[];
  salary_analysis: ChartPoint[];
  top_skills: ChartPoint[];
  top_certifications: ChartPoint[];
  top_companies: ChartPoint[];
}

export interface HermesPipeline {
  detected: number;
  selected: number;
  to_apply: number;
  applications_sent: number;
  interviews: number;
  final_interviews: number;
  offers_received: number;
}

export interface HermesAlert {
  type: 'high_score' | 'new_offer' | 'high_salary' | 'active_company' | 'missing_skill' | 'missing_cert' | 'expiring';
  severity: 'critical' | 'warning' | 'info';
  message: string;
  offer_id?: string;
  offer_title?: string;
  company?: string;
}

export interface HermesRecommendation {
  category: string;
  title: string;
  content: string;
}

export interface HistoryEntry {
  date: string;
  total: number;
  priority: number;
  relevant: number;
  new_24h?: number;
}

export interface HermesData {
  generated_at: string;
  search_period: string;
  kpis: HermesKPIs;
  offers: HermesOffer[];
  charts: HermesCharts;
  pipeline: HermesPipeline;
  alerts: HermesAlert[];
  recommendations: HermesRecommendation[];
}
