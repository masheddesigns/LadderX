import type { JobApplication, ResumeDocument } from "../types";

export function generateOutreachNote(
  app: JobApplication,
  resume?: ResumeDocument
): string {
  const greeting = app.contactPerson
    ? `Hi ${app.contactPerson},`
    : "Hi there,";
  const rawRoleLabel = (resume?.headline || "Product Designer").trim();
  const roleLabel =
    rawRoleLabel.length > 48 && rawRoleLabel.includes("|")
      ? rawRoleLabel.split("|")[0].trim()
      : rawRoleLabel;
  const article = /^[aeiou]/i.test(roleLabel) ? "an" : "a";

  const rawPosition = (app.position || "open").trim().replace(/\s+role$/i, "");
  const link = app.portfolioLink || resume?.portfolioUrl || "";
  const linkText = link ? ` Here is my portfolio/case study: ${link}` : "";

  const rawBullet = resume?.experience[0]?.bullets[0]
    ? resume.experience[0].bullets[0].replace(/^[^·]+·\s*/, "").trim()
    : "";
  const cleanBullet = rawBullet.replace(/[.!?]+$/, "");
  const topHighlight = cleanBullet
    ? ` Most recently, ${cleanBullet.charAt(0).toLowerCase()}${cleanBullet.slice(1)}.`
    : "";

  return `${greeting} I applied for the ${rawPosition} role at ${app.company}. As ${article} ${roleLabel}, I'd love to share relevant work from my background.${topHighlight}${linkText}`.trim();
}
