const UPSTREAM_ORIGIN = "https://bill-splitter.ksdfg.dev";

const isApiPath = (pathname: string): boolean =>
  pathname === "/api" || pathname.startsWith("/api/");

const proxyApiRequest = async (
  request: Request,
  url: URL
): Promise<Response> => {
  const upstreamUrl = new URL(`${url.pathname}${url.search}`, UPSTREAM_ORIGIN);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("origin");
  headers.delete("referer");

  const init: RequestInit = {
    headers,
    method: request.method,
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }

  return await fetch(upstreamUrl, init);
};

const worker = {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (!isApiPath(url.pathname)) {
      return new Response(null, { status: 404 });
    }

    try {
      return await proxyApiRequest(request, url);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // oxlint-disable-next-line no-console
      console.error(
        JSON.stringify({
          error: message,
          message: "upstream proxy failed",
          method: request.method,
          path: url.pathname,
        })
      );
      return Response.json(
        { detail: "Upstream OCR service unavailable" },
        { status: 502 }
      );
    }
  },
};

export default worker;
