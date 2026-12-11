import { AdvisoryReport, DatasetProfilePayload } from '../types/analytics';

export async function requestAdvisoryReport(
  payload: DatasetProfilePayload,
  signal?: AbortSignal
): Promise<AdvisoryReport> {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(
      data?.error || `Analysis request failed with status ${response.status}.`
    );
  }

  return data as AdvisoryReport;
}
