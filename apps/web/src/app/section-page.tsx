import Link from "next/link";
import Image from "next/image";
import { ChatTrigger } from "../components/chat/chat-trigger";
import { sectionContent } from "../features/site/section-content";
import type { SectionName } from "../features/site/section-content";

const chatEnabledSections: SectionName[] = ["products", "support", "contact"];

export default function SectionPage({ name }: { name: SectionName }) {
  const content = sectionContent[name];
  const canOpenChat = chatEnabledSections.includes(name);

  return (
    <>
      <section className="subhero">
        <div className="subhero-copy">
          <h1>{content.title}</h1>
          <p>{content.lead}</p>
          {canOpenChat ? (
            <ChatTrigger className="button button-primary">
              {content.cta} <span>→</span>
            </ChatTrigger>
          ) : (
            <Link className="button button-primary" href={content.href}>
              {content.cta} <span>→</span>
            </Link>
          )}
        </div>
        <div className="subhero-art">
          <div className="subhero-circle">
            <span>云</span>
          </div>
          <div className="subhero-orbit" />
        </div>
      </section>

      <section className="section-block subpage-block">
        <div className="section-title">
          <h2>{content.sectionTitle}</h2>
        </div>
        <div className="feature-grid">
          {content.items.map((item, index) => (
            <article
              className={`feature-card detail-card${name === "products" ? " product-category-card" : ""}`}
              key={item.title}
            >
              {name === "products" && "image" in item ? (
                <Image
                  alt={item.title}
                  className="product-card-image"
                  height={420}
                  src={item.image}
                  width={420}
                />
              ) : null}
              <span className="detail-number">0{index + 1}</span>
              <div className={name === "products" ? "product-card-copy" : undefined}>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="callout">
        <div>
          <h2>还有问题？问问云迹客服</h2>
        </div>
        <ChatTrigger className="button button-white">
          打开智能客服 ↗
        </ChatTrigger>
      </section>
    </>
  );
}
