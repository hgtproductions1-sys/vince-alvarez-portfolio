export type CaseStudy = {
  slug: string;
  title: string;
  description: string;
  subtitle: string;
  tags: string[];
  scope: string;
  focus: string;
  externalUrl: string;
  cover: string;
  coverAlt: string;
  coverWidth: number;
  coverHeight: number;
  coverCaption?: string;
  ideaHeading: string;
  paragraphs: string[];
  featuresHeading: string;
  features: string[];
  limitation: string;
  evidence?: { image: string; alt: string; caption: string };
  decisions: { title: string; description: string }[];
  status: string;
  next: { title: string; href: string };
};

export const caseStudies: CaseStudy[] = [
  {
    slug: "fitness-vault",
    title: "Fitness Vault",
    description: "A look at Fitness Vault, Vince Alvarez’s personal gym management website project.",
    subtitle: "A clearer day for independent gyms.",
    tags: ["Gym management", "Web platform", "Product design"],
    scope: "Product presentation & interface previews",
    focus: "Explain daily gym workflows clearly",
    externalUrl: "https://fitnessvault.online/",
    cover: "/images/retina/fitness-vault-2880x1800.webp",
    coverAlt: "Fitness Vault website preview",
    coverWidth: 2880,
    coverHeight: 1800,
    coverCaption: "Run the floor. Own the day.",
    ideaHeading: "More time on the floor.",
    paragraphs: [
      "Fitness Vault is my personal web platform project for independent gyms. The idea is simple: give daily gym operations a focused home, from the member register to the end-of-day overview.",
      "The public website introduces the platform through a bold gym identity, clear feature explanations, and interface previews. Dark surfaces and bright green accents keep the visual language connected to the training floor.",
    ],
    featuresHeading: "A practical product story",
    features: ["Membership records and renewal workflows.", "Member check-in and front-desk operations.", "A daily closing overview.", "Clear product previews that explain the interface."],
    limitation: "These are the workflows presented by the project. The preview below uses fictional sample member records.",
    evidence: {
      image: "/images/fitness-dashboard.jpg",
      alt: "Fitness Vault attendance interface with member search, check-in controls, and fictional sample records",
      caption: "Member search, membership status and check-in actions share one attendance view. The member records shown are fictional examples.",
    },
    decisions: [
      { title: "Start with the daily routine.", description: "Member records, check-in and closing tasks give the product story a practical order. Visitors meet the work the platform is intended to support before exploring the interface." },
      { title: "Make the front desk concrete.", description: "The attendance preview brings member search, status and check-in controls into one view. It turns a feature list into a recognizable working screen." },
      { title: "Keep the example useful and private.", description: "Fictional member records show how the interface reads without publishing a gym’s real customer data." },
    ],
    status: "A live personal project bringing a gym-focused identity, a clear product overview, and front-desk interface examples together.",
    next: { title: "The Faceless Prompts", href: "/work/the-faceless-prompts/" },
  },
  {
    slug: "the-faceless-prompts",
    title: "The Faceless Prompts",
    description: "Explore The Faceless Prompts, Vince Alvarez’s personal AI prompt and creator resource project.",
    subtitle: "Giving creators a place to begin.",
    tags: ["Creator resources", "AI prompts", "Content platform"],
    scope: "Creator resources & visual examples",
    focus: "Connect inspiration to a usable next step",
    externalUrl: "https://www.thefacelessprompts.com/",
    cover: "/images/retina/the-faceless-prompts-2880x1800.webp",
    coverAlt: "The Faceless Prompts website preview",
    coverWidth: 2880,
    coverHeight: 1800,
    ideaHeading: "From blank page to a direction.",
    paragraphs: [
      "The Faceless Prompts is my personal content platform for creators exploring AI-assisted storytelling. It brings together prompt ideas, visual examples, and resources that help turn a loose idea into a creative starting point.",
      "The site pairs expressive visuals with a browsable library. Visitors can explore a style, understand the idea behind it, and find a direction for their own content.",
    ],
    featuresHeading: "Built around creative momentum",
    features: ["A library of AI prompts and visual inspiration.", "Resources for faceless content and storytelling.", "A studio for planning video production.", "Examples that give abstract ideas a visual reference."],
    limitation: "The studio helps prepare production plans. Video rendering happens in the creator’s chosen production tools.",
    decisions: [
      { title: "Show a direction before explaining it.", description: "Expressive visual examples give visitors an immediate reference for a prompt’s mood, subject and storytelling possibilities." },
      { title: "Connect discovery to planning.", description: "The library supports browsing, while the studio gives a creative idea a practical production outline. These are different stages of the same workflow." },
      { title: "Make the studio’s role clear.", description: "The studio prepares plans. Rendering stays in the creator’s chosen production tools, keeping the next step understandable." },
    ],
    status: "A live personal resource for exploring visual prompts and planning creative production, with a browsable library and a practical studio workflow.",
    next: { title: "FORME concept", href: "/concepts/forme/" },
  },
];
