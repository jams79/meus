from __future__ import annotations

from pydantic import BaseModel, Field


class DataQualityReport(BaseModel):
    total_rows: int
    missing_pct_by_column: dict[str, float]
    duplicate_loan_ids: int
    unknown_segments: list[str]
    unknown_statuses: list[str]


class UploadResponse(BaseModel):
    portfolio_id: str
    rows: int
    columns: list[str]
    quality_score: float
    data_quality: DataQualityReport


class KpiResponse(BaseModel):
    portfolio_id: str
    # Exposure metrics
    total_exposure: float
    total_outstanding_principal: float
    total_accrued_interest: float
    avg_loan_size: float
    # Recovery metrics
    predicted_recovery_ratio: float
    estimated_recovery_amount: float
    # LGD
    lgd_mean: float
    lgd_p95: float
    # DPD buckets
    avg_days_past_due: float
    dpd_buckets: dict[str, int]
    # Concentrations
    segment_concentration: dict[str, float]
    product_concentration: dict[str, float]
    region_concentration: dict[str, float]
    status_breakdown: dict[str, int]
    # Portfolio counts
    npl_count: int
    legal_count: int
    restructured_count: int
    write_off_candidate_count: int


class ScenarioRequest(BaseModel):
    portfolio_id: str
    collection_efficiency_delta: float = Field(default=0.0, description="Delta percentual, ex: 0.05 (+5%)")
    macro_stress_delta: float = Field(default=0.0, description="Stress macro (positivo = piora recuperacao)")
    use_monte_carlo: bool = Field(default=True, description="Compatibilidade legada para ativar Monte Carlo")
    language: str = Field(default="pt-PT", description="Idioma da analise de steering")
    simulation_method: str = Field(
        default="monte_carlo",
        description="Metodo: none | monte_carlo | bootstrap | triangular",
    )


class ScenarioResponse(BaseModel):
    portfolio_id: str
    simulation_method: str
    steering_readout: str
    base_recovery_ratio: float
    deterministic_recovery_ratio: float
    scenario_recovery_ratio: float
    stochastic_recovery_ratio: float | None
    monte_carlo_recovery_ratio: float | None
    impact: float
    estimated_recovery_base: float
    estimated_recovery_scenario: float


class ChatRequest(BaseModel):
    portfolio_id: str
    question: str
    language: str = "pt-PT"


class ChatResponse(BaseModel):
    answer: str
    sources: list[str]
