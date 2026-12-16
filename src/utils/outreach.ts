import type { JobApplication, ResumeDocument } from "../types";

export function generateOutreachNote(
  app: JobApplication,
  resume?: ResumeDocument
): string {
  const greeting = app.contactPerson
    ? `Hi ${app.contactPerson},`
    : "Hi there,";
  const roleLabel = resume?.headline || "Product Designer";
  const link = app.portfolioLink || resume?.portfolioUrl || "";
  const linkText = link ? ` Here is my portfolio/case study: ${link}` : "";

  const topHighlight = resume?.experience[0]?.bullets[0]
    ? ` Most recently, ${resume.experience[0].bullets[0].replace(/^[^·]+·\s*/, "")}`
    : "";

  return `${greeting} I applied for the ${app.position || "open"} role at ${app.company}. As a ${roleLabel}, I'd love to share relevant work from my background.${topHighlight}${linkText}`.trim();
}
