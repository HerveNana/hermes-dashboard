/**
 * HERMES — Script de collecte des offres d'emploi réelles
 *
 * Sources (sans clés API requises par défaut) :
 *   - France Travail  : scraping HTML du site public candidat.francetravail.fr
 *   - LinkedIn        : API guest publique (jobs-guest/jobs/api/...)
 *   - France Travail Partner API (optionnel) : si FT_CLIENT_ID + FT_CLIENT_SECRET
 *                       sont définis dans .env (clés obtenues sur francetravail.io/data/api)
 *
 * Usage  : npm run fetch-jobs
 * Résultat : public/emploi.json
 */

import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── .env ─────────────────────────────────────────────────────────────────────
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const [k, ...v] = line.split('=');
    if (k && v.length && !k.startsWith('#')) {
      process.env[k.trim()] = v.join('=').trim().replace(/^["']|["']$/g, '');
    }
  }
}

// ─── Headers communs pour ne pas être bloqué ──────────────────────────────────
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Cache-Control': 'no-cache',
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Profil candidat : Hervé NANA ─────────────────────────────────────────────
// Source : CV — Délégué à la protection des données / RSI / Grenoble
// Expériences : RSI (Association Sainte Agnès), DPO RGPD (GCS GUYASIS),
//               Ingénieur système 20 ans, Chef de projet SI (ALTEN/France Télécom/Michelin)
// Diplômes : DU DPO 2021, MCSE, Maitrise Droit des affaires, DESS Contentieux
// Secteurs de prédilection : médico-social, santé, associations, collectivités, enseignement supérieur

const TARGET_FAMILIES = {
  // Priorité 1 — correspond au titre du CV et au diplôme DU DPO
  DPO: ['dpo', 'délégué à la protection', 'délégué protection', 'data protection officer',
        'protection des données', 'rgpd', 'référent rgpd', 'chargé rgpd'],
  // Priorité 2 — poste actuel Association Sainte Agnès
  RSI: ['responsable du système', 'responsable système', 'responsable si',
        'responsable informatique', 'rsi', 'responsable des systèmes'],
  // Priorité 3 — compétences EBIOS/ISO 27001 acquises chez GCS GUYASIS
  RSSI: ['rssi', 'responsable sécurité', 'responsable de la sécurité',
         'sécurité des systèmes', 'sécurité informatique', 'cybersécurité'],
  // Priorité 4 — expérience chef de projet ALTEN/France Télécom/Michelin
  'Chef projet SI': ['chef de projet si', 'chef de projet informatique',
                     'chef de projet transformation', 'chef de projet numérique',
                     'chef de projet digital', 'chef de projet système'],
  // Priorité 5 — expertise juridique (Maitrise droit + DESS contentieux)
  Conformité: ['compliance', 'conformité', 'compliance officer', 'responsable conformité',
               'chargé de conformité', 'juriste compliance', 'chargé de mission rgpd'],
  // Priorité 6
  DSI: ['dsi', 'directeur système', 'directeur si', 'directeur informatique'],
};

// Termes de recherche adaptés au profil Hervé NANA
const SEARCH_TERMS = [
  'DPO délégué protection données RGPD',
  'responsable système information RSI',
  'RSSI sécurité système information',
  'chef de projet SI transformation numérique',
  'compliance conformité RGPD',
  'responsable informatique secteur associatif',
  'DPO RGPD médico-social santé',
  'responsable SI association hôpital',
];

// Compétences extraites du CV de Hervé NANA
const PROFILE_SKILLS = [
  // Compétences RGPD/DPO — cœur du profil
  'rgpd', 'dpo', 'aipd', 'ebios', 'pssi', 'privacy', 'registre des traitements',
  'protection des données', 'mise en conformité',
  // Sécurité / audit
  'iso 27001', 'audit', 'ebios risk manager', 'sécurité informatique',
  'cybersécurité', 'durcissement',
  // Systèmes — environnement technique du CV
  'active directory', 'openldap', 'sharepoint', 'office 365', 'microsoft 365',
  'vmware', 'docker', 'ansible', 'centos', 'rhel', 'linux', 'windows server',
  'tomcat', 'websphere',
  // Gestion / management
  'gestion de prestataires', 'pilotage prestataires', 'coordination', 'management',
  'gestion budgétaire', 'accompagnement au changement',
  // Projet SI
  'gestion de projet', 'chef de projet', 'mco', 'maintien en conditions opérationnelles',
  // Applicatifs spécifiques du CV
  'alfresco', 'shibboleth',
];

// Certifications et diplômes de Hervé NANA
const PROFILE_CERTS = [
  'du dpo', 'dpo', 'mcse', 'iso 27001', 'ebios', 'cipp', 'cipm', 'cissp',
  'itil', 'prince2', 'pmp', 'cism', 'iso 27005',
];

// Grenoble = domicile du candidat → priorité maximale sur localisation
const PRIORITY_LOCATIONS = [
  // Grenoble et communes limitrophes (bassin grenoblois exact)
  'grenoble', 'isère', 'isere', '38',
  'echirolles', 'échirolles', 'saint-martin-d\'hères', 'saint martin d\'hères',
  'saint-egreve', 'saint-égrève', 'meylan', 'gières', 'gieres', 'domène',
  'crolles', 'pontcharra', 'voiron', 'tullins', 'rives', 'moirans',
  'bourgoin', 'vienne', 'romans', 'valence',
  // Savoie / Haute-Savoie
  'chambery', 'chambéry', 'annecy', 'savoie', '73', '74',
  // Lyon et Rhône
  'lyon', '69', 'rhône', 'rhone', 'villeurbanne', 'bron', 'saint-priest',
  // AuRA étendue
  'auvergne', 'ain', 'clermont',
];

// Secteurs prioritaires : correspond à l'expérience récente du candidat
const PRIORITY_SECTORS = [
  'médico-social', 'médico social', 'médicosocial', 'médico',  // GCS GUYASIS + Ste Agnès
  'santé', 'ehpad', 'chu', 'ch ', 'hôpital', 'clinique',      // secteur santé
  'association', 'associatif',                                   // Association Sainte Agnès
  'collectivité', 'public', 'territorial',                      // secteur public
  'enseignement', 'université', 'éducation',                    // Université de Guyane
  'banque', 'bancaire', 'finance', 'assurance', 'mutuelle',     // Banque & Finance
];

// ─── Scoring ──────────────────────────────────────────────────────────────────

function detectJobFamily(title, description) {
  const text = (title + ' ' + description).toLowerCase();
  for (const [family, keywords] of Object.entries(TARGET_FAMILIES)) {
    if (keywords.some(kw => text.includes(kw))) return family;
  }
  return null;
}

function extractSkills(text) {
  const lower = text.toLowerCase();
  return PROFILE_SKILLS.filter(s => lower.includes(s.toLowerCase()))
    .map(s => s.charAt(0).toUpperCase() + s.slice(1));
}

function extractSalary(text) {
  const match = text.match(/(\d[\d\s]{2,6})[–\-](\d[\d\s]{2,6})\s*[€k]/i);
  if (match) {
    const v1 = parseInt(match[1].replace(/\s/g, ''));
    const v2 = parseInt(match[2].replace(/\s/g, ''));
    const n1 = v1 < 500 ? v1 * 1000 : v1;
    const n2 = v2 < 500 ? v2 * 1000 : v2;
    return { min: n1, max: n2, display: `${n1.toLocaleString('fr-FR')}–${n2.toLocaleString('fr-FR')} €/an` };
  }
  const single = text.match(/(\d[\d\s]{2,6})\s*[€k]\s*(?:\/an|an)?/i);
  if (single) {
    const v = parseInt(single[1].replace(/\s/g, ''));
    const n = v < 500 ? v * 1000 : v;
    return { min: n, max: null, display: `${n.toLocaleString('fr-FR')} €/an` };
  }
  return { min: null, max: null, display: null };
}

