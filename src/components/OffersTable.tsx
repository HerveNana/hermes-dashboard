import React, { useState, useMemo } from 'react';
import type { HermesOffer } from '../types/hermes';
import { ExternalLink, ChevronUp, ChevronDown, Download, Filter, Send } from 'lucide-react';

export const KNOWN_SECTORS = [
  'Santé', 'Médico-social', 'Service public', 'Collectivité', 'Enseignement',
  'Industrie tech', 'Banque', 'Finance', 'Assurance', 'Autres',
];

interface Props {
  offers: HermesOffer[];
  onToggleSent: (offerKey: string) => void;
  onChangeStatus: (offerKey: string, status: string) => void;
}

const SCORE_COLORS: Record<string, string> = {
  priority:     'bg-red-100 text-red-700 border border-red-200',
  very_relevant:'bg-orange-100 text-orange-700 border border-orange-200',
  relevant:     'bg-yellow-100 text-yellow-700 border border-yellow-200',
  to_examine:   'bg-blue-100 text-blue-700 border border-blue-200',
  low:          'bg-gray-100 text-gray-500 border border-gray-200',
};
// Labels courts pour tenir dans des cellules étroites
const SCORE_LABELS_LONG: Record<string, string> = {
  priority: 'Prioritaire', very_relevant: 'Très pertinent',
  relevant: 'Pertinent',   to_examine: 'À examiner', low: 'Faible',
};
const SCORE_LABELS_SHORT: Record<string, string> = {
  priority: 'Prio.', very_relevant: 'Très pert.', relevant: 'Pertinent',
  to_examine: 'À exam.', low: 'Faible',
};
const STATUS_LABELS: Record<string, string> = {
  none: '—', to_apply: 'À candidater', sent: 'Envoyée',
  interview: 'Entretien', final: 'Final', offer: 'Offre', rejected: 'Refusé',
  closed: 'Clôturée',
};
const STATUS_COLORS: Record<string, string> = {
  none: 'text-gray-400', to_apply: 'text-blue-600 font-medium',
  sent: 'text-indigo-600 font-medium', interview: 'text-emerald-600 font-bold',
  final: 'text-amber-600 font-bold', offer: 'text-green-700 font-bold',
  rejected: 'text-red-500', closed: 'text-gray-400 line-through',
};
const REC_COLORS: Record<string, string> = {
  apply: 'bg-green-100 text-green-700', watch: 'bg-yellow-100 text-yellow-700',
  ignore: 'bg-gray-100 text-gray-500',
};
const REC_LABELS: Record<string, string> = {
  apply: 'Candidater', watch: 'Surveiller', ignore: 'Ignorer',
};
const REC_LABELS_SHORT: Record<string, string> = {
  apply: 'Candidater', watch: 'Surveiller', ignore: 'Ignorer',
};

const PAGE_SIZE = 10;
const TOTAL_COLS = 13;

type SortKey = keyof HermesOffer;

function offerKey(o: HermesOffer): string {
  return o.url && o.url !== '#' ? o.url : o.id;
}

function exportCSV(offers: HermesOffer[]) {
  const headers = ['Score','Priorité','Titre','Entreprise','Localisation','Secteur','Salaire',
    'Télétravail','Contrat','Publication','Source','Lien','Statut','Candidature envoyée','Recommandation'];
  const rows = offers.map(o => [
    o.ai_score, SCORE_LABELS_LONG[o.score_level], `"${o.title}"`, `"${o.company}"`,
    `"${o.location}"`, `"${o.sector}"`, o.salary_display ?? '',
    o.remote ? (o.remote_type ?? 'Oui') : 'Non', o.contract_type, o.published_at, o.source, o.url,
    STATUS_LABELS[o.application_status], o.application_sent ? 'Oui' : 'Non',
    REC_LABELS[o.recommendation],
  ]);
  const csv = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'hermes_offres.csv'; a.click();
  URL.revokeObjectURL(url);
}

