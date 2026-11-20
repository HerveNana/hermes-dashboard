import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Upload, FileText, Briefcase, MapPin, Search, CheckCircle2,
  AlertCircle, Loader2, ChevronRight, X, Plus,
  GraduationCap, Zap, Users, Globe, FilePlus, Trash2, Info
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Diploma { label: string; year: string; school: string }

interface Cv2 {
  cv_filename: string;
  hardskills: string[];
  softskills: string[];
  diplomas: Diploma[];
  certifications: string[];
}

export interface UserProfile {
  name: string;
  title: string;
  cv_filename?: string;
  target_positions: string[];
  hardskills: string[];
  softskills: string[];
  diplomas: Diploma[];
  certifications: string[];
  languages: string[];
  experience_years: number;
  regions: string[];
  cities: string[];
  country: string;
  saved_at?: string;
  cv2?: Cv2;
}

interface Props {
  onEnterDashboard: () => void;
}

type Step = 'welcome' | 'upload' | 'review' | 'location' | 'searching' | 'done';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Tag({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700 border border-indigo-100">
      {label}
      {onRemove && (
        <button onClick={onRemove} className="hover:text-red-500 transition-colors">
          <X size={10} />
        </button>
      )}
    </span>
  );
}

function TagList({ items, onRemove }: { items: string[]; onRemove?: (i: number) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, i) => (
        <Tag key={i} label={item} onRemove={onRemove ? () => onRemove(i) : undefined} />
      ))}
    </div>
  );
}

