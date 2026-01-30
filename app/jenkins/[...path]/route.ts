import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return proxyToJenkins(request);
}

export async function POST(request: NextRequest) {
  return proxyToJenkins(request);
}

export async function PUT(request: NextRequest) {
  return proxyToJenkins(request);
}

export async function DELETE(request: NextRequest) {
  return proxyToJenkins(request);
}

async function proxyToJenkins(request: NextRequest) {
  const url = new URL(request.url);
  const path = url.pathname.replace('/jenkins', '');
  const search = url.search;

  const jenkinsUrl = `http://localhost:8080${path}${search}`;

  try {
    const headers = new Headers(request.headers);
    headers.delete('host');

    const response = await fetch(jenkinsUrl, {
      method: request.method,
      headers,
      body: request.method !== 'GET' && request.method !== 'HEAD' ? await request.text() : undefined,
    });

    const data = await response.arrayBuffer();

    return new Response(data, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } catch (error) {
    console.error('Jenkins proxy error:', error);
    return new Response('Jenkins unavailable', { status: 502 });
  }
}
