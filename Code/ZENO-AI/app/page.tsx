"use client";

import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Bot, MessageSquare, LayoutDashboard, Settings, Cpu, ArrowUpRight, ShieldCheck, Zap, Download, Upload, Play, RotateCcw, Trash2 } from "lucide-react";

type Module = "home" | "chat" | "agent" | "model" | "settings";
type ChatMessage = { role: "user" | "assistant"; text: string };
type ModelMessage = { role: "system" | "user" | "assistant"; content: string };
type AgentStep = { text: string; done: boolean };
type TinyModel = {
  transitions: Record<string, Record<string, number>>;
  frequencies: Record<string, number>;
  characters: number;
  vocabulary: number;
  contexts: number;
  accuracy: number;
  trainedAt: string;
};

const MODEL_ID = "onnx-community/SmolLM2-135M-Instruct-ONNX-GQA";
const DATASET_KEY = "zeno-ai-dataset-v1";
const TINY_MODEL_KEY = "zeno-ai-tiny-model-v1";

const modules = [
  { id: "chat" as const, title: "AI Chat", label: "01 / CONVERSATION", description: "ローカルAIモデルと会話する。質問、文章作成、要約、コードの相談に対応。", icon: MessageSquare },
  { id: "agent" as const, title: "AI Agent", label: "02 / WORKFLOW", description: "目標をAIで具体的な手順に分解し、進捗を管理する。", icon: Bot },
  { id: "model" as const, title: "Model Lab", label: "03 / EXPERIMENT", description: "独自データで小型の文字予測モデルを学習・評価する。", icon: BrainCircuit }
];

