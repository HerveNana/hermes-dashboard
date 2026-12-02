import express from 'express';
import multer from 'multer';
import Anthropic from '@anthropic-ai/sdk';
import { exec } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_PATH   = path.join(__dirname, 'public', 'profile.json');
const SENT_PATH      = path.join(__dirname, 'public', 'sent.json');
const STATUSES_PATH  = path.join(__dirname, 'public', 'statuses.json');

const app = express();
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Seuls les fichiers PDF sont acceptés'));
  },
});

// État de la recherche en cours
let searchStatus = { running: false, done: false, error: null, startedAt: null };

// GET /api/profile
app.get('/api/profile', async (_req, res) => {
  try {
    const data = await fs.readFile(PROFILE_PATH, 'utf-8');
    res.json(JSON.parse(data));
  } catch {
    res.status(404).json({ error: 'no_profile' });
  }
});

// POST /api/upload-cv  — analyse avec claude-haiku-5-5
app.post('/api/upload-cv', upload.single('cv'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Aucun fichier reçu' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY manquante dans .env' });

  try {
    const clientOptions = { apiKey };
    if (process.env.ANTHROPIC_WORKSPACE_ID) {
      clientOptions.defaultHeaders = { 'anthropic-workspace-id': process.env.ANTHROPIC_WORKSPACE_ID };
    }
    const client = new Anthropic(clientOptions);
    const base64 = req.file.buffer.toString('base64');

    const message = await client.messages.create({
      model: 'claude-haiku-5-5',
      max_tokens: 4096,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: base64 },
          },
          {
            type: 'text',
            text: `Analyse ce CV et retourne UNIQUEMENT un objet JSON valide (sans markdown, sans backticks) avec cette structure exacte :
{
  "name": "Prénom Nom",
  "title": "Titre du CV ou intitulé du poste principal",
  "target_positions": ["poste1", "poste2"],
  "hardskills": ["compétence1", "compétence2"],
  "softskills": ["qualité1", "qualité2"],
  "diplomas": [{"label": "Intitulé diplôme", "year": "2010", "school": "École"}],
  "certifications": ["certif1"],
  "languages": ["Français (natif)", "Anglais (courant)"],
  "experience_years": 10
}
Sois exhaustif pour hardskills et softskills. Déduis les postes recherchés depuis le titre, le résumé et l'expérience la plus récente.`,
          },
        ],
      }],
    });

    const block = message.content.find(b => b.type === 'text');
    if (!block) throw new Error('Claude n\'a retourné aucun contenu texte');
    const text = block.text.trim();
    if (!text) throw new Error('Claude a retourné une réponse vide');
    // Nettoyer d'éventuels blocs markdown
    const clean = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    let profile;
    try {
      profile = JSON.parse(clean);
    } catch {
      console.error('Réponse brute de Claude :', text);
      throw new Error('La réponse de Claude n\'est pas un JSON valide');
    }
    profile.cv_filename = req.file.originalname;
    res.json(profile);
  } catch (err) {
    console.error('Erreur analyse CV:', err);
    res.status(500).json({ error: err.message || 'Erreur lors de l\'analyse du CV' });
  }
});

