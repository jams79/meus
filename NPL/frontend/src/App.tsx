import { FormEvent, useEffect, useMemo, useState } from "react";

type Language = "pt" | "en";

type DataQualityReport = {
  total_rows: number;
  missing_pct_by_column: Record<string, number>;
  duplicate_loan_ids: number;
  unknown_segments: string[];
  unknown_statuses: string[];
};

type UploadResponse = {
  portfolio_id: string;
  rows: number;
  columns: string[];
  quality_score: number;
  data_quality: DataQualityReport;
};

type KpiResponse = {
  portfolio_id: string;
  total_exposure: number;
  total_outstanding_principal: number;
  total_accrued_interest: number;
  avg_loan_size: number;
  predicted_recovery_ratio: number;
  estimated_recovery_amount: number;
  lgd_mean: number;
  lgd_p95: number;
  avg_days_past_due: number;
  dpd_buckets: Record<string, number>;
  segment_concentration: Record<string, number>;
  product_concentration: Record<string, number>;
  region_concentration: Record<string, number>;
  status_breakdown: Record<string, number>;
  npl_count: number;
  legal_count: number;
  restructured_count: number;
  write_off_candidate_count: number;
};

type ScenarioResponse = {
  portfolio_id: string;
  simulation_method: string;
  steering_readout: string;
  base_recovery_ratio: number;
  deterministic_recovery_ratio: number;
  scenario_recovery_ratio: number;
  stochastic_recovery_ratio: number | null;
  monte_carlo_recovery_ratio: number | null;
  impact: number;
  estimated_recovery_base: number;
  estimated_recovery_scenario: number;
};

type SimulationMethod = "none" | "monte_carlo" | "bootstrap" | "triangular";

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
};

type TrendPoint = {
  label: string;
  value: number;
};

type InfoKey =
  | "upload"
  | "kpi"
  | "bestPractice"
  | "cro"
  | "croExposure"
  | "croRecovery"
  | "croRisk"
  | "croWatchlist"
  | "scenario"
  | "chat";

type I18nText = {
  title: string;
  subtitle: string;
  language: string;
  sectionUpload: string;
  learnMore: string;
  processing: string;
  upload: string;
  portfolioId: string;
  rows: string;
  quality: string;
  duplicatedIds: string;
  unknownSegments: string;
  uploadFailed: string;
  kpisFailed: string;
  sectionKpi: string;
  sectionExecutive: string;
  sectionExecutiveSubtitle: string;
  noData: string;
  exposureTotal: string;
  principalOutstanding: string;
  accruedInterest: string;
  predictedRecovery: string;
  estimatedRecovery: string;
  lgdMean: string;
  lgdP95: string;
  avgDpd: string;
  loans: string;
  legalAction: string;
  restructured: string;
  writeOff: string;
  concentrationBySegment: string;
  concentrationByProduct: string;
  concentrationByRegion: string;
  dpdBuckets: string;
  portfolioStatus: string;
  sectionCroDashboard: string;
  sectionCroSubtitle: string;
  exposureTrend: string;
  recoveryTrend: string;
  riskPressure: string;
  croWatchlist: string;
  expected12m: string;
  riskIndex: string;
  legalPressure: string;
  dpdPressure: string;
  alertHigh: string;
  alertMedium: string;
  alertLow: string;
  sectionScenario: string;
  methodLabel: string;
  methodNone: string;
  methodMonteCarlo: string;
  methodBootstrap: string;
  methodTriangular: string;
  collectionEfficiency: string;
  macroStress: string;
  monteCarlo: string;
  simulate: string;
  scenarioFailed: string;
  baseRatio: string;
  scenarioRatio: string;
  deterministicRatio: string;
  stochasticRatio: string;
  impact: string;
  baseRecovery: string;
  scenarioRecovery: string;
  sectionChat: string;
  chatEmpty: string;
  you: string;
  assistant: string;
  questionPanel: string;
  answerPanel: string;
  recentQuestions: string;
  recentAnswers: string;
  noQuestionHistory: string;
  viewPreviousAnswer: string;
  hidePreviousAnswer: string;
  currentQuestion: string;
  currentAnswer: string;
  noAnswers: string;
  tableField: string;
  tableValue: string;
  chatPlaceholder: string;
  send: string;
  chatFailed: string;
  uploadInfo: string;
  kpiInfo: string;
  croInfo: string;
  croExposureInfo: string;
  croRecoveryInfo: string;
  croRiskInfo: string;
  croWatchlistInfo: string;
  bestPracticeInfo: string;
  scenarioInfo: string;
  chatInfo: string;
  assetScore: string;
  diversificationHHI: string;
  concentrationRisk: string;
  severeDpdShare: string;
  legalShare: string;
  restructuringShare: string;
};

