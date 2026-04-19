from __future__ import annotations

import json
import os
from pathlib import Path

import pandas as pd
from azure.identity import AzureCliCredential, DefaultAzureCredential, get_bearer_token_provider
from azure.core.exceptions import ClientAuthenticationError
from openai import AzureOpenAI
from openai import OpenAIError

from app.config import settings


AZ_CLI_DIR = Path("C:/Program Files/Microsoft SDKs/Azure/CLI2/wbin")


def _token_provider():
    scope = "https://cognitiveservices.azure.com/.default"

    if AZ_CLI_DIR.exists():
        current_path = os.environ.get("PATH", "")
        az_cli_dir = str(AZ_CLI_DIR)
        if az_cli_dir.lower() not in current_path.lower():
            os.environ["PATH"] = f"{az_cli_dir};{current_path}" if current_path else az_cli_dir

    # Prioriza o login do Azure CLI (az login) para ambientes locais de desenvolvimento.
    try:
        cli_credential = AzureCliCredential()
        cli_credential.get_token(scope)
        return get_bearer_token_provider(cli_credential, scope)
    except Exception:
        credential = DefaultAzureCredential(exclude_visual_studio_code_credential=True)
        return get_bearer_token_provider(credential, scope)


def answer_question(question: str, language: str, portfolio_df: pd.DataFrame, kpis: dict[str, float | int | dict]) -> tuple[str, list[str]]:
    if settings.azure_openai_endpoint:
        try:
            return _answer_with_azure_openai(question, language, portfolio_df, kpis)
        except ClientAuthenticationError:
            auth_hint = (
                "A integracao com Azure AI Foundry esta configurada, mas o login Entra ID nao esta ativo neste ambiente. "
                "Faça login e tente novamente: az login (Azure CLI) ou azd auth login (Azure Developer CLI). "
                "Enquanto isso, respondo com dados locais: "
                f"racio medio previsto {kpis.get('predicted_recovery_ratio', 0):.2%}, "
                f"exposure total {kpis.get('total_exposure', 0):,.2f}."
            )
            return auth_hint, ["azure_openai_auth_error", "kpi_engine", "local_fallback"]
        except OpenAIError as exc:
            provider_hint = (
                "A integracao com Azure AI Foundry esta configurada, mas o modelo nao respondeu neste momento [provider-v2]. "
                "Verifique permissões RBAC do utilizador no recurso Foundry e disponibilidade do deployment. "
                f"Detalhe tecnico: {type(exc).__name__}: {str(exc)}. "
                "Resposta local: "
                f"racio medio previsto {kpis.get('predicted_recovery_ratio', 0):.2%}, "
                f"exposure total {kpis.get('total_exposure', 0):,.2f}."
            )
            return provider_hint, ["azure_openai_error", "kpi_engine", "local_fallback"]

    fallback = (
        "Nao foi configurada a integracao Azure OpenAI. "
        "Posso responder com dados calculados localmente: "
        f"racio medio previsto {kpis.get('predicted_recovery_ratio', 0):.2%}, "
        f"exposure total {kpis.get('total_exposure', 0):,.2f}."
    )
    return fallback, ["kpi_engine", "local_fallback"]


def _answer_with_azure_openai(question: str, language: str, portfolio_df: pd.DataFrame, kpis: dict[str, float | int | dict]) -> tuple[str, list[str]]:
    sample = portfolio_df.head(20).to_dict(orient="records")

    system_prompt = (
        "You are an NPL portfolio analytics assistant. "
        "Answer only using the provided KPI and sample data context. "
        "If the user asks for scenarios, explain assumptions explicitly and provide a concise scenario table. "
        "Default response language must follow the input language tag."
    )

    user_prompt = {
        "language": language,
        "question": question,
        "kpis": kpis,
        "sample_rows": sample,
    }

    client = AzureOpenAI(
        api_version=settings.azure_openai_api_version,
        azure_endpoint=settings.azure_openai_endpoint,
        azure_ad_token_provider=_token_provider(),
    )

    response = client.chat.completions.create(
        model=settings.azure_openai_model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": json.dumps(user_prompt, ensure_ascii=True, default=str)},
        ],
        temperature=0.2,
    )

    answer = response.choices[0].message.content or "Sem resposta do modelo."
    return answer, ["azure_openai", "kpi_engine", "sample_rows"]


