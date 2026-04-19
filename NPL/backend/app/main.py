from __future__ import annotations

import uuid

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.schemas import (
    ChatRequest,
    ChatResponse,
    DataQualityReport,
    KpiResponse,
    ScenarioRequest,
    ScenarioResponse,
    UploadResponse,
)
from app.services.chat import answer_question, generate_scenario_steering_readout
from app.services.data_processing import (
    data_quality_report,
    product_concentration,
    quality_score,
    read_portfolio,
    region_concentration,
    segment_concentration,
    status_breakdown,
)
from app.services.modeling import (
    apply_recovery_scenario,
    bootstrap_scenario,
    dpd_buckets,
    lgd_stats,
    monte_carlo_scenario,
    predict_recovery_ratio,
    triangular_scenario,
)
from app.services.store import PORTFOLIO_STORE, PortfolioData

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/upload", response_model=UploadResponse)
async def upload_portfolio(file: UploadFile = File(...)) -> UploadResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Nome de ficheiro invalido")

    try:
        content = await file.read()
        df = read_portfolio(file.filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Falha no processamento do ficheiro: {exc}") from exc

    portfolio_id = str(uuid.uuid4())
    qscore = quality_score(df)
    predicted_ratio = predict_recovery_ratio(df)
    total_exposure = float(pd.to_numeric(df.get("Total Exposure (€)"), errors="coerce").sum(min_count=1)) if "Total Exposure (€)" in df.columns else 0.0

    PORTFOLIO_STORE[portfolio_id] = PortfolioData(
        df=df,
        quality_score=qscore,
        predicted_recovery_ratio=predicted_ratio,
        total_exposure=total_exposure,
        row_count=len(df),
    )

    dq = data_quality_report(df)

    return UploadResponse(
        portfolio_id=portfolio_id,
        rows=len(df),
        columns=list(df.columns),
        quality_score=qscore,
        data_quality=DataQualityReport(**dq),
    )


@app.get("/api/kpis/{portfolio_id}", response_model=KpiResponse)
def get_kpis(portfolio_id: str) -> KpiResponse:
    if portfolio_id not in PORTFOLIO_STORE:
        raise HTTPException(status_code=404, detail="Portfolio nao encontrado")

    portfolio = PORTFOLIO_STORE[portfolio_id]
    df = portfolio.df
    predicted = portfolio.predicted_recovery_ratio

    # Exposure
    total_exposure = _safe_sum(df, "Total Exposure (€)")
    total_principal = _safe_sum(df, "Outstanding Principal (€)")
    total_interest = _safe_sum(df, "Accrued Interest (€)")
    avg_loan_size = round(total_principal / len(df), 2) if len(df) > 0 and total_principal > 0 else 0.0
    estimated_recovery = round(total_exposure * predicted, 2)

    # DPD
    avg_dpd = _safe_mean(df, "DPD")

    # LGD
    lgd = lgd_stats(df)

    # Status counts
    status_map = status_breakdown(df)
    legal_count = int(df["Legal Flag"].str.strip().str.lower().eq("yes").sum()) if "Legal Flag" in df.columns else 0
    restructured_count = int(df["Restructured Flag"].str.strip().str.lower().eq("yes").sum()) if "Restructured Flag" in df.columns else 0
    write_off_count = int(status_map.get("Write-off Candidate", 0))

    return KpiResponse(
        portfolio_id=portfolio_id,
        total_exposure=round(total_exposure, 2),
        total_outstanding_principal=round(total_principal, 2),
        total_accrued_interest=round(total_interest, 2),
        avg_loan_size=avg_loan_size,
        predicted_recovery_ratio=round(predicted, 4),
        estimated_recovery_amount=estimated_recovery,
        lgd_mean=lgd.get("mean", 0.0),
        lgd_p95=lgd.get("p95", 0.0),
        avg_days_past_due=round(avg_dpd, 1),
        dpd_buckets=dpd_buckets(df),
        segment_concentration=segment_concentration(df),
        product_concentration=product_concentration(df),
        region_concentration=region_concentration(df),
        status_breakdown=status_map,
        npl_count=len(df),
        legal_count=legal_count,
        restructured_count=restructured_count,
        write_off_candidate_count=write_off_count,
    )


@app.post("/api/scenario", response_model=ScenarioResponse)
def scenario(request: ScenarioRequest) -> ScenarioResponse:
    if request.portfolio_id not in PORTFOLIO_STORE:
        raise HTTPException(status_code=404, detail="Portfolio nao encontrado")

    portfolio = PORTFOLIO_STORE[request.portfolio_id]
    base_ratio = portfolio.predicted_recovery_ratio
    total_exposure = portfolio.total_exposure

    deterministic = apply_recovery_scenario(base_ratio, request.collection_efficiency_delta, request.macro_stress_delta)

    method = (request.simulation_method or "monte_carlo").strip().lower()
    if method not in {"none", "monte_carlo", "bootstrap", "triangular"}:
        method = "monte_carlo"

    if request.use_monte_carlo and method == "none":
        method = "monte_carlo"

    stochastic = None
    if method == "monte_carlo":
        stochastic = monte_carlo_scenario(deterministic)
    elif method == "bootstrap":
        stochastic = bootstrap_scenario(
            base_ratio=base_ratio,
            collection_efficiency_delta=request.collection_efficiency_delta,
            macro_stress_delta=request.macro_stress_delta,
        )
    elif method == "triangular":
        stochastic = triangular_scenario(
            base_ratio=base_ratio,
            collection_efficiency_delta=request.collection_efficiency_delta,
            macro_stress_delta=request.macro_stress_delta,
        )

    scenario_ratio = stochastic if stochastic is not None else deterministic
    kpi_payload = get_kpis(request.portfolio_id).model_dump()
    steering_readout = generate_scenario_steering_readout(
        language=request.language,
        kpis=kpi_payload,
        simulation={
            "simulation_method": method,
            "base_recovery_ratio": base_ratio,
            "deterministic_recovery_ratio": deterministic,
            "scenario_recovery_ratio": scenario_ratio,
            "stochastic_recovery_ratio": stochastic,
            "impact": scenario_ratio - base_ratio,
            "estimated_recovery_base": total_exposure * base_ratio,
            "estimated_recovery_scenario": total_exposure * scenario_ratio,
            "collection_efficiency_delta": request.collection_efficiency_delta,
            "macro_stress_delta": request.macro_stress_delta,
        },
    )

    return ScenarioResponse(
        portfolio_id=request.portfolio_id,
        simulation_method=method,
        steering_readout=steering_readout,
        base_recovery_ratio=round(base_ratio, 4),
        deterministic_recovery_ratio=round(deterministic, 4),
        scenario_recovery_ratio=round(scenario_ratio, 4),
        stochastic_recovery_ratio=round(stochastic, 4) if stochastic is not None else None,
        monte_carlo_recovery_ratio=round(stochastic, 4) if stochastic is not None else None,
        impact=round(scenario_ratio - base_ratio, 4),
        estimated_recovery_base=round(total_exposure * base_ratio, 2),
        estimated_recovery_scenario=round(total_exposure * scenario_ratio, 2),
    )


@app.post("/api/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> ChatResponse:
    if request.portfolio_id not in PORTFOLIO_STORE:
        raise HTTPException(status_code=404, detail="Portfolio nao encontrado")

    portfolio = PORTFOLIO_STORE[request.portfolio_id]
    kpi_payload = get_kpis(request.portfolio_id).model_dump()
    answer, sources = answer_question(
        question=request.question,
        language=request.language,
        portfolio_df=portfolio.df,
        kpis=kpi_payload,
    )
    return ChatResponse(answer=answer, sources=sources)


def _safe_sum(df: pd.DataFrame, col: str) -> float:
    if col not in df.columns:
        return 0.0
    values = pd.to_numeric(df[col], errors="coerce")
    total = values.sum(min_count=1)
    return float(total) if pd.notna(total) else 0.0


def _safe_mean(df: pd.DataFrame, col: str) -> float:
    if col not in df.columns:
        return 0.0
    values = pd.to_numeric(df[col], errors="coerce")
    mean = values.mean()
    return float(mean) if pd.notna(mean) else 0.0
