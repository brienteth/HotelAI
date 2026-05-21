import axios from 'axios';

const ogBaseUrl = process.env.OG_API_URL;
// Allow using the central Opacus API key for 0G products when OG_API_KEY is not provided
const ogApiKey = process.env.OG_API_KEY || process.env.OPACUS_API_KEY;

export async function uploadMemory(key: string, payload: any) {
  if (!ogBaseUrl) {
    return { ok: true, stub: true, key, payloadSize: JSON.stringify(payload).length };
  }
  const response = await axios.post(`${ogBaseUrl}/upload`, { key, payload }, {
    headers: {
      Authorization: ogApiKey ? `Bearer ${ogApiKey}` : undefined,
    },
  });
  return response.data;
}

export async function runComputeTask(task: Record<string, any>) {
  if (!ogBaseUrl) {
    return { ok: true, stub: true, task, executedAt: new Date().toISOString() };
  }
  const response = await axios.post(`${ogBaseUrl}/compute`, { task }, {
    headers: {
      Authorization: ogApiKey ? `Bearer ${ogApiKey}` : undefined,
    },
  });
  return response.data;
}