// POST /api/upload-cv2  — analyse le second CV et l'intègre dans le profil existant
app.post('/api/upload-cv2', upload.single('cv'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Aucun fichier reçu' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY manquante dans .env' });

  // Charger le profil existant
  let existingProfile = {};
  try {
    const raw = await fs.readFile(PROFILE_PATH, 'utf-8');
    existingProfile = JSON.parse(raw);
  } catch { /* pas de profil, on continue */ }

  try {
    const clientOptions = { apiKey };
    if (process.env.ANTHROPIC_WORKSPACE_ID) {
      clientOptions.defaultHeaders = { 'anthropic-workspace-id': process.env.ANTHROPIC_WORKSPACE_ID };
    }
    const client = new Anthropic(clientOptions);
    const base64 = req.file.buffer.toString('base64');

    const message = await client.messages.create({
      model: 'claude-haiku-5-5',
      max_tokens: 4096,
      messages: [{
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64 } },
          {
            type: 'text',
            text: `Analyse ce second CV et retourne UNIQUEMENT un objet JSON valide (sans markdown, sans backticks) avec cette structure exacte :
{
  "cv_filename": "${req.file.originalname}",
  "hardskills": ["compétence1", "compétence2"],
  "softskills": ["qualité1", "qualité2"],
  "diplomas": [{"label": "Intitulé diplôme", "year": "2010", "school": "École"}],
  "certifications": ["certif1"]
}
N'inclus que les compétences, diplômes et qualités qui sont DIFFÉRENTS ou COMPLÉMENTAIRES par rapport à un profil existant. Sois exhaustif.`,
          },
        ],
      }],
    });

    const block = message.content.find(b => b.type === 'text');
    if (!block) throw new Error('Claude n\'a retourné aucun contenu texte');
    const text = block.text.trim();
    const clean = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    let cv2;
    try { cv2 = JSON.parse(clean); }
    catch { throw new Error('La réponse de Claude n\'est pas un JSON valide'); }

    // Merger dans le profil existant
    const updatedProfile = { ...existingProfile, cv2, saved_at: new Date().toISOString() };
    await fs.writeFile(PROFILE_PATH, JSON.stringify(updatedProfile, null, 2), 'utf-8');
    res.json({ ok: true, cv2 });
  } catch (err) {
    console.error('Erreur analyse CV2:', err);
    res.status(500).json({ error: err.message || 'Erreur lors de l\'analyse du CV2' });
  }
});

// POST /api/save-profile
app.post('/api/save-profile', async (req, res) => {
  try {
    await fs.writeFile(PROFILE_PATH, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/start-search
app.post('/api/start-search', (_req, res) => {
  if (searchStatus.running) return res.json({ ok: true, status: 'already_running' });
  searchStatus = { running: true, done: false, error: null, startedAt: new Date().toISOString() };
  exec('npm run fetch-jobs', { cwd: __dirname, maxBuffer: 20 * 1024 * 1024 }, (err) => {
    if (err) {
      searchStatus = { ...searchStatus, running: false, done: true, error: err.message };
    } else {
      searchStatus = { ...searchStatus, running: false, done: true };
    }
  });
  res.json({ ok: true, status: 'started' });
});

// GET /api/search-status
app.get('/api/search-status', (_req, res) => {
  res.json(searchStatus);
});

// POST /api/reset-search
app.post('/api/reset-search', (_req, res) => {
  searchStatus = { running: false, done: false, error: null, startedAt: null };
  res.json({ ok: true });
});

// GET /api/sent
app.get('/api/sent', async (_req, res) => {
  try {
    const data = await fs.readFile(SENT_PATH, 'utf-8');
    res.json(JSON.parse(data));
  } catch {
    res.json({});
  }
});

// POST /api/sent
app.post('/api/sent', async (req, res) => {
  try {
    await fs.writeFile(SENT_PATH, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/statuses
app.get('/api/statuses', async (_req, res) => {
  try {
    const data = await fs.readFile(STATUSES_PATH, 'utf-8');
    res.json(JSON.parse(data));
  } catch {
    res.json({});
  }
});

// POST /api/statuses
app.post('/api/statuses', async (req, res) => {
  try {
    await fs.writeFile(STATUSES_PATH, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reset-profile
app.post('/api/reset-profile', async (_req, res) => {
  try { await fs.unlink(PROFILE_PATH); } catch { /* déjà absent */ }
  searchStatus = { running: false, done: false, error: null, startedAt: null };
  res.json({ ok: true });
});

const PORT = process.env.API_PORT || 3001;
app.listen(PORT, () => console.log(`✅  HERMES API server → http://localhost:${PORT}`));
