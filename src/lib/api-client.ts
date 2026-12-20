export type DashboardSummary = {
  latestRun: { id: string; scoredAt: string } | null;
  metrics: {
    trackedCustomers: number;
    averageRisk: number;
    topRiskCount: number;
    openActions: number;
    expansionPipeline: number;
    churnReductionTarget: number;
    crossSellLiftTarget: number;
  };
  topRisk: Array<{
    id: string;
    name: string;
    segment: string;
    mrr: number;
    churnProbability: number;
    riskTier: string;
  }>;
  topExpansion: Array<{
    customerId: string;
    customerName: string;
    product: string;
    score: number;
  }>;
  actionPreview: Array<{
    id: string;
    title: string;
    type: string;
    status: string;
    customer: { id: string; name: string };
    owner: { name: string };
  }>;
  retraining: {
    accuracy: number;
    passedAccuracyFloor: boolean;
    validationWindowStart: string;
    validationWindowEnd: string;
  } | null;
};

export type CustomerListItem = {
  scoreId: string;
  customer: {
    id: string;
    name: string;
    segment: string;
    mrr: number;
    owner?: { id: string; name: string } | null;
  };
  churnProbability: number;
  riskTier: string;
  isTopRisk: boolean;
  confidence: number;
  crossSellScore: number;
  recommendation: string;
};

export type ApiRowError = {
  lineNumber: number;
  errors: string[];
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly rowErrors: ApiRowError[] = []
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const data = await res.json();
  if (!res.ok) {
    throw new ApiError(
      data.error?.message || `Request failed: ${path}`,
      res.status,
      Array.isArray(data.error?.rowErrors) ? data.error.rowErrors : []
    );
  }
  return data as T;
}

export type DatasetUploadResult = {
  datasetId: string;
  rowCount: number;
  quarantinedCount: number;
  rowErrors: ApiRowError[];
  scoringRunId: string;
};

export const api = {
  getDashboardSummary: () => apiFetch<DashboardSummary>("/api/dashboard/summary"),
  getCustomers: (params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : "";
    return apiFetch<{ items: CustomerListItem[]; page: number; pageSize: number; total: number }>(`/api/customers${qs}`);
  },
  getCustomer: (id: string) => apiFetch<Record<string, unknown>>(`/api/customers/${id}`),
  getActions: (params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : "";
    return apiFetch<{ items: unknown[] }>(`/api/actions${qs}`);
  },
  getDatasets: () => apiFetch<{ items: Array<{ id: string; name: string; status: string; rowCount: number; createdAt: string }> }>("/api/datasets"),
  getRetraining: () => apiFetch<{ runs: unknown[] }>("/api/retraining"),
  uploadDataset: (formData: FormData) =>
    apiFetch<DatasetUploadResult>("/api/datasets/upload", {
      method: "POST",
      body: formData
    }),
  runRetraining: (body?: Record<string, unknown>) =>
    apiFetch<{ runId: string; status: string; currentStep: string; progress: number }>("/api/retraining/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }),
  getRetrainingStatus: (runId: string) =>
    apiFetch<{
      run: {
        id: string;
        currentStep: string;
        progress: number;
        logs: string;
        status: string;
        accuracy: number;
        precision: number;
        recall: number;
        prAuc: number;
        passedAccuracyFloor: boolean;
        trainWindowStart: string;
        trainWindowEnd: string;
        validationWindowStart: string;
        validationWindowEnd: string;
        modelVersion: { version: string; samplingStrategy: string; lossStrategy: string; minAccuracy: number };
      }
    }>(`/api/retraining/status?runId=${runId}`),
  createAction: (body: Record<string, unknown>) =>
    apiFetch<Record<string, unknown>>("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
  updateAction: (id: string, body: Record<string, unknown>) =>
    apiFetch<Record<string, unknown>>(`/api/actions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
};
