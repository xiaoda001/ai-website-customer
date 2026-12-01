import Link from "next/link";
import { ChatTrigger } from "../components/chat/chat-trigger";

const highlights = [
  {
    icon: "✦",
    title: "贴合家居的清洁体验",
    text: "从日常地面清洁到复杂角落护理，让清洁融入更轻松的生活节奏。",
  },
  {
    icon: "⌁",
    title: "为真实家庭场景设计",
    text: "围绕不同户型、地面和使用习惯，提供更简单的产品选择与使用指引。",
  },
  {
    icon: "♡",
    title: "售后服务一路相伴",
    text: "从选购咨询、使用帮助到售后支持，重要问题都能找到清楚的答案。",
  },
];

export default function Home() {
  return (
    <>
      <section className="hero home-hero">
        <div className="hero-copy">
          <h1>
            让清洁<span>更简单</span>
            <br />
            让生活更从容
          </h1>
          <p className="hero-lead">
            云迹科技专注智能清洁电器的研发与创新，用科技的力量解放双手，为每一个家庭带来更洁净、更自在的生活体验。
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/products">
              了解我们的产品 <span>→</span>
            </Link>
            <Link className="button button-quiet" href="/support">
              售后支持
            </Link>
          </div>
        </div>
        <div aria-label="智能清洁产品示意图" className="hero-art">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="product-visual">
            <div className="vacuum-head" />
            <div className="vacuum-body">
              <div />
              <i />
            </div>
            <div className="vacuum-handle" />
          </div>
          <div className="float-card card-cert">
            <b>✓</b>
            <span>
              <strong>洁净认证</strong>
            </span>
          </div>
          <div className="float-card card-smart">
            <b>✦</b>
            <span>
              <strong>智能规划</strong>
            </span>
          </div>
          <div className="art-caption">让每一次清洁，都恰到好处</div>
        </div>
      </section>

      <section aria-label="云迹科技服务数据" className="metrics">
        <div>
          <strong>50 万+</strong>
          <span>信赖我们的家庭</span>
        </div>
        <div>
          <strong>200+</strong>
          <span>覆盖城市</span>
        </div>
        <div>
          <strong>12 个月</strong>
          <span>整机质保</span>
        </div>
      </section>

      <section className="section-block">
        <div className="section-title">
          <h2>让每一份用心，都看得见</h2>
          <p>用可靠的产品与认真服务，回应每个家庭的日常需要。</p>
        </div>
        <div className="feature-grid">
          {highlights.map((item) => (
            <article className="feature-card" key={item.title}>
              <div className="feature-icon">{item.icon}</div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="callout">
        <div>
          <h2>有问题，随时问我们</h2>
          <p>
            产品怎么选、设备怎么用、售后怎么办，云迹智能客服为你快速查找答案。
          </p>
        </div>
        <ChatTrigger className="button button-white">
          咨询智能客服 <span>↗</span>
        </ChatTrigger>
      </section>
    </>
  );
}
