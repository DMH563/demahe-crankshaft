function cookieValue(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function handshakePage(token) {
  const payload = JSON.stringify({ token, provider: 'github' });
  const messageLiteral = JSON.stringify(`authorization:github:success:${payload}`).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex">
  <title>Signing in…</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; color: #333; background: #f5f7fa; }
    p { font-size: 14px; color: #666; }
  </style>
</head>
<body>
  <p>Signing in, please wait…</p>
  <script>
    (function () {
      var message = ${messageLiteral};
      function receive(e) {
        if (!window.opener) return;
        window.opener.postMessage(message, e.origin);
        window.removeEventListener('message', receive, false);
      }
      window.addEventListener('message', receive, false);
      if (window.opener) {
        window.opener.postMessage('authorizing:github', '*');
      } else {
        document.body.innerHTML = '<p>Please reopen the admin panel and try again.</p>';
      }
    })();
  </script>
</body>
</html>`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = cookieValue(request, 'decap_oauth_state');

  if (!code) return new Response('Missing authorization code', { status: 400 });
  if (!state || !expected || state !== expected) {
    return new Response('Invalid OAuth state, please sign in again', { status: 400 });
  }

  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return new Response('GitHub OAuth is not configured', { status: 500 });
  }

  let data;
  try {
    const resp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${url.origin}/api/callback`
      })
    });
    data = await resp.json();
  } catch (e) {
    return new Response('Failed to reach GitHub', { status: 502 });
  }

  if (!data || !data.access_token) {
    const reason = (data && (data.error_description || data.error)) || 'unknown error';
    return new Response(`GitHub authorization failed: ${escapeHtml(reason)}`, { status: 400 });
  }

  return new Response(handshakePage(data.access_token), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Set-Cookie': 'decap_oauth_state=; Path=/api/callback; Max-Age=0'
    }
  });
}
