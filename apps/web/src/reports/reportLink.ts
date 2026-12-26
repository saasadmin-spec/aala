import { ReportParamsSchema, type ReportId, type ReportParams } from '@suru/reports';

export function reportPath(id: ReportId, params: ReportParams = {}): string {
  const query = new URLSearchParams(params as Record<string, string>).toString();
  return `/raporlar/${id}${query ? `?${query}` : ''}`;
}

/** Adres çubuğundan gelen parametreler doğrulanır; geçersizse boş. */
export function paramsFromSearch(search: URLSearchParams): ReportParams {
  const parsed = ReportParamsSchema.safeParse(Object.fromEntries(search));
  return parsed.success ? parsed.data : {};
}
