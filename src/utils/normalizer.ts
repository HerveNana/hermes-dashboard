/**
 * Normaliseur universel : convertit tout JSON HERMES (quelle que soit sa version)
 * vers le format interne HermesData attendu par le dashboard.
 *
 * Gère les deux formats observés :
 *   - Format HERMES réel  : score, salary, remote (string), recommendation "candidater"/"surveiller",
 *                           charts avec "name"/"offers", recommendations tableau de strings
 *   - Format interne app  : ai_score, salary_display, remote (bool), recommendation "apply"/"watch",
 *                           charts avec "label"/"value", recommendations tableau d'objets
 */

import type { HermesData, HermesOffer, HermesAlert, HermesRecommendation, ChartPoint } from '../types/hermes';

// ─── Offres ──────────────────────────────────────────────────────────────────

function normalizeOffer(raw: Record<string, unknown>, index: number): HermesOffer {
  // Score : "score" ou "ai_score"
  const score = Number((raw.score ?? raw.ai_score) || 0);

  // Niveau de priorité
  const priority = String(raw.priority ?? raw.score_level ?? '');
  let score_level: HermesOffer['score_level'] = 'low';
  if (score >= 90 || priority.toLowerCase().includes('priorité maximale') || priority === 'priority') score_level = 'priority';
  else if (score >= 80 || priority.toLowerCase().includes('très pertinent') || priority === 'very_relevant') score_level = 'very_relevant';
  else if (score >= 70 || priority.toLowerCase().includes('pertinent') || priority === 'relevant') score_level = 'relevant';
  else if (score >= 60 || priority.toLowerCase().includes('examiner') || priority === 'to_examine') score_level = 'to_examine';

  // Salaire
  const salDisplay = String(raw.salary ?? raw.salary_display ?? '');
  const salMin = raw.salary_min != null ? Number(raw.salary_min) : undefined;
  const salMax = raw.salary_max != null ? Number(raw.salary_max) : undefined;

  // Télétravail : bool ou string
  let remote = false;
  let remote_type: string | undefined;
  if (typeof raw.remote === 'boolean') {
    remote = raw.remote;
    remote_type = raw.remote_type as string | undefined;
  } else if (typeof raw.remote === 'string') {
    const r = raw.remote.toLowerCase();
    remote = r.includes('télétravail') || r.includes('remote') || r.includes('oui');
    if (remote) remote_type = raw.remote as string;
  }

  // Recommandation
  const rec = String(raw.recommendation ?? '').toLowerCase();
  let recommendation: HermesOffer['recommendation'] = 'ignore';
  if (rec === 'apply' || rec === 'candidater') recommendation = 'apply';
  else if (rec === 'watch' || rec === 'surveiller') recommendation = 'watch';

  // Statut candidature
  const status = String(raw.application_status ?? 'none');
  const statusMap: Record<string, HermesOffer['application_status']> = {
    'none': 'none', 'à traiter': 'none', 'to_apply': 'to_apply', 'sent': 'sent',
    'interview': 'interview', 'final': 'final', 'offer': 'offer', 'rejected': 'rejected',
  };
  const application_status = statusMap[status.toLowerCase()] ?? 'none';

  // Candidature envoyée : booléen explicite ou déduit du statut
  const application_sent = raw.application_sent != null
    ? Boolean(raw.application_sent)
    : ['sent', 'interview', 'final', 'offer'].includes(application_status);

  // Points forts/faibles : array ou absent
  const rawStrengths = raw.strengths ?? raw.points_forts ?? [];
  const rawWeaknesses = raw.weaknesses ?? raw.points_faibles ?? [];
  const strengths = Array.isArray(rawStrengths) ? rawStrengths.map(String) : [];
  const weaknesses = Array.isArray(rawWeaknesses) ? rawWeaknesses.map(String) : [];

  return {
    id: String(raw.id ?? index),
    title: String(raw.title ?? raw.intitule ?? ''),
    company: String(raw.company ?? raw.entreprise ?? ''),
    location: String(raw.location ?? raw.lieu ?? ''),
    contract_type: String(raw.contract_type ?? raw.typeContrat ?? ''),
    salary_min: salMin,
    salary_max: salMax,
    salary_display: salDisplay || undefined,
    remote,
    remote_type,
    published_at: String(raw.published_at ?? raw.dateCreation ?? '').slice(0, 10),
    deadline: raw.deadline ? String(raw.deadline).slice(0, 10) : undefined,
    url: String(raw.url ?? '#'),
    source: String(raw.source ?? 'Inconnu'),
    description: String(raw.description ?? ''),
    skills: Array.isArray(raw.skills) ? raw.skills.map(String) : [],
    certifications: Array.isArray(raw.certifications) ? raw.certifications.map(String) : [],
    experience_level: String(raw.experience_level ?? raw.experienceLibelle ?? ''),
    sector: String(raw.sector ?? raw.secteur ?? ''),
    application_status,
    application_sent,
    ai_score: score,
    score_level,
    strengths,
    weaknesses,
    score_reason: String(raw.score_reason ?? raw.raison_score ?? ''),
    recommendation,
  };
}

// ─── Charts ──────────────────────────────────────────────────────────────────

function normPoint(raw: Record<string, unknown>): ChartPoint {
  return {
    label: String(raw.label ?? raw.name ?? raw.job_family ?? ''),
    date: raw.date ? String(raw.date) : undefined,
    value: Number(raw.value ?? raw.offers ?? raw.count ?? 0),
    min: raw.min != null ? Number(raw.min) : raw.minimum != null ? Number(raw.minimum) : undefined,
    max: raw.max != null ? Number(raw.max) : raw.maximum != null ? Number(raw.maximum) : undefined,
    avg: raw.avg != null ? Number(raw.avg) : raw.average != null ? Number(raw.average) : undefined,
    median: raw.median != null ? Number(raw.median) : undefined,
  };
}

