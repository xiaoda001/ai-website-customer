const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";
export async function GET() {
  try {
    const upstream = await fetch(`${apiBaseUrl}/api/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const body = await upstream.json();
    return Response.json(body, { status: upstream.status });
  } catch {
    return Response.json(
      {
        status: "unavailable",
        dependencies: {
          api: { status: "unavailable" },
        },
      },
      { status: 503 },
    );
  }
}