function scoreOffer({ title, description, skills = [], salary_min, location, remote }) {
  const text  = (title + ' ' + description + ' ' + skills.join(' ')).toLowerCase();
  const titleL = title.toLowerCase();
  let score = 0;

  // ── 1. ADÉQUATION FAMILLE MÉTIER (0-25 pts) ──────────────────────────────
  // DPO/RGPD = titre principal du CV → poids maximum
  const isDPO   = ['dpo', 'délégué à la protection', 'délégué protection', 'rgpd', 'protection des données', 'aipd'].some(k => titleL.includes(k));
  const isRSI   = ['responsable si', 'responsable système', 'responsable informatique', 'rsi'].some(k => titleL.includes(k));
  const isRSSI  = ['rssi', 'responsable sécurité', 'sécurité des systèmes', 'cybersécurité'].some(k => titleL.includes(k));
  const isChef  = ['chef de projet si', 'chef de projet informatique', 'chef de projet transformation', 'chef de projet numérique'].some(k => titleL.includes(k));
  const isConf  = ['compliance', 'conformité', 'chargé de conformité', 'responsable conformité'].some(k => titleL.includes(k));
  if (isDPO)        score += 25;   // cœur du profil — DU DPO 2021
  else if (isRSI)   score += 22;   // poste actuel
  else if (isRSSI)  score += 20;   // compétences EBIOS/ISO27001
  else if (isConf)  score += 18;   // expertise juridique (Maitrise droit)
  else if (isChef)  score += 16;   // expérience ALTEN / France Télécom
  else {
    // Famille présente dans description seulement
    const familyInText = Object.values(TARGET_FAMILIES).flat().some(kw => text.includes(kw));
    if (familyInText) score += 10;
  }

  // ── 2. COMPÉTENCES TECHNIQUES DU CV (0-25 pts) ───────────────────────────
  // Compétences RGPD/DPO (cœur du profil) — poids double
  const rgpdSkills = ['rgpd', 'dpo', 'aipd', 'ebios', 'pssi', 'privacy', 'registre des traitements', 'mise en conformité', 'iso 27001', 'protection des données'];
  const rgpdHits   = rgpdSkills.filter(s => text.includes(s)).length;
  score += Math.min(15, rgpdHits * 3);

  // Compétences systèmes / infra du CV
  const sysSkills = ['active directory', 'sharepoint', 'office 365', 'microsoft 365', 'vmware', 'docker', 'ansible', 'linux', 'windows server', 'alfresco', 'openldap'];
  const sysHits   = sysSkills.filter(s => text.includes(s)).length;
  score += Math.min(10, sysHits * 3);

  // ── 3. NIVEAU D'EXPÉRIENCE ATTENDU (0-15 pts) ────────────────────────────
  // Hervé a 25+ ans d'expérience → cibler des postes confirmés/senior
  if (text.includes('confirmé') || text.includes('senior') || text.includes('expérimenté') || text.includes('expert')) score += 15;
  else if (text.includes('junior') || text.includes('débutant') || text.includes('stage') || text.includes('alternance')) score += 3;
  else score += 10; // niveau non précisé

  // ── 4. CERTIFICATIONS / DIPLÔMES VALORISÉS (0-10 pts) ───────────────────
  const certHits = PROFILE_CERTS.filter(c => text.includes(c)).length;
  score += Math.min(10, certHits * 4);
  // Bonus si le DU DPO ou une certification juridique est demandée explicitement
  if (text.includes('du dpo') || text.includes('diplôme dpo') || (text.includes('dpo') && text.includes('certif'))) score += 3;

  // ── 5. LOCALISATION (0-12 pts) ────────────────────────────────────────────
  const loc = (location ?? '').toLowerCase();
  // Bassin grenoblois : communes et codes département — synchronisé avec PRIORITY_LOCATIONS
  const GRENOBLE_AREA = ['grenoble', 'isère', 'isere', '38',
    'echirolles', 'échirolles', "saint-martin-d'hères", "saint martin d'hères",
    'saint-egreve', 'saint-égrève', 'meylan', 'gières', 'gieres', 'domène',
    'crolles', 'pontcharra', 'voiron', 'tullins', 'rives', 'moirans',
    'bourgoin', 'vienne', 'romans', 'valence', 'sassenage', 'seyssins',
    'poisat', 'eybens', 'claix', 'varces', 'vizille', 'uriage',
  ];
  const AURA_AREA = ['lyon', '69', 'rhône', 'rhone', 'villeurbanne', 'bron',
    'saint-priest', 'chambery', 'chambéry', 'annecy', 'savoie', '73', '74', 'ain', 'auvergne', 'clermont'];
  const hasTeletrav = text.includes('télétravail') || text.includes('remote') || text.includes('à distance') || remote;
  const isGrenoble  = GRENOBLE_AREA.some(l => loc.includes(l));
  const isAuRA      = AURA_AREA.some(l => loc.includes(l));
  if (isGrenoble)         score += 12;  // domicile du candidat
  else if (isAuRA)        score += 8;   // région accessible
  else if (hasTeletrav)   score += 6;   // télétravail compense la distance
  else                    score += 2;

  // ── 6. TÉLÉTRAVAIL (0-5 pts) ─────────────────────────────────────────────
  if (hasTeletrav) score += 5;

  // ── 7. SECTEUR D'EXPÉRIENCE (0-10 pts) ───────────────────────────────────
  // Secteurs où Hervé a travaillé : médico-social, santé, associations, université
  const isSecteurPrioritaire = PRIORITY_SECTORS.some(s => text.includes(s));
  if (isSecteurPrioritaire) score += 10;

  // Bonus bilingue : si l'offre demande l'anglais ou l'espagnol
  if (text.includes('anglais') || text.includes('english') || text.includes('bilingue')) score += 3;

  return Math.min(100, Math.round(score));
}

function getPriority(s) {
  if (s >= 60) return 'priorité maximale';
  if (s >= 52) return 'très pertinent';
  if (s >= 44) return 'pertinent';
  if (s >= 36) return 'à examiner';
  return 'faible adéquation';
}

function getRecommendation(s) {
  if (s >= 54) return 'candidater';
  if (s >= 40) return 'surveiller';
  return 'ignorer';
}

// ─── Source 1 : France Travail (scraping HTML) ────────────────────────────────
// Le site candidat.francetravail.fr embarque les offres en JSON dans le HTML.

async function fetchFranceTravailHTML(keyword, deptCode) {
  const url = `https://candidat.francetravail.fr/offres/recherche?motsCles=${encodeURIComponent(keyword)}&departement=${deptCode}&offresPartenaires=true&range=0-49&tri=0`;
  try {
    const res = await fetch(url, { headers: HEADERS, timeout: 15000 });
    if (!res.ok) { console.warn(`   ⚠ FT HTML ${keyword}: HTTP ${res.status}`); return []; }
    const html = await res.text();

    // Les offres sont dans des blocs JSON {"id":"XXXXXX","title":"...","subtitle":"...","address":"...","contract":"..."}
    const blocks = [...html.matchAll(/\{"id":"([A-Z0-9]+)","title":"([^"]+)","subtitle":"([^"]*)","description":"([^"]*)","subdescription":"([^"]*)","address":"([^"]*)","contract":"([^"]*)"/g)];

    return blocks.map(m => {
      const [, id, title, company, descRaw, subdesc, addressRaw, contract] = m;
      const description = descRaw.replace(/\\n/g, ' ').replace(/\\'/g, "'").replace(/\\"/g, '"');
      // Nettoyer l'adresse : supprimer les balises HTML et le texte "Voir l'itinéraire"
      const address = addressRaw
        .replace(/<[^>]+>/g, '')
        .replace(/\\'/g, "'")
        .replace(/Voir l'itinéraire/gi, '')
        .trim();
      const sal = extractSalary(description);
      const hasRemote = /télétravail|remote/i.test(description);
      return {
        title,
        company: company || 'Confidentiel',
        location: address.split(' - ').slice(-1)[0]?.trim() || address.trim() || deptCode,
        description,
        url: `https://candidat.francetravail.fr/offres/recherche/detail/${id}`,
        source: 'France Travail',
        published_at: new Date().toISOString().slice(0, 10),
        contract_type: contract.split(',')[0]?.trim() || 'Non précisé',
        salary_min: sal.min,
        salary_max: sal.max,
        salary: sal.display ?? 'Non précisé',
        remote: hasRemote ? 'Télétravail' : 'Non précisé',
        skills: extractSkills(title + ' ' + description),
        certifications: [],
      };
    });
  } catch (e) {
    console.warn(`   ⚠ FT HTML "${keyword}" / ${deptCode}: ${e.message}`);
    return [];
  }
}

// ─── Source 2 : LinkedIn (API guest publique) ─────────────────────────────────
// linkedin.com/jobs-guest retourne du HTML parseable sans auth.

function parseLinkedInCard(html) {
  const title    = html.match(/class="sr-only">\s*\n?\s*([^\n<]+)/)?.[1]?.trim();
  const company  = html.match(/class="hidden-nested-link[^"]*"[^>]*>([^<]+)/)?.[1]?.trim()
                || html.match(/class="base-search-card__subtitle[^"]*"[^>]*>([^<]+)/)?.[1]?.trim();
  const location = html.match(/class="job-search-card__location[^"]*"[^>]*>([^<]+)/)?.[1]?.trim()
                || html.match(/class="base-search-card__metadata[^"]*"[^>]*>([^<,]+)/)?.[1]?.trim();
  const url      = html.match(/href="(https:\/\/[a-z]{2}\.linkedin\.com\/jobs\/view\/[^?"]+)/)?.[1]
                || html.match(/href="(https:\/\/www\.linkedin\.com\/jobs\/view\/[^?"]+)/)?.[1];
  const dateEl   = html.match(/datetime="([0-9-]{10})"/)?.[1];
  if (!title || !url) return null;
  return { title, company: company || 'Non précisé', location: location || 'France', url, published_at: dateEl || new Date().toISOString().slice(0, 10) };
}

