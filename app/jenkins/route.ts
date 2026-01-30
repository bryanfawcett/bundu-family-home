import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return proxyToJenkins(request);
}

async function proxyToJenkins(request: NextRequest) {
  try {
    const response = await fetch('http://localhost:8080/', {
      headers: {
        'Accept': request.headers.get('accept') || 'text/html',
      },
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
