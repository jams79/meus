from __future__ import annotations

from io import BytesIO

import numpy as np
import pandas as pd


# Canonical column names from npl_unsecured_portfolio_v2.xlsx
# Used for strict validation and downstream alias resolution.
REQUIRED_COLUMNS: list[str] = [
    "Loan ID",
    "Customer ID",
    "Segment",
    "Product",
    "DPD",
    "Outstanding Principal (€)",
    "Total Exposure (€)",
    "LGD",
    "Status",
]

OPTIONAL_COLUMNS: list[str] = [
    "Customer Name",
    "Age",
    "Origination Channel",
    "Region",
    "Origination Date",
    "Default Date",
    "Last Payment Date",
    "Original Balance (€)",
    "Accrued Interest (€)",
    "Fees (€)",
    "Interest Rate",
    "Legal Flag",
    "Restructured Flag",
]

NUMERIC_COLUMNS: list[str] = [
    "Age",
    "DPD",
    "Original Balance (€)",
    "Outstanding Principal (€)",
    "Accrued Interest (€)",
    "Fees (€)",
    "Total Exposure (€)",
    "Interest Rate",
    "LGD",
]

VALID_SEGMENTS = {"SME", "Retail Affluent", "Retail Mass", "Young Adult", "Micro-Business"}
VALID_PRODUCTS = {"Personal Loan", "Consumer Finance", "Credit Card", "Auto Loan (Unsecured)", "Overdraft", "Revolving Credit"}
VALID_STATUSES = {"Legal", "Restructured", "Settled (Partial)", "Write-off Candidate", "Active"}


def read_portfolio(filename: str, content: bytes) -> pd.DataFrame:
    if filename.lower().endswith(".csv"):
        df = pd.read_csv(BytesIO(content))
    elif filename.lower().endswith((".xlsx", ".xls")):
        df = pd.read_excel(BytesIO(content))
    else:
        raise ValueError("Formato nao suportado. Use CSV ou XLSX.")

    if df.empty:
        raise ValueError("O ficheiro carregado nao contem linhas.")

    df.columns = [str(c).strip() for c in df.columns]
    _validate_required_columns(df)
    return normalize_dataframe(df)


def _validate_required_columns(df: pd.DataFrame) -> None:
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(
            f"Colunas obrigatorias em falta: {missing}. "
            f"O ficheiro deve conter as colunas do template npl_unsecured_portfolio_v2."
        )


def normalize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    normalized = df.copy()
    for col in NUMERIC_COLUMNS:
        if col in normalized.columns:
            normalized[col] = pd.to_numeric(normalized[col], errors="coerce")
    normalized = normalized.replace([np.inf, -np.inf], np.nan)
    return normalized


def quality_score(df: pd.DataFrame) -> float:
    missing_rate = float(df.isna().mean().mean())
    duplicates_rate = 0.0 if len(df) == 0 else float(df.duplicated(subset=["Loan ID"]).mean()) if "Loan ID" in df.columns else float(df.duplicated().mean())
    score = max(0.0, 1.0 - (0.7 * missing_rate + 0.3 * duplicates_rate))
    return round(score, 4)


def data_quality_report(df: pd.DataFrame) -> dict[str, object]:
    missing_pct = {col: round(float(df[col].isna().mean() * 100), 2) for col in df.columns if df[col].isna().any()}
    duplicate_loans = int(df.duplicated(subset=["Loan ID"]).sum()) if "Loan ID" in df.columns else 0

    segment_anomalies: list[str] = []
    if "Segment" in df.columns:
        unknown_segs = df["Segment"].dropna()[~df["Segment"].dropna().isin(VALID_SEGMENTS)].unique().tolist()
        segment_anomalies = [str(s) for s in unknown_segs]

    status_anomalies: list[str] = []
    if "Status" in df.columns:
        unknown_statuses = df["Status"].dropna()[~df["Status"].dropna().isin(VALID_STATUSES)].unique().tolist()
        status_anomalies = [str(s) for s in unknown_statuses]

    return {
        "total_rows": len(df),
        "missing_pct_by_column": missing_pct,
        "duplicate_loan_ids": duplicate_loans,
        "unknown_segments": segment_anomalies,
        "unknown_statuses": status_anomalies,
    }


def segment_concentration(df: pd.DataFrame) -> dict[str, float]:
    if "Segment" not in df.columns:
        return {"unknown": 1.0}

    if "Total Exposure (€)" in df.columns:
        grouped = df.groupby("Segment", dropna=False)["Total Exposure (€)"].sum(min_count=1)
        total = grouped.sum()
        if pd.isna(total) or total == 0:
            values = df["Segment"].fillna("unknown").value_counts(normalize=True)
            return {str(k): round(float(v), 4) for k, v in values.items()}
        shares = grouped / total
        return {str(k): round(float(v), 4) for k, v in shares.fillna(0.0).items()}

    values = df["Segment"].fillna("unknown").value_counts(normalize=True)
    return {str(k): round(float(v), 4) for k, v in values.items()}


def product_concentration(df: pd.DataFrame) -> dict[str, float]:
    if "Product" not in df.columns:
        return {}
    values = df["Product"].fillna("unknown").value_counts(normalize=True)
    return {str(k): round(float(v), 4) for k, v in values.items()}


def status_breakdown(df: pd.DataFrame) -> dict[str, int]:
    if "Status" not in df.columns:
        return {}
    return {str(k): int(v) for k, v in df["Status"].fillna("unknown").value_counts().items()}


def region_concentration(df: pd.DataFrame) -> dict[str, float]:
    if "Region" not in df.columns:
        return {}
    if "Total Exposure (€)" in df.columns:
        grouped = df.groupby("Region", dropna=False)["Total Exposure (€)"].sum(min_count=1)
        total = grouped.sum()
        if pd.isna(total) or total == 0:
            counts = df["Region"].fillna("unknown").value_counts(normalize=True)
            return {str(k): round(float(v), 4) for k, v in counts.items()}
        shares = grouped / total
        return {str(k): round(float(v), 4) for k, v in shares.fillna(0.0).items()}
    counts = df["Region"].fillna("unknown").value_counts(normalize=True)
    return {str(k): round(float(v), 4) for k, v in counts.items()}