async function fetchLinkedIn(keyword, location) {
  const params = new URLSearchParams({
    keywords: keyword,
    location,
    start: '0',
    f_TPR: 'r2592000', // 30 derniers jours
    f_WT: '',
  });
  const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params}`;
  try {
    const res = await fetch(url, {
      headers: { ...HEADERS, 'Accept': 'text/html,*/*' },
      timeout: 15000,
    });
    if (!res.ok) { console.warn(`   ⚠ LinkedIn HTTP ${res.status}`); return []; }
    const html = await res.text();
    // Découper par <li>
    const cards = html.split('<li>').slice(1);
    const results = [];
    for (const card of cards) {
      const parsed = parseLinkedInCard(card);
      if (!parsed) continue;
      const sal = extractSalary(card);
      const hasRemote = /télétravail|remote|à distance/i.test(card);
      results.push({
        ...parsed,
        source: 'LinkedIn',
        description: parsed.title,
        contract_type: 'Non précisé',
        salary_min: sal.min,
        salary_max: sal.max,
        salary: sal.display ?? 'Non précisé',
        remote: hasRemote ? 'Télétravail' : 'Non précisé',
        skills: extractSkills(parsed.title),
        certifications: [],
      });
    }
    return results;
  } catch (e) {
    console.warn(`   ⚠ LinkedIn "${keyword}" / ${location}: ${e.message}`);
    return [];
  }
}

// ─── Source 3 : France Travail Partner API (optionnel) ───────────────────────
// Nécessite FT_CLIENT_ID + FT_CLIENT_SECRET (à obtenir sur francetravail.io/data/api,
// PAS vos identifiants personnels de demandeur d'emploi).

async function fetchFranceTravailAPI(keyword, deptCode) {
  const clientId     = process.env.FT_CLIENT_ID;
  const clientSecret = process.env.FT_CLIENT_SECRET;
  if (!clientId || !clientSecret ||
      clientId === 'your_client_id_here' || clientSecret === 'your_client_secret_here') {
    return [];
  }
  try {
    const authRes = await fetch(
      'https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'api_offresdemploiv2 o2dsoffre',
        }),
        timeout: 10000,
      }
    );
    if (!authRes.ok) {
      console.warn(`   ⚠ FT API: échec auth (HTTP ${authRes.status}). Vérifiez FT_CLIENT_ID/FT_CLIENT_SECRET dans .env`);
      return [];
    }
    const { access_token } = await authRes.json();
    const params = new URLSearchParams({ motsCles: keyword, departement: deptCode, range: '0-49', sort: '1' });
    const res = await fetch(
      `https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search?${params}`,
      { headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' }, timeout: 10000 }
    );
    if (res.status === 204) return [];
    if (!res.ok) { console.warn(`   ⚠ FT API search: HTTP ${res.status}`); return []; }
    const data = await res.json();
    return (data.resultats ?? []).map(o => {
      const sal = { min: o.salaire?.min ?? null, max: o.salaire?.max ?? null, display: o.salaire?.libelle ?? null };
      const hasRemote = /télétravail/i.test(o.description ?? '');
      return {
        title: o.intitule,
        company: o.entreprise?.nom ?? 'Entreprise confidentielle',
        location: o.lieuTravail?.libelle ?? deptCode,
        description: (o.description ?? '').slice(0, 800),
        url: `https://candidat.francetravail.fr/offres/recherche/detail/${o.id}`,
        source: 'France Travail (API)',
        published_at: (o.dateCreation ?? '').slice(0, 10),
        contract_type: o.typeContratLibelle ?? 'Non précisé',
        salary_min: sal.min,
        salary_max: sal.max,
        salary: sal.display ?? 'Non précisé',
        remote: hasRemote ? 'Télétravail' : 'Non précisé',
        skills: extractSkills(o.intitule + ' ' + (o.description ?? '')),
        certifications: [],
      };
    });
  } catch (e) {
    console.warn(`   ⚠ FT API "${keyword}": ${e.message}`);
    return [];
  }
}

// ─── Source 4 : The Muse (API publique gratuite, aucune clé) ─────────────────

async function fetchTheMuse() {
  const categories = ['IT', 'Data & Analytics', 'Project Management', 'Legal'];
  const results = [];
  for (const cat of categories) {
    try {
      process.stdout.write(`   The Muse / catégorie "${cat}" ... `);
      const url = `https://www.themuse.com/api/public/jobs?category=${encodeURIComponent(cat)}&location=France&page=0&descending=true`;
      const res = await fetch(url, { headers: { ...HEADERS, Accept: 'application/json' }, timeout: 12000 });
      if (!res.ok) { console.log(`HTTP ${res.status} (ignoré)`); continue; }
      const data = await res.json();
      const jobs = (data.results ?? []).map(j => ({
        title:        j.name ?? '',
        company:      j.company?.name ?? 'Entreprise',
        location:     (j.locations ?? []).map(l => l.name).join(', ') || 'France',
        description:  (j.contents ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 800),
        url:          j.refs?.landing_page ?? '#',
        source:       'The Muse',
        published_at: (j.publication_date ?? '').slice(0, 10),
        contract_type: (j.levels ?? []).map(l => l.name).join(', ') || 'Non précisé',
        salary_min:   null,
        salary_max:   null,
        salary:       'Non précisé',
        remote:       /remote|télétravail/i.test(j.name + ' ' + (j.contents ?? '')) ? 'Télétravail' : 'Non précisé',
        skills:       extractSkills(j.name + ' ' + (j.contents ?? '')),
        certifications: [],
      }));
      console.log(jobs.length + ' offres');
      results.push(...jobs);
      await sleep(500);
    } catch (e) {
      console.log(`⚠ ${e.message}`);
    }
  }
  return results;
}

// ─── Source 5 : Adzuna (clé ADZUNA_APP_ID + ADZUNA_APP_KEY requises) ─────────
// Inscription gratuite sur https://developer.adzuna.com — quota 250 req/jour en free tier