export default function OffersTable({ offers, onToggleSent, onChangeStatus }: Props) {
  const [search, setSearch] = useState('');
  const [filterScore, setFilterScore] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [filterRemote, setFilterRemote] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSector, setFilterSector] = useState('');
  const [filterSent, setFilterSent] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('ai_score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const sources = useMemo(() => [...new Set(offers.map(o => o.source))], [offers]);
  const sectors = useMemo(() => {
    const fromData = [...new Set(offers.map(o => o.sector).filter(Boolean))];
    return [...new Set([...KNOWN_SECTORS, ...fromData])].filter(s => s && s !== 'Non précisé').sort((a, b) => a.localeCompare(b, 'fr'));
  }, [offers]);

  const filtered = useMemo(() => {
    let data = [...offers];
    if (search) {
      const q = search.toLowerCase();
      data = data.filter(o => o.title.toLowerCase().includes(q) || o.company.toLowerCase().includes(q) || o.location.toLowerCase().includes(q));
    }
    if (filterScore)  data = data.filter(o => o.score_level === filterScore);
    if (filterSource) data = data.filter(o => o.source === filterSource);
    if (filterSector) data = data.filter(o => o.sector === filterSector);
    if (filterRemote === 'yes') data = data.filter(o => o.remote);
    if (filterRemote === 'no')  data = data.filter(o => !o.remote);
    if (filterStatus) data = data.filter(o => o.application_status === filterStatus);
    if (filterSent === 'yes') data = data.filter(o => o.application_sent);
    if (filterSent === 'no')  data = data.filter(o => !o.application_sent);
    data.sort((a, b) => {
      const av = a[sortKey] as string | number | boolean;
      const bv = b[sortKey] as string | number | boolean;
      if (av === undefined) return 1;
      if (bv === undefined) return -1;
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return data;
  }, [offers, search, filterScore, filterSource, filterSector, filterRemote, filterStatus, filterSent, sortKey, sortDir]);

  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageData = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const sort = (key: SortKey) => {
    if (key === sortKey) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
    setPage(1);
  };

  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey === k
      ? (sortDir === 'asc' ? <ChevronUp size={11} /> : <ChevronDown size={11} />)
      : <ChevronDown size={11} className="opacity-20" />;

  // Composant en-tête de colonne — padding compact px-2
  const TH = ({ label, k, title: tt }: { label: string; k: SortKey; title?: string }) => (
    <th title={tt}
      className="px-2 py-2 text-left text-xs font-semibold text-gray-500 uppercase cursor-pointer select-none whitespace-nowrap hover:text-gray-800 transition-colors"
      onClick={() => sort(k)}>
      <span className="inline-flex items-center gap-0.5">{label}<SortIcon k={k} /></span>
    </th>
  );

  const sentCount = offers.filter(o => o.application_sent).length;

  return (
    <section>
      {/* Titre + bouton export */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-gray-700">
            Offres d'emploi <span className="text-sm font-normal text-gray-400">({filtered.length} / {offers.length})</span>
          </h2>
          {sentCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs bg-indigo-50 text-indigo-600 border border-indigo-200 px-2 py-0.5 rounded-full font-medium">
              <Send size={10} /> {sentCount} envoyée{sentCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <button onClick={() => exportCSV(filtered)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-white border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600 transition-colors">
          <Download size={14} /> CSV
        </button>
      </div>

      {/* Filtres — grille compacte */}
      <div className="bg-white border border-gray-100 rounded-xl p-2.5 mb-3 flex flex-wrap gap-2 items-center">
        <Filter size={13} className="text-gray-400 shrink-0" />
        <input type="text" placeholder="Titre, entreprise, ville…"
          value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs flex-1 min-w-40 focus:outline-none focus:ring-2 focus:ring-indigo-300" />
        <select value={filterScore} onChange={e => { setFilterScore(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Tous scores</option>
          <option value="priority">Prioritaire</option>
          <option value="very_relevant">Très pertinent</option>
          <option value="relevant">Pertinent</option>
          <option value="to_examine">À examiner</option>
          <option value="low">Faible</option>
        </select>
        <select value={filterSector} onChange={e => { setFilterSector(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Tous secteurs</option>
          {sectors.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterSource} onChange={e => { setFilterSource(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Toutes sources</option>
          {sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterRemote} onChange={e => { setFilterRemote(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Télétravail : tous</option>
          <option value="yes">Avec TT</option>
          <option value="no">Sans TT</option>
        </select>
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <option value="">Tous statuts</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filterSent} onChange={e => { setFilterSent(e.target.value); setPage(1); }}
          className="border border-indigo-200 rounded-lg px-2 py-1.5 text-xs text-indigo-700 bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-300 font-medium">
          <option value="">Candidature : toutes</option>
          <option value="yes">Envoyée</option>
          <option value="no">Non envoyée</option>
        </select>
      </div>

      {/* Tableau — layout fixe, pas de scroll horizontal */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden w-full">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-xs" style={{ tableLayout: 'fixed', minWidth: '960px' }}>
            <colgroup>
              <col style={{ width: '52px' }} /><col style={{ width: '78px' }} /><col style={{ width: '180px' }} /><col style={{ width: '100px' }} /><col style={{ width: '72px' }} /><col style={{ width: '56px' }} /><col style={{ width: '52px' }} /><col style={{ width: '72px' }} /><col style={{ width: '72px' }} /><col style={{ width: '80px' }} /><col style={{ width: '72px' }} /><col style={{ width: '88px' }} /><col style={{ width: '28px' }} />
            </colgroup>
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <TH label="Score" k="ai_score" />
                <TH label="Priorité" k="score_level" />
                <TH label="Titre / Entreprise" k="title" />
                <TH label="Lieu" k="location" title="Localisation" />
                <TH label="Salaire" k="salary_min" />
                <TH label="TT" k="remote" title="Télétravail" />
                <TH label="Contrat" k="contract_type" />
                <TH label="Publié" k="published_at" title="Date de publication" />
                <TH label="Source" k="source" />
                <th className="px-2 py-2 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">Statut</th>
                <TH label="Envoyée" k="application_sent" title="Candidature envoyée" />
                <TH label="Recom." k="recommendation" title="Recommandation" />
                <th className="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pageData.map(offer => (
                <React.Fragment key={offer.id}>
                  <tr
                    className="hover:bg-indigo-50/30 cursor-pointer transition-colors"
                    onClick={() => setExpanded(expanded === offer.id ? null : offer.id)}>

                    {/* Score */}
                    <td className="px-2 py-2">
                      <span className={`font-bold ${offer.ai_score >= 90 ? 'text-red-600' : offer.ai_score >= 80 ? 'text-orange-600' : offer.ai_score >= 70 ? 'text-yellow-600' : 'text-gray-500'}`}>
                        {offer.ai_score}
                      </span>
                    </td>

                    {/* Priorité badge compact */}
                    <td className="px-2 py-2">
                      <span className={`inline-block text-xs px-1.5 py-0.5 rounded-full font-medium leading-tight ${SCORE_COLORS[offer.score_level]}`}>
                        {SCORE_LABELS_SHORT[offer.score_level]}
                      </span>
                    </td>

                    {/* Titre / Entreprise */}
                    <td className="px-2 py-2">
                      <p className="font-medium text-gray-800 truncate leading-tight">{offer.title}</p>
                      <p className="text-gray-400 truncate leading-tight">{offer.company}</p>
                    </td>

                    {/* Lieu */}
                    <td className="px-2 py-2 text-gray-500 truncate">{offer.location}</td>

                    {/* Salaire */}
                    <td className="px-2 py-2 truncate">
                      {offer.salary_display
                        ? <span className="text-emerald-700 font-medium">{offer.salary_display}</span>
                        : <span className="text-gray-300">—</span>}
                    </td>

                    {/* Télétravail */}
                    <td className="px-2 py-2">
                      {offer.remote
                        ? <span className="bg-cyan-50 text-cyan-700 px-1.5 py-0.5 rounded-full">{offer.remote_type ?? 'Oui'}</span>
                        : <span className="text-gray-300">Non</span>}
                    </td>

                    {/* Contrat */}
                    <td className="px-2 py-2 text-gray-600 truncate">{offer.contract_type}</td>

                    {/* Publication */}
                    <td className="px-2 py-2 text-gray-400">{offer.published_at?.slice(5)}</td>

                    {/* Source */}
                    <td className="px-2 py-2 text-gray-500 truncate">{offer.source}</td>

                    {/* Statut */}
                    <td className="px-2 py-2" onClick={e => e.stopPropagation()}>
                      <select
                        value={offer.application_status ?? 'none'}
                        onChange={e => onChangeStatus(offerKey(offer), e.target.value)}
                        className={`w-full text-xs rounded border border-gray-200 px-1 py-0.5 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-300 cursor-pointer ${STATUS_COLORS[offer.application_status ?? 'none']}`}
                      >
                        {Object.entries(STATUS_LABELS).map(([k, v]) => (
                          <option key={k} value={k} className="text-gray-700 font-normal">{v}</option>
                        ))}
                      </select>
                    </td>

                    {/* Candidature envoyée */}
                    <td className="px-2 py-2" onClick={e => e.stopPropagation()}>
                      <button type="button"
                        title={offer.application_sent ? 'Envoyée — cliquer pour annuler' : 'Marquer comme envoyée'}
                        onClick={() => onToggleSent(offerKey(offer))}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-medium transition-colors border ${
                          offer.application_sent
                            ? 'bg-indigo-100 text-indigo-700 border-indigo-300 hover:bg-indigo-200'
                            : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100'
                        }`}>
                        <Send size={9} className={offer.application_sent ? 'text-indigo-600' : 'text-gray-300'} />
                        {offer.application_sent ? 'Oui' : 'Non'}
                      </button>
                    </td>

                    {/* Recommandation */}
                    <td className="px-2 py-2">
                      {offer.recommendation !== 'ignore' && offer.url && offer.url !== '#' ? (
                        <a href={offer.url} target="_blank" rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          className={`inline-block px-1.5 py-0.5 rounded-full font-medium underline-offset-2 hover:underline ${REC_COLORS[offer.recommendation]}`}>
                          {REC_LABELS_SHORT[offer.recommendation]} ↗
                        </a>
                      ) : (
                        <span className={`inline-block px-1.5 py-0.5 rounded-full font-medium ${REC_COLORS[offer.recommendation]}`}>
                          {REC_LABELS_SHORT[offer.recommendation]}
                        </span>
                      )}
                    </td>

                    {/* Lien externe */}
                    <td className="px-1 py-2 text-center">
                      {offer.url && offer.url !== '#' ? (
                        <a href={offer.url} target="_blank" rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          className="text-indigo-400 hover:text-indigo-600 transition-colors">
                          <ExternalLink size={13} />
                        </a>
                      ) : (
                        <span className="text-gray-200 cursor-not-allowed"><ExternalLink size={13} /></span>
                      )}
                    </td>
                  </tr>

                  {/* Ligne de détail dépliable */}
                  {expanded === offer.id && (
                    <tr key={`${offer.id}-detail`} className="bg-indigo-50/40">
                      <td colSpan={TOTAL_COLS} className="px-5 py-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Description</p>
                            <p className="text-sm text-gray-700">{offer.description}</p>
                            {offer.sector && offer.sector !== 'Non précisé' && (
                              <p className="text-xs text-gray-500 mt-2"><span className="font-semibold uppercase">Secteur</span> — {offer.sector}</p>
                            )}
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
                                {offer.strengths.map(s => <li key={s}>✓ {s}</li>)}
                              </ul>
                            </>}
                            {offer.weaknesses.length > 0 && <>
                              <p className="text-xs font-semibold text-red-500 mb-1">Points faibles</p>
                              <ul className="text-xs text-gray-600 space-y-0.5">
                                {offer.weaknesses.map(w => <li key={w}>✗ {w}</li>)}
                              </ul>
                            </>}
                            {offer.deadline && <p className="text-xs text-red-500 mt-2 font-medium">⚠ Deadline : {offer.deadline}</p>}
                            <div className="mt-3 flex items-center gap-2">
                              <span className="text-xs font-semibold text-gray-500 uppercase">Candidature</span>
                              <button type="button" onClick={() => onToggleSent(offerKey(offer))}
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-colors border ${
                                  offer.application_sent
                                    ? 'bg-indigo-100 text-indigo-700 border-indigo-300 hover:bg-indigo-200'
                                    : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100'
                                }`}>
                                <Send size={10} />
                                {offer.application_sent ? 'Envoyée — annuler' : 'Non envoyée — marquer'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {pageData.length === 0 && (
                <tr><td colSpan={TOTAL_COLS} className="px-6 py-8 text-center text-gray-400 text-sm">Aucune offre trouvée</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pages > 1 && (
          <div className="px-4 py-2.5 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-400">Page {page}/{pages} · {filtered.length} offres</span>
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
