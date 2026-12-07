import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OPENAI_API_KEYがVercelに設定されていません。環境変数を設定して再デプロイしてください。" }, { status: 503 });
    }

    const body = await request.json();
    const messages = body?.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30) {
      return NextResponse.json({ error: "メッセージ形式が正しくありません。" }, { status: 400 });
    }

    const input: Message[] = messages.map((message: any) => {
      if (!["system", "user", "assistant"].includes(message?.role) || typeof message?.content !== "string") {
        throw new Error("メッセージ形式が正しくありません。");
      }
      return { role: message.role, content: message.content.slice(0, 12000) };
    });

    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
        input,
        max_output_tokens: 700
      }),
      cache: "no-store"
    });

    const result = await upstream.json();
    if (!upstream.ok) {
      const message = result?.error?.message || "OpenAI APIでエラーが発生しました。";
      return NextResponse.json({ error: message }, { status: upstream.status });
    }

    const text = typeof result.output_text === "string"
      ? result.output_text
      : (result.output || []).flatMap((item: any) => item.content || []).filter((item: any) => item.type === "output_text").map((item: any) => item.text).join("\\n");

    return NextResponse.json({ text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "サーバーエラーが発生しました。";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
