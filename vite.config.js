import * as https from "node:https";
import * as net from "node:net";
import * as tls from "node:tls";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

const readRequestBody = (req) =>
    new Promise((resolve, reject) => {
        let body = "";

        req.on("data", (chunk) => {
            body += chunk;
            if (body.length > 1024 * 1024) {
                reject(new Error("请求体过大"));
                req.destroy();
            }
        });

        req.on("end", () => resolve(body));
        req.on("error", reject);
    });

const sendJson = (res, statusCode, data) => {
    res.statusCode = statusCode;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(data));
};

const findHeaderEndIndex = (buffer) => {
    for (let index = 0; index <= buffer.length - 4; index += 1) {
        if (
            buffer[index] === 13 &&
            buffer[index + 1] === 10 &&
            buffer[index + 2] === 13 &&
            buffer[index + 3] === 10
        ) {
            return index;
        }
    }

    return -1;
};

const decodeChunkedBody = (body) => {
    let index = 0;
    const chunks = [];

    while (index < body.length) {
        const lineEnd = body.indexOf("\r\n", index, "latin1");
        if (lineEnd === -1) break;

        const sizeText = body.toString("latin1", index, lineEnd).split(";")[0];
        const size = Number.parseInt(sizeText, 16);
        if (!Number.isFinite(size) || size < 0) break;
        if (size === 0) return Buffer.concat(chunks);

        const chunkStart = lineEnd + 2;
        chunks.push(body.subarray(chunkStart, chunkStart + size));
        index = chunkStart + size + 2;
    }

    return body;
};

const DEEPSEEK_HOST = "api.deepseek.com";
const DEEPSEEK_CHAT_COMPLETIONS_PATH = "/chat/completions";
const DEFAULT_DEEPSEEK_MODEL = "deepseek-v4-flash";

const parseDeepSeekHttpResponse = (responseBuffer) => {
    const separatorIndex = findHeaderEndIndex(responseBuffer);
    if (separatorIndex === -1) {
        throw new Error("DeepSeek 返回内容解析失败");
    }

    const headerText = responseBuffer.toString("latin1", 0, separatorIndex);
    const rawBody = responseBuffer.subarray(separatorIndex + 4);
    const headerLines = headerText.split("\r\n");
    const statusCode = Number.parseInt(headerLines[0]?.split(" ")[1] || "", 10);
    const isChunked = headerLines.some((line) => /^transfer-encoding:\s*chunked/i.test(line));
    const bodyText = (isChunked ? decodeChunkedBody(rawBody) : rawBody).toString("utf8").trim();
    let parsed = {};

    try {
        parsed = bodyText ? JSON.parse(bodyText) : {};
    } catch (error) {
        return {
            choices: [
                {
                    message: {
                        content: bodyText || "DeepSeek 已返回内容，但 HTTP 响应体无法按 JSON 解析。",
                    },
                },
            ],
        };
    }

    if (!statusCode || statusCode < 200 || statusCode >= 300) {
        throw new Error(parsed?.error?.message || `DeepSeek 请求失败，状态码: ${statusCode}`);
    }

    return parsed;
};

