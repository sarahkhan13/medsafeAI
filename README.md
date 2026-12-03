<div align="center">

![MedSafe AI Banner](https://capsule-render.vercel.app/api?type=waving&color=0f766e&height=200&section=header&text=MedSafe%20AI&fontSize=52&fontColor=ffffff&desc=Smart%20Medicine%20Strip%20%26%20Prescription%20Safety%20Checker&descSize=18&descAlignY=72)

[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Gemini Vision](https://img.shields.io/badge/Gemini-Multimodal%20Vision-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-aiosqlite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)

</div>

# MedSafe AI — Smart Medicine Strip & Prescription Safety Checker

Built for the **IGNITRON 2K26 Code Rush Hackathon (HealthTech)**.

---

## System Architecture Graph

```mermaid
flowchart LR
    A["Medicine Strips / Prescriptions"] -->|"1 Batched API Call"| B["Gemini Multimodal Vision"]
    B -->|"Extracted Salts, Dosages & Expiry"| C["Deterministic Python Safety Engine"]
    D[("Seeded SQLite Drug DB")] <--> C
    C --> E["Duplicate Salt & Interaction Alerts"]
    C --> F["Jan Aushadhi Savings Calculator"]
    C --> G["Morning / Afternoon / Night Pill Chart"]
    C --> H["Multilingual Voice (EN / HI / KN) & Doctor PDF"]
```

## Architecture
- **Frontend (`/frontend`)**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide Icons, Framer Motion, jsPDF, and Browser Web Speech API (`en-IN`, `hi-IN`, `kn-IN`).
- **Backend (`/backend`)**: FastAPI, Pydantic v2, SQLAlchemy + aiosqlite (SQLite), `google-genai` SDK (`gemini-3.5-flash-lite` or `gemini-3.8-flash` configurable via `.env`), and optional live RxNorm & openFDA lookup hooks.
- **Zero-Hallucination Safety Engine**: Gemini handles multimodal vision extraction (all strips/prescriptions in **one batched API call**) and plain-language regional translation, while **all** duplicate salt detection, drug-drug interactions, drug-food rules, expiry alerts, and Jan Aushadhi generic pricing run deterministically in Python against the seeded SQLite database.

---

## Visual Analytics & Cost Savings Graphs

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Branded vs. Jan Aushadhi Monthly Cost (INR)</strong><br/><br/>
      <img src="https://quickchart.io/chart?width=480&height=300&c=%7Btype%3A%27bar%27%2Cdata%3A%7Blabels%3A%5B%27Paracetamol%27%2C%27Metformin%27%2C%27Atorvastatin%27%2C%27Pantoprazole%27%5D%2Cdatasets%3A%5B%7Blabel%3A%27Branded%20(INR)%27%2CbackgroundColor%3A%27%23e11d48%27%2Cdata%3A%5B120%2C280%2C450%2C310%5D%7D%2C%7Blabel%3A%27Jan%20Aushadhi%20(INR)%27%2CbackgroundColor%3A%27%230f766e%27%2Cdata%3A%5B22%2C48%2C65%2C38%5D%7D%5D%7D%2Coptions%3A%7Bplugins%3A%7Blegend%3A%7Bposition%3A%27bottom%27%7D%7D%7D%7D" alt="Jan Aushadhi Savings Chart" />
    </td>
    <td align="center" width="50%">
      <strong>Deterministic Safety Engine Checks</strong><br/><br/>
      <img src="https://quickchart.io/chart?width=480&height=300&c=%7Btype%3A%27doughnut%27%2Cdata%3A%7Blabels%3A%5B%27Duplicate%20Salts%27%2C%27Drug-Drug%20Clashes%27%2C%27Food%20Rules%27%2C%27Expiry%20Alerts%27%2C%27Generic%20Pricing%27%5D%2Cdatasets%3A%5B%7Bdata%3A%5B25%2C25%2C20%2C15%2C15%5D%2CbackgroundColor%3A%5B%27%23e11d48%27%2C%27%23f59e0b%27%2C%27%230ea5e9%27%2C%27%238b5cf6%27%2C%27%230f766e%27%5D%7D%5D%7D%2Coptions%3A%7Bplugins%3A%7Blegend%3A%7Bposition%3A%27bottom%27%7D%7D%7D%7D" alt="Safety Engine Checks Breakdown" />
    </td>
  </tr>
</table>

---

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
