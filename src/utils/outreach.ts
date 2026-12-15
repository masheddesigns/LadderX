import { CASE_STUDY_URLS, type JobApplication } from "../types";

export function generateOutreachNote(app: JobApplication): string {
  const url = CASE_STUDY_URLS[app.caseStudy];
  const greeting = app.contactPerson
    ? `Hi ${app.contactPerson},`
    : "Hi there,";

  if (app.resumeVersion === "Version B") {
    return `${greeting} I applied for the ${app.position} role at ${app.company}. As a Product Designer & Builder (4+ yrs), I recently led end-to-end web & mobile design for RoseApp (group tutoring, booking, and payment recovery — 10K+ downloads, 4.6★) and prototype directly in React and Flutter. Sharing the case study here: ${url}`;
  }

  return `${greeting} I applied for the ${app.position} role at ${app.company}. Over 4+ years as sole designer across 40+ products, I modernized 2,000+ screens of Prompt ERP (customs/freight workflows, edge-case rules, and a shared design system) and prototype directly in React, Flutter, and Claude Code. Sharing the case study here: ${url}`;
}
