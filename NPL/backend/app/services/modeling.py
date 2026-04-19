from __future__ import annotations

import math

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression


# Features derived from the canonical npl_unsecured_portfolio_v2 schema.
# LGD is available but used as a proxy target when no observed recovery ratio exists.
# Recovery ratio is estimated as 1 - LGD (simplified proxy for unsecured NPL pools).
FEATURE_COLUMNS: list[str] = [
    "Age",
    "DPD",
    "Outstanding Principal (€)",
    "Total Exposure (€)",
    "Interest Rate",
    "LGD",
]


def predict_recovery_ratio(df: pd.DataFrame) -> float:
    """
    Predict average portfolio recovery ratio.

    Strategy:
    1. If LGD column present (expected from schema), use 1-LGD as proxy target and
       blend linear + GBM model on available numeric features.
    2. Otherwise fall back to heuristic using DPD, Status, and Legal Flag.
    """
    if "LGD" in df.columns:
        lgd_vals = pd.to_numeric(df["LGD"], errors="coerce").dropna()
        if len(lgd_vals) >= 20:
            return _model_from_lgd(df, lgd_vals)

    return _heuristic_prediction(df)


def _model_from_lgd(df: pd.DataFrame, lgd_vals: pd.Series) -> float:
    # Recovery proxy = 1 - LGD  (standard unsecured NPL industry convention)
    recovery_proxy = 1.0 - lgd_vals

    feature_cols = [c for c in FEATURE_COLUMNS if c in df.columns and c != "LGD"]
    if not feature_cols:
        return float(np.clip(recovery_proxy.mean(), 0.0, 1.0))

    features_df = df[feature_cols].copy()
    for col in feature_cols:
        features_df[col] = pd.to_numeric(features_df[col], errors="coerce")

    # Encode Status numerically for model
    if "Status" in df.columns:
        status_map = {"Active": 0, "Restructured": 1, "Legal": 2, "Write-off Candidate": 3, "Settled (Partial)": 4}
        features_df["Status_enc"] = df["Status"].map(status_map).fillna(2)

    # Encode Legal Flag
    if "Legal Flag" in df.columns:
        features_df["Legal_enc"] = (df["Legal Flag"].str.strip().str.lower() == "yes").astype(float)

    # Align index with LGD valid rows
    valid_idx = lgd_vals.index
    features_df = features_df.loc[valid_idx]
    y = recovery_proxy.values

    imputer = SimpleImputer(strategy="median")
    x = imputer.fit_transform(features_df)

    linear = LinearRegression()
    gbr = GradientBoostingRegressor(n_estimators=100, random_state=42)
    linear.fit(x, y)
    gbr.fit(x, y)
    preds = 0.4 * linear.predict(x) + 0.6 * gbr.predict(x)
    return float(np.clip(np.nanmean(preds), 0.0, 1.0))


def _heuristic_prediction(df: pd.DataFrame) -> float:
    score = 0.30

    if "DPD" in df.columns:
        avg_dpd = pd.to_numeric(df["DPD"], errors="coerce").mean()
        if not math.isnan(float(avg_dpd)):
            score += max(-0.15, min(0.05, (180.0 - float(avg_dpd)) / 1800.0))

    if "Status" in df.columns:
        status_counts = df["Status"].value_counts(normalize=True)
        write_off_share = float(status_counts.get("Write-off Candidate", 0.0))
        legal_share = float(status_counts.get("Legal", 0.0))
        score -= 0.12 * write_off_share + 0.08 * legal_share
        score += 0.06 * float(status_counts.get("Settled (Partial)", 0.0))

    if "Legal Flag" in df.columns:
        legal_rate = (df["Legal Flag"].str.strip().str.lower() == "yes").mean()
        score -= 0.05 * float(legal_rate)

    if "Restructured Flag" in df.columns:
        restr_rate = (df["Restructured Flag"].str.strip().str.lower() == "yes").mean()
        score += 0.04 * float(restr_rate)

    return float(np.clip(score, 0.0, 1.0))


def apply_recovery_scenario(base_ratio: float, collection_efficiency_delta: float, macro_stress_delta: float) -> float:
    adjusted = base_ratio * (1.0 + collection_efficiency_delta - macro_stress_delta)
    return float(np.clip(adjusted, 0.0, 1.0))


def monte_carlo_scenario(base_ratio: float, volatility: float = 0.08, runs: int = 1500) -> float:
    if runs <= 10:
        runs = 10
    draws = np.random.normal(loc=base_ratio, scale=volatility, size=runs)
    clipped = np.clip(draws, 0.0, 1.0)
    return float(np.mean(clipped))


def bootstrap_scenario(
    base_ratio: float,
    collection_efficiency_delta: float,
    macro_stress_delta: float,
    runs: int = 1500,
) -> float:
    if runs <= 10:
        runs = 10

    net_center = collection_efficiency_delta - macro_stress_delta
    empirical_shocks = np.array([-0.09, -0.06, -0.04, -0.02, 0.00, 0.01, 0.03, 0.05, 0.08])
    sampled = np.random.choice(empirical_shocks, size=runs, replace=True)
    draws = base_ratio * (1.0 + net_center + sampled)
    clipped = np.clip(draws, 0.0, 1.0)
    return float(np.mean(clipped))


def triangular_scenario(
    base_ratio: float,
    collection_efficiency_delta: float,
    macro_stress_delta: float,
    downside: float = 0.14,
    upside: float = 0.08,
    runs: int = 1500,
) -> float:
    if runs <= 10:
        runs = 10

    mode = apply_recovery_scenario(base_ratio, collection_efficiency_delta, macro_stress_delta)
    low = np.clip(mode * (1.0 - downside), 0.0, 1.0)
    high = np.clip(mode * (1.0 + upside), 0.0, 1.0)
    if low >= high:
        return float(mode)

    draws = np.random.triangular(left=low, mode=mode, right=high, size=runs)
    clipped = np.clip(draws, 0.0, 1.0)
    return float(np.mean(clipped))


def lgd_stats(df: pd.DataFrame) -> dict[str, float]:
    if "LGD" not in df.columns:
        return {}
    lgd = pd.to_numeric(df["LGD"], errors="coerce").dropna()
    if len(lgd) == 0:
        return {}
    return {
        "mean": round(float(lgd.mean()), 4),
        "median": round(float(lgd.median()), 4),
        "p25": round(float(lgd.quantile(0.25)), 4),
        "p75": round(float(lgd.quantile(0.75)), 4),
        "p95": round(float(lgd.quantile(0.95)), 4),
    }


def dpd_buckets(df: pd.DataFrame) -> dict[str, int]:
    if "DPD" not in df.columns:
        return {}
    dpd = pd.to_numeric(df["DPD"], errors="coerce").dropna()
    return {
        "0-90": int((dpd <= 90).sum()),
        "91-180": int(((dpd > 90) & (dpd <= 180)).sum()),
        "181-360": int(((dpd > 180) & (dpd <= 360)).sum()),
        "361-720": int(((dpd > 360) & (dpd <= 720)).sum()),
        "720+": int((dpd > 720).sum()),
    }
