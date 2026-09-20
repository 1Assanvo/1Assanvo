# Knowledge Explorer 🧭

**La plateforme où chaque créateur de savoir possède sa publication, sa communauté et ses revenus.**
*A platform where every knowledge creator owns their publication, their community and their income.*

Pensée pour l'Afrique dès le premier jour : interface bilingue **français / anglais**, abonnements payés par
**Orange Money, MTN MoMo, Moov Money, Wave ou carte bancaire** (montants en FCFA).

## Fonctionnalités

| | |
|---|---|
| 📰 Publications | Chaque créateur lance sa publication (nom, description, langue, tags) avec sa page dédiée |
| ✍️ Articles | Articles gratuits ou **premium** (réservés aux abonnés, paywall automatique) |
| 👥 Communauté | Abonnements + commentaires sur chaque article |
| 💰 Revenus | Plans Gratuit / Mensuel (2 000 FCFA) / Annuel (20 000 FCFA), paiement mobile money simulé, tableau de bord créateur (revenus, abonnés, paiements) |
| 🌍 Bilingue | Interface FR ⇄ EN commutable à tout moment |

## Stack

- **Backend** : FastAPI + SQLite (aucun service externe requis) — `backend/server.py`
- **Frontend** : React + Vite + TypeScript + Tailwind CSS — `web/`

## Démarrage rapide

```bash
# 1. Backend
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/python backend/seed_demo_data.py      # données de démo
.venv/bin/python -m uvicorn server:app --app-dir backend --host 0.0.0.0 --port 8000

# 2. Frontend (dans un autre terminal)
cd web
npm install
npm run dev          # http://localhost:5173 (l'API est proxifiée vers :8000)
```

## Comptes de démonstration

| Compte | E-mail | Mot de passe | Rôle |
|---|---|---|---|
| Créatrice avec revenus | `amina@demo.ke` | `demo1234` | Propriétaire de *Sahel Numérique* |
| Lectrice abonnée | `mariam@demo.ke` | `demo1234` | Abonnée à plusieurs publications |

## API (extrait)

```
POST /api/auth/register          POST /api/auth/login          GET /api/auth/me
GET  /api/publications           POST /api/publications        GET /api/publications/{slug}
GET  /api/posts                  POST /api/posts               GET /api/posts/{id}
POST /api/publications/{slug}/subscribe     GET /api/subscriptions/me
GET  /api/posts/{id}/comments    POST /api/posts/{id}/comments
GET  /api/dashboard              GET /api/stats                GET /api/health
```

---

> ℹ️ L'ancien prototype de marché agricole (« ConnectHarvest ») reste consultable dans
> l'historique git (commit `d3196c3`). Le répertoire `frontend/` (app mobile Expo) est conservé tel quel.
