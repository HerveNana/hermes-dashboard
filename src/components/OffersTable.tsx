import { useState, useMemo } from 'react';
import type { HermesOffer } from '../types/hermes';
import { ExternalLink, ChevronUp, ChevronDown, Download, Filter, ShieldCheck } from 'lucide-react';

// Profils cibles stricts : mots-clés par famille de métier
const TARGET_PROFILES = [
  {
    label: 'RSI / Responsable SI',
    keywords: ['responsable système', 'responsable si', 'rsi', 'responsable informatique', 'responsable des systèmes'],
  },
  {
    label: 'DPO / RGPD',
    keywords: ['dpo', 'délégué à la protection', 'protection des données', 'rgpd', 'data protection officer'],
  },
  {
    label: 'Compliance / Conformité',
    keywords: ['compliance', 'conformité', 'responsable conformité', 'compliance officer'],
  },
  {
    label: 'RSSI',
    keywords: ['rssi', 'responsable sécurité', 'responsable de la sécurité', 'cybersécurité', 'sécurité des systèmes', 'ssi'],
  },
  {
    label: 'DSI',
    keywords: ['dsi', 'directeur des systèmes', 'directeur informatique', 'directeur si'],
  },
  {
    label: 'Chef de projet SI',
    keywords: ['chef de projet si', 'chef de projet informatique', 'chef de projet transformation', 'chef de projet numérique', 'project manager si'],
  },
] as const;

type ProfileLabel = typeof TARGET_PROFILES[number]['label'] | '';

function matchesProfile(offer: HermesOffer, profileLabel: ProfileLabel): boolean {
  const haystack = (offer.title + ' ' + offer.description).toLowerCase();
  if (profileLabel === '') {
    // mode "profil ciblé" : au moins un profil doit matcher
    return TARGET_PROFILES.some(p => p.keywords.some(kw => haystack.includes(kw)));
  }
  const profile = TARGET_PROFILES.find(p => p.label === profileLabel);
  return profile ? profile.keywords.some(kw => haystack.includes(kw)) : false;
}

interface Props { offers: HermesOffer[]; }

const SCORE_COLORS: Record<string, string> = {
  priority: 'bg-red-100 text-red-700 border border-red-200',
  very_relevant: 'bg-orange-100 text-orange-700 border border-orange-200',
  relevant: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
  to_examine: 'bg-blue-100 text-blue-700 border border-blue-200',
  low: 'bg-gray-100 text-gray-600 border border-gray-200',
};
const SCORE_LABELS: Record<string, string> = {
  priority: 'Prioritaire',
  very_relevant: 'Très pertinent',
  relevant: 'Pertinent',
  to_examine: 'À examiner',
  low: 'Faible',
};
const STATUS_LABELS: Record<string, string> = {
  none: '—',
  to_apply: 'À candidater',
  sent: 'Envoyée',
  interview: 'Entretien',
  final: 'Final',
  offer: 'Offre reçue',
  rejected: 'Refusé',
};
const STATUS_COLORS: Record<string, string> = {
  none: 'text-gray-400',
  to_apply: 'text-blue-600 font-medium',
  sent: 'text-indigo-600 font-medium',
  interview: 'text-emerald-600 font-bold',
  final: 'text-amber-600 font-bold',
  offer: 'text-green-700 font-bold',
  rejected: 'text-red-500',
};
const REC_COLORS: Record<string, string> = {
  apply: 'bg-green-100 text-green-700',
  watch: 'bg-yellow-100 text-yellow-700',
  ignore: 'bg-gray-100 text-gray-500',
};
const REC_LABELS: Record<string, string> = {
  apply: 'Candidater',
  watch: 'Surveiller',
  ignore: 'Ignorer',
};

const PAGE_SIZE = 10;

type SortKey = keyof HermesOffer;

