# MedSafe AI — Smart Medicine Strip & Prescription Safety Checker

Built for the **IGNITRON 2K26 Code Rush Hackathon (HealthTech)**.

## Architecture
- **Frontend (`/frontend`)**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide Icons, Framer Motion, jsPDF, and Browser Web Speech API (`en-IN`, `hi-IN`, `kn-IN`).
- **Backend (`/backend`)**: FastAPI, Pydantic v2, SQLAlchemy + aiosqlite (SQLite), `google-genai` SDK (`gemini-3.5-flash-lite` or `gemini-3.8-flash` configurable via `.env`), and optional live RxNorm & openFDA lookup hooks.
- **Zero-Hallucination Safety Engine**: Gemini handles multimodal vision extraction (all strips/prescriptions in **one batched API call**) and plain-language regional translation, while **all** duplicate salt detection, drug-drug interactions, drug-food rules, expiry alerts, and Jan Aushadhi generic pricing run deterministically in Python against the seeded SQLite database.

## Quick Setup

### 1. Add your Gemini API Key
Open `backend/.env` (or the root `.env`) and paste your Google Gemini API key:
```env
GEMINI_API_KEY=your_actual_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
*(Demo Mode works immediately even without an API key.)*

### 2. Start the Backend (`http://localhost:8000`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. Start the Frontend (`http://localhost:3000`)
```powershell
cd frontend
npm install
npm run dev
```

### 4. Run Backend Safety Engine Tests
```powershell
cd backend
pytest
```
