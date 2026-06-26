const DEFAULT_SIGMA_API_BASE_URL = 'https://localhost:44310/api';
const DEFAULT_SIGMA_API_SECRET =
  '+PF3q3aT4hR0m+svt+WUFZf5LOmsoUEl+7CB1d+w9nA6LG+dTv85ddh1Yo5ghMxs';

const corsHeaders = {
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-SIGMAPP-SECRET',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
};

function trimConfigValue(value?: string) {
  return value?.trim() || undefined;
}

function getSigmaApiConfig() {
  return {
    baseUrl:
      trimConfigValue(process.env.SIGMAPP_API_BASE_URL) ||
      trimConfigValue(process.env.EXPO_PUBLIC_SIGMAPP_API_BASE_URL) ||
      DEFAULT_SIGMA_API_BASE_URL,
    secret:
      trimConfigValue(process.env.SIGMAPP_API_SECRET) ||
      trimConfigValue(process.env.EXPO_PUBLIC_SIGMAPP_API_SECRET) ||
      DEFAULT_SIGMA_API_SECRET,
  };
}

function buildSigmaApiUrl(path: string, requestUrl: string) {
  const { baseUrl } = getSigmaApiConfig();
  const normalizedBaseUrl = baseUrl.replace(/\/$/, '');
  const normalizedPath = path.replace(/^\//, '');
  const apiPath = normalizedBaseUrl.toLowerCase().endsWith('/api')
    ? `/${normalizedPath}`
    : `/api/${normalizedPath}`;
  const targetUrl = new URL(`${normalizedBaseUrl}${apiPath}`);
  const requestSearchParams = new URL(requestUrl).searchParams;

  requestSearchParams.forEach((value, key) => {
    if (key !== 'path') {
      targetUrl.searchParams.append(key, value);
    }
  });

  return targetUrl.toString();
}

function getProxyPath(request: Request) {
  const path = new URL(request.url).searchParams.get('path')?.trim();

  if (!path || !path.startsWith('solicitudes/')) {
    throw new Error('Ruta de SIGMA no permitida.');
  }

  return path;
}

function allowLocalDevelopmentCertificate(url: string) {
  const host = new URL(url).hostname.toLowerCase();

  if (host === 'localhost' || host === '127.0.0.1') {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  }
}

async function proxySigmaRequest(request: Request, method: 'GET' | 'POST') {
  try {
    const path = getProxyPath(request);
    const targetUrl = buildSigmaApiUrl(path, request.url);
    const { secret } = getSigmaApiConfig();
    const headers: Record<string, string> = {
      'X-SIGMAPP-SECRET': secret,
    };
    const authorization = request.headers.get('authorization');

    if (authorization) {
      headers.Authorization = authorization;
    }

    if (method === 'POST') {
      headers['Content-Type'] = request.headers.get('content-type') ?? 'application/json';
    }

    allowLocalDevelopmentCertificate(targetUrl);

    const response = await fetch(targetUrl, {
      method,
      headers,
      body: method === 'POST' ? await request.text() : undefined,
    });
    const body = await response.text();

    return new Response(body, {
      status: response.status,
      headers: {
        ...corsHeaders,
        'Content-Type': response.headers.get('content-type') ?? 'application/json',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo contactar SIGMA.';

    return Response.json({ message }, { status: 502, headers: corsHeaders });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export function GET(request: Request) {
  return proxySigmaRequest(request, 'GET');
}

export function POST(request: Request) {
  return proxySigmaRequest(request, 'POST');
}