function exportCSV(offers: HermesOffer[]) {
  const headers = ['Score', 'Priorité', 'Titre', 'Entreprise', 'Localisation', 'Salaire', 'Télétravail', 'Contrat', 'Publication', 'Source', 'Lien', 'Statut', 'Recommandation'];
  const rows = offers.map(o => [
    o.ai_score,
    SCORE_LABELS[o.score_level],
    `"${o.title}"`,
    `"${o.company}"`,
    `"${o.location}"`,
    o.salary_display ?? '',
    o.remote ? (o.remote_type ?? 'Oui') : 'Non',
    o.contract_type,
    o.published_at,
    o.source,
    o.url,
    STATUS_LABELS[o.application_status],
    REC_LABELS[o.recommendation],
  ]);
  const csv = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'hermes_offres.csv'; a.click();
  URL.revokeObjectURL(url);
}

export default function OffersTable({ offers }: Props) {
  const [search, setSearch] = useState('');
  const [filterScore, setFilterScore] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [filterRemote, setFilterRemote] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [profileFilter, setProfileFilter] = useState<ProfileLabel | 'all'>('');
  const [sortKey, setSortKey] = useState<SortKey>('ai_score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const sources = useMemo(() => [...new Set(offers.map(o => o.source))], [offers]);

  const filtered = useMemo(() => {
    let data = [...offers];

    // Filtre profil cible (actif par défaut : '' = tous profils cibles)
    if (profileFilter !== 'all') {
      data = data.filter(o => matchesProfile(o, profileFilter as ProfileLabel));
    }

    if (search) {
      const q = search.toLowerCase();
      data = data.filter(o =>
        o.title.toLowerCase().includes(q) ||
        o.company.toLowerCase().includes(q) ||
        o.location.toLowerCase().includes(q)
      );
    }
    if (filterScore) data = data.filter(o => o.score_level === filterScore);
    if (filterSource) data = data.filter(o => o.source === filterSource);
    if (filterRemote === 'yes') data = data.filter(o => o.remote);
    if (filterRemote === 'no') data = data.filter(o => !o.remote);
    if (filterStatus) data = data.filter(o => o.application_status === filterStatus);

    data.sort((a, b) => {
      const av = a[sortKey] as string | number | boolean;
      const bv = b[sortKey] as string | number | boolean;
      if (av === undefined) return 1;
      if (bv === undefined) return -1;
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return data;
  }, [offers, search, filterScore, filterSource, filterRemote, filterStatus, sortKey, sortDir]);

  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageData = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const sort = (key: SortKey) => {
    if (key === sortKey) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
    setPage(1);
  };

  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey === k
      ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)
      : <ChevronDown size={12} className="opacity-20" />;

  const TH = ({ label, k }: { label: string; k: SortKey }) => (
    <th
      className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase cursor-pointer select-none whitespace-nowrap hover:text-gray-800 transition-colors"
      onClick={() => sort(k)}
    >
      <span className="inline-flex items-center gap-1">{label}<SortIcon k={k} /></span>
    </th>
  );

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-semibold text-gray-700">
          Offres d'emploi
          <span className="text-sm font-normal text-gray-400 ml-2">
            {filtered.length} offre{filtered.length > 1 ? 's' : ''} correspondant{filtered.length > 1 ? 's' : ''}
            {profileFilter !== 'all' && (
              <span className="ml-1 text-indigo-400">
                · {profileFilter === '' ? 'profils ciblés' : profileFilter}
              </span>
            )}
          </span>
        </h2>
        <button
          onClick={() => exportCSV(filtered)}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-white border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600 transition-colors"
        >
          <Download size={14} /> Exporter CSV
        </button>
      </div>

      {/* Filtre profil cible */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 mb-3 flex flex-wrap gap-2 items-center">
        <ShieldCheck size={14} className="text-indigo-500 shrink-0" />
        <span className="text-xs font-semibold text-indigo-600 mr-1">Profil cible :</span>
        {/* Bouton "Tous profils ciblés" */}
        <button
          onClick={() => { setProfileFilter(''); setPage(1); }}
          className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ${
            profileFilter === ''
              ? 'bg-indigo-500 text-white border-indigo-500'
              : 'bg-white text-indigo-600 border-indigo-200 hover:bg-indigo-100'
          }`}
        >
          Tous profils ciblés
        </button>
        {/* Un bouton par famille de métier */}
        {TARGET_PROFILES.map(p => (
          <button
            key={p.label}
            onClick={() => { setProfileFilter(profileFilter === p.label ? '' : p.label); setPage(1); }}
            className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ${
              profileFilter === p.label
                ? 'bg-indigo-500 text-white border-indigo-500'
                : 'bg-white text-indigo-600 border-indigo-200 hover:bg-indigo-100'
            }`}
          >
            {p.label}
          </button>
        ))}
        {/* Bouton "Toutes les offres" pour lever le filtre */}
        <button
          onClick={() => { setProfileFilter('all'); setPage(1); }}
          className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ml-auto ${
            profileFilter === 'all'
              ? 'bg-gray-500 text-white border-gray-500'
              : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50'
          }`}
        >
          Toutes les offres
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-100 rounded-xl p-3 mb-4 flex flex-wrap gap-3 items-center">
        <Filter size={14} className="text-gray-400" />
        <input
          type="text"
          placeholder="Rechercher titre, entreprise, ville…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm flex-1 min-w-48 focus:outline-none focus:ring-2 focus:ring-indigo-300"
        />
        <select value={filterScore} onChange={e => { setFilterScore(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Tous les scores</option>
          <option value="priority">Prioritaire</option>
          <option value="very_relevant">Très pertinent</option>
          <option value="relevant">Pertinent</option>
          <option value="to_examine">À examiner</option>
          <option value="low">Faible</option>
        </select>
        <select value={filterSource} onChange={e => { setFilterSource(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Toutes sources</option>
          {sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterRemote} onChange={e => { setFilterRemote(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Télétravail : tous</option>
          <option value="yes">Avec télétravail</option>
          <option value="no">Sans télétravail</option>
        </select>
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Tous statuts</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <TH label="Score" k="ai_score" />
                <TH label="Priorité" k="score_level" />
                <TH label="Titre / Entreprise" k="title" />
                <TH label="Localisation" k="location" />
                <TH label="Salaire" k="salary_min" />
                <TH label="Télétravail" k="remote" />
                <TH label="Contrat" k="contract_type" />
                <TH label="Publication" k="published_at" />
                <TH label="Source" k="source" />
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Statut</th>
                <TH label="Recommandation" k="recommendation" />
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pageData.map(offer => (
                <>
                  <tr
                    key={offer.id}
                    className="hover:bg-indigo-50/30 cursor-pointer transition-colors"
                    onClick={() => setExpanded(expanded === offer.id ? null : offer.id)}
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1">
                        <span className={`text-lg font-bold ${offer.ai_score >= 90 ? 'text-red-600' : offer.ai_score >= 80 ? 'text-orange-600' : offer.ai_score >= 70 ? 'text-yellow-600' : 'text-gray-600'}`}>
                          {offer.ai_score}
                        </span>
                        <span className="text-xs text-gray-400">/100</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SCORE_COLORS[offer.score_level]}`}>
                        {SCORE_LABELS[offer.score_level]}
                      </span>
                    </td>
                    <td className="px-3 py-3 max-w-56">
                      <p className="font-medium text-gray-800 truncate">{offer.title}</p>
                      <p className="text-xs text-gray-500">{offer.company}</p>
                    </td>
                    <td className="px-3 py-3 text-gray-600 whitespace-nowrap text-xs">{offer.location}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {offer.salary_display
                        ? <span className="text-emerald-700 font-medium text-xs">{offer.salary_display}</span>
                        : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-3 py-3">
                      {offer.remote
                        ? <span className="bg-cyan-50 text-cyan-700 text-xs px-2 py-0.5 rounded-full">{offer.remote_type ?? 'Oui'}</span>
                        : <span className="text-gray-300 text-xs">Non</span>}
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-600 whitespace-nowrap">{offer.contract_type}</td>
                    <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">{offer.published_at}</td>
                    <td className="px-3 py-3 text-xs text-gray-500">{offer.source}</td>
                    <td className="px-3 py-3">
                      <span className={`text-xs ${STATUS_COLORS[offer.application_status]}`}>
                        {STATUS_LABELS[offer.application_status]}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {offer.recommendation !== 'ignore' ? (
                        <a
                          href={offer.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          className={`text-xs px-2 py-0.5 rounded-full font-medium underline-offset-2 hover:underline cursor-pointer ${REC_COLORS[offer.recommendation]}`}
                        >
                          {REC_LABELS[offer.recommendation]} ↗
                        </a>
                      ) : (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${REC_COLORS[offer.recommendation]}`}>
                          {REC_LABELS[offer.recommendation]}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <a href={offer.url} target="_blank" rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="text-indigo-500 hover:text-indigo-700 transition-colors">
                        <ExternalLink size={14} />
                      </a>
                    </td>
                  </tr>
                  {expanded === offer.id && (
                    <tr key={`${offer.id}-detail`} className="bg-indigo-50/40">
                      <td colSpan={12} className="px-6 py-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Description</p>
                            <p className="text-sm text-gray-700">{offer.description}</p>
                            <p className="text-xs font-semibold text-gray-500 uppercase mt-3 mb-1">Compétences</p>
                            <div className="flex flex-wrap gap-1">
                              {offer.skills.map(s => <span key={s} className="text-xs bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded-full">{s}</span>)}
                            </div>
                            {offer.certifications.length > 0 && <>
                              <p className="text-xs font-semibold text-gray-500 uppercase mt-2 mb-1">Certifications</p>
                              <div className="flex flex-wrap gap-1">
                                {offer.certifications.map(c => <span key={c} className="text-xs bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.5 rounded-full">{c}</span>)}
                              </div>
                            </>}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Analyse IA</p>
                            <p className="text-sm text-gray-700 italic mb-2">{offer.score_reason}</p>
                            {offer.strengths.length > 0 && <>
                              <p className="text-xs font-semibold text-emerald-600 mb-1">Points forts</p>
                              <ul className="text-xs text-gray-600 space-y-0.5 mb-2">
                                {offer.strengths.map(s => <li key={s} className="flex items-center gap-1">✓ {s}</li>)}
                              </ul>
                            </>}
                            {offer.weaknesses.length > 0 && <>
                              <p className="text-xs font-semibold text-red-500 mb-1">Points faibles</p>
                              <ul className="text-xs text-gray-600 space-y-0.5">
                                {offer.weaknesses.map(w => <li key={w} className="flex items-center gap-1">✗ {w}</li>)}
                              </ul>
                            </>}
                            {offer.deadline && (
                              <p className="text-xs text-red-500 mt-2 font-medium">⚠ Deadline : {offer.deadline}</p>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
              {pageData.length === 0 && (
                <tr><td colSpan={12} className="px-6 py-10 text-center text-gray-400 text-sm">Aucune offre trouvée</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pages > 1 && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-400">
              Page {page} / {pages} · {filtered.length} offres
            </span>
            <div className="flex gap-1">
              <button disabled={page === 1} onClick={() => setPage(1)}
                className="px-2 py-1 text-xs rounded border border-gray-200 disabled:opacity-30 hover:bg-gray-50">«</button>
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-2 py-1 text-xs rounded border border-gray-200 disabled:opacity-30 hover:bg-gray-50">‹</button>
              {Array.from({ length: Math.min(5, pages) }, (_, i) => {
                const p = Math.max(1, Math.min(pages - 4, page - 2)) + i;
                return (
                  <button key={p} onClick={() => setPage(p)}
                    className={`px-2.5 py-1 text-xs rounded border ${p === page ? 'bg-indigo-500 text-white border-indigo-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                    {p}
                  </button>
                );
              })}
              <button disabled={page === pages} onClick={() => setPage(p => p + 1)}
                className="px-2 py-1 text-xs rounded border border-gray-200 disabled:opacity-30 hover:bg-gray-50">›</button>
              <button disabled={page === pages} onClick={() => setPage(pages)}
                className="px-2 py-1 text-xs rounded border border-gray-200 disabled:opacity-30 hover:bg-gray-50">»</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