const postDeepSeekThroughHttpProxy = (apiKey, body, proxyUrl) =>
    new Promise((resolve, reject) => {
        let proxy;

        try {
            proxy = new URL(proxyUrl);
        } catch (error) {
            reject(new Error("DEEPSEEK_PROXY_URL 格式错误，应类似 http://127.0.0.1:7890"));
            return;
        }

        if (proxy.protocol !== "http:") {
            reject(new Error("DEEPSEEK_PROXY_URL 暂只支持 http 代理，例如 http://127.0.0.1:7890"));
            return;
        }

        let settled = false;
        let connectBuffer = "";
        const socket = net.connect(Number(proxy.port || 80), proxy.hostname);
        const finish = (error, data) => {
            if (settled) return;
            settled = true;
            socket.destroy();
            if (error) {
                reject(error);
                return;
            }
            resolve(data);
        };

        socket.setTimeout(60000, () => finish(new Error("DeepSeek 代理连接超时")));
        socket.on("error", (error) => finish(error));
        socket.on("connect", () => {
            const proxyAuth =
                proxy.username || proxy.password
                    ? `Proxy-Authorization: Basic ${Buffer.from(
                        `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`
                    ).toString("base64")}\r\n`
                    : "";

            socket.write(
                `CONNECT ${DEEPSEEK_HOST}:443 HTTP/1.1\r\n` +
                `Host: ${DEEPSEEK_HOST}:443\r\n` +
                proxyAuth +
                `Connection: keep-alive\r\n\r\n`
            );
        });

        socket.on("data", function handleConnectData(chunk) {
            connectBuffer += chunk.toString("latin1");
            const headerEnd = connectBuffer.indexOf("\r\n\r\n");
            if (headerEnd === -1) return;

            socket.off("data", handleConnectData);
            const connectHeader = connectBuffer.slice(0, headerEnd);
            const firstLine = connectHeader.split("\r\n")[0];

            if (!/^HTTP\/1\.[01] 200/.test(firstLine)) {
                finish(new Error(`代理 CONNECT 失败: ${firstLine || "未知响应"}`));
                return;
            }

            const tlsSocket = tls.connect({ socket, servername: DEEPSEEK_HOST }, () => {
                tlsSocket.write(
                    [
                        `POST ${DEEPSEEK_CHAT_COMPLETIONS_PATH} HTTP/1.1`,
                        `Host: ${DEEPSEEK_HOST}`,
                        `Authorization: Bearer ${apiKey}`,
                        "Content-Type: application/json",
                        `Content-Length: ${Buffer.byteLength(body)}`,
                        "Connection: close",
                        "",
                        body,
                    ].join("\r\n")
                );
            });

            const responseChunks = [];
            tlsSocket.setTimeout(60000, () => finish(new Error("DeepSeek 请求超时")));
            tlsSocket.on("data", (data) => {
                responseChunks.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
            });
            tlsSocket.on("error", (error) => finish(error));
            tlsSocket.on("end", () => {
                try {
                    finish(null, parseDeepSeekHttpResponse(Buffer.concat(responseChunks)));
                } catch (error) {
                    finish(error);
                }
            });
        });
    });

const postDeepSeek = (apiKey, model, payload, proxyUrl) =>
    new Promise((resolve, reject) => {
        const body = JSON.stringify({
            model,
            temperature: 0.2,
            response_format: { type: "json_object" },
            thinking: { type: "disabled" },
            messages: [
                {
                    role: "system",
                    content:
                        "你是露天矿山边坡爆破设计评估专家。请基于用户给出的爆破效果指标进行专业、简洁、可执行的中文分析。必须只返回 JSON，字段为 potentialIssues 和 improvementSuggestions。",
                },
                {
                    role: "user",
                    content: JSON.stringify({
                        task: "分析爆破效果评估结果，并分别给出潜在问题和改进建议。",
                        output: {
                            potentialIssues: "用 1-3 句话说明主要风险、短板或当前状态。",
                            improvementSuggestions: "用 1-3 句话给出可执行优化建议。",
                        },
                        data: payload,
                    }),
                },
            ],
        });

        if (proxyUrl) {
            postDeepSeekThroughHttpProxy(apiKey, body, proxyUrl).then(resolve).catch(reject);
            return;
        }

        const req = https.request(
            {
                hostname: DEEPSEEK_HOST,
                path: DEEPSEEK_CHAT_COMPLETIONS_PATH,
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                    "Content-Length": Buffer.byteLength(body),
                },
                timeout: 60000,
            },
            (res) => {
                let responseBody = "";

                res.setEncoding("utf8");
                res.on("data", (chunk) => {
                    responseBody += chunk;
                });
                res.on("end", () => {
                    let parsed = {};

                    try {
                        parsed = responseBody ? JSON.parse(responseBody) : {};
                    } catch (error) {
                        reject(new Error("DeepSeek 返回内容解析失败"));
                        return;
                    }

                    if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
                        reject(new Error(parsed?.error?.message || `DeepSeek 请求失败，状态码: ${res.statusCode}`));
                        return;
                    }

                    resolve(parsed);
                });
            }
        );

        req.on("timeout", () => {
            req.destroy(new Error("DeepSeek 请求超时"));
        });
        req.on("error", reject);
        req.write(body);
        req.end();
    });

