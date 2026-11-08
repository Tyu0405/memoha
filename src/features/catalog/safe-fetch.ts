import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import http from "node:http";
import https from "node:https";

const blocked = (ip: string) => {
  if (isIP(ip) === 6) return ip === "::1" || ip === "::" || /^(fc|fd|fe[89ab])/i.test(ip) || ip.startsWith("::ffff:");
  const p = ip.split(".").map(Number);
  return p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 || (p[0] === 169 && p[1] === 254) ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) ||
    (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || (p[0] === 198 && p[1] >= 18 && p[1] <= 19);
};

export function checkedUrl(raw: string) {
  const url = new URL(raw);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.href.length > 2048) {
    throw new Error("URL không hợp lệ.");
  }
  return url;
}

export async function assertPublicUrl(raw: string) {
  const url = checkedUrl(raw);
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.length || addresses.some(a => blocked(a.address))) {
    throw new Error("Địa chỉ mạng không được phép.");
  }
  return url.href;
}


async function singleProbeAttempt(raw: string, maxBytes: number, userAgent: string) {
  let url = checkedUrl(raw);
  for (let hop = 0; hop < 5; hop++) {
    const addresses = await lookup(url.hostname, { all: true });
    if (!addresses.length || addresses.some(a => blocked(a.address))) {
      throw new Error("Địa chỉ mạng không được phép.");
    }
    const address = addresses[0];
    const response = await new Promise<{ status: number; headers: http.IncomingHttpHeaders; bytes: Buffer }>(
      (resolve, reject) => {
        const transport = url.protocol === "https:" ? https : http;
        const req = transport.get(
          url,
          {
            timeout: 5000,
            lookup: (((_host: string, options: unknown, callback?: unknown) => {
              const cb = (typeof options === "function" ? options : callback) as (
                error: Error | null,
                address: any,
                family?: number
              ) => void;
              if ((options as { all?: boolean })?.all) cb(null, [address]);
              else cb(null, address.address, address.family);
            }) as typeof lookup),
            headers: {
              "User-Agent": userAgent,
              Accept: "text/html,image/jpeg,image/png,image/webp,application/json",
            },
          },
          res => {
            const chunks: Buffer[] = [];
            let total = 0;
            res.on("data", chunk => {
              total += chunk.length;
              if (total > maxBytes) {
                req.destroy();
                resolve({ status: res.statusCode || 0, headers: res.headers, bytes: Buffer.concat(chunks) });
                return;
              }
              chunks.push(chunk);
            });
            res.on("end", () => resolve({ status: res.statusCode || 0, headers: res.headers, bytes: Buffer.concat(chunks) }));
            res.on("error", reject);
          }
        );
        req.on("timeout", () => req.destroy(new Error("Hết thời gian tải.")));
        req.on("error", reject);
      }
    );
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;
      if (!location) throw new Error("Redirect không hợp lệ.");
      url = checkedUrl(new URL(location, url).href);
      continue;
    }
    return {
      status: response.status,
      url: url.href,
      bytes: response.bytes,
      headers: response.headers,
      contentType: String(response.headers["content-type"] || "").split(";")[0].toLowerCase(),
    };
  }
  throw new Error("Quá nhiều lần chuyển hướng.");
}

export async function safeProbeUrl(raw: string, maxBytes = 512_000, userAgent = "WhatsApp/2.23.20.0") {
  return singleProbeAttempt(raw, maxBytes, userAgent);
}

export async function safeFetch(raw: string, maxBytes = 5_000_000, userAgent = "WhatsApp/2.23.20.0") {
  let url = checkedUrl(raw);
  for (let hop = 0; hop < 5; hop++) {
    const addresses = await lookup(url.hostname, { all: true });
    if (!addresses.length || addresses.some(a => blocked(a.address))) throw new Error("Địa chỉ mạng không được phép.");
    const address = addresses[0];
    const response = await new Promise<{ status: number; headers: http.IncomingHttpHeaders; bytes: Buffer }>((resolve, reject) => {
      const transport = url.protocol === "https:" ? https : http;
      const req = transport.get(url, {
        timeout: 5000,
        lookup: (((_host: string, options: unknown, callback?: unknown) => {
          const cb = (typeof options === "function" ? options : callback) as (error: Error | null, address: any, family?: number) => void;
          if ((options as { all?: boolean })?.all) cb(null, [address]); else cb(null, address.address, address.family);
        }) as typeof lookup),
        headers: { "User-Agent": userAgent, Accept: "text/html,image/jpeg,image/png,image/webp,application/json" },
      }, res => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", chunk => {
          total += chunk.length;
          if (total > maxBytes) { req.destroy(new Error("Tệp quá lớn.")); return; }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status: res.statusCode || 0, headers: res.headers, bytes: Buffer.concat(chunks) }));
        res.on("error", reject);
      });
      req.on("timeout", () => req.destroy(new Error("Hết thời gian tải.")));
      req.on("error", reject);
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;
      if (!location) throw new Error("Redirect không hợp lệ.");
      url = checkedUrl(new URL(location, url).href);
      continue;
    }
    if (response.status < 200 || response.status >= 300) throw Error("Máy chủ nguồn không khả dụng.");
    return { url: url.href, bytes: response.bytes, contentType: String(response.headers["content-type"] || "").split(";")[0].toLowerCase() };
  }
  throw new Error("Quá nhiều lần chuyển hướng.");
}
