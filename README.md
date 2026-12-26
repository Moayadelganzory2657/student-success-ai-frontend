# Riyadh Schools AI Student Success — Lovable-Ready Frontend

واجهة أمامية مبنية بـ **React 18 + TypeScript 5 + Vite 5 + Tailwind CSS v3** بدعم كامل للغة العربية والاتجاه من اليمين لليسار (`RTL`)، مصممة للربط المباشر مع خادم **FastAPI** (`backend/api/main.py`) والنشر السلس على **Lovable** عبر مزامنة **GitHub**.

## Quick Start (Local)

1. Start the FastAPI backend from `Riyadh_Schools_AI_MBA_Project`:
   ```powershell
   uvicorn backend.api.main:app --host 0.0.0.0 --port 8000
   ```
2. Install dependencies and run the frontend:
   ```powershell
   cd frontend
   copy .env.example .env
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`.

## Production Verification

```powershell
npx tsc --noEmit
npm run build
```

## Environment Variable

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Hosted FastAPI backend URL | `http://localhost:8000` |

## Deploying on Lovable via GitHub Sync (Credit-Saving Workflow)

Because Lovable hosts React/TypeScript/Vite frontends (and not Python/scikit-learn `.joblib` servers), deploy `backend/api/main.py` on Render/Railway/Cloud Run, push this `frontend/` repository to your Lovable-linked GitHub repository, and set `VITE_API_BASE_URL` in Lovable Project Settings. See `../11_التوثيق_والتشغيل/دليل_النشر_Lovable_والإنتاج.md` for full step-by-step instructions.
