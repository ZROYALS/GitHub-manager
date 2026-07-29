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
  const origin = getRequestOrigin(req);
  const redirectUri = `${origin}/api/auth/github/callback`;

  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get('code');
  const errorParam = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  if (errorParam) {
    return renderHtmlResponse({
      success: false,
      error: errorDescription || errorParam || 'Access was denied by the user.',
      currentRedirectUri: redirectUri,
    });
  }

  if (!code) {
    return renderHtmlResponse({
      success: false,
      error: 'No authorization code provided by GitHub.',
      currentRedirectUri: redirectUri,
    });
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return renderHtmlResponse({
      success: false,
      error: 'Server is missing GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET environment variables.',
      currentRedirectUri: redirectUri,
    });
  }

  try {
    // Attempt 1: Try exchanging code with redirect_uri
    let tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    let data = await tokenResponse.json();

    // Attempt 2: If failed for any reason (e.g. redirect_uri_mismatch or bad_verification_code), try without redirect_uri
    if (data.error || !data.access_token) {
      tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
      });
      data = await tokenResponse.json();
    }

    if (data.error || !data.access_token) {
      const errorMsg = data.error_description || data.error || 'Failed to exchange authorization code for access token.';
      return renderHtmlResponse({
        success: false,
        error: errorMsg,
        currentRedirectUri: redirectUri,
      });
    }

    return renderHtmlResponse({
      success: true,
      token: data.access_token,
    });
  } catch (err: any) {
    return renderHtmlResponse({
      success: false,
      error: err.message || 'An unexpected error occurred during token exchange.',
      currentRedirectUri: redirectUri,
    });
  }
}

function renderHtmlResponse({
  success,
  token,
  error,
  currentRedirectUri,
}: {
  success: boolean;
  token?: string;
  error?: string;
  currentRedirectUri?: string;
}) {
  const isRedirectError = error && (error.includes('redirect_uri') || error.includes('callback') || error.includes('mismatch'));

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${success ? 'GitHub Login Success' : 'GitHub Authentication Error'}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      background-color: #09090b;
      color: #f4f4f5;
    }
    .card {
      text-align: center;
      padding: 2rem;
      background: #18181b;
      border: 1px solid #27272a;
      border-radius: 16px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
      max-width: 420px;
      width: 90%;
    }
    .icon {
      width: 48px;
      height: 48px;
      margin: 0 auto 1rem;
    }
    .icon-success { color: #22c55e; }
    .icon-error { color: #ef4444; }
    h2 { margin: 0 0 0.5rem; font-size: 1.25rem; font-weight: 600; color: #ffffff; }
    p { margin: 0; font-size: 0.875rem; color: #a1a1aa; line-height: 1.5; }
    .code-box {
      margin-top: 1rem;
      padding: 0.75rem;
      background: #09090b;
      border: 1px solid #27272a;
      border-radius: 8px;
      font-family: monospace;
      font-size: 0.75rem;
      color: #38bdf8;
      word-break: break-all;
      text-align: left;
    }
    .btn-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin-top: 1.25rem;
    }
    .btn {
      display: inline-block;
      padding: 0.625rem 1.25rem;
      background-color: #f4f4f5;
      color: #09090b;
      border-radius: 8px;
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 600;
      border: none;
      cursor: pointer;
    }
    .btn-secondary {
      background-color: #27272a;
      color: #f4f4f5;
    }
    .btn-secondary:hover {
      background-color: #3f3f46;
    }
  </style>
</head>
<body>
  <div class="card">
    ${
      success
        ? `<svg class="icon icon-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2>Connected Successfully!</h2>
          <p>You have logged in with GitHub. This window will close automatically in a moment.</p>`
        : `<svg class="icon icon-error" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2>Authentication Failed</h2>
          <p>${escapeHtml(error || 'Unknown error')}</p>
          ${
            currentRedirectUri
              ? `<div style="margin-top: 1rem; text-align: left;">
                  <p style="font-size: 0.75rem; color: #fbbf24; font-weight: 600;">Fix in GitHub Developer Settings:</p>
                  <p style="font-size: 0.75rem; margin-top: 0.25rem; color: #a1a1aa;">Set your GitHub App&apos;s <strong>Authorization callback URL</strong> to:</p>
                  <div class="code-box">${escapeHtml(currentRedirectUri)}</div>
                </div>`
              : ''
          }
          <div class="btn-group">
            ${
              currentRedirectUri
                ? `<button class="btn" onclick="navigator.clipboard.writeText('${escapeHtml(currentRedirectUri)}'); alert('Callback URL copied!')">Copy Callback URL</button>`
                : ''
            }
            <button class="btn btn-secondary" onclick="window.close()">Close Window</button>
          </div>`
    }
  </div>
  <script>
    if (window.opener) {
      ${
        success
          ? `window.opener.postMessage({ type: 'GITHUB_AUTH_SUCCESS', token: ${JSON.stringify(token)} }, '*');
             setTimeout(function() { window.close(); }, 800);`
          : `window.opener.postMessage({ type: 'GITHUB_AUTH_ERROR', error: ${JSON.stringify(error)} }, '*');`
      }
    }
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
