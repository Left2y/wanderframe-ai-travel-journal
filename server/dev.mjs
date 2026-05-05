import http from "node:http";
import { createServer as createViteServer } from "vite";
import { createTripDraftWithProvider, reverseGeocode } from "./mockAi.mjs";

const PORT = Number(process.env.PORT || 5178);
const MAX_BODY_BYTES = 32 * 1024 * 1024;

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("请求体超过 MVP 接口限制。"));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: "spa"
});

const server = http.createServer(async (req, res) => {
  if (!req.url) {
    sendJson(res, 400, { error: "缺少 URL。" });
    return;
  }

  if (req.method === "POST" && req.url === "/api/ai/trip-draft") {
    try {
      const input = await readJson(req);
      sendJson(res, 200, await createTripDraftWithProvider(input));
    } catch (error) {
      sendJson(res, 400, {
        error: error instanceof Error ? error.message : "无法生成旅行手帐草稿。"
      });
    }
    return;
  }

  if (req.method === "POST" && req.url === "/api/geocode/reverse") {
    try {
      const input = await readJson(req);
      sendJson(res, 200, reverseGeocode(input));
    } catch (error) {
      sendJson(res, 400, {
        error: error instanceof Error ? error.message : "无法完成反向地理编码。"
      });
    }
    return;
  }

  vite.middlewares(req, res, (error) => {
    if (error) {
      vite.ssrFixStacktrace(error);
      sendJson(res, 500, { error: error.message });
    } else {
      sendJson(res, 404, { error: "未找到资源。" });
    }
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`旅迹手帐运行中：http://127.0.0.1:${PORT}`);
});
