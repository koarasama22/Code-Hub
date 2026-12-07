import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const rateLimitScript = [
  "local minute = redis.call('INCR', KEYS[1])",
  "if minute == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end",
  "if minute > tonumber(ARGV[4]) then return {minute, 0, 0, 1} end",
  "local daily = redis.call('INCR', KEYS[2])",
  "if daily == 1 then redis.call('EXPIRE', KEYS[2], ARGV[2]) end",
  "if daily > tonumber(ARGV[5]) then return {minute, daily, 0, 2} end",
  "local global = redis.call('INCR', KEYS[3])",
  "if global == 1 then redis.call('EXPIRE', KEYS[3], ARGV[3]) end",
  "if global > tonumber(ARGV[6]) then return {minute, daily, global, 3} end",
  "return {minute, daily, global, 0}"
].join("\n");

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers }
  });
}

async function enforceLimits(request: NextRequest) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken || !redisUrl.startsWith("https://")) {
    return json({ error: "公開AIは現在準備中です。管理者が利用制限サービスを設定する必要があります。" }, 503);
  }

  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip || ip.length > 100) {
    return json({ error: "接続元を確認できませんでした。" }, 400);
  }

  const digest = createHash("sha256")
    .update((process.env.RATE_LIMIT_SALT || redisToken) + ":" + ip)
    .digest("hex");

  try {
    const redisResponse = await fetch(redisUrl, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + redisToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify([
        "EVAL",
        rateLimitScript,
        "3",
        "zeno:minute:" + digest,
        "zeno:ipday:" + digest,
        "zeno:globalday",
        "60",
        "86400",
        "86400",
        "5",
        "20",
        process.env.OPENAI_DAILY_REQUEST_LIMIT || "100"
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(3000)
    });

    if (!redisResponse.ok) throw new Error("Rate-limit service unavailable");
    const redisData = await redisResponse.json();
    const counts = redisData?.result;
    if (!Array.isArray(counts) || counts.length !== 4) throw new Error("Invalid rate-limit response");

    const [minuteCount, dailyCount, globalCount, blocked] = counts.map(Number);
    if (blocked === 1) return json({ error: "利用回数が上限に達しました。1分ほど待ってから再試行してください。" }, 429, { "Retry-After": "60" });
    if (blocked === 2) return json({ error: "本日の利用上限に達しました。時間をおいて再度ご利用ください。" }, 429);
    if (blocked === 3) return json({ error: "ZENO AI全体の日次利用上限に達しました。翌日以降に再度お試しください。" }, 429);

    return null;
  } catch {
    return json({ error: "利用制限サービスに接続できません。安全のためAI APIを一時停止しています。" }, 503);
  }
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (!origin || new URL(origin).host !== request.nextUrl.host) {
      return json({ error: "このリクエストは許可されていません。" }, 403);
    }

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > 16000) return json({ error: "リクエストが大きすぎます。" }, 413);

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 16000) return json({ error: "リクエストが大きすぎます。" }, 413);

    let body: any;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return json({ error: "リクエスト形式が正しくありません。" }, 400);
    }

    const mode = body?.mode;
    const messages = body?.messages;
    if (!["chat", "agent"].includes(mode) || !Array.isArray(messages) || messages.length === 0 || messages.length > 12) {
      return json({ error: "メッセージ形式が正しくありません。" }, 400);
    }

    const input: Message[] = [];
    let totalCharacters = 0;
    for (const message of messages) {
      if (!["user", "assistant"].includes(message?.role) || typeof message?.content !== "string") {
        return json({ error: "メッセージ形式が正しくありません。" }, 400);
      }
      const content = message.content.trim();
      if (!content || content.length > 4000) return json({ error: "1メッセージは4000文字以内で入力してください。" }, 400);
      totalCharacters += content.length;
      input.push({ role: message.role, content });
    }
    if (totalCharacters > 10000) return json({ error: "会話全体が長すぎます。メッセージを短くしてください。" }, 413);

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return json({ error: "AI APIがまだ設定されていません。" }, 503);

    const limited = await enforceLimits(request);
    if (limited) return limited;

    const instructions = mode === "agent"
      ? "あなたはZENO AI Agentです。日本語で安全かつ現実的な作業計画を5〜8個、番号付きで作成してください。前置きは不要です。違法行為、危険な行為、他人のデータへの無断アクセスを提案しないでください。"
      : "あなたはZENO AIです。日本語で正確かつ分かりやすく回答してください。不明な点は推測せず、不明と伝えてください。";

    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6-luna",
        instructions,
        input,
        max_output_tokens: 350,
        store: false
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000)
    });

    const result = await upstream.json();
    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : 502;
      return json({ error: status === 429 ? "AIの利用が集中しています。しばらくしてから再試行してください。" : "AIサービスへの接続に失敗しました。" }, status);
    }

    const text = typeof result.output_text === "string"
      ? result.output_text
      : (result.output || []).flatMap((item: any) => item.content || []).filter((item: any) => item.type === "output_text").map((item: any) => item.text).join("\n");

    return json({ text });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "AIの応答がタイムアウトしました。もう一度お試しください。"
      : "サーバーエラーが発生しました。";
    return json({ error: message }, 500);
  }
}
