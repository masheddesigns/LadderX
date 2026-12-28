import type { JobApplication, ResumeDocument, TargetCompany } from "../types";

export function createBlankResume(name = "My Resume"): ResumeDocument {
  return {
    id: `res-${Date.now()}`,
    name,
    fullName: "",
    headline: "",
    location: "",
    phone: "",
    email: "",
    portfolioUrl: "",
    linkedinUrl: "",
    githubUrl: "",
    summary: "",
    skills: [
      { id: "sk-1", label: "Core Skills", items: "" },
      { id: "sk-2", label: "Tools & Stack", items: "" },
    ],
    languages: "",
    experience: [
      {
        id: "exp-1",
        company: "",
        location: "",
        role: "",
        period: "",
        subtitle: "",
        bullets: [""],
      },
    ],
    projectsHeader: "Projects",
    projects: [],
    education: [
      {
        id: "edu-1",
        degree: "",
        school: "",
        period: "",
      },
    ],
    certifications: [],
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export const DEMO_RESUMES: ResumeDocument[] = [
  {
    id: "demo-res-a",
    name: "Enterprise & Systems Variant",
    fullName: "Alex Rivera",
    headline: "Product Designer & Frontend Builder",
    location: "Bengaluru, India",
    phone: "+91 98765 43210",
    email: "alex.rivera@example.com",
    portfolioUrl: "https://alexrivera.design",
    linkedinUrl: "https://linkedin.com/in/alexrivera",
    githubUrl: "https://github.com/alexrivera",
    summary:
      "Product Designer with 4+ years of experience designing B2B SaaS workflows, design systems, and data-heavy web applications. Partners closely with engineering teams to prototype in React and ship accessible, reliable interfaces.",
    skills: [
      {
        id: "sk-1",
        label: "Product & Systems",
        items:
          "Workflow architecture, information architecture, design systems, usability testing, accessibility, developer handoff",
      },
      {
        id: "sk-2",
        label: "Tools & Code",
        items: "Figma, FigJam, React, TypeScript, Tailwind CSS, HTML/CSS, Git",
      },
    ],
    languages: "English (Full Professional), Hindi (Native)",
    experience: [
      {
        id: "exp-1",
        company: "Northstar Cloud Systems",
        location: "Bengaluru, India",
        role: "Product Designer",
        period: "Jun 2023 – Present",
        subtitle:
          "Owned end-to-end UX for enterprise billing, approvals, and operations tooling.",
        bullets: [
          "Approval Workflows · Redesigned multi-step invoice review and exception handling flows, reducing operator task completion time by 28%.",
          "Design System · Built and documented a shared Figma + React component library adopted across 6 product squads.",
          "Prototyping · Validated complex table filtering and keyboard workflows directly in React prototypes before engineering handoff.",
        ],
      },
      {
        id: "exp-2",
        company: "BrightPath Learning",
        location: "Remote",
        role: "UI/UX Designer",
        period: "Jul 2021 – May 2023",
        subtitle:
          "Designed student onboarding, scheduling, and mobile learning experiences.",
        bullets: [
          "Onboarding & Retention · Simplified 5-step learner onboarding into a 2-step flow across web and mobile.",
          "Booking Flows · Redesigned tutor scheduling and payment retry states to reduce drop-offs.",
        ],
      },
    ],
    projectsHeader: "Selected Projects",
    projects: [
      {
        id: "proj-1",
        name: "FlowKit UI",
        description:
          "Open-source accessible React + Tailwind primitives for enterprise tables and command palettes.",
        linkLabel: "GitHub",
        linkUrl: "https://github.com/example/flowkit",
      },
    ],
    education: [
      {
        id: "edu-1",
        degree: "B.Tech in Computer Science",
        school: "Model Engineering College",
        period: "2017 – 2021",
      },
    ],
    certifications: [
      "Google UX Design Certificate · Coursera · 2023",
    ],
    updatedAt: "2026-12-16",
  },
  {
    id: "demo-res-b",
    name: "Consumer & Mobile Variant",
    fullName: "Alex Rivera",
    headline: "Product Designer — Mobile & Growth",
    location: "Bengaluru, India",
    phone: "+91 98765 43210",
    email: "alex.rivera@example.com",
    portfolioUrl: "https://alexrivera.design",
    linkedinUrl: "https://linkedin.com/in/alexrivera",
    githubUrl: "https://github.com/alexrivera",
    summary:
      "Product Designer focused on consumer mobile apps, onboarding, and retention. Experienced in taking 0→1 ideas from user research and interactive prototypes to launched iOS, Android, and web products.",
    skills: [
      {
        id: "sk-1",
        label: "Mobile & Growth",
        items:
          "iOS & Android patterns, onboarding, booking & checkout UX, A/B experimentation, micro-interactions",
      },
      {
        id: "sk-2",
        label: "Tools & Prototyping",
        items: "Figma, Framer, React, Flutter, Tailwind CSS",
      },
    ],
    languages: "English (Full Professional), Hindi (Native)",
    experience: [
      {
        id: "exp-1",
        company: "BrightPath Learning",
        location: "Remote",
        role: "UI/UX Designer",
        period: "Jul 2021 – May 2023",
        subtitle:
          "Led mobile and web design for learner scheduling, live sessions, and payments.",
        bullets: [
          "Onboarding & Retention · Streamlined student onboarding and goal-setting flows across iOS and Android.",
          "Payment Recovery · Redesigned failed-payment retry flows and session reminders.",
        ],
      },
    ],
    projectsHeader: "Selected Projects",
    projects: [],
    education: [
      {
        id: "edu-1",
        degree: "B.Tech in Computer Science",
        school: "Model Engineering College",
        period: "2017 – 2021",
      },
    ],
    certifications: [],
    updatedAt: "2026-12-16",
  },
];

export const DEMO_APPLICATIONS: JobApplication[] = [
  {
    id: "demo-1",
    company: "Acme Cloud",
    position: "Senior Product Designer",
    status: "Saved",
    tier: "Tier 1",
    resumeId: "demo-res-a",
    resumeName: "Enterprise & Systems Variant",
    portfolioLink: "https://alexrivera.design/approvals",
    source: "Company Site",
    applicationUrl: "https://example.com/careers",
    dateApplied: "2026-12-16",
    followUpDate: "2026-12-21",
    contactPerson: "Design Lead",
    contactEmail: "",
    jdNotes:
      "Looking for a Product Designer experienced with complex B2B workflows, design systems, and React prototyping.",
    outreachNote: "",
    fitScore: 5,
  },
  {
    id: "demo-2",
    company: "Lumina EdTech",
    position: "Product Designer — Mobile",
    status: "Applied",
    tier: "Tier 1",
    resumeId: "demo-res-b",
    resumeName: "Consumer & Mobile Variant",
    portfolioLink: "https://alexrivera.design/onboarding",
    source: "LinkedIn",
    applicationUrl: "",
    dateApplied: "2026-12-14",
    followUpDate: "2026-12-16",
    contactPerson: "",
    contactEmail: "",
    jdNotes: "Mobile onboarding, booking, and retention across iOS and Android.",
    outreachNote: "",
    fitScore: 4,
  },
  {
    id: "demo-3",
    company: "FinStack",
    position: "Product Designer",
    status: "Interview Scheduled",
    tier: "Tier 2",
    resumeId: "demo-res-a",
    resumeName: "Enterprise & Systems Variant",
    portfolioLink: "https://alexrivera.design",
    source: "Referral",
    applicationUrl: "",
    dateApplied: "2026-12-10",
    followUpDate: "",
    contactPerson: "",
    contactEmail: "",
    jdNotes: "",
    outreachNote: "",
    fitScore: 4,
  },
];

export const DEMO_WATCHLIST: TargetCompany[] = [
  {
    id: "demo-wl-1",
    name: "Acme Cloud",
    careersUrl: "https://example.com/careers",
    preferredResumeId: "demo-res-a",
    preferredResumeName: "Enterprise & Systems Variant",
    focusNote: "B2B workflows & design systems",
    lastChecked: "2026-12-16",
  },
  {
    id: "demo-wl-2",
    name: "Lumina EdTech",
    careersUrl: "https://example.com/jobs",
    preferredResumeId: "demo-res-b",
    preferredResumeName: "Consumer & Mobile Variant",
    focusNote: "Mobile learning & growth",
    lastChecked: "",
  },
];
