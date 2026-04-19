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