function trainTinyModel(source: string): TinyModel {
  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const text = lines.join("\n");
  if (text.length < 30) throw new Error("学習データが少なすぎます。30文字以上を入力してください。");
  const transitions: Record<string, Record<string, number>> = {};
  const frequencies: Record<string, number> = {};
  let total = 0;
  for (const line of lines) {
    const chars = Array.from(line);
    for (let i = 0; i < chars.length; i++) {
      const char = chars[i];
      frequencies[char] = (frequencies[char] || 0) + 1;
      total++;
      if (i >= 2) {
        const context = chars[i - 2] + chars[i - 1];
        const bucket = transitions[context] || (transitions[context] = {});
        bucket[char] = (bucket[char] || 0) + 1;
      }
    }
  }
  let correct = 0;
  let tested = 0;
  for (const line of lines) {
    const chars = Array.from(line);
    for (let i = 2; i < chars.length; i++) {
      const bucket = transitions[chars[i - 2] + chars[i - 1]];
      const best = Object.entries(bucket || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (best === chars[i]) correct++;
      tested++;
    }
  }
  return {
    transitions,
    frequencies,
    characters: total,
    vocabulary: Object.keys(frequencies).length,
    contexts: Object.keys(transitions).length,
    accuracy: tested ? Math.round((correct / tested) * 100) : 0,
    trainedAt: new Date().toLocaleString("ja-JP")
  };
}

function generateTinyText(model: TinyModel, seed: string, length: number): string {
  const chars = Array.from(seed);
  if (chars.length < 2) throw new Error("最初の文字を2文字以上入力してください。");
  const output = [...chars];
  const frequencyEntries = Object.entries(model.frequencies);
  for (let i = 0; i < length; i++) {
    const context = output.slice(-2).join("");
    const options = Object.entries(model.transitions[context] || {});
    const pool = options.length ? options : frequencyEntries;
    if (!pool.length) break;
    const total = pool.reduce((sum, item) => sum + item[1], 0);
    let pick = Math.random() * total;
    let next = pool[0][0];
    for (const [char, count] of pool) {
      pick -= count;
      if (pick <= 0) {
        next = char;
        break;
      }
    }
    output.push(next);
  }
  return output.join("");
}

export default function Home() {
  const [active, setActive] = useState<Module>("home");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [dataset, setDataset] = useState("ZENO AI は無料のローカル AI プロジェクトです。\nユーザーのデータはブラウザ内で扱います。\nAI Agent は目標を整理し、実行可能な手順を提案します。\nModel Lab ではデータから文字の並び方を学習します。");
  const [agentGoal, setAgentGoal] = useState("");
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [agentStatus, setAgentStatus] = useState("");
  const [agentError, setAgentError] = useState("");
  const [modelStatus, setModelStatus] = useState<"not-loaded" | "loading" | "ready" | "error">("not-loaded");
  const [modelProgress, setModelProgress] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [apiMode, setApiMode] = useState(true);
  const [modelError, setModelError] = useState("");
  const [tinyModel, setTinyModel] = useState<TinyModel | null>(null);
  const [trainingStatus, setTrainingStatus] = useState("");
  const [trainingError, setTrainingError] = useState("");
  const [seed, setSeed] = useState("ZENO AI");
  const [generatedSample, setGeneratedSample] = useState("");
  const [sampleLength, setSampleLength] = useState("120");
  const generatorRef = useRef<any>(null);
  const loadingRef = useRef<Promise<any> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const title = active === "home" ? "Your AI workspace" : active === "chat" ? "AI Chat" : active === "agent" ? "AI Agent" : active === "model" ? "Model Lab" : "Settings";

  useEffect(() => {
    try {
      const savedApiMode = localStorage.getItem("zeno-ai-api-mode-v1");
      if (savedApiMode !== null) setApiMode(savedApiMode === "true");
      const savedDataset = localStorage.getItem(DATASET_KEY);
      const savedModel = localStorage.getItem(TINY_MODEL_KEY);
      if (savedDataset) setDataset(savedDataset);
      if (savedModel) setTinyModel(JSON.parse(savedModel) as TinyModel);
    } catch {
      setTrainingStatus("保存データを読み込めませんでした。");
    }
  }, []);

  const updateDataset = (value: string) => {
    setDataset(value);
    try {
      localStorage.setItem(DATASET_KEY, value);
    } catch {
      setTrainingStatus("ブラウザの保存容量が不足しています。");
    }
  };

  const loadModel = async () => {
    if (generatorRef.current) return generatorRef.current;
    if (loadingRef.current) return loadingRef.current;
    setModelStatus("loading");
    setModelError("");
    setModelProgress("モデルの準備を開始しています...");
    const task = (async () => {
      try {
        const { pipeline } = await import("@huggingface/transformers");
        const generator = await pipeline("text-generation", MODEL_ID, {
          dtype: "q4",
          progress_callback: (progress: any) => {
            if (progress.status === "progress" && typeof progress.progress === "number") {
              setModelProgress(progress.file ? progress.file + " · " + Math.round(progress.progress) + "%" : Math.round(progress.progress) + "%");
            } else if (progress.status === "done") {
              setModelProgress("モデルデータを準備しました");
            } else if (progress.status === "initiate") {
              setModelProgress("ダウンロード中: " + (progress.file || "モデルファイル"));
            }
          }
        } as any);
        generatorRef.current = generator;
        setModelStatus("ready");
        setModelProgress("モデル読み込み完了");
        return generator;
      } catch (error) {
        console.error(error);
        setModelStatus("error");
        setModelError(error instanceof Error ? error.message : "モデルを読み込めませんでした。");
        setModelProgress("");
        throw error;
      } finally {
        loadingRef.current = null;
      }
    })();
    loadingRef.current = task;
    return task;
  };

  const sendMessage = async () => {
    const value = prompt.trim();
    if (!value || isGenerating) return;
    setPrompt("");
    const nextMessages = [...messages, { role: "user" as const, text: value }];
    setMessages([...nextMessages, { role: "assistant", text: "" }]);
    setIsGenerating(true);
    try {
      if (apiMode) {
        const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "chat", messages: nextMessages.slice(-8).map(message => ({ role: message.role, content: message.text })) }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "OpenAI APIへの接続に失敗しました。");
        setMessages(old => { const updated = [...old]; const last = updated[updated.length - 1]; if (last?.role === "assistant") updated[updated.length - 1] = { ...last, text: data.text || "回答を取得できませんでした。" }; return updated; });
        return;
      }
      const generator = await loadModel();
      const conversation: ModelMessage[] = [
        { role: "system", content: "あなたはZENO AIです。日本語で、正確で分かりやすく簡潔に回答してください。分からないことは推測せず、分からないと伝えてください。" },
        ...nextMessages.slice(-8).map(message => ({ role: message.role, content: message.text }))
      ];
      const { TextStreamer } = await import("@huggingface/transformers");
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (token: string) => {
          setMessages(old => {
            const updated = [...old];
            const last = updated[updated.length - 1];
            if (last?.role === "assistant") updated[updated.length - 1] = { ...last, text: last.text + token };
            return updated;
          });
        }
      });
      const result = await generator(conversation, { max_new_tokens: 96, temperature: 0.7, streamer });
      const generated = result?.[0]?.generated_text;
      const finalText = Array.isArray(generated) ? generated[generated.length - 1]?.content : generated;
      if (typeof finalText === "string") {
        setMessages(old => {
          const updated = [...old];
          const last = updated[updated.length - 1];
          if (last?.role === "assistant" && !last.text.trim()) updated[updated.length - 1] = { ...last, text: finalText };
          return updated;
        });
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "不明なエラー";
      setMessages(old => {
        const updated = [...old];
        const last = updated[updated.length - 1];
        if (last?.role === "assistant") updated[updated.length - 1] = { ...last, text: "エラー: " + detail };
        return updated;
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const createAgentPlan = async () => {
    const goal = agentGoal.trim();
    if (!goal || isGenerating) return;
    setAgentSteps([]);
    setAgentError("");
    setAgentStatus("AIモデルを準備しています...");
    setIsGenerating(true);
    try {
      if (apiMode) {
        setAgentStatus("OpenAI APIで計画を作成しています...");
        const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "agent", messages: [{ role: "user", content: "安全で現実的な作業計画を日本語で5〜8個、番号付きで作成してください。前置きは不要です。目標: " + goal }] }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "OpenAI APIへの接続に失敗しました。");
        const raw = String(data.text || "");
        const steps = raw.split(/\r?\n/).map((line: string) => line.match(/^\s*\d+[.)、:]\s*(.+)$/)?.[1]?.trim()).filter((line: string | undefined): line is string => Boolean(line && line.length > 3)).slice(0, 8).map((text: string) => ({ text, done: false }));
        if (!steps.length) throw new Error("計画を読み取れませんでした。もう一度実行してください。");
        setAgentSteps(steps);
        setAgentStatus("OpenAI APIで計画を作成しました。内容を確認してください。");
        return;
      }
      const generator = await loadModel();
      setAgentStatus("目標を分析して計画を作成しています...");
      const instruction = [
        "あなたはZENO AI Agentです。ユーザーの目標を達成するための現実的で安全な作業計画を日本語で作ってください。",
        "5〜8個の具体的な手順を出してください。",
        "各手順は必ず「1. 手順」の形式で1行ずつ書いてください。前置きや結論は不要です。",
        "不明な条件がある場合は、最初の手順で確認事項を整理してください。",
        "危険な作業、違法行為、他人のデータへの無断アクセスは提案しないでください。",
        "目標: " + goal
      ].join("\n");
      const result = await generator([
        { role: "system", content: "あなたはZENO AI Agentです。日本語で、具体的で安全な作業計画を作成してください。各手順は必ず番号付きで1行ずつ出力し、前置きは不要です。" },
        { role: "user", content: instruction }
      ], { max_new_tokens: 160, temperature: 0.35 });
      const generated = result?.[0]?.generated_text;
      const raw = Array.isArray(generated) ? String(generated[generated.length - 1]?.content || "") : String(generated || "");
      const numbered = raw.split(/\r?\n/).map((line: string) => line.match(/^\s*\d+[.)、:]\s*(.+)$/)?.[1]?.trim()).filter((line: string | undefined): line is string => Boolean(line && line.length > 3));
      const fallback = raw.split(/\r?\n/).map((line: string) => line.replace(/^\s*(?:[-*•])\s*/, "").trim()).filter((line: string) => line.length > 3 && !line.includes("あなたはZENO AI"));
      const steps = (numbered.length ? numbered : fallback).slice(0, 8).map((text: string) => ({ text, done: false }));
      if (!steps.length) throw new Error("計画を読み取れませんでした。もう一度実行してください。");
      setAgentSteps(steps);
      setAgentStatus("計画を作成しました。内容を確認し、終わった手順にチェックしてください。");
    } catch (error) {
      setAgentError(error instanceof Error ? error.message : "計画の作成に失敗しました。");
      setAgentStatus("");
    } finally {
      setIsGenerating(false);
    }
  };

  const trainModel = () => {
    setTrainingError("");
    setTrainingStatus("データを学習しています...");
    setGeneratedSample("");
    try {
      const trained = trainTinyModel(dataset);
      setTinyModel(trained);
      localStorage.setItem(TINY_MODEL_KEY, JSON.stringify(trained));
      setTrainingStatus("学習が完了しました。");
    } catch (error) {
      setTrainingError(error instanceof Error ? error.message : "学習に失敗しました。");
      setTrainingStatus("");
    }
  };

  const generateSample = () => {
    if (!tinyModel) return;
    try {
      const result = generateTinyText(tinyModel, seed, Math.max(10, Math.min(500, Number(sampleLength) || 120)));
      setGeneratedSample(result);
    } catch (error) {
      setTrainingError(error instanceof Error ? error.message : "文章を生成できませんでした。");
    }
  };

  const exportDataset = () => {
    const blob = new Blob([dataset], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "zeno-ai-dataset.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  const importDataset = async (file?: File) => {
    if (!file) return;
    updateDataset(await file.text());
    setTrainingStatus("データセットを読み込みました。再学習するとモデルに反映されます。");
    setTinyModel(null);
    localStorage.removeItem(TINY_MODEL_KEY);
  };

  const resetChat = () => setMessages([]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">Z</div><div><div className="brand-name">ZENO AI</div><div className="brand-sub">PERSONAL AI WORKSPACE</div></div></div>
        <div><div className="nav-label">WORKSPACE</div><nav className="nav">
          <button className={active === "home" ? "active" : ""} onClick={() => setActive("home")}><LayoutDashboard size={17}/>Dashboard</button>
          <button className={active === "chat" ? "active" : ""} onClick={() => setActive("chat")}><MessageSquare size={17}/>AI Chat</button>
          <button className={active === "agent" ? "active" : ""} onClick={() => setActive("agent")}><Bot size={17}/>AI Agent</button>
          <button className={active === "model" ? "active" : ""} onClick={() => setActive("model")}><BrainCircuit size={17}/>Model Lab</button>
        </nav></div>
        <div><div className="nav-label">PREFERENCES</div><nav className="nav"><button className={active === "settings" ? "active" : ""} onClick={() => setActive("settings")}><Settings size={17}/>Settings</button></nav></div>
        <div className="sidebar-bottom"><div style={{fontSize:12,fontWeight:700}}>SYSTEM STATUS</div><div className="status-line"><span><i className="dot"/>{apiMode ? "OpenAI API" : "Browser AI"}</span><span>{apiMode ? "READY" : modelStatus === "ready" ? "READY" : modelStatus === "loading" ? "LOADING" : modelStatus === "error" ? "ERROR" : "IDLE"}</span></div><div className="status-line"><span>External API</span><span>{apiMode ? "ON" : "OFF"}</span></div></div>
      </aside>
      <main>
        <div className="topbar"><div className="eyebrow">ZENO AI / {active.toUpperCase()}</div><div className="pill"><ShieldCheck size={12} style={{display:"inline",marginRight:6}}/>PUBLIC API · PROTECTED</div></div>
        <h1>{title}</h1>
        <p className="subtitle">{active === "home" ? "Chat・Agent・Model Labをひとつに。公開利用向けの利用制限を備えたAIワークスペース。" : "ブラウザ内で動作する無料AIワークスペース。"}</p>

        {active === "home" && <>
          <section className="hero"><div className="eyebrow">BUILD / LEARN / CREATE</div><h2>Intelligence, on your terms.</h2><p>ZENO AI は誰でも利用できるAIワークスペースです。AI ChatとAI Agentは、サーバー側で保護されたOpenAI APIを利用します。</p><div className="row"><span className="pill">Browser-based AI</span><span className="pill">Open-source first</span><span className="pill">Local data</span></div></section>
          <div className="cards">{modules.map(item => { const Icon = item.icon; return <article className="card" key={item.id}><div className="card-icon"><Icon size={21}/></div><div className="eyebrow">{item.label}</div><h3>{item.title}</h3><p>{item.description}</p><button onClick={() => setActive(item.id)}>Open module <ArrowUpRight size={14} style={{display:"inline",verticalAlign:"middle"}}/></button></article>; })}</div>
          <div className="section-title">PROJECT PRINCIPLES</div><div className="info-grid"><div className="info"><strong><ShieldCheck size={15} style={{display:"inline",marginRight:7,color:"#86efac"}}/>Protected API</strong><span>IP制限・全体上限・サーバー側キー管理。</span></div><div className="info"><strong><Cpu size={15} style={{display:"inline",marginRight:7,color:"#a78bfa"}}/>Private keys</strong><span>APIキーをブラウザへ公開しない設計。</span></div><div className="info"><strong><Zap size={15} style={{display:"inline",marginRight:7,color:"#67e8f9"}}/>Usage controls</strong><span>入力文字数・出力トークン・回数を制限。</span></div></div>
        </>}

        {active === "chat" && <section className="workspace"><div className="workspace-head"><strong><MessageSquare size={16} style={{display:"inline",marginRight:8}}/>Conversation</strong><div className="row"><span className="pill">{apiMode ? "MODEL: OpenAI API" : "MODEL: SmolLM2 135M · " + (modelStatus === "ready" ? "READY" : modelStatus === "loading" ? "LOADING" : modelStatus === "error" ? "ERROR" : "NOT LOADED")}</span><button className="primary" style={{marginTop:0}} onClick={() => { const next = !apiMode; setApiMode(next); localStorage.setItem("zeno-ai-api-mode-v1", String(next)); }} disabled={isGenerating}> {apiMode ? "OpenAI API: ON" : "Browser AI: ON"} </button><button className="primary" style={{marginTop:0}} onClick={() => loadModel().catch(() => {})} disabled={apiMode || modelStatus === "loading" || modelStatus === "ready"}>{modelStatus === "loading" ? "Loading..." : modelStatus === "ready" ? "Loaded" : "Load free model"}</button><button className="primary" style={{marginTop:0}} onClick={resetChat} disabled={!messages.length || isGenerating}>Clear</button></div></div>{modelStatus === "loading" && <div className="model-progress">{modelProgress}</div>}{modelStatus === "error" && <div className="model-error">モデルの読み込みに失敗しました: {modelError}</div>}<div className="workspace-body">{messages.length === 0 ? <div className="muted" style={{margin:"auto",textAlign:"center",lineHeight:2}}>こんにちは。ZENO AI Chat です。<br/>「Load free model」を押して軽量モデルを読み込んでください。</div> : messages.map((m,i) => <div className={"message " + m.role} key={i}>{m.text || (isGenerating && i === messages.length - 1 ? "考えています..." : "")}</div>)}</div>{apiMode && <div className="model-progress">入力内容はAIの回答生成のためOpenAI APIへ送信されます。個人情報や秘密情報を入力しないでください。</div>}<div className="composer"><textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => {if(e.key === "Enter" && !e.shiftKey){e.preventDefault();sendMessage();}}} placeholder="メッセージを入力..." disabled={isGenerating}/><button className="primary" onClick={sendMessage} disabled={isGenerating || !prompt.trim()}>{isGenerating ? "Thinking..." : "Send"}</button></div></section>}

        {active === "agent" && <div className="panel"><h3><Bot size={17} style={{display:"inline",marginRight:8}}/>AI task planner</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>ZENO AIが目標を分析し、具体的な作業手順を提案します。手順の進捗をチェックできます。実際の操作や外部サービスへの送信は行いません。</p>{apiMode && <p className="model-progress" style={{borderRadius:8}}>入力した目標は回答生成のためOpenAI APIへ送信されます。個人情報や秘密情報を入力しないでください。</p>}<textarea className="field" rows={4} value={agentGoal} onChange={e => setAgentGoal(e.target.value)} placeholder="例：MinecraftのPvPマップを作り、友達と遊べる状態にする"/><div className="row" style={{marginTop:12}}><button className="primary" style={{marginTop:0}} onClick={createAgentPlan} disabled={!agentGoal.trim() || isGenerating}>{isGenerating ? "Creating..." : "Create AI plan"}</button><button className="primary" style={{marginTop:0}} onClick={() => {setAgentSteps([]);setAgentStatus("");setAgentError("");}} disabled={!agentSteps.length && !agentError}>Reset</button></div>{agentStatus && <p className="model-progress" style={{marginTop:14,borderRadius:8}}>{agentStatus}</p>}{agentError && <p className="model-error" style={{marginTop:14,borderRadius:8}}>{agentError}</p>}{agentSteps.length > 0 && <div style={{marginTop:20}}><div className="status-line"><strong>Proposed steps</strong><span>{agentSteps.filter(step => step.done).length} / {agentSteps.length} completed</span></div><div style={{height:7,background:"#252d40",borderRadius:8,overflow:"hidden",marginTop:10}}><div style={{height:"100%",width:(agentSteps.filter(step => step.done).length / agentSteps.length * 100) + "%",background:"#a78bfa",transition:"width .2s"}}/></div>{agentSteps.map((step,i)=><label className="info" style={{marginTop:9,display:"flex",gap:10,alignItems:"flex-start",cursor:"pointer"}} key={i}><input type="checkbox" checked={step.done} onChange={e => setAgentSteps(old => old.map((item,index) => index === i ? {...item,done:e.target.checked} : item))}/><span style={{fontSize:13,color:step.done ? "#8993a8" : "#edf1fa",textDecoration:step.done ? "line-through" : "none"}}><strong>STEP {i+1}</strong><br/>{step.text}</span></label>)}</div>}</div>}

        {active === "model" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14}}><section className="panel"><h3><BrainCircuit size={17} style={{display:"inline",marginRight:8}}/>Dataset workspace</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>1行を1つの文章として入力します。日本語も利用できます。データセットはこのブラウザに保存され、外部サーバーには送信されません。</p><textarea className="field" rows={12} value={dataset} onChange={e => updateDataset(e.target.value)}/><div className="status-line"><span>{Array.from(dataset).length} characters · {dataset.split(/\r?\n/).filter(line => line.trim()).length} lines</span><span>Browser storage</span></div><div className="row" style={{marginTop:13}}><button className="primary" style={{marginTop:0}} onClick={exportDataset}><Download size={14} style={{display:"inline",marginRight:6}}/>Export .txt</button><button className="primary" style={{marginTop:0}} onClick={() => fileInputRef.current?.click()}><Upload size={14} style={{display:"inline",marginRight:6}}/>Import .txt</button><input ref={fileInputRef} type="file" accept=".txt,text/plain" hidden onChange={e => importDataset(e.target.files?.[0])}/><button className="primary" style={{marginTop:0}} onClick={() => updateDataset("")}><Trash2 size={14} style={{display:"inline",marginRight:6}}/>Clear</button></div></section><section className="panel"><h3>Train your tiny model</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>入力した文章から「2文字の並びの次に出やすい文字」を数える文字単位の統計モデルを学習します。大規模AIの追加学習ではなく、仕組みを理解するための小型モデルです。</p><button className="primary" style={{marginTop:4}} onClick={trainModel} disabled={dataset.trim().length < 30}><Play size={14} style={{display:"inline",marginRight:6}}/>Train model</button>{trainingStatus && <p className="model-progress" style={{marginTop:12,borderRadius:8}}>{trainingStatus}</p>}{trainingError && <p className="model-error" style={{marginTop:12,borderRadius:8}}>{trainingError}</p>}{tinyModel && <><div className="section-title">MODEL METRICS</div><div className="info-grid" style={{gridTemplateColumns:"repeat(2,minmax(0,1fr))"}}><div className="info"><strong>{tinyModel.characters}</strong><span>Training characters</span></div><div className="info"><strong>{tinyModel.vocabulary}</strong><span>Unique characters</span></div><div className="info"><strong>{tinyModel.contexts}</strong><span>Learned contexts</span></div><div className="info"><strong>{tinyModel.accuracy}%</strong><span>In-training next-char match</span></div></div><p className="muted" style={{fontSize:10,marginTop:10}}>学習日時: {tinyModel.trainedAt} · 一致率は学習データ上の簡易指標で、未知の文章への性能を示すものではありません。</p><div className="section-title">GENERATE SAMPLE</div><label className="muted" style={{fontSize:11}}>Starting text</label><input className="field" value={seed} onChange={e => setSeed(e.target.value)} style={{marginTop:6}}/><div className="row" style={{marginTop:9}}><input className="field" type="number" min="10" max="500" value={sampleLength} onChange={e => setSampleLength(e.target.value)} style={{maxWidth:110}}/><button className="primary" style={{marginTop:0}} onClick={generateSample}><Play size={14} style={{display:"inline",marginRight:6}}/>Generate</button><button className="primary" style={{marginTop:0}} onClick={() => {setGeneratedSample("");setTrainingError("");}}><RotateCcw size={14}/></button></div>{generatedSample && <pre style={{marginTop:12}}>{generatedSample}</pre>}</>}</section></div>}

        {active === "settings" && <div className="panel"><h3>Privacy & runtime</h3><div className="status-line"><span>OpenAI API mode</span><strong>{apiMode ? "Enabled" : "Disabled"}</strong></div><div className="status-line"><span>API key</span><strong>Server only</strong></div><div className="status-line"><span>Per-IP limit</span><strong>5 / minute · 20 / day</strong></div><div className="status-line"><span>Global limit</span><strong>100 / day</strong></div><div className="status-line"><span>Rate-limit storage</span><strong>Upstash Redis required</strong></div><div className="status-line"><span>Browser inference</span><strong>{modelStatus === "ready" ? "Ready" : "Available"}</strong></div><div className="status-line"><span>Dataset storage</span><strong>Browser localStorage</strong></div><div className="status-line"><span>Cloud data storage</span><strong>Not configured</strong></div><p className="muted" style={{fontSize:12,lineHeight:1.8,marginTop:18}}>AI ChatとAgentはサーバー経由でOpenAIに接続します。APIキーとRedis認証情報はVercelの環境変数に保存し、ブラウザには公開しません。公開利用にはIPごとの回数制限とサイト全体の日次上限を適用します。ブラウザモードではHugging Faceモデルを端末内で実行します。Model Labのデータセットと小型モデルはこのブラウザ内に保存されます。ブラウザデータを消去すると保存内容も消える場合があります。</p></div>}
        <footer className="muted" style={{fontSize:10,marginTop:32}}>ZENO AI · EARLY DEVELOPMENT BUILD · 0.3.0</footer>
      </main>
    </div>
  );
}
