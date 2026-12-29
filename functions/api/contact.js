const MAX_FIELD_LENGTH = 2000;

function backToContact(request, success) {
  const url = new URL('/contact.html', request.url);
  if (success) url.searchParams.set('success', 'true');
  return new Response(null, { status: 303, headers: { Location: url.pathname + url.search } });
}

const fail = (message, status) =>
  new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  let data = {};
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();

  try {
    if (contentType.includes('application/json')) {
      data = await request.json();
    } else {
      const formData = await request.formData();
      for (const [key, value] of formData.entries()) {
        if (typeof value === 'string') data[key] = value;
      }
    }
  } catch (e) {
    return fail('Invalid form data', 400);
  }

  // honeypot: bots fill hidden field, humans leave it empty
  if (String(data['bot-field'] || '').trim()) return backToContact(request, true);

  const record = {};
  Object.keys(data).forEach((key) => {
    if (key === 'bot-field') return;
    record[String(key).slice(0, 60)] = String(data[key]).slice(0, MAX_FIELD_LENGTH);
  });

  const name = (record.name || '').trim();
  const email = (record.email || '').trim();

  if (!name || !email) return fail('Name and email are required', 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Invalid email address', 400);

  record.received_at = new Date().toISOString();
  record.country_code = request.headers.get('CF-IPCountry') || '';

  const store = env.HOT_STATS;
  if (!store) return fail('Inquiry storage is not configured. Please email demahe.henan@gmail.com', 500);

  const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  try {
    await store.put(`inquiry/${id}`, JSON.stringify(record));
  } catch (e) {
    return fail('Failed to save your inquiry. Please email demahe.henan@gmail.com', 500);
  }

  return backToContact(request, true);
}
