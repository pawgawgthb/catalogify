import { demoSchema } from './validation';
import type { DemoDataset } from '../features/source/demo-data';
import { DEMO_URL } from '../features/source/demo-data';
export async function loadDemoDataset(
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<DemoDataset> {
  const response = await request(DEMO_URL, { signal });
  if (!response.ok) throw new Error(`Demo dataset HTTP ${response.status}`);
  const data: unknown = await response.json();
  return demoSchema.parse(data);
}