async function fetchAdzuna(keyword, locationStr) {
  const appId  = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey ||
      appId === 'your_adzuna_app_id' || appKey === 'your_adzuna_app_key') {
    return [];
  }
  try {
    const params = new URLSearchParams({
      app_id:         appId,
      app_key:        appKey,
      results_per_page: '20',
      what:           keyword,
      where:          locationStr,
      sort_by:        'date',
      content_type:   'application/json',
    });
    const url = `https://api.adzuna.com/v1/api/jobs/fr/search/1?${params}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' }, timeout: 15000 });
    if (!res.ok) { console.warn(`   ⚠ Adzuna HTTP ${res.status}`); return []; }
    const data = await res.json();
    return (data.results ?? []).map(j => {
      const sal = {
        min: j.salary_min ?? null,
        max: j.salary_max ?? null,
        display: j.salary_min ? `${Math.round(j.salary_min).toLocaleString('fr-FR')}–${j.salary_max ? Math.round(j.salary_max).toLocaleString('fr-FR') : '?'} €/an` : null,
      };
      const hasRemote = /remote|télétravail|à distance/i.test((j.description ?? '') + (j.title ?? ''));
      const loc = [j.location?.display_name, j.location?.area?.slice(-1)[0]].filter(Boolean).join(', ') || 'France';
      return {
        title:         j.title ?? '',
        company:       j.company?.display_name ?? 'Entreprise confidentielle',
        location:      loc,
        description:   (j.description ?? '').slice(0, 800),
        url:           j.redirect_url ?? '#',
        source:        'Adzuna',
        published_at:  (j.created ?? '').slice(0, 10),
        contract_type: j.contract_time === 'full_time' ? 'CDI' : j.contract_time === 'part_time' ? 'Temps partiel' : (j.contract_type ?? 'Non précisé'),
        salary_min:    sal.min,
        salary_max:    sal.max,
        salary:        sal.display ?? 'Non précisé',
        remote:        hasRemote ? 'Télétravail' : 'Non précisé',
        skills:        extractSkills(j.title + ' ' + (j.description ?? '')),
        certifications: [],
      };
    });
  } catch (e) {
    console.warn(`   ⚠ Adzuna "${keyword}" / ${locationStr}: ${e.message}`);
    return [];
  }
}

// ─── Source 6 : Jooble (clé JOOBLE_API_KEY requise) ──────────────────────────
// Inscription sur https://jooble.org/api/about — clé gratuite sur demande

async function fetchJooble(keyword, locationStr) {
  const apiKey = process.env.JOOBLE_API_KEY;
  if (!apiKey || apiKey === 'your_jooble_api_key') return [];
  try {
    const body = JSON.stringify({ keywords: keyword, location: locationStr, page: '1', resultonpage: '20' });
    const res = await fetch(`https://fr.jooble.org/api/${apiKey}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body,
      timeout: 15000,
    });
    if (!res.ok) { console.warn(`   ⚠ Jooble HTTP ${res.status}`); return []; }
    const data = await res.json();
    return (data.jobs ?? []).map(j => {
      const sal = extractSalary(j.snippet ?? '');
      const hasRemote = /remote|télétravail|à distance/i.test((j.snippet ?? '') + (j.title ?? ''));
      return {
        title:         j.title ?? '',
        company:       j.company ?? 'Entreprise confidentielle',
        location:      j.location ?? locationStr,
        description:   (j.snippet ?? '').slice(0, 800),
        url:           j.link ?? '#',
        source:        'Jooble',
        published_at:  (j.updated ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10),
        contract_type: j.type ?? 'Non précisé',
        salary_min:    sal.min,
        salary_max:    sal.max,
        salary:        sal.display ?? j.salary ?? 'Non précisé',
        remote:        hasRemote ? 'Télétravail' : 'Non précisé',
        skills:        extractSkills(j.title + ' ' + (j.snippet ?? '')),
        certifications: [],
      };
    });
  } catch (e) {
    console.warn(`   ⚠ Jooble "${keyword}" / ${locationStr}: ${e.message}`);
    return [];
  }
}

// ─── Source 7 : JSearch via RapidAPI (clé JSEARCH_API_KEY requise) ────────────

