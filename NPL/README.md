# NPL Portfolio Evaluator

Aplicacao para avaliacao de carteiras NPL com:
- Upload de ficheiros CSV/XLSX
- Indicadores operacionais e de recuperacao
- Modelos de previsao de racio de recuperacao (baseline + cenario)
- Chatbot com GPT-5.4-mini para perguntas sobre os dados e simulacao de cenarios

## Estrutura
- `backend/`: API FastAPI para ingestao, KPI engine, previsao e chat.
- `frontend/`: UI React + Vite para upload, dashboard e chatbot.
- `.azure/deployment-plan.md`: plano de implementacao e readiness para Azure.

## Requisitos
- Python 3.11+
- Node.js 20+

## Executar Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Executar Frontend
```powershell
cd frontend
npm install
npm run dev
```

## Configuracao do Chatbot GPT-5.4-mini
Criar ficheiro `backend/.env` com:
```env
AZURE_OPENAI_ENDPOINT=https://<seu-recurso>.openai.azure.com/
AZURE_OPENAI_API_KEY=<sua-chave>
AZURE_OPENAI_MODEL=gpt-5.4-mini
AZURE_OPENAI_API_VERSION=2024-10-01-preview
```

Sem estas variaveis, o chatbot responde em modo local com fallback baseado nos KPIs calculados.

## Endpoints principais
- `POST /api/upload`
- `GET /api/kpis/{portfolio_id}`
- `POST /api/scenario`
- `POST /api/chat`

## Proximos passos recomendados
1. Adicionar mapeamento explicito de colunas para o teu ficheiro de referencia.
2. Persistir dados em PostgreSQL e historico de simulacoes.
3. Integrar fontes externas de benchmark com cache e controlo de qualidade.
4. Criar IaC completa em `infra/` e pipeline CI/CD.