function AddTagInput({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [val, setVal] = useState('');
  const submit = () => {
    const v = val.trim();
    if (v) { onAdd(v); setVal(''); }
  };
  return (
    <div className="flex gap-2 mt-2">
      <input
        className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
        placeholder={placeholder}
        value={val}
        onChange={e => setVal(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && submit()}
      />
      <button onClick={submit} className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors">
        <Plus size={16} />
      </button>
    </div>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function OnboardingPage({ onEnterDashboard }: Props) {
  const [step, setStep] = useState<Step>('welcome');
  const [dragging, setDragging] = useState(false);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [existingProfile, setExistingProfile] = useState<UserProfile | null>(null);
  const [showCv2Warning, setShowCv2Warning] = useState(false);
  const [cv2File, setCv2File] = useState<File | null>(null);
  const [analyzingCv2, setAnalyzingCv2] = useState(false);
  const [cv2Done, setCv2Done] = useState(false);
  const [profile, setProfile] = useState<Partial<UserProfile>>({
    regions: [], cities: [], country: 'France',
    hardskills: [], softskills: [], diplomas: [],
    certifications: [], languages: [], target_positions: [],
  });
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchProgress, setSearchProgress] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const cv2FileRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Vérifier si un profil existe déjà au chargement de l'étape upload
  useEffect(() => {
    if (step === 'upload') {
      fetch('/api/profile')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then((p: UserProfile) => {
          if (p.cv_filename) setExistingProfile(p);
        })
        .catch(() => setExistingProfile(null));
    }
  }, [step]);

  // ── Upload CV principal ───────────────────────────────────────────────────

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setAnalyzeError('Seuls les fichiers PDF sont acceptés.');
      return;
    }
    setCvFile(file);
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const form = new FormData();
      form.append('cv', file);
      const res = await fetch('/api/upload-cv', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Erreur serveur' }));
        throw new Error(err.error ?? 'Erreur lors de l\'analyse');
      }
      const data: UserProfile = await res.json();
      setProfile(prev => ({
        ...prev, ...data,
        regions: prev.regions ?? [],
        cities: prev.cities ?? [],
        country: prev.country ?? 'France',
      }));
      setStep('review');
    } catch (e) {
      setAnalyzeError((e as Error).message);
    } finally {
      setAnalyzing(false);
    }
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  // ── Upload second CV ──────────────────────────────────────────────────────

  const handleCv2File = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) return;
    setCv2File(file);
    setAnalyzingCv2(true);
    try {
      const form = new FormData();
      form.append('cv', file);
      const res = await fetch('/api/upload-cv2', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Erreur serveur' }));
        throw new Error(err.error ?? 'Erreur analyse CV2');
      }
      setCv2Done(true);
    } catch (e) {
      setAnalyzeError((e as Error).message);
    } finally {
      setAnalyzingCv2(false);
    }
  }, []);

  // ── Réinitialiser le profil ───────────────────────────────────────────────

  const handleReset = useCallback(async () => {
    const ok = window.confirm(
      'Réinitialiser votre profil ?\n\nToutes vos données (CV, compétences, zone de recherche) seront effacées.\nVous devrez re-téléverser votre CV.'
    );
    if (!ok) return;
    await fetch('/api/reset-profile', { method: 'POST' });
    setExistingProfile(null);
    setCvFile(null);
    setAnalyzeError(null);
    setShowCv2Warning(false);
    setCv2Done(false);
    setCv2File(null);
  }, []);

  // ── Sauvegarde profil ─────────────────────────────────────────────────────

  const saveProfile = useCallback(async (p: Partial<UserProfile>) => {
    const full = { ...p, saved_at: new Date().toISOString() };
    await fetch('/api/save-profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(full),
    });
    return full;
  }, []);

  // ── Lancement de la recherche ─────────────────────────────────────────────

  const finishSearch = useCallback((error?: string) => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    setSearchProgress(100);
    if (error) setSearchError(error);
    setStep('done');
  }, []);

  const startSearch = useCallback(async () => {
    setStep('searching');
    setSearchError(null);
    setSearchProgress(0);
    const saved = await saveProfile(profile);
    setProfile(saved);
    await fetch('/api/reset-search', { method: 'POST' });
    await fetch('/api/start-search', { method: 'POST' });
    const searchStartedAt = new Date().toISOString();
    let elapsed = 0;
    // Progression sur 300 s (5 min) ; on ne coince jamais à 95 % plus de 90 s
    pollRef.current = setInterval(async () => {
      elapsed += 3;
      setSearchProgress(Math.min(95, Math.round(elapsed / 300 * 95)));
      try {
        const r = await fetch('/api/search-status');
        const s = await r.json();
        if (s.done) { finishSearch(s.error ?? undefined); return; }
        // Fallback : si emploi.json a été (re)généré après le début de la recherche → terminé
        if (elapsed >= 180) {
          const ej = await fetch('/emploi.json').then(x => x.ok ? x.json() : null).catch(() => null);
          if (ej?.generated_at && ej.generated_at > searchStartedAt) { finishSearch(); return; }
        }
        // Timeout absolu : 10 min → on vérifie une dernière fois et on conclut
        if (elapsed >= 600) {
          const ej = await fetch('/emploi.json').then(x => x.ok ? x.json() : null).catch(() => null);
          finishSearch(ej ? undefined : 'La recherche a dépassé 10 minutes. Vérifiez les logs du serveur.');
        }
      } catch { /* ignore */ }
    }, 3000);
  }, [profile, saveProfile, finishSearch]);

  // ── Helpers modification profil ───────────────────────────────────────────

  const removeFrom = (key: keyof UserProfile, idx: number) =>
    setProfile(p => ({ ...p, [key]: (p[key] as string[]).filter((_, i) => i !== idx) }));

  const addTo = (key: keyof UserProfile, val: string) =>
    setProfile(p => ({ ...p, [key]: [...((p[key] as string[]) ?? []), val] }));

  // ─────────────────────────────────────────────────────────────────────────
  // RENDU
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Search size={16} className="text-white" />
          </div>
          <span className="font-semibold text-gray-900 tracking-tight">emploi-recherche</span>
          <span className="text-xs text-gray-400 ml-1">Intelligence emploi IA</span>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-10">

        {/* ── ÉTAPE : welcome ─────────────────────────────────────────────── */}
        {step === 'welcome' && (
          <div className="space-y-8">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-200 mb-2">
                <Briefcase size={28} className="text-white" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900">Bienvenue sur emploi-recherche</h1>
              <p className="text-gray-500 max-w-xl mx-auto leading-relaxed">
                emploi-recherche analyse vos candidatures et agrège les offres d'emploi les plus pertinentes pour votre profil en temps réel.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-50">
                <h2 className="font-semibold text-gray-800">Comment ça marche ?</h2>
              </div>
              <div className="divide-y divide-gray-50">
                {[
                  { icon: FileText, color: 'text-indigo-600 bg-indigo-50', title: '1. Téléversez votre CV (PDF)', desc: 'L\'IA analyse vos compétences, diplômes et les postes que vous visez.' },
                  { icon: MapPin,   color: 'text-emerald-600 bg-emerald-50', title: '2. Renseignez votre zone de recherche', desc: 'Régions, villes, pays — votre profil est sauvegardé pour les prochaines sessions.' },
                  { icon: Search,   color: 'text-violet-600 bg-violet-50',   title: '3. Lancez la recherche', desc: 'emploi-recherche interroge France Travail, LinkedIn, The Muse et d\'autres sources.' },
                  { icon: CheckCircle2, color: 'text-amber-600 bg-amber-50', title: '4. Consultez vos résultats', desc: 'Tableau de bord avec score IA, filtres et suivi de vos candidatures.' },
                ].map(({ icon: Icon, color, title, desc }) => (
                  <div key={title} className="flex items-start gap-4 px-6 py-4">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
                      <Icon size={18} />
                    </div>
                    <div>
                      <p className="font-medium text-gray-800 text-sm">{title}</p>
                      <p className="text-gray-500 text-xs mt-0.5 leading-relaxed">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-center">
              <button
                onClick={() => setStep('upload')}
                className="inline-flex items-center gap-2 px-7 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 active:scale-95 transition-all shadow-md shadow-indigo-200"
              >
                Commencer <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* ── ÉTAPE : upload ──────────────────────────────────────────────── */}
        {step === 'upload' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Téléversez votre CV</h2>
              <p className="text-gray-500 text-sm mt-1">Format PDF uniquement · taille max 10 Mo</p>
            </div>

            {/* Zone upload — grisée si CV déjà présent */}
            <div
              className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all
                ${existingProfile?.cv_filename
                  ? 'border-gray-100 bg-gray-50 cursor-not-allowed opacity-60'
                  : dragging
                    ? 'border-indigo-400 bg-indigo-50 cursor-pointer'
                    : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30 cursor-pointer'
                }`}
              onDragOver={existingProfile?.cv_filename ? undefined : e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={existingProfile?.cv_filename ? undefined : () => setDragging(false)}
              onDrop={existingProfile?.cv_filename ? undefined : onDrop}
              onClick={existingProfile?.cv_filename ? undefined : () => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
              />
              {analyzing ? (
                <div className="space-y-3">
                  <Loader2 size={36} className="animate-spin text-indigo-500 mx-auto" />
                  <p className="text-gray-600 font-medium">Analyse du CV en cours…</p>
                  <p className="text-gray-400 text-xs">Extraction des compétences et diplômes par IA</p>
                </div>
              ) : cvFile ? (
                <div className="space-y-2">
                  <FileText size={36} className="text-indigo-500 mx-auto" />
                  <p className="text-gray-700 font-medium">{cvFile.name}</p>
                </div>
              ) : existingProfile?.cv_filename ? (
                <div className="space-y-2">
                  <FileText size={36} className="text-gray-300 mx-auto" />
                  <p className="text-gray-400 font-medium">{existingProfile.cv_filename}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <Upload size={36} className="text-gray-300 mx-auto" />
                  <div>
                    <p className="text-gray-600 font-medium">Glissez votre CV ici</p>
                    <p className="text-gray-400 text-xs mt-1">ou cliquez pour sélectionner un fichier</p>
                  </div>
                </div>
              )}
            </div>

            {/* Message et actions si CV déjà déposé */}
            {existingProfile?.cv_filename && (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 bg-indigo-50 border border-indigo-100 rounded-xl text-sm text-indigo-800">
                  <Info size={16} className="flex-shrink-0 mt-0.5 text-indigo-500" />
                  <p>
                    Vous avez déjà déposé un CV. Commencez la recherche d'emploi ou réinitialisez votre profil.
                    Pour en déposer un second CV choisissez <strong>« Déposer un second CV »</strong>.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => {
                      setProfile(prev => ({ ...prev, ...existingProfile }));
                      setStep('location');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-all shadow-sm text-sm"
                  >
                    <Search size={14} /> Commencer la recherche
                  </button>

                  <button
                    onClick={() => setShowCv2Warning(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 transition-all text-sm"
                  >
                    <FilePlus size={14} /> Déposer un second CV
                  </button>

                  <button
                    onClick={handleReset}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-50 border border-red-100 text-red-600 font-medium rounded-xl hover:bg-red-100 transition-all text-sm"
                  >
                    <Trash2 size={14} /> Réinitialiser mon profil
                  </button>
                </div>

                {/* Zone second CV */}
                {showCv2Warning && (
                  <div className="space-y-4 border border-amber-100 bg-amber-50 rounded-2xl p-5">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
                      <div className="text-sm text-amber-800">
                        <p className="font-semibold">À prendre en compte avant de continuer</p>
                        <p className="mt-1 leading-relaxed">
                          Cette démarche n'est pertinente que si le second CV présente un <strong>profil différent</strong> du premier
                          (par exemple un profil technique distinct de votre profil juridique).
                          Les compétences, diplômes et formations supplémentaires seront intégrés dans une section dédiée
                          de votre profil et pris en compte lors de la prochaine recherche.
                        </p>
                      </div>
                    </div>

                    {!cv2Done ? (
                      <div
                        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all
                          ${analyzingCv2 ? 'border-amber-200 bg-amber-50/50' : 'border-amber-200 bg-white hover:border-amber-400'}`}
                        onClick={() => !analyzingCv2 && cv2FileRef.current?.click()}
                      >
                        <input
                          ref={cv2FileRef}
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          onChange={e => { const f = e.target.files?.[0]; if (f) handleCv2File(f); }}
                        />
                        {analyzingCv2 ? (
                          <div className="space-y-2">
                            <Loader2 size={28} className="animate-spin text-amber-500 mx-auto" />
                            <p className="text-amber-700 text-sm font-medium">Analyse du second CV…</p>
                          </div>
                        ) : cv2File ? (
                          <div className="space-y-1">
                            <FileText size={28} className="text-amber-500 mx-auto" />
                            <p className="text-amber-700 text-sm">{cv2File.name}</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <FilePlus size={28} className="text-amber-300 mx-auto" />
                            <p className="text-amber-700 text-sm font-medium">Déposez votre second CV ici</p>
                            <p className="text-amber-500 text-xs">PDF uniquement · 10 Mo max</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-xl text-sm text-green-700">
                        <CheckCircle2 size={16} className="text-green-500 flex-shrink-0" />
                        <div>
                          <p className="font-medium">Second CV analysé et intégré à votre profil</p>
                          <p className="text-green-600 text-xs mt-0.5">Les compétences supplémentaires ont été ajoutées dans la section cv2 de votre profil.</p>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => setShowCv2Warning(false)}
                      className="text-xs text-amber-600 hover:text-amber-800 transition-colors"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </div>
            )}

            {analyzeError && (
              <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-xl text-red-700 text-sm">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Erreur d'analyse</p>
                  <p className="text-red-600 mt-0.5">{analyzeError}</p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <button onClick={() => setStep('welcome')} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
                ← Retour
              </button>
            </div>
          </div>
        )}

        {/* ── ÉTAPE : review ──────────────────────────────────────────────── */}
        {step === 'review' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Votre profil extrait</h2>
                <p className="text-gray-500 text-sm mt-1">Vérifiez et ajustez les informations détectées</p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-green-50 text-green-700 border border-green-100">
                <CheckCircle2 size={12} /> Analyse réussie
              </span>
            </div>

            <div className="space-y-4">
              {/* Identité */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
                  <FileText size={16} className="text-indigo-500" /> Identité
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-400">Nom</label>
                    <input className="w-full mt-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      value={profile.name ?? ''} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400">Expérience (années)</label>
                    <input type="number" className="w-full mt-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      value={profile.experience_years ?? 0} onChange={e => setProfile(p => ({ ...p, experience_years: +e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-400">Titre / intitulé du poste principal</label>
                  <input className="w-full mt-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                    value={profile.title ?? ''} onChange={e => setProfile(p => ({ ...p, title: e.target.value }))} />
                </div>
              </div>

              {/* Postes recherchés */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
                  <Briefcase size={16} className="text-violet-500" /> Postes recherchés
                </div>
                <TagList items={profile.target_positions ?? []} onRemove={i => removeFrom('target_positions', i)} />
                <AddTagInput placeholder="Ajouter un poste..." onAdd={v => addTo('target_positions', v)} />
              </div>

              {/* Hard skills */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
                  <Zap size={16} className="text-amber-500" /> Compétences techniques (Hard Skills)
                </div>
                <TagList items={profile.hardskills ?? []} onRemove={i => removeFrom('hardskills', i)} />
                <AddTagInput placeholder="Ajouter une compétence..." onAdd={v => addTo('hardskills', v)} />
              </div>

              {/* Soft skills */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
                  <Users size={16} className="text-emerald-500" /> Qualités (Soft Skills)
                </div>
                <TagList items={profile.softskills ?? []} onRemove={i => removeFrom('softskills', i)} />
                <AddTagInput placeholder="Ajouter une qualité..." onAdd={v => addTo('softskills', v)} />
              </div>

              {/* Diplômes */}
              {(profile.diplomas?.length ?? 0) > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                  <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
                    <GraduationCap size={16} className="text-blue-500" /> Diplômes & formations
                  </div>
                  <div className="space-y-2">
                    {(profile.diplomas ?? []).map((d, i) => (
                      <div key={i} className="flex items-start justify-between gap-2 p-3 bg-gray-50 rounded-xl text-sm">
                        <div>
                          <p className="font-medium text-gray-800">{d.label}</p>
                          <p className="text-gray-400 text-xs">{[d.school, d.year].filter(Boolean).join(' · ')}</p>
                        </div>
                        <button onClick={() => setProfile(p => ({ ...p, diplomas: p.diplomas?.filter((_, j) => j !== i) }))}
                          className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Langues */}
              {(profile.languages?.length ?? 0) > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                  <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
                    <Globe size={16} className="text-sky-500" /> Langues
                  </div>
                  <TagList items={profile.languages ?? []} onRemove={i => removeFrom('languages', i)} />
                  <AddTagInput placeholder="Ajouter une langue..." onAdd={v => addTo('languages', v)} />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button onClick={() => setStep('upload')} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
                ← Changer de CV
              </button>
              <button onClick={() => setStep('location')}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 active:scale-95 transition-all shadow-sm">
                Continuer <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* ── ÉTAPE : location ────────────────────────────────────────────── */}
        {step === 'location' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Zone de recherche</h2>
              <p className="text-gray-500 text-sm mt-1">Ces informations sont sauvegardées dans votre profil</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Pays</label>
                <input className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="France" value={profile.country ?? 'France'}
                  onChange={e => setProfile(p => ({ ...p, country: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Régions</label>
                <TagList items={profile.regions ?? []} onRemove={i => removeFrom('regions', i)} />
                <AddTagInput placeholder="ex : Auvergne-Rhône-Alpes, Île-de-France…" onAdd={v => addTo('regions', v)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Villes</label>
                <TagList items={profile.cities ?? []} onRemove={i => removeFrom('cities', i)} />
                <AddTagInput placeholder="ex : Grenoble, Lyon, Paris…" onAdd={v => addTo('cities', v)} />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button onClick={() => setStep('review')} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
                ← Retour
              </button>
              <button onClick={startSearch}
                disabled={(profile.regions?.length ?? 0) === 0 && (profile.cities?.length ?? 0) === 0}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 active:scale-95 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed">
                <Search size={16} /> Démarrer la recherche
              </button>
            </div>
          </div>
        )}

        {/* ── ÉTAPE : searching ───────────────────────────────────────────── */}
        {step === 'searching' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8">
            <div className="relative">
              <div className="w-24 h-24 rounded-full border-4 border-indigo-100 flex items-center justify-center">
                <Search size={36} className="text-indigo-400" />
              </div>
              <Loader2 size={24} className="animate-spin text-indigo-500 absolute -top-1 -right-1" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-gray-900">Recherche en cours…</h2>
              <p className="text-gray-500 text-sm max-w-sm mx-auto">
                emploi-recherche interroge France Travail, LinkedIn, The Muse et d'autres sources pour votre profil.
              </p>
            </div>
            <div className="w-full max-w-sm space-y-2">
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 rounded-full transition-all duration-700" style={{ width: `${searchProgress}%` }} />
              </div>
              <p className="text-xs text-gray-400">{searchProgress}% — cela peut prendre 1 à 2 minutes</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-sm">
              {['France Travail', 'LinkedIn', 'The Muse', 'API Partenaire'].map(src => (
                <span key={src} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-white border border-gray-100 text-gray-500 shadow-sm">
                  <Loader2 size={10} className="animate-spin text-indigo-400" /> {src}
                </span>
              ))}
            </div>
            {searchProgress >= 95 && (
              <button
                onClick={async () => {
                  const ej = await fetch('/emploi.json').then(x => x.ok ? x.json() : null).catch(() => null);
                  if (ej?.generated_at) finishSearch();
                  else setSearchError('Aucun résultat disponible. La recherche est peut-être encore en cours — attendez encore quelques instants.');
                }}
                className="text-xs text-indigo-500 hover:text-indigo-700 underline underline-offset-2 transition-colors"
              >
                La recherche semble bloquée ? Vérifier les résultats
              </button>
            )}
          </div>
        )}

        {/* ── ÉTAPE : done ────────────────────────────────────────────────── */}
        {step === 'done' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8">
            <div className="w-24 h-24 rounded-full bg-green-50 border-4 border-green-100 flex items-center justify-center">
              <CheckCircle2 size={40} className="text-green-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-gray-900">Recherche terminée !</h2>
              <p className="text-gray-500 text-sm max-w-sm mx-auto">
                Les offres correspondant à votre profil ont été collectées et analysées.
              </p>
            </div>
            {searchError && (
              <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-100 rounded-xl text-amber-700 text-sm max-w-sm">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <div className="text-left">
                  <p className="font-medium">Avertissement</p>
                  <p className="text-amber-600 mt-0.5 text-xs">{searchError}</p>
                </div>
              </div>
            )}
            <button onClick={onEnterDashboard}
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 active:scale-95 transition-all shadow-lg shadow-indigo-200 text-base">
              Consulter les résultats <ChevronRight size={20} />
            </button>
            <button onClick={() => { setStep('location'); setSearchError(null); }}
              className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
              ← Relancer une recherche
            </button>
          </div>
        )}

      </main>

      <footer className="border-t border-gray-100 py-4 text-center text-xs text-gray-300">
        emploi-recherche · Intelligence emploi IA
      </footer>
    </div>
  );
}
