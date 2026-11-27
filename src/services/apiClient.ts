import type {
  AiBriefingPayload,
  AiChatResponsePayload,
  AqiStandard,
  CommunityPost,
  EnvironmentalSnapshot,
  HouseholdProfile,
  LocationDescriptor,
  PlacesGroundingResult,
} from '../domain/types.ts';

export interface ApiHealthStatus {
  status: string;
  timestamp: string;
  capabilities: {
    geminiConfigured: boolean;
    openAqConfigured: boolean;
    environmentalProvider: string;
  };
}

export interface LocationSearchOption {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let inMemorySessionToken: string | null = null;

async function ensureSessionToken(): Promise<string> {
  if (inMemorySessionToken) return inMemorySessionToken;
  const res = await fetch('/api/session/anonymous', { method: 'POST' });
  if (!res.ok) {
    throw new ApiClientError('Unable to establish anonymous session.', res.status, 'SESSION_ERROR');
  }
  const data = (await res.json()) as { sessionToken: string };
  inMemorySessionToken = data.sessionToken;
  return inMemorySessionToken;
}

export function resetInMemorySession(): void {
  inMemorySessionToken = null;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) {
    throw new ApiClientError(
      data.error ?? `Request failed with status ${res.status}`,
      res.status,
      data.code ?? 'HTTP_ERROR'
    );
  }
  return data as T;
}

export async function fetchHealth(): Promise<ApiHealthStatus> {
  return requestJson<ApiHealthStatus>('/api/health');
}

export async function searchLocationsApi(query: string): Promise<LocationSearchOption[]> {
  const res = await requestJson<{ results: LocationSearchOption[] }>(
    `/api/locations/search?q=${encodeURIComponent(query)}`
  );
  return res.results;
}

export async function fetchEnvironmentSnapshot(
  location: LocationDescriptor,
  standard: AqiStandard
): Promise<EnvironmentalSnapshot> {
  const params = new URLSearchParams({
    lat: String(location.latitude),
    lon: String(location.longitude),
    standard,
    name: location.name,
    source: location.source,
  });
  if (location.admin1) params.set('admin1', location.admin1);
  if (location.country) params.set('country', location.country);

  return requestJson<EnvironmentalSnapshot>(`/api/environment?${params.toString()}`);
}

export async function fetchAiBriefing(
  location: LocationDescriptor,
  standard: AqiStandard,
  profile?: HouseholdProfile
): Promise<AiBriefingPayload> {
  return requestJson<AiBriefingPayload>('/api/ai/briefing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lat: location.latitude,
      lon: location.longitude,
      standard,
      locationName: location.name,
      profile,
    }),
  });
}

export async function askAiAssistant(
  question: string,
  location: LocationDescriptor,
  standard: AqiStandard,
  profile?: HouseholdProfile
): Promise<AiChatResponsePayload> {
  return requestJson<AiChatResponsePayload>('/api/ai/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      lat: location.latitude,
      lon: location.longitude,
      standard,
      locationName: location.name,
      profile,
    }),
  });
}

export async function fetchAiQuickTip(
  location: LocationDescriptor,
  standard: AqiStandard
): Promise<{ tip: string; modelUsed: string; generatedAt: string }> {
  return requestJson<{ tip: string; modelUsed: string; generatedAt: string }>('/api/ai/quick-tip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lat: location.latitude,
      lon: location.longitude,
      standard,
      locationName: location.name,
    }),
  });
}

export async function fetchNearbyPlacesGrounding(
  location: LocationDescriptor,
  intent: 'clean_air_parks' | 'transit_hubs' | 'indoor_public_spaces'
): Promise<PlacesGroundingResult> {
  return requestJson<PlacesGroundingResult>('/api/ai/places-grounding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lat: location.latitude,
      lon: location.longitude,
      locationName: location.name,
      intent,
    }),
  });
}

export async function fetchCommunityPosts(): Promise<CommunityPost[]> {
  const headers: Record<string, string> = {};
  if (inMemorySessionToken) {
    headers['x-clearair-session'] = inMemorySessionToken;
  }
  const res = await requestJson<{ posts: CommunityPost[] }>('/api/community/posts', { headers });
  return res.posts;
}

export async function createCommunityPostApi(payload: {
  title: string;
  category: CommunityPost['category'];
  areaLabel: string;
  body: string;
}): Promise<CommunityPost> {
  const token = await ensureSessionToken();
  const res = await requestJson<{ post: CommunityPost }>('/api/community/posts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-clearair-session': token,
    },
    body: JSON.stringify(payload),
  });
  return res.post;
}

export async function reportCommunityPostApi(
  postId: string,
  reason: 'spam' | 'misinformation' | 'privacy_concern' | 'inappropriate'
): Promise<{ reportCount: number; hidden: boolean }> {
  const token = await ensureSessionToken();
  return requestJson<{ reportCount: number; hidden: boolean }>(
    `/api/community/posts/${encodeURIComponent(postId)}/report`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-clearair-session': token,
      },
      body: JSON.stringify({ reason }),
    }
  );
}

export async function deleteCommunityPostApi(postId: string): Promise<{ deleted: boolean }> {
  const token = await ensureSessionToken();
  return requestJson<{ deleted: boolean }>(
    `/api/community/posts/${encodeURIComponent(postId)}`,
    {
      method: 'DELETE',
      headers: {
        'x-clearair-session': token,
      },
    }
  );
}
