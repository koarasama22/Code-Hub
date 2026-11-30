"use client";

import { useRef, useState } from "react";
import { BrainCircuit, Bot, MessageSquare, LayoutDashboard, Settings, Cpu, ArrowUpRight, ShieldCheck, Zap } from "lucide-react";

type Module = "home" | "chat" | "agent" | "model" | "settings";
type ChatMessage = { role: "user" | "assistant"; text: string };
type ModelMessage = { role: "system" | "user" | "assistant"; content: string };

const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";

const modules = [
  { id: "chat" as const, title: "AI Chat", label: "01 / CONVERSATION", description: "ローカルAIモデルと会話する。質問、文章作成、要約、コードの相談に対応。", icon: MessageSquare },
  { id: "agent" as const, title: "AI Agent", label: "02 / WORKFLOW", description: "目標を小さなタスクに分解し、確認しながら順番に実行する。", icon: Bot },
  { id: "model" as const, title: "Model Lab", label: "03 / EXPERIMENT", description: "独自データセットの作成、小型モデルの学習実験、評価を行う。", icon: BrainCircuit }
];

export default function Home() {
  const [active, setActive] = useState<Module>("home");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [dataset, setDataset] = useState("ZENO AI は無料のローカル AI プロジェクトです。\nユーザーのデータはブラウザ内で扱います。");
  const [agentGoal, setAgentGoal] = useState("");
  const [agentSteps, setAgentSteps] = useState<string[]>([]);
  const [modelStatus, setModelStatus] = useState<"not-loaded" | "loading" | "ready" | "error">("not-loaded");
  const [modelProgress, setModelProgress] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [modelError, setModelError] = useState("");
  const generatorRef = useRef<any>(null);

  const title = active === "home" ? "Your AI workspace" : active === "chat" ? "AI Chat" : active === "agent" ? "AI Agent" : active === "model" ? "Model Lab" : "Settings";

  const loadModel = async () => {
    if (generatorRef.current || modelStatus === "loading") return;
    setModelStatus("loading");
    setModelError("");
    setModelProgress("モデルの準備を開始しています...");
    try {
      const { pipeline } = await import("@huggingface/transformers");
      generatorRef.current = await pipeline("text-generation", MODEL_ID, {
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
      setModelStatus("ready");
      setModelProgress("モデル読み込み完了");
    } catch (error) {
      console.error(error);
      setModelStatus("error");
      setModelError(error instanceof Error ? error.message : "モデルを読み込めませんでした。");
      setModelProgress("");
    }
  };

  const sendMessage = async () => {
    const value = prompt.trim();
    if (!value || isGenerating) return;
    setPrompt("");
    const nextMessages = [...messages, { role: "user" as const, text: value }];
    setMessages([...nextMessages, { role: "assistant", text: "" }]);
    setIsGenerating(true);
    try {
      if (!generatorRef.current) await loadModel();
      if (!generatorRef.current) throw new Error("モデルを読み込めませんでした。エラー表示を確認してください。");
      const conversation: ModelMessage[] = [
        { role: "system", content: "あなたはZENO AIです。日本語で、正確で分かりやすく簡潔に回答してください。分からないことは推測せず、分からないと伝えてください。" },
        ...nextMessages.slice(-12).map(message => ({ role: message.role, content: message.text }))
      ];
      const { TextStreamer } = await import("@huggingface/transformers");
      const streamer = new TextStreamer(generatorRef.current.tokenizer, {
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
      const result = await generatorRef.current(conversation, {
        max_new_tokens: 180,
        temperature: 0.7,
        streamer
      });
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
      console.error(error);
      const detail = error instanceof Error ? error.message : "不明なエラー";
      setMessages(old => {
        const updated = [...old];
        const last = updated[updated.length - 1];
        if (last?.role === "assistant") updated[updated.length - 1] = { ...last, text: "エラー: " + detail };
        return updated;
      });
      if (!generatorRef.current) setModelStatus("error");
    } finally {
      setIsGenerating(false);
    }
  };

  const planAgent = () => {
    const goal = agentGoal.trim();
    if (!goal) return;
    setAgentSteps(["目的を確認する: " + goal, "必要な情報と作業を整理する", "実行可能な手順に分割する", "結果を確認してレポートにまとめる"]);
  };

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
        <div className="sidebar-bottom"><div style={{fontSize:12,fontWeight:700}}>SYSTEM STATUS</div><div className="status-line"><span><i className="dot"/>Browser AI</span><span>{modelStatus === "ready" ? "READY" : modelStatus === "loading" ? "LOADING" : "IDLE"}</span></div><div className="status-line"><span>External API</span><span>OFF</span></div></div>
      </aside>
      <main>
        <div className="topbar"><div className="eyebrow">ZENO AI / {active.toUpperCase()}</div><div className="pill"><ShieldCheck size={12} style={{display:"inline",marginRight:6}}/>NO PAID API</div></div>
        <h1>{title}</h1>
        <p className="subtitle">{active === "home" ? "3つのAI機能を、ひとつの場所に。無料・ローカル処理を基本に開発します。" : "ブラウザ内で動作する無料AIワークスペース。"}</p>

        {active === "home" && <>
          <section className="hero"><div className="eyebrow">BUILD / LEARN / CREATE</div><h2>Intelligence, on your terms.</h2><p>ZENO AI は Chat・Agent・Model Lab を統合する個人向けAIワークスペースです。外部の有料AI APIに依存せず、利用可能な範囲でブラウザ内処理を優先します。</p><div className="row"><span className="pill">Browser-based AI</span><span className="pill">Open-source first</span><span className="pill">Local data</span></div></section>
          <div className="cards">{modules.map(item => { const Icon = item.icon; return <article className="card" key={item.id}><div className="card-icon"><Icon size={21}/></div><div className="eyebrow">{item.label}</div><h3>{item.title}</h3><p>{item.description}</p><button onClick={() => setActive(item.id)}>Open module <ArrowUpRight size={14} style={{display:"inline",verticalAlign:"middle"}}/></button></article>; })}</div>
          <div className="section-title">PROJECT PRINCIPLES</div><div className="info-grid"><div className="info"><strong><ShieldCheck size={15} style={{display:"inline",marginRight:7,color:"#86efac"}}/>No paid API</strong><span>外部AI APIの従量課金を使わない設計。</span></div><div className="info"><strong><Cpu size={15} style={{display:"inline",marginRight:7,color:"#a78bfa"}}/>Local inference</strong><span>モデル推論はユーザー端末を優先。</span></div><div className="info"><strong><Zap size={15} style={{display:"inline",marginRight:7,color:"#67e8f9"}}/>Incremental build</strong><span>小さく実装・検証して機能を拡張。</span></div></div>
        </>}

        {active === "chat" && <section className="workspace"><div className="workspace-head"><strong><MessageSquare size={16} style={{display:"inline",marginRight:8}}/>Conversation</strong><div className="row"><span className="pill">MODEL: {modelStatus === "ready" ? "READY" : modelStatus === "loading" ? "LOADING" : modelStatus === "error" ? "ERROR" : "NOT LOADED"}</span><button className="primary" style={{marginTop:0}} onClick={loadModel} disabled={modelStatus === "loading" || modelStatus === "ready"}>{modelStatus === "loading" ? "Loading..." : modelStatus === "ready" ? "Loaded" : "Load free model"}</button></div></div>{modelStatus === "loading" && <div className="model-progress">{modelProgress}</div>}{modelStatus === "error" && <div className="model-error">モデルの読み込みに失敗しました: {modelError}</div>}<div className="workspace-body">{messages.length === 0 ? <div className="muted" style={{margin:"auto",textAlign:"center",lineHeight:2}}>こんにちは。ZENO AI Chat です。<br/>「Load free model」を押してモデルを読み込んでください。</div> : messages.map((m,i) => <div className={"message " + m.role} key={i}>{m.text || (isGenerating && i === messages.length - 1 ? "考えています..." : "")}</div>)}</div><div className="composer"><textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => {if(e.key === "Enter" && !e.shiftKey){e.preventDefault();sendMessage();}}} placeholder="メッセージを入力..." disabled={isGenerating}/><button className="primary" onClick={sendMessage} disabled={isGenerating || !prompt.trim()}>{isGenerating ? "Thinking..." : "Send"}</button></div></section>}

        {active === "agent" && <div className="panel"><h3><Bot size={17} style={{display:"inline",marginRight:8}}/>Task planner</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>目標を入力すると、ブラウザ内で実行計画のたたき台を作ります。外部サイトへの送信やファイル変更などは、将来も確認なしに実行しません。</p><textarea className="field" rows={4} value={agentGoal} onChange={e => setAgentGoal(e.target.value)} placeholder="例：マイクラのPvPマップの制作計画を作って..."/><button className="primary" onClick={planAgent}>Create plan</button>{agentSteps.length > 0 && <div style={{marginTop:20}}><h3>Proposed steps</h3>{agentSteps.map((step,i)=><div className="info" style={{marginTop:8}} key={i}><span>STEP {i+1}</span><div style={{fontSize:13,marginTop:5}}>{step}</div></div>)}</div>}</div>}

        {active === "model" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}><section className="panel"><h3><BrainCircuit size={17} style={{display:"inline",marginRight:8}}/>Dataset workspace</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>学習用テキストを編集できます。現段階ではブラウザ内の入力領域のみで、学習処理は次の段階で実装します。</p><textarea className="field" rows={10} value={dataset} onChange={e => setDataset(e.target.value)}/><div className="status-line"><span>{dataset.length} characters</span><span>Local draft</span></div></section><section className="panel"><h3>Training roadmap</h3><div className="info"><strong>Stage A · Small model</strong><span>小さな文字予測モデルを自作して学習・評価。</span></div><div className="info" style={{marginTop:9}}><strong>Stage B · Language model</strong><span>公開済みの小型ベースモデルを使い、独自データで追加学習する方法を検討。</span></div><p className="muted" style={{fontSize:11,lineHeight:1.7,marginTop:14}}>大規模モデルのゼロからの学習には高性能GPUと大量の計算資源が必要です。無料方針では小型モデルから始めます。</p></section></div>}

        {active === "settings" && <div className="panel"><h3>Privacy & runtime</h3><div className="status-line"><span>Paid AI API</span><strong>Disabled</strong></div><div className="status-line"><span>Browser inference</span><strong>{modelStatus === "ready" ? "Ready" : "Available"}</strong></div><div className="status-line"><span>Cloud data storage</span><strong>Not configured</strong></div><p className="muted" style={{fontSize:12,lineHeight:1.8,marginTop:18}}>モデルファイルはHugging Faceから取得し、推論はブラウザ内で行います。会話内容を保存するサーバーは設定していません。</p></div>}
        <footer className="muted" style={{fontSize:10,marginTop:32}}>ZENO AI · EARLY DEVELOPMENT BUILD · 0.2.0</footer>
      </main>
    </div>
  );
}