async function fetchJSearch() {
  const apiKey = process.env.JSEARCH_API_KEY;
  if (!apiKey || apiKey === 'your_jsearch_key_here') {
    console.log('   ⚠ JSearch désactivé (pas de JSEARCH_API_KEY dans .env)');
    return [];
  }
  // L'endpoint /search nécessite le plan PRO ($25/mois) sur RapidAPI.
  // Le plan BASIC (gratuit) ne donne accès qu'à /estimated-salary.
  // Mettre en commentaire les lignes ci-dessous si le plan PRO est souscrit.
  console.log('   ⚠ JSearch : endpoint /search réservé au plan PRO (rapidapi.com). Ignoré.');
  return [];
  const results = [];
  const queries = [
    'DPO RGPD France', 'responsable système information France',
    'RSSI cybersécurité France', 'responsable informatique association France',
  ];
  for (const q of queries) {
    try {
      process.stdout.write(`   JSearch "${q.slice(0, 40)}" ... `);
      const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(q)}&page=1&num_results=10&country=fr`;
      const res = await fetch(url, {
        headers: {
          'x-rapidapi-host': 'jsearch.p.rapidapi.com',
          'x-rapidapi-key': apiKey,
          Accept: 'application/json',
        },
        timeout: 15000,
      });
      if (!res.ok) { console.log(`HTTP ${res.status} (ignoré)`); continue; }
      const data = await res.json();
      const jobs = (data.data ?? []).map(j => ({
        title:        j.job_title ?? '',
        company:      j.employer_name ?? 'Entreprise',
        location:     `${j.job_city ?? ''} ${j.job_country ?? 'France'}`.trim(),
        description:  (j.job_description ?? '').slice(0, 800),
        url:          j.job_apply_link ?? j.job_google_link ?? '#',
        source:       `JSearch (${j.job_publisher ?? 'multi'})`,
        published_at: j.job_posted_at_datetime_utc?.slice(0, 10) ?? '',
        contract_type: j.job_employment_type ?? 'Non précisé',
        salary_min:   j.job_min_salary ?? null,
        salary_max:   j.job_max_salary ?? null,
        salary:       j.job_salary_period ? `${j.job_min_salary ?? '?'}–${j.job_max_salary ?? '?'} ${j.job_salary_currency ?? '€'}/${j.job_salary_period}` : 'Non précisé',
        remote:       j.job_is_remote ? 'Télétravail' : 'Non précisé',
        skills:       extractSkills(j.job_title + ' ' + (j.job_description ?? '')),
        certifications: [],
      }));
      console.log(jobs.length + ' offres');
      results.push(...jobs);
      await sleep(1000);
    } catch (e) {
      console.log(`⚠ ${e.message}`);
    }
  }
  return results;
}

// ─── Filtre géographique strict (basé sur public/profile.json) ───────────────

function loadUserLocations() {
  const profilePath = path.join(__dirname, '..', 'public', 'profile.json');
  try {
    const profile = JSON.parse(fs.readFileSync(profilePath, 'utf-8'));
    // Les régions et villes peuvent être stockées comme chaînes CSV dans chaque élément du tableau
    const regions = (profile.regions ?? [])
      .flatMap(r => r.split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
    const cities = (profile.cities ?? [])
      .flatMap(c => c.split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
    return { regions, cities };
  } catch {
    return null;
  }
}

// Synonymes et codes département par région/ville connue
const GEO_ALIASES = {
  'isère':               ['isère', 'isere', ' 38', '(38)', '/38', 'grenoble', 'échirolles', 'echirolles', 'meylan', 'voiron', 'bourgoin', 'vienne', 'vizille', 'crolles', 'pontcharra', 'domène', 'gières', 'gieres', 'tullins', 'rives', 'moirans', 'sassenage', 'seyssins', 'claix', 'varces', 'uriage', 'saint-martin-d', 'saint-égrève', 'saint egreve'],
  'isere':               ['isère', 'isere', ' 38', '(38)', 'grenoble'],
  'auvergne-rhône-alpes':['grenoble', 'lyon', 'clermont', 'isère', 'isere', 'rhône', 'rhone', 'savoie', 'annecy', 'chambéry', 'chambery', 'ain', 'ardèche', 'drôme'],
  'auvergne rhône alpes':['grenoble', 'lyon', 'clermont', 'isère', 'rhône'],
  'aura':                ['grenoble', 'lyon', 'clermont', 'isère', 'rhône', 'ain'],
  'île-de-france':       ['paris', 'île-de-france', 'ile-de-france', 'idf', ' 75', ' 77', ' 78', ' 91', ' 92', ' 93', ' 94', ' 95', 'hauts-de-seine', 'val-de-marne', 'seine-saint-denis', 'essonne', 'yvelines', "val-d'oise", 'seine-et-marne'],
  'ile-de-france':       ['paris', 'île-de-france', 'ile-de-france', 'idf', ' 75', ' 92', ' 93', ' 94'],
  'ile de france':       ['paris', 'île-de-france', 'ile-de-france', 'idf', ' 75', ' 92', ' 93', ' 94'],
  'île de france':       ['paris', 'île-de-france', 'ile-de-france', 'idf', ' 75', ' 92', ' 93', ' 94'],
  'rhône':               ['lyon', 'villeurbanne', 'bron', 'saint-priest', ' 69'],
  'rhone':               ['lyon', 'villeurbanne', ' 69'],
  'savoie':              ['chambéry', 'chambery', ' 73'],
  'haute-savoie':        ['annecy', ' 74'],
  'haute savoie':        ['annecy', ' 74'],
  'paca':                ['marseille', 'nice', 'toulon', 'aix-en-provence', ' 13', ' 06', ' 83'],
  'bretagne':            ['rennes', 'brest', ' 35', ' 29'],
  'normandie':           ['rouen', 'caen', ' 76', ' 14'],
  'occitanie':           ['toulouse', 'montpellier', ' 31', ' 34'],
  'hauts-de-france':     ['lille', ' 59', ' 62'],
  'hauts de france':     ['lille', ' 59', ' 62'],
  'pays de la loire':    ['nantes', 'le mans', ' 44'],
  'grand est':           ['strasbourg', 'nancy', 'metz', 'reims', ' 67', ' 54', ' 57'],
  'nouvelle-aquitaine':  ['bordeaux', 'limoges', 'poitiers', ' 33', ' 87'],
  'nouvelle aquitaine':  ['bordeaux', 'limoges', ' 33'],
  'bourgogne-franche-comté': ['dijon', 'besançon', ' 21', ' 25'],
  'centre-val de loire': ['orléans', 'orleans', 'tours', ' 45', ' 37'],
  // Villes — alias directs (en cas de correspondance partielle insuffisante)
  'grenoble':  ['grenoble', ' 38', 'isère', 'isere'],
  'paris':     ['paris', ' 75', 'île-de-france', 'ile-de-france'],
  'lyon':      ['lyon', 'villeurbanne', ' 69'],
  'marseille': ['marseille', ' 13'],
  'bordeaux':  ['bordeaux', ' 33'],
  'toulouse':  ['toulouse', ' 31'],
  'lille':     ['lille', ' 59'],
  'nantes':    ['nantes', ' 44'],
  'strasbourg':['strasbourg', ' 67'],
  'nice':      ['nice', ' 06'],
  'rennes':    ['rennes', ' 35'],
};

function offerMatchesUserLocations(offerLocation, userLocations) {
  if (!userLocations) return true;
  const { regions, cities } = userLocations;
  if (regions.length === 0 && cities.length === 0) return true;

  const loc = (' ' + (offerLocation ?? '') + ' ').toLowerCase();

  // Offres purement en télétravail : toujours conserver
  const isTeletravailOnly = /^(télétravail|remote|full.?remote)$/i.test((offerLocation ?? '').trim());
  if (isTeletravailOnly) return true;

  const allTerms = [...regions, ...cities];

  for (const term of allTerms) {
    // Correspondance directe
    if (loc.includes(term)) return true;
    // Correspondance via les alias connus
    const aliases = GEO_ALIASES[term] ?? [];
    if (aliases.some(alias => loc.includes(alias.toLowerCase()))) return true;
  }

  return false;
}

// ─── Déduplication ────────────────────────────────────────────────────────────

function deduplicate(offers) {
  const seen = new Set();
  return offers.filter(o => {
    // Inclure la localisation pour ne pas fusionner le même poste dans 2 villes différentes
    const locKey = (o.location ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
    const key = `${o.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40)}|${(o.company ?? '').toLowerCase().slice(0, 20)}|${locKey}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Construction offre HERMES ────────────────────────────────────────────────

function buildHermesOffer(raw) {
  const score = scoreOffer(raw);
  const family = detectJobFamily(raw.title, raw.description);
  const hasRemote = typeof raw.remote === 'string'
    ? /télétravail|remote|oui/i.test(raw.remote)
    : Boolean(raw.remote);

  const text = (raw.title + ' ' + (raw.description ?? '')).toLowerCase();

  const strengths = [];
  if (family) strengths.push(`Poste cible : ${family}`);
  // Points forts spécifiques au profil Hervé NANA
  if (['dpo', 'rgpd', 'aipd', 'protection des données', 'ebios'].some(k => text.includes(k))) strengths.push('Correspond au DU DPO 2021 et à l\'expérience GCS GUYASIS');
  if (['iso 27001', 'audit', 'ebios', 'pssi', 'cybersécurité'].some(k => text.includes(k))) strengths.push('Valorise les compétences audit cyber / EBIOS Risk Manager');
  if (['sharepoint', 'office 365', 'microsoft 365', 'active directory', 'alfresco'].some(k => text.includes(k))) strengths.push('Environnement technique du CV correspondant');
  if (['médico', 'santé', 'ehpad', 'chu', 'hôpital', 'association', 'associatif'].some(k => text.includes(k))) strengths.push('Secteur d\'expérience récent (médico-social / associatif)');
  if (PRIORITY_LOCATIONS.slice(0, 8).some(l => (raw.location ?? '').toLowerCase().includes(l))) strengths.push('Localisation compatible Grenoble / bassin grenoblois');
  if (hasRemote) strengths.push('Télétravail disponible');
  if (text.includes('anglais') || text.includes('bilingue')) strengths.push('Anglais bilingue valorisé');
  if (raw.salary_min > 45000) strengths.push(`Rémunération : ${raw.salary}`);

  const weaknesses = [];
  if (!hasRemote && !PRIORITY_LOCATIONS.slice(0, 8).some(l => (raw.location ?? '').toLowerCase().includes(l))) weaknesses.push('Hors zone Grenoble sans télétravail confirmé');
  if (!raw.salary_min) weaknesses.push('Rémunération non précisée');
  if (!family) weaknesses.push('Famille métier non détectée dans le titre');
  if (text.includes('junior') || text.includes('débutant') || text.includes('alternance')) weaknesses.push('Niveau junior — sous-valorise l\'expérience 25 ans');

  return {
    title: raw.title,
    company: raw.company || 'Confidentiel',
    location: raw.location,
    contract_type: raw.contract_type ?? 'Non précisé',
    salary_min: raw.salary_min ?? null,
    salary_max: raw.salary_max ?? null,
    salary: raw.salary ?? 'Non précisé',
    remote: hasRemote ? 'Télétravail' : 'Non précisé',
    published_at: raw.published_at,
    deadline: null,
    url: raw.url,
    source: raw.source,
    description: raw.description,
    skills: raw.skills ?? [],
    certifications: [],
    experience_level: 'Non précisé',
    sector: 'Non précisé',
    application_status: 'À traiter',
    application_sent: false,
    job_family: family ?? 'Autres',
    score,
    priority: getPriority(score),
    strengths,
    weaknesses,
    score_reason: `Score sur compétences, expérience, localisation, salaire, télétravail, secteur.`,
    recommendation: getRecommendation(score),
  };
}

// ─── KPIs, charts, alertes, recommandations ───────────────────────────────────

function computeAll(offers) {
  const today     = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const last7d    = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

  const withSalary = offers.filter(o => o.salary_min && o.salary_min > 15000);
  const salaries = withSalary.map(o => o.salary_min);
  const avgSal  = salaries.length ? Math.round(salaries.reduce((a, b) => a + b, 0) / salaries.length) : 0;
  const sorted  = [...salaries].sort((a, b) => a - b);
  const medSal  = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;

  const kpis = {
    total_offers:      offers.length,
    new_24h:           offers.filter(o => o.published_at >= yesterday).length,
    new_7d:            offers.filter(o => o.published_at >= last7d).length,
    relevant_offers:   offers.filter(o => o.score >= 44).length,
    priority_offers:   offers.filter(o => o.score >= 60).length,
    distinct_companies:new Set(offers.map(o => o.company)).size,
    average_salary:    avgSal,
    median_salary:     medSal,
    remote_offers:     offers.filter(o => /télétravail/i.test(o.remote ?? '')).length,
    market_growth_30d: 0,
  };

  const evolution = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    evolution.push({ date: d, offers: offers.filter(o => o.published_at === d).length });
  }

  const familyCount = {};
  for (const o of offers) familyCount[o.job_family] = (familyCount[o.job_family] || 0) + 1;
  const jobsDist = Object.entries(familyCount).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));

  const geoMap = {
    'Grenoble':          0,
    'Isère (hors Gre.)': 0,
    'Lyon / Métropole':  0,
    'Savoie / H.-Sav.':  0,
    'AuRA (autres)':     0,
    'Paris / Île-de-Fr.':0,
    'Loiret / CVL':      0,
    'Normandie':         0,
    'Hauts-de-France':   0,
    'Grand Est':         0,
    'PACA':              0,
    'Occitanie':         0,
    'Bretagne':          0,
    'Pays de la Loire':  0,
    'Nouvelle-Aquitaine':0,
    'Télétravail (nat.)':0,
    'Autres / National': 0,
  };
  for (const o of offers) {
    const l = o.location.toLowerCase();
    const isTeletravailOnly = /^(télétravail|remote|full.?remote)$/i.test(o.location.trim());
    if (l.includes('grenoble') || l.includes('échirolles') || l.includes('echirolles')
        || l.includes('meylan') || l.includes('gieres') || l.includes('gières')
        || l.includes('saint-martin-d') || l.includes('saint martin d')
        || l.includes('saint-égrève') || l.includes('saint egreve'))
      geoMap['Grenoble']++;
    else if (l.includes('isère') || l.includes('isere') || (l.includes('38') && !l.includes('380')))
      geoMap['Isère (hors Gre.)']++;
    else if (l.includes('lyon') || l.includes('villeurbanne') || l.includes('bron')
             || l.includes('saint-priest') || l.includes('69'))
      geoMap['Lyon / Métropole']++;
    else if (l.includes('savoie') || l.includes('chambéry') || l.includes('chambery')
             || l.includes('annecy') || l.includes(' 73') || l.includes(' 74'))
      geoMap['Savoie / H.-Sav.']++;
    else if (l.includes('auvergne') || l.includes('rhône') || l.includes('rhone')
             || l.includes('ain') || l.includes('clermont') || l.includes('drôme')
             || l.includes('ardèche') || l.includes('haute-loire'))
      geoMap['AuRA (autres)']++;
    else if (l.includes('paris') || l.includes('île-de-france') || l.includes('ile-de-france')
             || l.includes('idf') || l.includes('hauts-de-seine') || l.includes('val-de-marne')
             || l.includes('seine-saint-denis') || l.includes('essonne') || l.includes('yvelines')
             || l.includes('val-d\'oise') || l.includes('seine-et-marne') || l.includes('75')
             || l.includes('92') || l.includes('93') || l.includes('94') || l.includes('78')
             || l.includes('91') || l.includes('95') || l.includes('77'))
      geoMap['Paris / Île-de-Fr.']++;
    else if (l.includes('loiret') || l.includes('orléans') || l.includes('orleans')
             || l.includes('centre-val-de-loire') || l.includes('centre val de loire')
             || l.includes('cher') || l.includes('indre') || l.includes('loir-et-cher')
             || l.includes('eure-et-loir') || l.includes('tours') || l.includes(' 45') || l.includes(' 37'))
      geoMap['Loiret / CVL']++;
    else if (l.includes('normandie') || l.includes('rouen') || l.includes('caen')
             || l.includes('le havre') || l.includes('calvados') || l.includes('seine-maritime'))
      geoMap['Normandie']++;
    else if (l.includes('hauts-de-france') || l.includes('hauts de france')
             || l.includes('lille') || l.includes('nord') || l.includes('pas-de-calais')
             || l.includes('somme') || l.includes('oise') || l.includes('aisne'))
      geoMap['Hauts-de-France']++;
    else if (l.includes('grand est') || l.includes('strasbourg') || l.includes('metz')
             || l.includes('nancy') || l.includes('reims') || l.includes('alsace')
             || l.includes('lorraine') || l.includes('champagne') || l.includes('moselle')
             || l.includes('bas-rhin') || l.includes('haut-rhin') || l.includes('marne'))
      geoMap['Grand Est']++;
    else if (l.includes('paca') || l.includes('marseille') || l.includes('nice')
             || l.includes('toulon') || l.includes('aix-en-provence') || l.includes('var')
             || l.includes('alpes-maritimes') || l.includes('bouches-du-rhône'))
      geoMap['PACA']++;
    else if (l.includes('occitanie') || l.includes('toulouse') || l.includes('montpellier')
             || l.includes('hérault') || l.includes('haute-garonne') || l.includes('gard'))
      geoMap['Occitanie']++;
    else if (l.includes('bretagne') || l.includes('rennes') || l.includes('brest')
             || l.includes('finistère') || l.includes('ille-et-vilaine') || l.includes('morbihan'))
      geoMap['Bretagne']++;
    else if (l.includes('pays de la loire') || l.includes('nantes') || l.includes('le mans')
             || l.includes('loire-atlantique') || l.includes('maine-et-loire') || l.includes('sarthe'))
      geoMap['Pays de la Loire']++;
    else if (l.includes('nouvelle-aquitaine') || l.includes('bordeaux') || l.includes('limoges')
             || l.includes('poitiers') || l.includes('gironde') || l.includes('haute-vienne'))
      geoMap['Nouvelle-Aquitaine']++;
    else if (isTeletravailOnly)
      geoMap['Télétravail (nat.)']++;
    else
      geoMap['Autres / National']++;
  }
  const geoDist = Object.entries(geoMap).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value }));

  const scoreDist = [
    { name: '90-100', value: offers.filter(o => o.score >= 90).length },
    { name: '80-89',  value: offers.filter(o => o.score >= 80 && o.score < 90).length },
    { name: '70-79',  value: offers.filter(o => o.score >= 70 && o.score < 80).length },
    { name: '60-69',  value: offers.filter(o => o.score >= 60 && o.score < 70).length },
    { name: '<60',    value: offers.filter(o => o.score < 60).length },
  ];

  const salByFamily = {};
  for (const o of offers) {
    if (!o.salary_min || o.salary_min < 15000) continue;
    if (!salByFamily[o.job_family]) salByFamily[o.job_family] = [];
    salByFamily[o.job_family].push((o.salary_min + (o.salary_max ?? o.salary_min)) / 2);
  }
  const salaryAnalysis = Object.entries(salByFamily).map(([job_family, vals]) => {
    const s = vals.sort((a, b) => a - b);
    return {
      job_family,
      minimum: Math.round(Math.min(...s)),
      maximum: Math.round(Math.max(...s)),
      average: Math.round(s.reduce((a, b) => a + b, 0) / s.length),
      median:  Math.round(s[Math.floor(s.length / 2)]),
    };
  });

  const skillCount = {};
  for (const o of offers) for (const s of o.skills) skillCount[s] = (skillCount[s] || 0) + 1;
  const topSkills = Object.entries(skillCount).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([name, value]) => ({ name, value }));

  const compCount = {};
  for (const o of offers) compCount[o.company] = (compCount[o.company] || 0) + 1;
  const topCompanies = Object.entries(compCount).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value }));

  const alerts = [];
  for (const o of offers.filter(x => x.score >= 60).slice(0, 5)) {
    alerts.push({ type: 'score_sup_90', severity: 'high', message: `Offre prioritaire ${o.score}/100 : ${o.title} chez ${o.company}`, url: o.url });
  }
  for (const o of offers.filter(x => x.published_at >= yesterday).slice(0, 5)) {
    alerts.push({ type: 'nouvelle_24h', severity: 'medium', message: `Offre publiée depuis moins de 24h : ${o.title} chez ${o.company}`, url: o.url });
  }
  if (medSal > 0) {
    for (const o of offers.filter(x => x.salary_min && x.salary_min > medSal * 1.2).slice(0, 3)) {
      alerts.push({ type: 'salaire_sup_median_20', severity: 'medium', message: `Salaire > médiane +20% : ${o.title} (${o.salary})`, url: o.url });
    }
  }

  const topFamilies = jobsDist.slice(0, 3).map(j => `${j.name} (${j.value})`).join(', ');
  const topGeo      = geoDist.slice(0, 3).map(g => `${g.name} (${g.value})`).join(', ');
  const topSkStr    = topSkills.slice(0, 8).map(s => s.name).join(', ');
  const recommendations = [
    `Métiers les plus représentés : ${topFamilies || 'données insuffisantes'}.`,
    `Zones géographiques les plus actives : ${topGeo || 'données insuffisantes'}.`,
    `Compétences à mettre en avant : ${topSkStr || 'non détectées'}.`,
    `Salaire moyen observé : ${avgSal.toLocaleString('fr-FR')} €/an ; médiane : ${medSal.toLocaleString('fr-FR')} €/an (sur offres avec salaire publié).`,
    `Traiter en priorité les offres classées "candidater" (score ≥ 80), surveiller les offres 60–79 si télétravail ou secteur cible.`,
    `Sources actives : France Travail (site public)${process.env.FT_CLIENT_ID && process.env.FT_CLIENT_ID !== 'your_client_id_here' ? ' + API partenaire' : ''}, LinkedIn.`,
  ];

  return {
    kpis,
    charts: {
      offers_evolution:        evolution,
      jobs_distribution:       jobsDist,
      geographic_distribution: geoDist,
      score_distribution:      scoreDist,
      salary_analysis:         salaryAnalysis,
      top_skills:              topSkills,
      top_certifications:      [],
      top_companies:           topCompanies,
    },
    pipeline: {
      detected: offers.length,
      selected: offers.filter(o => o.score >= 44).length,
      to_apply: offers.filter(o => o.recommendation === 'candidater').length,
      applications_sent: 0, interviews: 0, final_interviews: 0, offers_received: 0,
      application_rate: 0, interview_rate: 0, conversion_rate: 0, average_response_delay_days: 0,
    },
    alerts,
    recommendations,
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

// ─── Mapping région → départements FT + libellé LinkedIn ─────────────────────
const REGION_TO_DEPTS = {
  'isère':               { depts: ['38'], liLocs: ['Isère, France', 'Grenoble, Auvergne-Rhône-Alpes, France'] },
  'isere':               { depts: ['38'], liLocs: ['Isère, France', 'Grenoble, Auvergne-Rhône-Alpes, France'] },
  'rhône':               { depts: ['69'], liLocs: ['Lyon, Auvergne-Rhône-Alpes, France'] },
  'rhone':               { depts: ['69'], liLocs: ['Lyon, Auvergne-Rhône-Alpes, France'] },
  'savoie':              { depts: ['73'], liLocs: ['Chambéry, Auvergne-Rhône-Alpes, France'] },
  'haute-savoie':        { depts: ['74'], liLocs: ['Annecy, Auvergne-Rhône-Alpes, France'] },
  'haute savoie':        { depts: ['74'], liLocs: ['Annecy, Auvergne-Rhône-Alpes, France'] },
  'ain':                 { depts: ['01'], liLocs: ['Bourg-en-Bresse, Auvergne-Rhône-Alpes, France'] },
  'auvergne-rhône-alpes':{ depts: ['38', '69', '73', '74', '01', '63', '42', '07', '26', '43', '03'], liLocs: ['Auvergne-Rhône-Alpes, France'] },
  'auvergne rhône alpes':{ depts: ['38', '69', '73', '74', '01'], liLocs: ['Auvergne-Rhône-Alpes, France'] },
  'aura':                { depts: ['38', '69', '73', '74', '01'], liLocs: ['Auvergne-Rhône-Alpes, France'] },
  'île-de-france':       { depts: ['75', '77', '78', '91', '92', '93', '94', '95'], liLocs: ['Paris, Île-de-France, France', 'Île-de-France, France'] },
  'ile-de-france':       { depts: ['75', '77', '78', '91', '92', '93', '94', '95'], liLocs: ['Paris, Île-de-France, France'] },
  'ile de france':       { depts: ['75', '77', '78', '91', '92', '93', '94', '95'], liLocs: ['Paris, Île-de-France, France'] },
  'île de france':       { depts: ['75', '77', '78', '91', '92', '93', '94', '95'], liLocs: ['Paris, Île-de-France, France'] },
  'paca':                { depts: ['13', '06', '83', '84', '04', '05'], liLocs: ['Marseille, Provence-Alpes-Côte d\'Azur, France'] },
  'bretagne':            { depts: ['35', '29', '22', '56'], liLocs: ['Rennes, Bretagne, France'] },
  'normandie':           { depts: ['76', '14', '27', '61', '50'], liLocs: ['Rouen, Normandie, France'] },
  'occitanie':           { depts: ['31', '34', '11', '12', '30', '32', '46', '48', '65', '66', '81', '82'], liLocs: ['Toulouse, Occitanie, France'] },
  'hauts-de-france':     { depts: ['59', '62', '02', '60', '80'], liLocs: ['Lille, Hauts-de-France, France'] },
  'hauts de france':     { depts: ['59', '62'], liLocs: ['Lille, Hauts-de-France, France'] },
  'pays de la loire':    { depts: ['44', '49', '72', '53', '85'], liLocs: ['Nantes, Pays de la Loire, France'] },
  'grand est':           { depts: ['67', '68', '54', '55', '57', '88', '08', '51', '52', '10'], liLocs: ['Strasbourg, Grand Est, France'] },
  'nouvelle-aquitaine':  { depts: ['33', '87', '16', '17', '19', '23', '24', '40', '47', '64', '79', '86'], liLocs: ['Bordeaux, Nouvelle-Aquitaine, France'] },
  'nouvelle aquitaine':  { depts: ['33', '87'], liLocs: ['Bordeaux, Nouvelle-Aquitaine, France'] },
};

// Villes → département + loc LinkedIn
const CITY_TO_DEPT = {
  'grenoble': { depts: ['38'], liLocs: ['Grenoble, Auvergne-Rhône-Alpes, France'] },
  'lyon':     { depts: ['69'], liLocs: ['Lyon, Auvergne-Rhône-Alpes, France'] },
  'paris':    { depts: ['75'], liLocs: ['Paris, Île-de-France, France'] },
  'marseille':{ depts: ['13'], liLocs: ['Marseille, Provence-Alpes-Côte d\'Azur, France'] },
  'bordeaux': { depts: ['33'], liLocs: ['Bordeaux, Nouvelle-Aquitaine, France'] },
  'toulouse': { depts: ['31'], liLocs: ['Toulouse, Occitanie, France'] },
  'lille':    { depts: ['59'], liLocs: ['Lille, Hauts-de-France, France'] },
  'nantes':   { depts: ['44'], liLocs: ['Nantes, Pays de la Loire, France'] },
  'strasbourg':{ depts: ['67'], liLocs: ['Strasbourg, Grand Est, France'] },
  'nice':     { depts: ['06'], liLocs: ['Nice, Provence-Alpes-Côte d\'Azur, France'] },
  'rennes':   { depts: ['35'], liLocs: ['Rennes, Bretagne, France'] },
  'annecy':   { depts: ['74'], liLocs: ['Annecy, Auvergne-Rhône-Alpes, France'] },
  'chambéry': { depts: ['73'], liLocs: ['Chambéry, Auvergne-Rhône-Alpes, France'] },
  'chambery': { depts: ['73'], liLocs: ['Chambéry, Auvergne-Rhône-Alpes, France'] },
};

function resolveSearchZones(userLocations) {
  if (!userLocations || (userLocations.regions.length === 0 && userLocations.cities.length === 0)) {
    // Fallback par défaut : Isère + Rhône + Savoies + Ain
    return { depts: ['38', '69', '73', '74', '01'], liLocs: ['Grenoble, Auvergne-Rhône-Alpes, France', 'Isère, France', 'Lyon, Auvergne-Rhône-Alpes, France'] };
  }
  const depts = new Set();
  const liLocs = new Set();
  for (const r of userLocations.regions) {
    const mapping = REGION_TO_DEPTS[r];
    if (mapping) { mapping.depts.forEach(d => depts.add(d)); mapping.liLocs.forEach(l => liLocs.add(l)); }
    else { depts.add('38'); liLocs.add('Isère, France'); } // fallback
  }
  for (const c of userLocations.cities) {
    const mapping = CITY_TO_DEPT[c];
    if (mapping) { mapping.depts.forEach(d => depts.add(d)); mapping.liLocs.forEach(l => liLocs.add(l)); }
  }
  return { depts: [...depts], liLocs: [...liLocs] };
}

async function main() {
  const hasAPIKey = process.env.FT_CLIENT_ID && process.env.FT_CLIENT_ID !== 'your_client_id_here';

  // Lire les zones géographiques du profil utilisateur
  const userLocations = loadUserLocations();
  const { depts, liLocs } = resolveSearchZones(userLocations);
  const zonesLabel = userLocations && (userLocations.regions.length > 0 || userLocations.cities.length > 0)
    ? [...userLocations.regions, ...userLocations.cities].join(', ')
    : 'Grenoble / Isère / Lyon / AuRA (défaut)';

  console.log('═══════════════════════════════════════════════════════');
  console.log('  HERMES — Collecte des offres d\'emploi réelles');
  const hasAdzunaCheck = process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_ID !== 'your_adzuna_app_id';
  const hasJoobleCheck = process.env.JOOBLE_API_KEY && process.env.JOOBLE_API_KEY !== 'your_jooble_api_key';
  console.log(`  Sources : France Travail${hasAPIKey ? ' + API partenaire' : ''} · LinkedIn${hasAdzunaCheck ? ' · Adzuna' : ''}${hasJoobleCheck ? ' · Jooble' : ''}`);
  console.log(`  Zones de recherche : ${zonesLabel}`);
  console.log('═══════════════════════════════════════════════════════\n');

  const raw = [];

  // ── France Travail HTML ──────────────────────────────────────────────────────
  console.log('📡  France Travail (site public candidat.francetravail.fr)...');
  for (const term of SEARCH_TERMS) {
    for (const dept of depts) {
      process.stdout.write(`   "${term.slice(0, 35)}" / dept ${dept} ... `);
      const results = await fetchFranceTravailHTML(term, dept);
      raw.push(...results);
      console.log(results.length + ' offres');
      await sleep(600);
    }
  }

  // ── France Travail API partenaire (si clés disponibles) ────────────────────
  if (hasAPIKey) {
    console.log('\n📡  France Travail API partenaire...');
    // On limite aux 2 premiers départements pour ne pas dépasser le quota
    const apiDepts = depts.slice(0, 2);
    for (const term of SEARCH_TERMS) {
      for (const dept of apiDepts) {
        process.stdout.write(`   "${term.slice(0, 35)}" / dept ${dept} ... `);
        const results = await fetchFranceTravailAPI(term, dept);
        raw.push(...results);
        console.log(results.length + ' offres');
        await sleep(400);
      }
    }
  } else {
    console.log('\nℹ️  France Travail API partenaire ignorée (FT_CLIENT_ID non défini)');
    console.log('   → Pour l\'activer : créez un compte sur https://francetravail.io/data/api');
    console.log('     (différent de votre compte demandeur d\'emploi)\n');
  }

  // ── LinkedIn ─────────────────────────────────────────────────────────────────
  console.log('\n📡  LinkedIn (API guest publique)...');
  for (const term of SEARCH_TERMS) {
    for (const loc of liLocs) {
      process.stdout.write(`   "${term.slice(0, 35)}" / ${loc.split(',')[0]} ... `);
      const results = await fetchLinkedIn(term, loc);
      raw.push(...results);
      console.log(results.length + ' offres');
      await sleep(1000); // respecter le rate limit LinkedIn
    }
  }

  // ── Adzuna ───────────────────────────────────────────────────────────────────
  const hasAdzuna = process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_ID !== 'your_adzuna_app_id';
  if (hasAdzuna) {
    console.log('\n📡  Adzuna (API developer)...');
    // Construire les localisations Adzuna depuis les zones du profil
    const adzunaLocs = liLocs.map(l => l.split(',')[0].trim()); // ex: "Grenoble", "Isère"
    const adzunaLocsUniq = [...new Set(adzunaLocs.length ? adzunaLocs : ['Grenoble', 'Isère'])];
    for (const term of SEARCH_TERMS) {
      for (const loc of adzunaLocsUniq) {
        process.stdout.write(`   "${term.slice(0, 35)}" / ${loc} ... `);
        const results = await fetchAdzuna(term, loc);
        raw.push(...results);
        console.log(results.length + ' offres');
        await sleep(500);
      }
    }
  } else {
    console.log('\nℹ️  Adzuna ignoré (ADZUNA_APP_ID / ADZUNA_APP_KEY non définis dans .env)');
    console.log('   → Clés administrateur à obtenir sur : https://developer.adzuna.com');
  }

  // ── Jooble ───────────────────────────────────────────────────────────────────
  const hasJooble = process.env.JOOBLE_API_KEY && process.env.JOOBLE_API_KEY !== 'your_jooble_api_key';
  if (hasJooble) {
    console.log('\n📡  Jooble (API partenaire)...');
    const joobleRegions = userLocations?.regions?.length
      ? userLocations.regions.map(r => r.charAt(0).toUpperCase() + r.slice(1))
      : ['Isère', 'Grenoble'];
    for (const term of SEARCH_TERMS) {
      for (const region of joobleRegions) {
        process.stdout.write(`   "${term.slice(0, 35)}" / ${region} ... `);
        const results = await fetchJooble(term, region);
        raw.push(...results);
        console.log(results.length + ' offres');
        await sleep(600);
      }
    }
  } else {
    console.log('\nℹ️  Jooble ignoré (JOOBLE_API_KEY non défini dans .env)');
    console.log('   → Clé administrateur sur demande : https://jooble.org/api/about');
  }

  // ── The Muse ─────────────────────────────────────────────────────────────────
  console.log('\n📡  The Muse (API publique)...');
  const museOffers = await fetchTheMuse();
  raw.push(...museOffers);
  console.log(`   ${museOffers.length} offres The Muse`);

  // ── JSearch (optionnel) ──────────────────────────────────────────────────────
  console.log('\n📡  JSearch (RapidAPI)...');
  const jsearchOffers = await fetchJSearch();
  raw.push(...jsearchOffers);
  if (jsearchOffers.length > 0) console.log(`   ${jsearchOffers.length} offres JSearch`);

  console.log(`\n📦  ${raw.length} offres brutes collectées`);

  // Filtrer + déduplication
  const targeted = raw.filter(o => detectJobFamily(o.title, o.description ?? '') !== null);
  console.log(`🎯  ${targeted.length} offres ciblées (famille métier reconnue)`);

  // ── Filtre géographique strict ──────────────────────────────────────────────
  let geoFiltered;
  if (userLocations && (userLocations.regions.length > 0 || userLocations.cities.length > 0)) {
    const zonesLabel = [...userLocations.regions, ...userLocations.cities].join(', ');
    geoFiltered = targeted.filter(o => offerMatchesUserLocations(o.location, userLocations));
    const excluded = targeted.length - geoFiltered.length;
    console.log(`🗺️   Filtre géographique (${zonesLabel}) : ${geoFiltered.length} retenues, ${excluded} exclues`);
  } else {
    geoFiltered = targeted;
    console.log(`🗺️   Aucun filtre géographique dans le profil — toutes les offres conservées`);
  }

  const unique = deduplicate(geoFiltered);
  console.log(`✂️   ${unique.length} offres après déduplication`);

  if (unique.length === 0) {
    console.error('\n❌  Aucune offre collectée. Vérifiez votre connexion Internet.');
    process.exit(1);
  }

  // Construire les offres HERMES
  const hermesOffers = unique.map(o => buildHermesOffer(o));
  hermesOffers.sort((a, b) => b.score - a.score);

  const { kpis, charts, pipeline, alerts, recommendations } = computeAll(hermesOffers);
  const periodEnd = new Date().toISOString().slice(0, 10);

  const sources = ['France Travail', 'LinkedIn', 'The Muse'];
  if (hasAPIKey) sources.push('France Travail API partenaire');
  if (hasAdzuna) sources.push('Adzuna');
  if (hasJooble) sources.push('Jooble');
  if (jsearchOffers.length > 0) sources.push('JSearch');

  // ── Mise à jour de l'historique local (history.json) ─────────────────────────
  const historyPath = path.join(__dirname, '..', 'public', 'history.json');
  let history = { entries: [] };
  try {
    if (fs.existsSync(historyPath)) {
      history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));
      if (!Array.isArray(history.entries)) history.entries = [];
    }
  } catch { history = { entries: [] }; }

  const today = new Date().toISOString().slice(0, 10);
  // Remplacer l'entrée du jour si elle existe déjà (plusieurs exécutions le même jour)
  history.entries = history.entries.filter(e => e.date !== today);
  history.entries.push({
    date: today,
    total: hermesOffers.length,
    priority: hermesOffers.filter(o => o.score >= 60).length,
    relevant: hermesOffers.filter(o => o.score >= 44).length,
    new_24h: kpis.new_24h,
  });
  // Garder les 365 derniers jours au maximum
  history.entries.sort((a, b) => a.date.localeCompare(b.date));
  if (history.entries.length > 365) history.entries = history.entries.slice(-365);
  fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), 'utf-8');
  console.log(`📅  history.json mis à jour (${history.entries.length} relevés)`);

  const output = {
    generated_at:  new Date().toISOString(),
    search_period: `Relevé ${periodEnd} — Sources : ${sources.join(', ')} — Zones : ${zonesLabel}`,
    kpis,
    offers: hermesOffers,
    charts,
    pipeline,
    alerts,
    recommendations,
  };

  const outputPath = path.join(__dirname, '..', 'public', 'emploi.json');
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), 'utf-8');

  console.log(`\n✅  public/emploi.json généré`);
  console.log(`   ${hermesOffers.length} offres · ${kpis.priority_offers} prioritaires · ${kpis.relevant_offers} pertinentes`);
  console.log(`   Sources : ${sources.join(' · ')}`);
  console.log(`\n💡  Lancez "npm run dev" pour ouvrir le dashboard.`);
  console.log(`   Pour activer JSearch : ajoutez JSEARCH_API_KEY=<votre_clé_RapidAPI> dans .env\n`);
}

main().catch(err => {
  console.error('\n❌  Erreur fatale :', err.message);
  process.exit(1);
});
