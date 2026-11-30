"use client";

import { useState } from "react";
import { BrainCircuit, Bot, MessageSquare, LayoutDashboard, Settings, Cpu, ArrowUpRight, Sparkles, ShieldCheck, Zap, Menu } from "lucide-react";

type Module = "home" | "chat" | "agent" | "model" | "settings";

const modules = [
  { id: "chat" as const, title: "AI Chat", label: "01 / CONVERSATION", description: "ローカルAIモデルと会話する。質問、文章作成、要約、コードの相談に対応。", icon: MessageSquare },
  { id: "agent" as const, title: "AI Agent", label: "02 / WORKFLOW", description: "目標を小さなタスクに分解し、確認しながら順番に実行する。", icon: Bot },
  { id: "model" as const, title: "Model Lab", label: "03 / EXPERIMENT", description: "独自データセットの作成、小型モデルの学習実験、評価を行う。", icon: BrainCircuit }
];

export default function Home() {
  const [active, setActive] = useState<Module>("home");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [dataset, setDataset] = useState("ZENO AI は無料のローカル AI プロジェクトです。\nユーザーのデータはブラウザ内で扱います。");
  const [agentGoal, setAgentGoal] = useState("");
  const [agentSteps, setAgentSteps] = useState<string[]>([]);

  const title = active === "home" ? "Your AI workspace" : active === "chat" ? "AI Chat" : active === "agent" ? "AI Agent" : active === "model" ? "Model Lab" : "Settings";
  const sendMessage = () => {
    const value = prompt.trim();
    if (!value) return;
    setMessages(old => [...old, { role: "user", text: value }, { role: "assistant", text: "AIモデルはまだ読み込まれていません。次の開発段階でブラウザ内の無料モデルを接続します。現在はUIと会話履歴の動作確認ができます。" }]);
    setPrompt("");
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
        <div className="sidebar-bottom"><div style={{fontSize:12,fontWeight:700}}>SYSTEM STATUS</div><div className="status-line"><span><i className="dot"/>Local-first mode</span><span>ON</span></div><div className="status-line"><span>External API</span><span>OFF</span></div></div>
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

        {active === "chat" && <section className="workspace"><div className="workspace-head"><strong><MessageSquare size={16} style={{display:"inline",marginRight:8}}/>Conversation</strong><span className="pill">MODEL: NOT LOADED</span></div><div className="workspace-body">{messages.length === 0 ? <div className="muted" style={{margin:"auto",textAlign:"center",lineHeight:2}}>こんにちは。ZENO AI Chat です。<br/>無料ローカルモデルの接続は次の開発段階で行います。</div> : messages.map((m,i) => <div className={"message " + m.role} key={i}>{m.text}</div>)}</div><div className="composer"><textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => {if(e.key === "Enter" && !e.shiftKey){e.preventDefault();sendMessage();}}} placeholder="メッセージを入力..." /><button className="primary" onClick={sendMessage}>Send</button></div></section>}

        {active === "agent" && <div className="panel"><h3><Bot size={17} style={{display:"inline",marginRight:8}}/>Task planner</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>目標を入力すると、ブラウザ内で実行計画のたたき台を作ります。外部サイトへの送信やファイル変更などは、将来も確認なしに実行しません。</p><textarea className="field" rows={4} value={agentGoal} onChange={e => setAgentGoal(e.target.value)} placeholder="例：マイクラのPvPマップの制作計画を作って..." /><button className="primary" onClick={planAgent}>Create plan</button>{agentSteps.length > 0 && <div style={{marginTop:20}}><h3>Proposed steps</h3>{agentSteps.map((step,i)=><div className="info" style={{marginTop:8}} key={i}><span>STEP {i+1}</span><div style={{fontSize:13,marginTop:5}}>{step}</div></div>)}</div>}</div>}

        {active === "model" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}><section className="panel"><h3><BrainCircuit size={17} style={{display:"inline",marginRight:8}}/>Dataset workspace</h3><p className="muted" style={{fontSize:12,lineHeight:1.8}}>学習用テキストを編集できます。現段階ではブラウザ内の入力領域のみで、学習処理は次の段階で実装します。</p><textarea className="field" rows={10} value={dataset} onChange={e => setDataset(e.target.value)}/><div className="status-line"><span>{dataset.length} characters</span><span>Local draft</span></div></section><section className="panel"><h3>Training roadmap</h3><div className="info"><strong>Stage A · Small model</strong><span>小さな文字予測モデルを自作して学習・評価。</span></div><div className="info" style={{marginTop:9}}><strong>Stage B · Language model</strong><span>公開済みの小型ベースモデルを使い、独自データで追加学習する方法を検討。</span></div><p className="muted" style={{fontSize:11,lineHeight:1.7,marginTop:14}}>大規模モデルのゼロからの学習には高性能GPUと大量の計算資源が必要です。無料方針では小型モデルから始めます。</p></section></div>}

        {active === "settings" && <div className="panel"><h3>Privacy & runtime</h3><div className="status-line"><span>Paid AI API</span><strong>Disabled</strong></div><div className="status-line"><span>Browser inference</span><strong>Planned</strong></div><div className="status-line"><span>Cloud data storage</span><strong>Not configured</strong></div><p className="muted" style={{fontSize:12,lineHeight:1.8,marginTop:18}}>会話や学習データは、保存先を明示して実装するまではサーバーへ送信しない設計です。</p></div>}
        <footer className="muted" style={{fontSize:10,marginTop:32}}>ZENO AI · EARLY DEVELOPMENT BUILD · 0.1.0</footer>
      </main>
    </div>
  );
}
