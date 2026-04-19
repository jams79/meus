# Deployment Plan

Status: Ready for Validation

## 1. Context
- Goal: Build a cloud-first NPL portfolio evaluation app with upload, KPIs, recovery-ratio prediction, and GPT-5.4-mini chatbot for Q&A and recovery scenarios.
- Workspace mode: NEW project.

## 2. Requirements Summary
- Web app with file upload (Excel/CSV schema aligned with reference file).
- KPI dashboard for NPL asset-management indicators.
- Recovery-ratio prediction with explainable baseline + advanced scenario modeling.
- Chatbot grounded on uploaded data, internal history, and external benchmarks.
- Portuguese default UI and chatbot with optional English.

## 3. Architecture Decisions
- Frontend: React + Vite + TypeScript.
- Backend: FastAPI + Python analytics stack.
- Data: uploads processados em memória nesta versão; persistência externa adiada.
- AI: Reutilização do Azure AI Foundry existente `anjossilva` com deployment `gpt-5.4-mini` via Entra ID.
- Hosting: duas Azure Container Apps (frontend e backend) com imagens em Azure Container Registry.
- Runtime config do frontend via `config.js` gerado no arranque do container.

## 4. Azure Services Mapping
- Azure Container Registry
- Azure Container Apps
- User Assigned Managed Identity
- Azure Application Insights
- Azure AI Foundry existente (`anjossilva`)

## 5. Security and Ops
- Managed Identity para backend aceder ao Foundry sem API keys.
- RBAC: `AcrPull` para imagens e `Cognitive Services OpenAI User` no recurso Foundry.
- Sem segredos aplicacionais no container nesta versão.

## 6. Implementation Phases
1. Scaffold app structure and local developer setup.
2. Implement ingestion, validation, and KPI services.
3. Implement prediction service and scenario engine.
4. Implement chatbot API and grounding strategy.
5. Implement frontend dashboards and chat UI.
6. Add Dockerfiles, runtime config frontend, and Azure Container Apps infrastructure.

## 7. Validation Checklist
- Data contract and validation tests.
- API smoke tests.
- Frontend build checks.
- Chatbot grounding and safety checks.
- Bicep compile / what-if.
- Azure identity and role assignment validation.

## 8. Deployment Readiness
- Target subscription: `5ab5515c-6677-44e8-8a2c-50a5a6087286`
- Target location: `westeurope`
- Target environment: `prod`
- Infrastructure artifacts and container build artifacts prepared; pending Azure validation and deployment execution.
