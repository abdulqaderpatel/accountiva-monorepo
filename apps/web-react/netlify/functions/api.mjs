const PRODUCTION_API_ORIGIN = "https://accountiva-api.netlify.app";
const UAT_API_ORIGIN = "https://uat-accountiva-api.netlify.app";
const ALLOWED_API_ORIGINS = new Set([
  PRODUCTION_API_ORIGIN,
  UAT_API_ORIGIN,
]);
const APP_ENVIRONMENTS = new Set(["development", "uat", "production"]);
const UPSTREAM_TIMEOUT_MS = 20_000;
const HOP_BY_HOP_HEADERS = [
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

const resolveApiOrigin = () => {
  const appEnv = process.env.APP_ENV?.trim();
  if (!appEnv || !APP_ENVIRONMENTS.has(appEnv)) {
    throw new Error("APP_ENV must be one of: development, uat, production");
  }

  const configuredOrigin = process.env.API_PROXY_TARGET?.trim().replace(/\/$/, "");
  if (!configuredOrigin || !ALLOWED_API_ORIGINS.has(configuredOrigin)) {
    throw new Error("API_PROXY_TARGET is not an approved Accountiva API origin");
  }
  return configuredOrigin;
};

const getApiPath = (url) => {
  const functionPrefix = "/.netlify/functions/api";
  const path =
    url.pathname === functionPrefix || url.pathname.startsWith(`${functionPrefix}/`)
      ? url.pathname.slice(functionPrefix.length)
      : url.pathname.replace(/^\/api/, "");
  return `/api${path.startsWith("/") ? path : `/${path}`}${url.search}`;
};

export default async (request) => {
  try {
    const requestUrl = new URL(request.url);
    const apiOrigin = resolveApiOrigin();
    const upstreamUrl = `${apiOrigin}${getApiPath(requestUrl)}`;
    const headers = new Headers(request.headers);

    for (const h of HOP_BY_HOP_HEADERS) headers.delete(h);
    headers.delete("content-length");
    headers.delete("host");
    headers.set("x-accountiva-frontend-host", requestUrl.host);
    headers.set("x-forwarded-host", requestUrl.host);
    headers.set("x-forwarded-proto", requestUrl.protocol.replace(":", ""));

    const body =
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.arrayBuffer();

    const timeoutSignal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
    const signal = request.signal
      ? AbortSignal.any([request.signal, timeoutSignal])
      : timeoutSignal;

    const upstreamResponse = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      signal,
    });

    const responseHeaders = new Headers(upstreamResponse.headers);
    for (const h of HOP_BY_HOP_HEADERS) responseHeaders.delete(h);
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("content-length");

    if (typeof upstreamResponse.headers.getSetCookie === "function") {
      const setCookies = upstreamResponse.headers.getSetCookie();
      if (setCookies?.length) {
        responseHeaders.delete("set-cookie");
        for (const cookie of setCookies) {
          responseHeaders.append("set-cookie", cookie);
        }
      }
    }

    const location = responseHeaders.get("location");
    if (location) {
      try {
        const locUrl = new URL(location, upstreamUrl);
        if (locUrl.origin === apiOrigin) {
          responseHeaders.set(
            "location",
            `${requestUrl.origin}${locUrl.pathname}${locUrl.search}${locUrl.hash}`,
          );
        }
      } catch {
        // Leave non-URL location headers untouched
      }
    }

    return new Response(
      NULL_BODY_STATUSES.has(upstreamResponse.status) ? null : upstreamResponse.body,
      {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      },
    );
  } catch (error) {
    console.error("[API Proxy] Request failed", error);
    const isTimeout = error?.name === "TimeoutError";
    return Response.json(
      { error: isTimeout ? "API_PROXY_TIMEOUT" : "API_PROXY_UNAVAILABLE" },
      { status: isTimeout ? 504 : 502, headers: { "Cache-Control": "no-store" } },
    );
  }
};
