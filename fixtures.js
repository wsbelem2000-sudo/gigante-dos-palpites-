export async function onRequest({ request, env }) {
  const key = env.API_FOOTBALL_KEY;
  if (!key) {
    return Response.json(
      { error: "Chave da API não configurada na hospedagem." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const incoming = new URL(request.url);
  const date = incoming.searchParams.get("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: "Informe uma data no formato AAAA-MM-DD." }, { status: 400 });
  }

  // Cache na borda por 10 minutos para reduzir o consumo do limite gratuito.
  const cache = caches.default;
  const cacheUrl = new URL(request.url);
  cacheUrl.searchParams.set("cache-version", "v1");
  const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const upstream = await fetch(
    `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(date)}`,
    { headers: { "x-apisports-key": key } }
  );

  const body = await upstream.text();
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=600"
  });
  const response = new Response(body, { status: upstream.status, headers });
  if (upstream.ok) await cache.put(cacheKey, response.clone());
  return response;
}