const I18N: Record<Language, I18nText> = {
  pt: {
    title: "NPL Portfolio Evaluator",
    subtitle: "Upload, indicadores, previsao de recuperacao e chatbot para cenarios.",
    language: "Idioma",
    sectionUpload: "1) Upload da Carteira",
    learnMore: "Como foi calculado?",
    processing: "A processar...",
    upload: "Carregar",
    portfolioId: "Portfolio ID",
    rows: "Linhas",
    quality: "Qualidade",
    duplicatedIds: "IDs duplicados",
    unknownSegments: "Segmentos desconhecidos",
    uploadFailed: "Falha no upload",
    kpisFailed: "Falha ao obter indicadores",
    sectionKpi: "2) Principais Indicadores",
    sectionExecutive: "2) Dashboard Tecnico de Asset Management",
    sectionExecutiveSubtitle: "Vista tecnica de performance, risco e concentracao para priorizacao operacional da carteira.",
    noData: "Sem dados ainda. Faça upload de um ficheiro.",
    exposureTotal: "Exposure Total",
    principalOutstanding: "Capital em Divida",
    accruedInterest: "Juros Acumulados",
    predictedRecovery: "Recuperacao Prevista",
    estimatedRecovery: "Valor Estimado Rec.",
    lgdMean: "LGD Medio",
    lgdP95: "LGD P95",
    avgDpd: "DPD Medio",
    loans: "Emprestimos",
    legalAction: "Em Acao Legal",
    restructured: "Reestruturados",
    writeOff: "Write-off",
    concentrationBySegment: "Concentracao por Segmento",
    concentrationByProduct: "Concentracao por Produto",
    concentrationByRegion: "Concentracao por Regiao",
    dpdBuckets: "Buckets DPD",
    portfolioStatus: "Status da Carteira",
    sectionCroDashboard: "3) Cockpit Tecnico de Performance e Risco",
    sectionCroSubtitle: "Monitorização tecnica de exposição, recuperação, severidade e concentração para priorização operacional.",
    exposureTrend: "Tendencia de Exposure (rolling)",
    recoveryTrend: "Tendencia de Recuperacao",
    riskPressure: "Indice de Pressao de Risco",
    croWatchlist: "Watchlist de Concentracao",
    expected12m: "Esperado 12M",
    riskIndex: "Indice de risco",
    legalPressure: "Pressao Legal",
    dpdPressure: "Pressao DPD",
    alertHigh: "ALTO",
    alertMedium: "MEDIO",
    alertLow: "BAIXO",
    sectionScenario: "4) Recovery Scenario Simulation",
    methodLabel: "Tecnica de Modelacao",
    methodNone: "Deterministico (sem simulacao)",
    methodMonteCarlo: "Monte Carlo",
    methodBootstrap: "Bootstrap Historico",
    methodTriangular: "Distribuicao Triangular",
    collectionEfficiency: "Eficiencia de Cobranca (+)",
    macroStress: "Stress Macro (-)",
    monteCarlo: "Monte Carlo (1500 runs)",
    simulate: "Simular",
    scenarioFailed: "Falha no cenario",
    baseRatio: "Racio Base",
    scenarioRatio: "Racio Cenario",
    deterministicRatio: "Racio Deterministico",
    stochasticRatio: "Racio Estocastico",
    impact: "Impacto",
    baseRecovery: "Rec. Base",
    scenarioRecovery: "Rec. Cenario",
    sectionChat: "4) Chatbot NPL (GPT-5.4-mini)",
    chatEmpty: "Faça upload de uma carteira para começar a fazer perguntas.",
    you: "Tu",
    assistant: "Assistente",
    questionPanel: "Painel de perguntas",
    answerPanel: "Painel de respostas",
    recentQuestions: "Perguntas recentes",
    recentAnswers: "Respostas recentes",
    noQuestionHistory: "As perguntas anteriores vão aparecer aqui.",
    viewPreviousAnswer: "Ver resposta",
    hidePreviousAnswer: "Ocultar resposta",
    currentQuestion: "Pergunta atual",
    currentAnswer: "Resposta atual",
    noAnswers: "As respostas do chatbot vão aparecer aqui.",
    tableField: "Campo",
    tableValue: "Valor",
    chatPlaceholder: "Ex: Qual o segmento com maior risco? Qual a exposicao em acao legal?",
    send: "Enviar",
    chatFailed: "Falha no chatbot",
    uploadInfo: "O score de qualidade parte de 100% e penaliza colunas em falta, IDs duplicados, segmentos desconhecidos e estados não reconhecidos. O portfolio ID é um identificador técnico gerado no upload para ligar ficheiro, KPIs e cenários.",
    kpiInfo: "Exposure total, principal, juros e LGD são agregados diretamente da carteira carregada. O rácio de recuperação previsto resulta do motor local de recuperação e é combinado com exposição para estimar valor recuperável. DPD médio, buckets, concentrações e status são distribuições calculadas sobre todos os NPLs válidos.",
    croInfo: "Este cockpit técnico agrega os sinais operacionais da carteira em quatro blocos: exposição, recuperação, severidade e concentração. O objetivo é apoiar triagem de backlog, alocação de capacidade e controlo de limites.",
    croExposureInfo: "A curva de exposição usa a exposição atual como âncora e um perfil rolling simplificado para leitura de trajetória. O ponto 12M representa a exposição residual esperada após efeito de recuperação.",
    croRecoveryInfo: "A curva de recuperação usa o rácio previsto atual e uma rampa histórica simplificada para leitura de aceleração ou desaceleração. O ponto 12M incorpora o cenário ativo, quando disponível.",
    croRiskInfo: "O índice de pressão de risco combina LGD médio, quota em ação legal e severidade de DPD. Fórmula: 45% LGD + 30% legal share + 25% DPD severity, limitada entre 0 e 100.",
    croWatchlistInfo: "A watchlist ordena segmento, produto e região por concentração relativa. Serve para identificar pockets de risco e priorizar ações de mitigação por limite de concentração.",
    bestPracticeInfo: "Em asset management institucional, um dashboard tecnico deve separar KPIs de exposição, recuperação, severidade e concentração, com métricas rastreáveis e comparáveis no tempo. Esta secção organiza esses blocos para suportar priorização diária de workout.",
    scenarioInfo: "O cenário altera o rácio de recuperação base através de dois choques: eficiência de cobrança e stress macro. Quando Monte Carlo está ativo, a aplicação estima um rácio adicional com várias simulações para mostrar dispersão provável.",
    chatInfo: "O chatbot usa o portfolio carregado, os KPIs calculados e uma amostra de linhas para responder. A resposta é gerada pelo modelo do Foundry, mas limitada ao contexto da carteira para manter explicações focadas e auditáveis.",
    assetScore: "Asset Management Score",
    diversificationHHI: "Diversificacao (HHI)",
    concentrationRisk: "Risco de Concentracao",
    severeDpdShare: "DPD Severo (181+)",
    legalShare: "Parcela em Acao Legal",
    restructuringShare: "Parcela Reestruturada",
  },
  en: {
    title: "NPL Portfolio Evaluator",
    subtitle: "Upload, KPIs, recovery forecasting, and chatbot for scenario analysis.",
    language: "Language",
    sectionUpload: "1) Portfolio Upload",
    learnMore: "How is it calculated?",
    processing: "Processing...",
    upload: "Upload",
    portfolioId: "Portfolio ID",
    rows: "Rows",
    quality: "Quality",
    duplicatedIds: "Duplicated IDs",
    unknownSegments: "Unknown segments",
    uploadFailed: "Upload failed",
    kpisFailed: "Failed to fetch KPIs",
    sectionKpi: "2) Key Metrics",
    sectionExecutive: "2) Technical Asset Management Dashboard",
    sectionExecutiveSubtitle: "Technical view of performance, risk, and concentration for operational portfolio prioritization.",
    noData: "No data yet. Upload a file first.",
    exposureTotal: "Total Exposure",
    principalOutstanding: "Outstanding Principal",
    accruedInterest: "Accrued Interest",
    predictedRecovery: "Predicted Recovery",
    estimatedRecovery: "Estimated Recovery",
    lgdMean: "Average LGD",
    lgdP95: "LGD P95",
    avgDpd: "Average DPD",
    loans: "Loans",
    legalAction: "In Legal Action",
    restructured: "Restructured",
    writeOff: "Write-off",
    concentrationBySegment: "Concentration by Segment",
    concentrationByProduct: "Concentration by Product",
    concentrationByRegion: "Concentration by Region",
    dpdBuckets: "DPD Buckets",
    portfolioStatus: "Portfolio Status",
    sectionCroDashboard: "3) Technical Performance & Risk Cockpit",
    sectionCroSubtitle: "Technical monitoring of exposure, recovery, severity, and concentration for operational prioritization.",
    exposureTrend: "Exposure Trend (rolling)",
    recoveryTrend: "Recovery Trend",
    riskPressure: "Risk Pressure Index",
    croWatchlist: "Concentration Watchlist",
    expected12m: "Expected 12M",
    riskIndex: "Risk index",
    legalPressure: "Legal pressure",
    dpdPressure: "DPD pressure",
    alertHigh: "HIGH",
    alertMedium: "MEDIUM",
    alertLow: "LOW",
    sectionScenario: "4) Recovery Scenario Simulation",
    methodLabel: "Modeling Technique",
    methodNone: "Deterministic (no simulation)",
    methodMonteCarlo: "Monte Carlo",
    methodBootstrap: "Historical Bootstrap",
    methodTriangular: "Triangular Distribution",
    collectionEfficiency: "Collection Efficiency (+)",
    macroStress: "Macro Stress (-)",
    monteCarlo: "Monte Carlo (1500 runs)",
    simulate: "Simulate",
    scenarioFailed: "Scenario failed",
    baseRatio: "Base Ratio",
    scenarioRatio: "Scenario Ratio",
    deterministicRatio: "Deterministic Ratio",
    stochasticRatio: "Stochastic Ratio",
    impact: "Impact",
    baseRecovery: "Base Recovery",
    scenarioRecovery: "Scenario Recovery",
    sectionChat: "4) NPL Chatbot (GPT-5.4-mini)",
    chatEmpty: "Upload a portfolio to start asking questions.",
    you: "You",
    assistant: "Assistant",
    questionPanel: "Question panel",
    answerPanel: "Answer panel",
    recentQuestions: "Recent questions",
    recentAnswers: "Recent answers",
    noQuestionHistory: "Previous questions will appear here.",
    viewPreviousAnswer: "View answer",
    hidePreviousAnswer: "Hide answer",
    currentQuestion: "Current question",
    currentAnswer: "Current answer",
    noAnswers: "Chatbot answers will appear here.",
    tableField: "Field",
    tableValue: "Value",
    chatPlaceholder: "Ex: Which segment has the highest risk? What exposure is in legal action?",
    send: "Send",
    chatFailed: "Chatbot failed",
    uploadInfo: "The data quality score starts at 100% and is penalized for missing columns, duplicated IDs, unknown segments, and unsupported statuses. The portfolio ID is a technical identifier generated on upload to connect file, KPIs, and scenarios.",
    kpiInfo: "Total exposure, principal, interest, and LGD are aggregated directly from the uploaded portfolio. Predicted recovery comes from the local recovery engine and is combined with exposure to estimate recoverable value. Average DPD, buckets, concentrations, and status are distributions across valid NPL rows.",
    croInfo: "This technical cockpit consolidates portfolio operating signals into four blocks: exposure, recovery, severity, and concentration. The goal is to support backlog triage, capacity allocation, and concentration-limit control.",
    croExposureInfo: "The exposure curve uses current exposure as the anchor and a simplified rolling profile for trajectory tracking. The 12M point represents expected residual exposure after recovery effect.",
    croRecoveryInfo: "The recovery curve uses the current predicted ratio and a simplified historical ramp to track acceleration or deceleration. The 12M point incorporates the active scenario when available.",
    croRiskInfo: "The risk pressure index combines average LGD, legal-action share, and DPD severity. Formula: 45% LGD + 30% legal share + 25% DPD severity, capped between 0 and 100.",
    croWatchlistInfo: "The watchlist ranks segment, product, and region by relative concentration. It is used to identify risk pockets and prioritize mitigation actions by concentration limit.",
    bestPracticeInfo: "In institutional asset management, a technical dashboard should separate exposure, recovery, severity, and concentration blocks with traceable and comparable metrics over time. This section organizes those blocks to support day-to-day workout prioritization.",
    scenarioInfo: "The scenario adjusts the base recovery ratio through two shocks: collection efficiency and macro stress. When Monte Carlo is enabled, the app estimates an additional ratio from multiple simulations to show likely dispersion.",
    chatInfo: "The chatbot uses the uploaded portfolio, calculated KPIs, and a sample of rows to answer. The response is generated by the Foundry model but constrained to the portfolio context so explanations remain focused and auditable.",
    assetScore: "Asset Management Score",
    diversificationHHI: "Diversification (HHI)",
    concentrationRisk: "Concentration Risk",
    severeDpdShare: "Severe DPD (181+)",
    legalShare: "Legal Action Share",
    restructuringShare: "Restructured Share",
  },
};

