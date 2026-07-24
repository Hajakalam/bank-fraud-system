# 🛡️ FraudGuard — Real-Time Banking Fraud Detection System

A full-stack, production-grade banking fraud detection platform combining real-time streaming, rule-based detection, ML anomaly detection, and an interactive analytics dashboard.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     React Frontend (Vite)                   │
│          Dashboard · Live Feed · Alerts · Analytics         │
└──────────────────────┬──────────────────────────────────────┘
                       │ REST + SSE
┌──────────────────────▼──────────────────────────────────────┐
│                  FastAPI Backend (Python)                    │
│   /api/transactions · /api/fraud · /api/analytics           │
│   JWT Auth · Role-based access (Admin / Analyst)            │
└───────┬──────────────────────────┬──────────────────────────┘
        │                          │
┌───────▼───────┐        ┌─────────▼─────────┐
│  PostgreSQL   │        │   Apache Kafka     │
│  (via SQLAlch)│        │   Transactions +   │
│               │        │   Fraud Alerts     │
└───────────────┘        └─────────┬──────────┘
                                   │
                         ┌─────────▼──────────┐
                         │  Fraud Consumer     │
                         │  Rule Engine +      │
                         │  Isolation Forest   │
                         └────────────────────┘
```

## 🚀 Quick Start (Docker)

```bash
git clone https://github.com/YOUR_USERNAME/bank-fraud-system.git
cd bank-fraud-system

# Start all services
docker compose -f docker/docker-compose.yml up --build

# Seed the database (in a new terminal)
docker exec fraud_backend python datasets/seed.py
```

Open http://localhost:3000 for the dashboard, http://localhost:8000/docs for the API.

**Demo login:**
- Admin: `admin@fraudguard.com` / `admin123` (role: admin)
- Analyst: `analyst@fraudguard.com` / `analyst123` (role: analyst)

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Recharts, Tailwind CSS |
| Backend | FastAPI, Python 3.12, SQLAlchemy 2.0 |
| Database | PostgreSQL 16 |
| Streaming | Apache Kafka (Confluent) |
| ML | Scikit-learn Isolation Forest |
| Cache | Redis 7 |
| Auth | JWT (python-jose) |
| DevOps | Docker, Docker Compose, GitHub Actions |

---

## 🧠 Fraud Detection

### Rule-Based Engine (`backend/fraud_engine/detector.py`)

| Rule | Condition | Risk Weight |
|---|---|---|
| R001 | Transaction > ₹1,00,000 | +30 |
| R002 | 5+ transactions within 1 minute | +35 |
| R003 | Different city within 5 minutes | +40 |
| R004 | Transaction at 2–4 AM | +20 |
| R005 | 5× user average spend | +25 |
| R006 | Multiple failed attempts | +30 |
| R007 | Flagged recipient account | +45 |

Risk score = sum of triggered rule weights (capped at 100).
- 0–39 → Low risk (green)
- 40–69 → Medium risk (amber)
- 70–100 → High risk (red)

### ML Model (`backend/ml/model.py`)

Scikit-learn **Isolation Forest** trained on synthetic transaction features:
- Amount, hour of day, night flag, geo match, amount/avg ratio, recent transaction count, recipient flag, status

Train the model:
```bash
cd backend && python ml/model.py --train
```

---

## 📂 Project Structure

```
bank-fraud-system/
├── backend/
│   ├── api/routes/          # FastAPI route handlers
│   │   ├── transactions.py  # CRUD + SSE streaming
│   │   ├── users.py         # Auth + user management
│   │   ├── fraud.py         # Fraud alerts + review
│   │   └── analytics.py     # Aggregated analytics
│   ├── core/
│   │   ├── config.py        # Environment settings
│   │   └── auth.py          # JWT + RBAC
│   ├── fraud_engine/
│   │   └── detector.py      # Rule-based engine
│   ├── kafka/
│   │   ├── producer.py      # Kafka publisher
│   │   └── consumer.py      # Kafka consumer worker
│   ├── ml/
│   │   └── model.py         # Isolation Forest model
│   ├── models/models.py     # SQLAlchemy ORM models
│   ├── services/database.py # DB connection
│   ├── main.py              # FastAPI app entry
│   └── requirements.txt
├── frontend/
│   └── src/                 # React app (see fraud-detection-system.jsx)
├── docker/
│   ├── docker-compose.yml
│   ├── Dockerfile.backend
│   └── Dockerfile.frontend
├── datasets/
│   └── seed.py              # Database seeder
└── .github/workflows/ci.yml # GitHub Actions CI/CD
```

---

## 🔌 API Endpoints

```
POST   /api/users/login             Login (returns JWT)
GET    /api/transactions/           List transactions (filterable)
POST   /api/transactions/           Create + analyse transaction
GET    /api/transactions/stream     SSE live feed
GET    /api/fraud/summary           Fraud KPIs
GET    /api/fraud/alerts            All flagged transactions
POST   /api/fraud/{id}/review       Mark as reviewed (admin only)
GET    /api/analytics/hourly        Hourly breakdown
GET    /api/analytics/categories    Category spending
GET    /health                      Health check
```

Full interactive docs: http://localhost:8000/docs

---

## ⚙️ Environment Variables

Create `backend/.env`:

```env
DATABASE_URL=postgresql://fraud_user:fraud_pass@localhost:5432/fraud_db
SECRET_KEY=your-super-secret-key
KAFKA_BOOTSTRAP_SERVERS=localhost:9092
REDIS_URL=redis://localhost:6379
```

---

## 🧪 Running Tests

```bash
cd backend
pip install pytest pytest-asyncio httpx
pytest tests/ -v
```

---

## 🚢 Deployment (AWS EC2)

```bash
# On your EC2 instance:
sudo apt update && sudo apt install docker.io docker-compose-plugin -y
git clone https://github.com/YOUR_USERNAME/bank-fraud-system.git
cd bank-fraud-system
echo "SECRET_KEY=your-prod-key" >> backend/.env
docker compose -f docker/docker-compose.yml up -d
```

---

## 💼 Skills Demonstrated

- **Data Engineering** — Apache Kafka streaming pipeline
- **Backend Engineering** — FastAPI, SQLAlchemy, JWT auth, RBAC
- **Machine Learning** — Isolation Forest anomaly detection
- **Full-Stack Development** — React + REST + SSE
- **DevOps** — Docker Compose, GitHub Actions CI/CD
- **Cybersecurity** — Real-time fraud detection, audit logs
- **Data Visualization** — Live charts, risk heatmaps

---

## 📄 License

MIT — free to use for academic and personal projects.