def generate_scenario_steering_readout(
    language: str,
    kpis: dict[str, float | int | dict],
    simulation: dict[str, float | int | str | None],
) -> str:
    """Generate a strategy-style steering readout for each simulation run."""
    if settings.azure_openai_endpoint:
        try:
            return _steering_with_azure_openai(language=language, kpis=kpis, simulation=simulation)
        except (ClientAuthenticationError, OpenAIError):
            return _local_steering_fallback(language=language, simulation=simulation)

    return _local_steering_fallback(language=language, simulation=simulation)


def _steering_with_azure_openai(
    language: str,
    kpis: dict[str, float | int | dict],
    simulation: dict[str, float | int | str | None],
) -> str:
    style_hint = (
        "Write in a concise, top-tier strategy consulting style similar to a McKinsey steering note. "
        "Do not use fluff. Use 3 sections with markdown headings: Diagnosis, Implications, Actions (30-90 days). "
        "Use KPI values from context and quantify statements where possible. Keep to 120-180 words."
    )
    system_prompt = (
        "You are a senior NPL portfolio advisor producing steering notes for asset managers. "
        "Ground every statement in the provided simulation and KPI data only. "
        "If results are mixed, explicitly state trade-offs and execution risk. "
        "Response language must follow the language tag. "
        f"{style_hint}"
    )

    user_prompt = {
        "language": language,
        "kpis": kpis,
        "simulation": simulation,
    }

    client = AzureOpenAI(
        api_version=settings.azure_openai_api_version,
        azure_endpoint=settings.azure_openai_endpoint,
        azure_ad_token_provider=_token_provider(),
    )

    response = client.chat.completions.create(
        model=settings.azure_openai_model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": json.dumps(user_prompt, ensure_ascii=True, default=str)},
        ],
        temperature=0.2,
    )

    return (response.choices[0].message.content or "").strip() or _local_steering_fallback(language=language, simulation=simulation)


def _local_steering_fallback(language: str, simulation: dict[str, float | int | str | None]) -> str:
    impact = float(simulation.get("impact") or 0.0)
    base = float(simulation.get("base_recovery_ratio") or 0.0)
    scenario = float(simulation.get("scenario_recovery_ratio") or 0.0)
    method = str(simulation.get("simulation_method") or "none")
    recovery_delta = float(simulation.get("estimated_recovery_scenario") or 0.0) - float(simulation.get("estimated_recovery_base") or 0.0)

    if language.lower().startswith("pt"):
        diagnosis = (
            f"### Diagnostico\n"
            f"No metodo **{method}**, o ratio de recuperacao moveu-se de **{base * 100:.2f}%** para **{scenario * 100:.2f}%** "
            f"({impact * 100:+.2f}pp)."
        )
        implications = (
            "### Implicacoes\n"
            f"O impacto economico estimado no valor recuperavel e de **{recovery_delta:,.0f} EUR**. "
            "O resultado deve ser lido como envelope de execucao: melhoria de cobranca sustenta upside, stress macro comprime recuperacao."
        )
        actions = (
            "### Acoes (30-90 dias)\n"
            "1. Reforcar capacidade de cobranca nos segmentos com maior concentracao.\n"
            "2. Revisitar targets de workout com gatilhos por deterioracao macro.\n"
            "3. Monitorizar semanalmente gap entre caso base e caso de stress para re-priorizacao de backlog."
        )
        return "\n\n".join([diagnosis, implications, actions])

    diagnosis = (
        f"### Diagnosis\n"
        f"Under **{method}**, recovery ratio moved from **{base * 100:.2f}%** to **{scenario * 100:.2f}%** "
        f"({impact * 100:+.2f}pp)."
    )
    implications = (
        "### Implications\n"
        f"Estimated economic impact on recoverable value is **EUR {recovery_delta:,.0f}**. "
        "Read this as an execution envelope: collection uplift supports upside, while macro stress compresses recovery."
    )
    actions = (
        "### Actions (30-90 days)\n"
        "1. Reinforce collection capacity on highest-concentration pockets.\n"
        "2. Recalibrate workout targets with macro-deterioration triggers.\n"
        "3. Track weekly base-vs-stress gap to re-prioritize backlog allocation."
    )
    return "\n\n".join([diagnosis, implications, actions])
