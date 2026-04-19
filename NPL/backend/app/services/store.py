from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd


@dataclass
class PortfolioData:
    df: pd.DataFrame
    quality_score: float
    predicted_recovery_ratio: float
    total_exposure: float = 0.0
    row_count: int = 0
    metadata: dict = field(default_factory=dict)


# In-memory store keyed by portfolio_id (UUID).
# Replace with persistent DB (SQLAlchemy + PostgreSQL) for production.
PORTFOLIO_STORE: dict[str, PortfolioData] = {}
