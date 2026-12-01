import productCategories from "./product-categories.json";

export type SectionName = "products" | "support" | "about" | "contact";

export const sectionContent = {
  products: {
    title: "让每个角落，都洁净如新",
    lead: "从地面清洁到日常打理，找到适合你和家人的智能清洁伙伴。",
    cta: "咨询产品顾问",
    href: "/contact",
    items: productCategories,
    sectionTitle: "为不同的家庭场景，准备合适的产品",
  },
  support: {
    title: "每一个问题，都认真回应",
    lead: "查找产品使用说明、保修服务和常见问题。需要时，智能客服随时为你提供帮助。",
    cta: "在线咨询",
    href: "/contact",
    items: [
      {
        title: "产品使用帮助",
        desc: "了解设备安装、日常使用、清洁保养与常见故障处理。",
      },
      {
        title: "保修与售后",
        desc: "整机质保 12 个月。具体服务范围以产品说明与购买凭证为准。",
      },
      {
        title: "联系人工客服",
        desc: "智能客服无法解决时，我们会协助你联系人工服务。",
      },
    ],
    sectionTitle: "从使用到售后，服务始终在线",
  },
  about: {
    title: "用科技，照顾生活里的每一天",
    lead: "云迹科技专注智能清洁电器的研发与创新，希望通过更贴近家庭需要的产品，让清洁变得简单，让生活更加从容。",
    cta: "了解产品",
    href: "/products",
    items: [
      {
        title: "以用户需要为起点",
        desc: "从真实的居家场景出发，持续改进产品体验。",
      },
      {
        title: "让技术简单好用",
        desc: "把智能技术融入日常，让清洁操作更直观。",
      },
      {
        title: "服务陪伴全程",
        desc: "从选购到使用与售后，提供清楚、可靠的服务信息。",
      },
    ],
    sectionTitle: "认真做好产品，也认真对待每一次服务",
  },
  contact: {
    title: "我们很乐意听到你的声音",
    lead: "产品咨询、售后问题或合作建议，都可以通过智能客服告诉我们。",
    cta: "开始在线咨询",
    href: "/support#chat",
    items: [
      { title: "在线智能客服", desc: "全天候查询产品、售后与公司公开信息。" },
      {
        title: "人工服务时间",
        desc: "周一至周日 9:00–18:00。请准备好产品型号与购买信息。",
      },
      {
        title: "商务合作",
        desc: "留下你的合作意向，客服会为你指引后续联系渠道。",
      },
    ],
    sectionTitle: "找到适合你的服务方式",
  },
} as const satisfies Record<
  SectionName,
  {
    title: string;
    lead: string;
    cta: string;
    href: string;
    items: { title: string; desc: string }[];
    sectionTitle: string;
  }
>;