const parseAnalysisContent = (content) => {
    const cleanContent = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
    const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
    const candidates = [cleanContent, jsonMatch?.[0]].filter(Boolean);

    for (const candidate of candidates) {
        try {
            const parsed = JSON.parse(candidate);

            return {
                potentialIssues:
                    typeof parsed?.potentialIssues === "string" && parsed.potentialIssues.trim()
                        ? parsed.potentialIssues.trim()
                        : typeof parsed?.["潜在问题"] === "string" && parsed["潜在问题"].trim()
                            ? parsed["潜在问题"].trim()
                            : "爆破方案整体合理，当前指标未发现明显风险点。",
                improvementSuggestions:
                    typeof parsed?.improvementSuggestions === "string" && parsed.improvementSuggestions.trim()
                        ? parsed.improvementSuggestions.trim()
                        : typeof parsed?.["改进建议"] === "string" && parsed["改进建议"].trim()
                            ? parsed["改进建议"].trim()
                            : "继续保持当前参数组合，并结合现场反馈动态微调。",
            };
        } catch (error) {
            // DeepSeek 偶尔会在 JSON 外包裹说明文字，这里继续尝试下一个候选内容。
        }
    }

    return {
        potentialIssues: cleanContent || "DeepSeek 已返回内容，但未能按结构化字段解析。",
        improvementSuggestions: "请结合上方返回内容复核方案；后续可继续优化提示词以稳定输出结构化结果。",
    };
};

const blastEffectAnalysisPlugin = (env) => ({
    name: "blast-effect-analysis-api",
    configureServer(server) {
        server.middlewares.use("/api/blast-effect-analysis", async (req, res) => {
            if (req.method !== "POST") {
                sendJson(res, 405, { message: "仅支持 POST 请求" });
                return;
            }

            try {
                const apiKey = process.env.DEEPSEEK_API_KEY || env.DEEPSEEK_API_KEY;
                const model = process.env.DEEPSEEK_MODEL || env.DEEPSEEK_MODEL || DEFAULT_DEEPSEEK_MODEL;
                const proxyUrl =
                    process.env.DEEPSEEK_PROXY_URL ||
                    env.DEEPSEEK_PROXY_URL ||
                    process.env.HTTPS_PROXY ||
                    process.env.HTTP_PROXY ||
                    env.HTTPS_PROXY ||
                    env.HTTP_PROXY;

                if (!apiKey) {
                    sendJson(res, 500, { message: "未配置 DEEPSEEK_API_KEY，无法调用 DeepSeek 分析接口" });
                    return;
                }

                const rawBody = await readRequestBody(req);
                const payload = rawBody ? JSON.parse(rawBody) : {};
                const result = await postDeepSeek(apiKey, model, payload, proxyUrl);
                const content = result?.choices?.[0]?.message?.content;

                if (!content) {
                    sendJson(res, 502, { message: "DeepSeek 未返回可用分析内容" });
                    return;
                }

                sendJson(res, 200, parseAnalysisContent(content));
            } catch (error) {
                sendJson(res, 500, { message: error?.message || "调用 DeepSeek 分析接口失败" });
            }
        });
    },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");

    return {
        plugins: [react(), tsconfigPaths(), blastEffectAnalysisPlugin(env)],
        css: {
            postcss: {
                plugins: [
                    require('tailwindcss'),
                    require('autoprefixer'),
                ]
            }
        },
        server: {
            proxy: {
                '/chat': {
                    target: 'http://212.64.29.33:1126',
                    changeOrigin: true,
                    rewrite: (path) => path.replace(/^\/chat/, '')
                },
                '/generate_holes': {
                    target: 'http://127.0.0.1:5000',
                    changeOrigin: true
                }
            }
        },
    };
});