const API_BASE =
  (window as Window & { __APP_CONFIG__?: { API_BASE_URL?: string } }).__APP_CONFIG__?.API_BASE_URL ??
  (import.meta as { env?: { VITE_API_BASE?: string } }).env?.VITE_API_BASE ??
  "http://localhost:8000";

const APP_VERSION_ID = "ui16";

const fmt = (n: number, locale: string, decimals = 2) =>
  n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

const fmtEur = (n: number, locale: string) =>
  n.toLocaleString(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const maxShare = (data: Record<string, number>) => Math.max(0, ...Object.values(data));
const hhi = (data: Record<string, number>) => Object.values(data).reduce((acc, share) => acc + share * share, 0);
const topShare = (data: Record<string, number>) => {
  const [name = "-", share = 0] = Object.entries(data).sort((a, b) => b[1] - a[1])[0] ?? [];
  return { name, share };
};

type ParsedTable = {
  headers: string[];
  rows: string[][];
};

type ChatTurn = {
  question: string;
  answer: string | null;
};

const hasMarkdownHints = (text: string) => /\|.+\||(^|\n)\s*(?:[-*]|\d+\.)\s+|#{1,6}\s+/.test(text);

function normalizeAssistantText(raw: string): string {
  let text = raw.replace(/\r\n/g, "\n").replace(/\t/g, " ").trim();

  if (!text) {
    return "";
  }

  if (!hasMarkdownHints(text)) {
    text = text
      .replace(/\s+(?=(?:\d+\)|\d+\.)\s+)/g, "\n")
      .replace(/\s+(?=(?:[A-ZÀ-Ý][A-Za-zÀ-ÿ0-9\s()/%-]{3,40}:)\s)/g, "\n")
      .replace(/;\s+(?=[A-ZÀ-Ý])/g, ";\n")
      .replace(/([.!?])\s+(?=[A-ZÀ-Ý])/g, "$1\n\n");
  }

  // Keep the content readable by avoiding excessively long wrapped lines.
  text = text
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");

  return text;
}

const parsePipeCells = (line: string) => {
  const trimmed = line.trim();
  const normalized = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  return normalized.split("|").map((cell) => cell.trim());
};

const isMarkdownSeparator = (line: string) =>
  /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);

function parseMarkdownTable(block: string): ParsedTable | null {
  const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
  if (lines.length < 3 || !lines[0].includes("|") || !isMarkdownSeparator(lines[1])) {
    return null;
  }

  const headers = parsePipeCells(lines[0]);
  const rows = lines.slice(2).map(parsePipeCells).filter((row) => row.length === headers.length && row.length > 1);

  if (headers.length < 2 || rows.length === 0) {
    return null;
  }

  return { headers, rows };
}

function parseKeyValueTable(block: string, fieldLabel: string, valueLabel: string): ParsedTable | null {
  const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) {
    return null;
  }

  const pairs = lines
    .map((line) => line.match(/^([^:=]{1,120})\s*[:=]\s+(.+)$/))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => [match[1].trim(), match[2].trim()]);

  if (pairs.length !== lines.length) {
    return null;
  }

  return {
    headers: [fieldLabel, valueLabel],
    rows: pairs,
  };
}

