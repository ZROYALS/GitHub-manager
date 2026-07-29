import { NextRequest, NextResponse } from 'next/server';

function getRequestOrigin(req: NextRequest): string {
  if (process.env.APP_URL && process.env.APP_URL.trim()) {
    return process.env.APP_URL.replace(/\/$/, '');
  }

  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost) {
    const host = forwardedHost.split(',')[0].trim();
    return `${forwardedProto}://${host}`;
  }

  const host = req.headers.get('host');
  if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
    const proto = req.headers.get('x-forwarded-proto') || 'https';
    return `${proto}://${host}`;
  }

  if (req.nextUrl?.origin && !req.nextUrl.origin.includes('localhost') && !req.nextUrl.origin.includes('127.0.0.1')) {
    return req.nextUrl.origin;
  }

  return 'https://ais-dev-7zgpefjudiwwrh6lvvu2y6-149133604009.asia-southeast1.run.app';
}

export async function GET(req: NextRequest) {
  const clientId = process.env.GITHUB_CLIENT_ID;

  if (!clientId) {
    return NextResponse.json(
      {
        error: 'GitHub OAuth is not fully configured on the server. GITHUB_CLIENT_ID environment variable is missing.',
        configured: false,
      },
      { status: 400 }
    );
  }

  const searchParams = req.nextUrl.searchParams;
  const clientOrigin = searchParams.get('origin');
  const omitRedirectUri = searchParams.get('omitRedirectUri') === 'true';

  let baseOrigin = '';
  if (clientOrigin && (clientOrigin.startsWith('http://') || clientOrigin.startsWith('https://'))) {
    baseOrigin = clientOrigin.replace(/\/$/, '');
  } else {
    baseOrigin = getRequestOrigin(req);
  }

  const redirectUri = `${baseOrigin}/api/auth/github/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    scope: 'repo user',
    state: Math.random().toString(36).substring(2, 15),
  });

  if (!omitRedirectUri && redirectUri) {
    params.set('redirect_uri', redirectUri);
  }

  const authUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

  return NextResponse.json({
    url: authUrl,
    redirectUri,
    configured: true,
  });
}