function normArray(arr: unknown): ChartPoint[] {
  if (!Array.isArray(arr)) return [];
  return arr.map(item => normPoint(item as Record<string, unknown>));
}

// ─── Alertes ─────────────────────────────────────────────────────────────────

function normalizeAlert(raw: Record<string, unknown>, _index: number): HermesAlert {
  // Severity : "high"→"critical", "medium"→"warning", "low"→"info"
  const sev = String(raw.severity ?? 'info').toLowerCase();
  let severity: HermesAlert['severity'] = 'info';
  if (sev === 'critical' || sev === 'high') severity = 'critical';
  else if (sev === 'warning' || sev === 'medium') severity = 'warning';

  // Type
  const rawType = String(raw.type ?? 'info');
  const typeMap: Record<string, HermesAlert['type']> = {
    'score_sup_90': 'high_score', 'high_score': 'high_score',
    'nouvelle_24h': 'new_offer', 'new_offer': 'new_offer',
    'salaire_sup_median_20': 'high_salary', 'high_salary': 'high_salary',
    'expiration_7j': 'expiring', 'expiring': 'expiring',
    'active_company': 'active_company',
    'missing_skill': 'missing_skill',
    'missing_cert': 'missing_cert',
  };
  const type: HermesAlert['type'] = typeMap[rawType] ?? 'high_score';

  return {
    type,
    severity,
    message: String(raw.message ?? ''),
    offer_id: raw.offer_id ? String(raw.offer_id) : undefined,
    offer_title: raw.offer_title ? String(raw.offer_title) : undefined,
    company: raw.company ? String(raw.company) : undefined,
  };
}

// ─── Recommandations ─────────────────────────────────────────────────────────

function normalizeRecommendations(raw: unknown): HermesRecommendation[] {
  if (!Array.isArray(raw)) return [];

  return raw.map((item, i) => {
    // Format string (HERMES réel)
    if (typeof item === 'string') {
      const cats = ['Métiers', 'Zones', 'Compétences', 'Certifications', 'Salaire', 'Priorités', 'Évolution'];
      const cat = cats[i] ?? 'Recommandation';
      return { category: cat, title: item.slice(0, 60), content: item };
    }
    // Format objet (format app interne)
    const obj = item as Record<string, unknown>;
    return {
      category: String(obj.category ?? 'Recommandation'),
      title: String(obj.title ?? ''),
      content: String(obj.content ?? ''),
    };
  });
}

// ─── Entrée principale ───────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeHermesData(raw: any): HermesData {
  const offers = Array.isArray(raw.offers)
    ? raw.offers.map((o: unknown, i: number) => normalizeOffer(o as Record<string, unknown>, i))
    : [];

  const kpisRaw = raw.kpis ?? {};
  const kpis = {
    total_offers:      Number(kpisRaw.total_offers      ?? offers.length),
    new_24h:           Number(kpisRaw.new_24h           ?? 0),
    new_7d:            Number(kpisRaw.new_7d            ?? 0),
    relevant_offers:   Number(kpisRaw.relevant_offers   ?? 0),
    priority_offers:   Number(kpisRaw.priority_offers   ?? 0),
    distinct_companies:Number(kpisRaw.distinct_companies?? 0),
    average_salary:    Number(kpisRaw.average_salary    ?? 0),
    median_salary:     Number(kpisRaw.median_salary     ?? 0),
    remote_offers:     Number(kpisRaw.remote_offers     ?? 0),
    market_growth_30d: Number(kpisRaw.market_growth_30d ?? 0),
  };

  const chartsRaw = raw.charts ?? {};
  const charts = {
    offers_evolution:      normArray(chartsRaw.offers_evolution),
    jobs_distribution:     normArray(chartsRaw.jobs_distribution),
    geographic_distribution: normArray(chartsRaw.geographic_distribution),
    score_distribution:    normArray(chartsRaw.score_distribution),
    salary_analysis:       normArray(chartsRaw.salary_analysis),
    top_skills:            normArray(chartsRaw.top_skills),
    top_certifications:    normArray(chartsRaw.top_certifications),
    top_companies:         normArray(chartsRaw.top_companies),
  };

  const pipelineRaw = raw.pipeline ?? {};
  const pipeline = {
    detected:          Number(pipelineRaw.detected          ?? 0),
    selected:          Number(pipelineRaw.selected          ?? 0),
    to_apply:          Number(pipelineRaw.to_apply          ?? 0),
    applications_sent: Number(pipelineRaw.applications_sent ?? 0),
    interviews:        Number(pipelineRaw.interviews        ?? 0),
    final_interviews:  Number(pipelineRaw.final_interviews  ?? 0),
    offers_received:   Number(pipelineRaw.offers_received   ?? 0),
  };

  const alerts = Array.isArray(raw.alerts)
    ? raw.alerts.map((a: unknown, i: number) => normalizeAlert(a as Record<string, unknown>, i))
    : [];

  const recommendations = normalizeRecommendations(raw.recommendations);

  return {
    generated_at:  String(raw.generated_at  ?? new Date().toISOString()),
    search_period: String(raw.search_period ?? ''),
    kpis,
    offers,
    charts,
    pipeline,
    alerts,
    recommendations,
  };
}