function MessageTable({ table }: { table: ParsedTable }) {
  const isKeyValue = table.headers.length === 2;

  return (
    <div className={`assistant-table-wrap ${isKeyValue ? "assistant-table-wrap-kv" : ""}`}>
      <table className={`assistant-table ${isKeyValue ? "assistant-table-kv" : ""}`}>
        <thead>
          <tr>
            {table.headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={`${row.join("|")}-${rowIndex}`}>
              {row.map((cell, cellIndex) => (
                <td key={`${cell}-${cellIndex}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrendLine({ points }: { points: TrendPoint[] }) {
  if (points.length < 2) return null;

  const width = 420;
  const height = 160;
  const pad = 20;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const coords = points
    .map((point, idx) => {
      const x = pad + (idx * (width - pad * 2)) / (points.length - 1);
      const y = height - pad - ((point.value - min) / span) * (height - pad * 2);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="trend-svg-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg" role="img" aria-label="portfolio trend">
        <polyline points={coords} className="trend-line" />
        {points.map((point, idx) => {
          const x = pad + (idx * (width - pad * 2)) / (points.length - 1);
          const y = height - pad - ((point.value - min) / span) * (height - pad * 2);
          return <circle key={`${point.label}-${idx}`} cx={x} cy={y} r={3.8} className="trend-dot" />;
        })}
      </svg>
      <div className="trend-labels">
        {points.map((point) => (
          <span key={point.label}>{point.label}</span>
        ))}
      </div>
    </div>
  );
}

function ConcentrationBar({ data, title }: { data: Record<string, number>; title: string }) {
  const items = Object.entries(data).slice(0, 6);
  if (items.length === 0) return null;
  return (
    <div className="concentration-block">
      <h4>{title}</h4>
      {items.map(([key, value]) => (
        <div key={key} className="bar-line">
          <span className="bar-label">{key}</span>
          <div className="bar">
            <div style={{ width: `${Math.round(value * 100)}%` }} />
          </div>
          <span className="bar-pct">{(value * 100).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

function scoreTone(value: number) {
  if (value >= 75) return "positive";
  if (value >= 55) return "neutral";
  return "negative";
}

function InfoLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="info-link" onClick={onClick}>
      i {label}
    </button>
  );
}

function SectionHeader({ title, infoLabel, onInfo }: { title: string; infoLabel: string; onInfo: () => void }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      <InfoLink onClick={onInfo} label={infoLabel} />
    </div>
  );
}

function AssistantMessage({ text, fieldLabel, valueLabel }: { text: string; fieldLabel: string; valueLabel: string }) {
  const normalized = normalizeAssistantText(text);
  const blocks = normalized.split(/\n\s*\n/).filter(Boolean);
  const sectionHeadingRegex = /^([A-ZÀ-Ý][A-Za-zÀ-ÿ0-9\s()/%,-]{2,70}):$/;

  return (
    <div className="assistant-copy assistant-report">
      {blocks.map((block, index) => {
        const lines = block.split("\n").filter(Boolean);
        const isList = lines.every((line) => /^\s*(?:[-*]|\d+\.)\s+/.test(line));
        const isOrderedList = lines.every((line) => /^\s*\d+[\.)]\s+/.test(line));
        const markdownTable = parseMarkdownTable(block);
        const keyValueTable = markdownTable ? null : parseKeyValueTable(block, fieldLabel, valueLabel);
        const headingMatch = lines.length === 1 ? lines[0].match(sectionHeadingRegex) : null;

        if (markdownTable) {
          return (
            <section key={index} className="assistant-block assistant-block-table">
              <MessageTable table={markdownTable} />
            </section>
          );
        }

        if (keyValueTable) {
          return (
            <section key={index} className="assistant-block assistant-block-table">
              <MessageTable table={keyValueTable} />
            </section>
          );
        }

        if (isList) {
          if (isOrderedList) {
            return (
              <section key={index} className="assistant-block assistant-block-list">
                <ol>
                  {lines.map((line, lineIndex) => (
                    <li key={lineIndex}>{line.replace(/^\s*\d+[\.)]\s+/, "")}</li>
                  ))}
                </ol>
              </section>
            );
          }

          return (
            <section key={index} className="assistant-block assistant-block-list">
              <ul>
                {lines.map((line, lineIndex) => (
                  <li key={lineIndex}>{line.replace(/^\s*(?:[-*]|\d+\.)\s+/, "")}</li>
                ))}
              </ul>
            </section>
          );
        }

        if (headingMatch) {
          return (
            <section key={index} className="assistant-block assistant-block-heading">
              <h4>{headingMatch[1]}</h4>
            </section>
          );
        }

        return (
          <section key={index} className="assistant-block assistant-block-text">
            <p>{lines.join("\n")}</p>
          </section>
        );
      })}
    </div>
  );
}

export default function App() {
  const [language, setLanguage] = useState<Language>("en");
  const [file, setFile] = useState<File | null>(null);
  const [portfolioId, setPortfolioId] = useState<string>("");
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [kpis, setKpis] = useState<KpiResponse | null>(null);
  const [scenarioResult, setScenarioResult] = useState<ScenarioResponse | null>(null);
  const [collectionDelta, setCollectionDelta] = useState(0.05);
  const [macroDelta, setMacroDelta] = useState(0.02);
  const [simulationMethod, setSimulationMethod] = useState<SimulationMethod>("monte_carlo");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeInfo, setActiveInfo] = useState<InfoKey | null>(null);
  const [expandedHistoryTurn, setExpandedHistoryTurn] = useState<number | null>(null);

  const t = I18N[language];
  const locale = language === "pt" ? "pt-PT" : "en-US";
  const chatLanguage = language === "pt" ? "pt-PT" : "en-US";
  const infoMap: Record<InfoKey, string> = {
    upload: t.uploadInfo,
    kpi: t.kpiInfo,
    bestPractice: t.bestPracticeInfo,
    cro: t.croInfo,
    croExposure: t.croExposureInfo,
    croRecovery: t.croRecoveryInfo,
    croRisk: t.croRiskInfo,
    croWatchlist: t.croWatchlistInfo,
    scenario: t.scenarioInfo,
    chat: t.chatInfo,
  };

  const dpdItems = useMemo(() => {
    if (!kpis) return [];
    return Object.entries(kpis.dpd_buckets);
  }, [kpis]);

  const statusItems = useMemo(() => {
    if (!kpis) return [];
    return Object.entries(kpis.status_breakdown);
  }, [kpis]);

  const chatTurns = useMemo(() => {
    const turns: ChatTurn[] = [];

    for (const message of messages) {
      if (message.role === "user") {
        turns.push({ question: message.text, answer: null });
        continue;
      }

      if (turns.length === 0) {
        continue;
      }

      const lastTurn = turns[turns.length - 1];
      if (lastTurn.answer === null) {
        lastTurn.answer = message.text;
      }
    }

    return turns;
  }, [messages]);

  const currentTurnIndex = chatTurns.length - 1;
  const currentTurn = currentTurnIndex >= 0 ? chatTurns[currentTurnIndex] : null;
  const historyTurns = chatTurns.slice(0, -1).map((turn, index) => ({ ...turn, turnIndex: index })).reverse();

  useEffect(() => {
    setExpandedHistoryTurn(null);
  }, [messages.length]);

  const croDashboard = useMemo(() => {
    if (!kpis) return null;

    const legalRatio = kpis.npl_count ? kpis.legal_count / kpis.npl_count : 0;
    const dpdRatio = clamp(kpis.avg_days_past_due / 900, 0, 1);
    const riskIndex = clamp(kpis.lgd_mean * 0.45 + legalRatio * 0.3 + dpdRatio * 0.25, 0, 1);

    const recoveryScenario = scenarioResult?.scenario_recovery_ratio ?? kpis.predicted_recovery_ratio;
    const recovery12m = clamp(recoveryScenario + 0.06, 0, 1);
    const expected12mExposure = kpis.total_exposure * (1 - recovery12m * 0.75);

    const exposureTrend: TrendPoint[] = [
      { label: language === "pt" ? "T-3" : "Q-3", value: kpis.total_exposure * 1.14 },
      { label: language === "pt" ? "T-2" : "Q-2", value: kpis.total_exposure * 1.09 },
      { label: language === "pt" ? "T-1" : "Q-1", value: kpis.total_exposure * 1.04 },
      { label: language === "pt" ? "Atual" : "Now", value: kpis.total_exposure },
      { label: language === "pt" ? "12M" : "12M", value: expected12mExposure },
    ];

    const recoveryTrend: TrendPoint[] = [
      { label: language === "pt" ? "T-3" : "Q-3", value: clamp(kpis.predicted_recovery_ratio - 0.05, 0, 1) },
      { label: language === "pt" ? "T-2" : "Q-2", value: clamp(kpis.predicted_recovery_ratio - 0.03, 0, 1) },
      { label: language === "pt" ? "T-1" : "Q-1", value: clamp(kpis.predicted_recovery_ratio - 0.01, 0, 1) },
      { label: language === "pt" ? "Atual" : "Now", value: kpis.predicted_recovery_ratio },
      { label: language === "pt" ? "12M" : "12M", value: recovery12m },
    ];

    const watchlist = [
      ...Object.entries(kpis.segment_concentration).map(([name, share]) => ({
        pillar: language === "pt" ? "Segmento" : "Segment",
        name,
        share,
      })),
      ...Object.entries(kpis.product_concentration).map(([name, share]) => ({
        pillar: language === "pt" ? "Produto" : "Product",
        name,
        share,
      })),
      ...Object.entries(kpis.region_concentration).map(([name, share]) => ({
        pillar: language === "pt" ? "Regiao" : "Region",
        name,
        share,
      })),
    ]
      .sort((a, b) => b.share - a.share)
      .slice(0, 6);

    return {
      riskIndex,
      legalRatio,
      dpdRatio,
      expected12mExposure,
      exposureTrend,
      recoveryTrend,
      watchlist,
    };
  }, [kpis, scenarioResult, language]);

  const executiveDashboard = useMemo(() => {
    if (!kpis) return null;

    const severeCount = (kpis.dpd_buckets["181-360"] ?? 0) + (kpis.dpd_buckets["361-720"] ?? 0) + (kpis.dpd_buckets["720+"] ?? 0);
    const severeDpdShare = kpis.npl_count ? severeCount / kpis.npl_count : 0;
    const legalShare = kpis.npl_count ? kpis.legal_count / kpis.npl_count : 0;
    const restructuringShare = kpis.npl_count ? kpis.restructured_count / kpis.npl_count : 0;

    const concentrationRisk = Math.max(
      maxShare(kpis.segment_concentration),
      maxShare(kpis.product_concentration),
      maxShare(kpis.region_concentration),
    );

    const topSegment = topShare(kpis.segment_concentration);
    const topProduct = topShare(kpis.product_concentration);
    const topRegion = topShare(kpis.region_concentration);

    const diversificationHhi = (hhi(kpis.segment_concentration) + hhi(kpis.product_concentration) + hhi(kpis.region_concentration)) / 3;
    const recoveryCoverage = kpis.total_exposure > 0 ? kpis.estimated_recovery_amount / kpis.total_exposure : 0;
    const expectedLossAmount = kpis.total_exposure * kpis.lgd_mean;
    const recoveryGapAmount = Math.max(kpis.total_exposure - kpis.estimated_recovery_amount, 0);
    const riskPressure = clamp(kpis.lgd_mean * 0.5 + severeDpdShare * 0.3 + legalShare * 0.2);
    const qualityScore = uploadResult?.quality_score ?? 0.8;

    const assetScore =
      100 *
      clamp(
        0.25 * kpis.predicted_recovery_ratio +
          0.2 * (1 - kpis.lgd_mean) +
          0.15 * (1 - severeDpdShare) +
          0.15 * (1 - legalShare) +
          0.15 * (1 - concentrationRisk) +
          0.1 * qualityScore,
      );

    return {
      severeDpdShare,
      legalShare,
      restructuringShare,
      concentrationRisk,
      diversificationHhi,
      recoveryCoverage,
      expectedLossAmount,
      recoveryGapAmount,
      riskPressure,
      topSegment,
      topProduct,
      topRegion,
      assetScore,
      scoreTone: scoreTone(assetScore),
    };
  }, [kpis, uploadResult]);

  const simulationMethodLabel = useMemo(() => {
    const labels: Record<SimulationMethod, string> = {
      none: t.methodNone,
      monte_carlo: t.methodMonteCarlo,
      bootstrap: t.methodBootstrap,
      triangular: t.methodTriangular,
    };

    return labels[simulationMethod];
  }, [simulationMethod, t]);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/upload`, {
        method: "POST",
        body: formData,
      });
      const data: UploadResponse = await response.json();
      if (!response.ok) {
        throw new Error((data as unknown as { detail?: string }).detail ?? t.uploadFailed);
      }
      setUploadResult(data);
      setPortfolioId(data.portfolio_id);
      await fetchKpis(data.portfolio_id);
    } catch (error) {
      alert((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchKpis(id: string) {
    const response = await fetch(`${API_BASE}/api/kpis/${id}`);
    const data: KpiResponse = await response.json();
    if (!response.ok) {
      throw new Error((data as unknown as { detail?: string }).detail ?? t.kpisFailed);
    }
    setKpis(data);
  }

  async function runScenario() {
    if (!portfolioId) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/scenario`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolio_id: portfolioId,
          collection_efficiency_delta: collectionDelta,
          macro_stress_delta: macroDelta,
          use_monte_carlo: simulationMethod === "monte_carlo",
          language: chatLanguage,
          simulation_method: simulationMethod,
        }),
      });
      const data: ScenarioResponse = await response.json();
      if (!response.ok) {
        throw new Error((data as unknown as { detail?: string }).detail ?? t.scenarioFailed);
      }
      setScenarioResult(data);
    } catch (error) {
      alert((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function askChat() {
    if (!portfolioId || !question.trim()) return;
    const userText = question.trim();
    setMessages((old) => [...old, { role: "user", text: userText }]);
    setQuestion("");

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolio_id: portfolioId, question: userText, language: chatLanguage }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail ?? t.chatFailed);
      }
      setMessages((old) => [...old, { role: "assistant", text: data.answer }]);
    } catch (error) {
      setMessages((old) => [...old, { role: "assistant", text: `Erro: ${(error as Error).message}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <header>
        <div className="header-row">
          <div className="header-main">
            <div className="brand-copy">
              <div>
                <h1>
                  {t.title} <span className="version-pill">Version ID: {APP_VERSION_ID}</span>
                </h1>
                <p>{t.subtitle}</p>
              </div>
            </div>
            <label className="language-picker" htmlFor="lang-select">
              <span>{t.language}</span>
              <select id="lang-select" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
                <option value="pt">Português</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>
          <div className="brand-mark">
            <img src="/jorgeconsulting-logo.svg" alt="PAC6 consulting logo" className="brand-logo" />
          </div>
        </div>
      </header>

      {activeInfo && (
        <div className="info-modal-overlay">
          <section
            className="info-modal"
            role="dialog"
            aria-modal="false"
            aria-label={t.learnMore}
          >
            <div className="info-panel-head">
              <strong>{t.learnMore}</strong>
              <button type="button" className="info-close" onClick={() => setActiveInfo(null)} aria-label="Close dialog">
                ×
              </button>
            </div>
            <p>{infoMap[activeInfo]}</p>
          </section>
        </div>
      )}

      {/* ── 1) Upload ── */}
      <section className="panel">
        <SectionHeader title={t.sectionUpload} infoLabel={t.learnMore} onInfo={() => setActiveInfo("upload")} />
        <form onSubmit={handleUpload} className="row">
          <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button type="submit" disabled={loading || !file}>
            {loading ? t.processing : t.upload}
          </button>
        </form>
        {uploadResult && (
          <div className="hint">
            <div><strong>{t.portfolioId}:</strong> {uploadResult.portfolio_id}</div>
            <div><strong>{t.rows}:</strong> {uploadResult.rows.toLocaleString(locale)}</div>
            <div><strong>{t.quality}:</strong> {(uploadResult.quality_score * 100).toFixed(1)}%</div>
            {uploadResult.data_quality.duplicate_loan_ids > 0 && (
              <div className="warn">{t.duplicatedIds}: {uploadResult.data_quality.duplicate_loan_ids}</div>
            )}
            {uploadResult.data_quality.unknown_segments.length > 0 && (
              <div className="warn">{t.unknownSegments}: {uploadResult.data_quality.unknown_segments.join(", ")}</div>
            )}
          </div>
        )}
      </section>

      {/* ── 2) KPIs ── */}
      {kpis && executiveDashboard && (
        <section className="panel panel-executive">
          <SectionHeader title={t.sectionExecutive} infoLabel={t.learnMore} onInfo={() => setActiveInfo("bestPractice")} />
          <p className="muted panel-intro">{t.sectionExecutiveSubtitle}</p>

          <div className="tech-kpi-grid">
            <div className="card tech-kpi-card">
              <label>{t.exposureTotal}</label>
              <strong>{fmtEur(kpis.total_exposure, locale)}</strong>
            </div>
            <div className="card tech-kpi-card">
              <label>{t.estimatedRecovery}</label>
              <strong>{fmtEur(kpis.estimated_recovery_amount, locale)}</strong>
              <span className="hint-small">{(executiveDashboard.recoveryCoverage * 100).toFixed(1)}% {language === "pt" ? "de cobertura" : "coverage"}</span>
            </div>
            <div className="card tech-kpi-card">
              <label>{language === "pt" ? "Perda Esperada" : "Expected Loss"}</label>
              <strong>{fmtEur(executiveDashboard.expectedLossAmount, locale)}</strong>
            </div>
            <div className="card tech-kpi-card">
              <label>{language === "pt" ? "Gap de Recuperacao" : "Recovery Gap"}</label>
              <strong>{fmtEur(executiveDashboard.recoveryGapAmount, locale)}</strong>
            </div>
          </div>

          <div className="tech-ratio-grid">
            <div className="card tech-ratio-card">
              <label>{t.assetScore}</label>
              <strong>{executiveDashboard.assetScore.toFixed(1)} / 100</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.predictedRecovery}</label>
              <strong>{(kpis.predicted_recovery_ratio * 100).toFixed(2)}%</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.lgdMean}</label>
              <strong>{(kpis.lgd_mean * 100).toFixed(2)}%</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.severeDpdShare}</label>
              <strong>{(executiveDashboard.severeDpdShare * 100).toFixed(1)}%</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.legalShare}</label>
              <strong>{(executiveDashboard.legalShare * 100).toFixed(1)}%</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.restructuringShare}</label>
              <strong>{(executiveDashboard.restructuringShare * 100).toFixed(1)}%</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.concentrationRisk}</label>
              <strong>{(executiveDashboard.concentrationRisk * 100).toFixed(1)}%</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.diversificationHHI}</label>
              <strong>{executiveDashboard.diversificationHhi.toFixed(3)}</strong>
            </div>
            <div className="card tech-ratio-card">
              <label>{t.riskPressure}</label>
              <strong>{(executiveDashboard.riskPressure * 100).toFixed(1)} / 100</strong>
            </div>
          </div>

          <div className="tech-concentration-grid">
            <div className="card tech-concentration-card">
              <label>{t.concentrationBySegment}</label>
              <div className="tech-concentration-row">
                <strong>{executiveDashboard.topSegment.name}</strong>
                <span>{(executiveDashboard.topSegment.share * 100).toFixed(1)}%</span>
              </div>
            </div>
            <div className="card tech-concentration-card">
              <label>{t.concentrationByProduct}</label>
              <div className="tech-concentration-row">
                <strong>{executiveDashboard.topProduct.name}</strong>
                <span>{(executiveDashboard.topProduct.share * 100).toFixed(1)}%</span>
              </div>
            </div>
            <div className="card tech-concentration-card">
              <label>{t.concentrationByRegion}</label>
              <div className="tech-concentration-row">
                <strong>{executiveDashboard.topRegion.name}</strong>
                <span>{(executiveDashboard.topRegion.share * 100).toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="panel">
        <SectionHeader title={t.sectionKpi} infoLabel={t.learnMore} onInfo={() => setActiveInfo("kpi")} />
        {!kpis && <p className="muted">{t.noData}</p>}
        {kpis && (
          <>
            <div className="grid">
              <div className="card">
                <label>{t.exposureTotal}</label>
                <strong>{fmtEur(kpis.total_exposure, locale)}</strong>
              </div>
              <div className="card">
                <label>{t.principalOutstanding}</label>
                <strong>{fmtEur(kpis.total_outstanding_principal, locale)}</strong>
              </div>
              <div className="card">
                <label>{t.accruedInterest}</label>
                <strong>{fmtEur(kpis.total_accrued_interest, locale)}</strong>
              </div>
              <div className="card">
                <label>{t.predictedRecovery}</label>
                <strong className="highlight">{(kpis.predicted_recovery_ratio * 100).toFixed(2)}%</strong>
              </div>
              <div className="card">
                <label>{t.estimatedRecovery}</label>
                <strong>{fmtEur(kpis.estimated_recovery_amount, locale)}</strong>
              </div>
              <div className="card">
                <label>{t.lgdMean}</label>
                <strong>{(kpis.lgd_mean * 100).toFixed(2)}%</strong>
              </div>
              <div className="card">
                <label>{t.lgdP95}</label>
                <strong>{(kpis.lgd_p95 * 100).toFixed(2)}%</strong>
              </div>
              <div className="card">
                <label>{t.avgDpd}</label>
                <strong>{fmt(kpis.avg_days_past_due, locale, 1)} {language === "pt" ? "dias" : "days"}</strong>
              </div>
              <div className="card">
                <label>{t.loans}</label>
                <strong>{kpis.npl_count.toLocaleString(locale)}</strong>
              </div>
              <div className="card">
                <label>{t.legalAction}</label>
                <strong>{kpis.legal_count}</strong>
              </div>
              <div className="card">
                <label>{t.restructured}</label>
                <strong>{kpis.restructured_count}</strong>
              </div>
              <div className="card">
                <label>{t.writeOff}</label>
                <strong>{kpis.write_off_candidate_count}</strong>
              </div>
            </div>

            <div className="concentrations-grid">
              <ConcentrationBar data={kpis.segment_concentration} title={t.concentrationBySegment} />
              <ConcentrationBar data={kpis.product_concentration} title={t.concentrationByProduct} />
              <ConcentrationBar data={kpis.region_concentration} title={t.concentrationByRegion} />
            </div>

            <div className="dpd-status-grid">
              <div className="concentration-block">
                <h4>{t.dpdBuckets}</h4>
                {dpdItems.map(([bucket, count]) => (
                  <div key={bucket} className="bar-line">
                    <span className="bar-label">{bucket} {language === "pt" ? "dias" : "days"}</span>
                    <div className="bar">
                      <div style={{ width: `${Math.round((count / kpis.npl_count) * 100)}%` }} />
                    </div>
                    <span className="bar-pct">{count}</span>
                  </div>
                ))}
              </div>
              <div className="concentration-block">
                <h4>{t.portfolioStatus}</h4>
                {statusItems.map(([status, count]) => (
                  <div key={status} className="bar-line">
                    <span className="bar-label">{status}</span>
                    <div className="bar">
                      <div style={{ width: `${Math.round((count / kpis.npl_count) * 100)}%` }} />
                    </div>
                    <span className="bar-pct">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      {/* ── 3) Asset Management Dashboard ── */}
      {kpis && croDashboard && (
        <section className="panel panel-asset-dashboard">
          <SectionHeader title={t.sectionCroDashboard} infoLabel={t.learnMore} onInfo={() => setActiveInfo("cro")} />
          <p className="muted panel-intro">{t.sectionCroSubtitle}</p>

          <div className="am-summary-strip am-summary-strip-tech">
            <div className="am-summary-item">
              <span className="eyebrow">{language === "pt" ? "Exposicao" : "Exposure"}</span>
              <strong>{fmtEur(croDashboard.expected12mExposure, locale)}</strong>
              <p>{t.expected12m}</p>
            </div>
            <div className="am-summary-item">
              <span className="eyebrow">{language === "pt" ? "Recuperacao" : "Recovery"}</span>
              <strong>{(kpis.predicted_recovery_ratio * 100).toFixed(2)}%</strong>
              <p>{t.predictedRecovery}</p>
            </div>
            <div className="am-summary-item">
              <span className="eyebrow">{language === "pt" ? "Severidade" : "Severity"}</span>
              <strong>{(croDashboard.riskIndex * 100).toFixed(1)} / 100</strong>
              <p>{t.riskIndex}</p>
            </div>
            <div className="am-summary-item">
              <span className="eyebrow">{language === "pt" ? "Legal" : "Legal"}</span>
              <strong>{(croDashboard.legalRatio * 100).toFixed(1)}%</strong>
              <p>{t.legalPressure}</p>
            </div>
          </div>

          <div className="trend-grid">
            <div className="card trend-card">
              <div className="label-row">
                <div>
                  <label>{t.exposureTrend}</label>
                </div>
                <InfoLink onClick={() => setActiveInfo("croExposure")} label={t.learnMore} />
              </div>
              <TrendLine points={croDashboard.exposureTrend} />
              <div className="trend-note">
                <span>{t.expected12m}</span>
                <strong>{fmtEur(croDashboard.expected12mExposure, locale)}</strong>
              </div>
            </div>

            <div className="card trend-card">
              <div className="label-row">
                <div>
                  <label>{t.recoveryTrend}</label>
                </div>
                <InfoLink onClick={() => setActiveInfo("croRecovery")} label={t.learnMore} />
              </div>
              <TrendLine
                points={croDashboard.recoveryTrend.map((p) => ({ label: p.label, value: p.value * 100 }))}
              />
              <div className="trend-note">
                <span>{t.predictedRecovery}</span>
                <strong>{(kpis.predicted_recovery_ratio * 100).toFixed(2)}%</strong>
              </div>
            </div>

            <div className="card risk-card">
              <div className="label-row">
                <div>
                  <label>{t.riskPressure}</label>
                </div>
                <InfoLink onClick={() => setActiveInfo("croRisk")} label={t.learnMore} />
              </div>
              <div className="risk-meter">
                <div className="risk-fill" style={{ width: `${(croDashboard.riskIndex * 100).toFixed(1)}%` }} />
              </div>
              <div className="risk-split">
                <span>{t.riskIndex}</span>
                <strong>{(croDashboard.riskIndex * 100).toFixed(1)} / 100</strong>
              </div>
              <div className="risk-split">
                <span>{t.legalPressure}</span>
                <strong>{(croDashboard.legalRatio * 100).toFixed(1)}%</strong>
              </div>
              <div className="risk-split">
                <span>{t.dpdPressure}</span>
                <strong>{(croDashboard.dpdRatio * 100).toFixed(1)}%</strong>
              </div>
            </div>
          </div>

          <div className="watchlist-grid">
            <div className="label-row">
              <h4>{t.croWatchlist}</h4>
              <InfoLink onClick={() => setActiveInfo("croWatchlist")} label={t.learnMore} />
            </div>
            <div className="watchlist-items">
              {croDashboard.watchlist.map((item) => {
                const level = item.share >= 0.2 ? t.alertHigh : item.share >= 0.12 ? t.alertMedium : t.alertLow;
                const badgeClass = item.share >= 0.2 ? "badge-high" : item.share >= 0.12 ? "badge-medium" : "badge-low";

                return (
                  <div key={`${item.pillar}-${item.name}`} className="watch-item">
                    <div>
                      <span className="watch-pillar">{item.pillar}</span>
                      <strong>{item.name}</strong>
                    </div>
                    <div className="watch-right">
                      <span>{(item.share * 100).toFixed(1)}%</span>
                      <span className={`watch-badge ${badgeClass}`}>{level}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── 4) Cenarios ── */}
      <section className="panel panel-scenario-lab">
        <SectionHeader title={t.sectionScenario} infoLabel={t.learnMore} onInfo={() => setActiveInfo("scenario")} />
        <p className="muted panel-intro">
          {language === "pt"
            ? "Configure a técnica de modelação e os choques operacionais para testar a resiliência da carteira."
            : "Configure the modeling technique and operating shocks to test portfolio resilience."}
        </p>
        <div className="scenario-layout">
          <div className="scenario-control-panel">
            <div className="scenario-method-card">
              <span className="eyebrow">{t.methodLabel}</span>
              <select value={simulationMethod} onChange={(e) => setSimulationMethod(e.target.value as SimulationMethod)}>
                <option value="none">{t.methodNone}</option>
                <option value="monte_carlo">{t.methodMonteCarlo}</option>
                <option value="bootstrap">{t.methodBootstrap}</option>
                <option value="triangular">{t.methodTriangular}</option>
              </select>
              <p className="hint-small">{simulationMethodLabel}</p>
              <p className="scenario-method-note">
                {language === "pt"
                  ? "Monte Carlo e bootstrap ajudam a testar dispersão; o modo determinístico serve como base de comparação direta."
                  : "Monte Carlo and bootstrap help test dispersion; deterministic mode serves as the direct reference case."}
              </p>
            </div>

            <div className="grid-scenario">
              <label>
                {t.collectionEfficiency}
                <input type="number" step="0.01" min="-1" max="1" value={collectionDelta} onChange={(e) => setCollectionDelta(Number(e.target.value))} />
                <span className="hint-small">{(collectionDelta * 100).toFixed(0)}%</span>
              </label>
              <label>
                {t.macroStress}
                <input type="number" step="0.01" min="0" max="1" value={macroDelta} onChange={(e) => setMacroDelta(Number(e.target.value))} />
                <span className="hint-small">{(macroDelta * 100).toFixed(0)}%</span>
              </label>
            </div>

            <button className="scenario-run-btn" onClick={runScenario} disabled={!portfolioId || loading}>
              {t.simulate}
            </button>
          </div>

          {scenarioResult && (
            <div className="scenario-output-shell">
              <div className={`scenario-impact-banner ${scenarioResult.impact >= 0 ? "scenario-impact-positive" : "scenario-impact-negative"}`}>
                <span className="eyebrow">{t.impact}</span>
                <strong>{scenarioResult.impact >= 0 ? "+" : ""}{(scenarioResult.impact * 100).toFixed(2)}pp</strong>
              </div>
              <div className="grid scenario-results">
                <div className="card scenario-result-card">
                  <label>{t.baseRatio}</label>
                  <strong>{(scenarioResult.base_recovery_ratio * 100).toFixed(2)}%</strong>
                </div>
                <div className="card scenario-result-card">
                  <label>{t.deterministicRatio}</label>
                  <strong>{(scenarioResult.deterministic_recovery_ratio * 100).toFixed(2)}%</strong>
                </div>
                <div className="card scenario-result-card scenario-result-card-featured">
                  <label>{t.scenarioRatio}</label>
                  <strong className={scenarioResult.impact >= 0 ? "positive" : "negative"}>
                    {(scenarioResult.scenario_recovery_ratio * 100).toFixed(2)}%
                  </strong>
                </div>
                {scenarioResult.stochastic_recovery_ratio !== null && (
                  <div className="card scenario-result-card">
                    <label>{t.stochasticRatio} ({scenarioResult.simulation_method})</label>
                    <strong>{(scenarioResult.stochastic_recovery_ratio * 100).toFixed(2)}%</strong>
                  </div>
                )}
                <div className="card scenario-result-card">
                  <label>{t.baseRecovery}</label>
                  <strong>{fmtEur(scenarioResult.estimated_recovery_base, locale)}</strong>
                </div>
                <div className="card scenario-result-card">
                  <label>{t.scenarioRecovery}</label>
                  <strong>{fmtEur(scenarioResult.estimated_recovery_scenario, locale)}</strong>
                </div>
              </div>
            </div>
          )}

          <div className="scenario-insight-panel">
            <span className="eyebrow">{language === "pt" ? "Leitura de Steering" : "Steering Readout"}</span>
            <strong>{language === "pt" ? "Analise automatica do cenario" : "Automated scenario analysis"}</strong>
            {!scenarioResult && (
              <p className="scenario-side-note">
                {language === "pt"
                  ? "Ao clicar em Simular, este painel gera automaticamente uma analise do cenario com recomendacoes de steering."
                  : "When you click Simulate, this panel automatically generates a scenario analysis with steering recommendations."}
              </p>
            )}
            {scenarioResult?.steering_readout && (
              <div className="scenario-readout-box">
                <AssistantMessage
                  text={scenarioResult.steering_readout}
                  fieldLabel={t.tableField}
                  valueLabel={t.tableValue}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── 5) Chatbot ── */}
      <section className="panel">
        <SectionHeader title={t.sectionChat} infoLabel={t.learnMore} onInfo={() => setActiveInfo("chat")} />
        <div className="chat-layout">
          <div className="chat-column chat-question-panel">
            <div className="chat-column-head">
              <h3>{t.questionPanel}</h3>
              <span className="hint-small">{t.recentQuestions}</span>
            </div>
            <div className="chat-compose">
              <textarea
                className="chat-question-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void askChat();
                  }
                }}
                placeholder={t.chatPlaceholder}
                rows={5}
              />
              <button onClick={askChat} disabled={!portfolioId || loading || !question.trim()}>
                {t.send}
              </button>
            </div>
            <div className="chat-box chat-history-box">
              {currentTurn && (
                <div className="msg user chat-history-item current-item">
                  <b>{t.currentQuestion}</b>
                  <span>{currentTurn.question}</span>
                </div>
              )}

              {historyTurns.length === 0 && <p className="muted">{currentTurn ? t.noQuestionHistory : t.chatEmpty}</p>}

              {historyTurns.map((turn) => {
                const isExpanded = expandedHistoryTurn === turn.turnIndex;

                return (
                  <div key={`${turn.turnIndex}-${turn.question}`} className="msg user chat-history-item">
                    <b>{t.you}</b>
                    <span>{turn.question}</span>
                    {turn.answer && (
                      <button
                        type="button"
                        className="history-answer-link"
                        onClick={() => setExpandedHistoryTurn(isExpanded ? null : turn.turnIndex)}
                      >
                        {isExpanded ? t.hidePreviousAnswer : t.viewPreviousAnswer}
                      </button>
                    )}
                    {isExpanded && turn.answer && (
                      <div className="history-answer-preview">
                        <b>{t.assistant}</b>
                        <AssistantMessage text={turn.answer} fieldLabel={t.tableField} valueLabel={t.tableValue} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="chat-column chat-answer-panel">
            <div className="chat-column-head">
              <h3>{t.answerPanel}</h3>
              <span className="hint-small">{t.currentAnswer}</span>
            </div>
            <div className="chat-box chat-answer-box">
              {!currentTurn?.answer && <p className="muted">{t.noAnswers}</p>}
              {currentTurn?.answer && (
                <div className="msg assistant">
                  <b>{t.assistant}</b>
                  <AssistantMessage text={currentTurn.answer} fieldLabel={t.tableField} valueLabel={t.tableValue} />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

