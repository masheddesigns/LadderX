import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ResumeDocument } from "../types";

interface ResumePreviewProps {
  resume: ResumeDocument;
  density: "compact" | "standard" | "relaxed";
  onPageCountChange?: (count: number) => void;
}

interface AtomicBlock {
  id: string;
  node: React.ReactNode;
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

function renderBulletText(text: string) {
  const dotIdx = text.indexOf("·");
  if (dotIdx > 0 && dotIdx < 48) {
    return (
      <>
        <strong className="font-semibold text-neutral-950">
          {text.slice(0, dotIdx).trim()}
        </strong>{" "}
        · {text.slice(dotIdx + 1).trim()}
      </>
    );
  }
  return text;
}

export function ResumePreview({
  resume,
  density,
  onPageCountChange,
}: ResumePreviewProps) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pageIndices, setPageIndices] = useState<number[][]>([]);

  const padX = density === "compact" ? 44 : density === "relaxed" ? 62 : 56;
  const padY = density === "compact" ? 40 : density === "relaxed" ? 58 : 52;
  const maxContentHeight = A4_HEIGHT_PX - padY * 2;
  const contentWidth = A4_WIDTH_PX - padX * 2;

  const densityClass =
    density === "compact"
      ? "text-[10.5px] leading-[1.42]"
      : density === "relaxed"
        ? "text-[12px] leading-[1.52]"
        : "text-[11.25px] leading-[1.46]";

  const blocks = useMemo<AtomicBlock[]>(() => {
    const list: AtomicBlock[] = [];

    // Header
    const contactItems = [
      resume.location ? { label: resume.location, href: "" } : null,
      resume.phone ? { label: resume.phone, href: "" } : null,
      resume.email
        ? { label: resume.email, href: `mailto:${resume.email}` }
        : null,
      resume.portfolioUrl
        ? { label: "Portfolio", href: resume.portfolioUrl }
        : null,
      resume.linkedinUrl
        ? { label: "LinkedIn", href: resume.linkedinUrl }
        : null,
      resume.githubUrl ? { label: "GitHub", href: resume.githubUrl } : null,
    ].filter((x): x is { label: string; href: string } => Boolean(x));

    list.push({
      id: "header",
      node: (
        <header className="pb-1">
          <h1 className="text-[21px] font-bold tracking-tight text-neutral-950 uppercase leading-tight">
            {resume.fullName || "YOUR NAME"}
          </h1>
          {resume.headline && (
            <p className="mt-0.5 text-[12px] font-medium text-neutral-700">
              {resume.headline}
            </p>
          )}
          {contactItems.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-y-0.5 text-[11px] text-neutral-600">
              {contactItems.map((item, idx) => (
                <span key={idx} className="inline-flex items-center">
                  {idx > 0 && (
                    <span className="mx-1.5 text-neutral-400">·</span>
                  )}
                  {item.href ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 underline decoration-blue-700/40 underline-offset-2"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <span>{item.label}</span>
                  )}
                </span>
              ))}
            </div>
          )}
        </header>
      ),
    });

    // Summary
    if (resume.summary.trim()) {
      list.push({
        id: "summary",
        node: (
          <section className="pt-3.5">
            <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
              Summary
            </h2>
            <p className="mt-1.5 text-neutral-800">{resume.summary}</p>
          </section>
        ),
      });
    }

    // Core Skills
    const validSkills = resume.skills.filter(
      (s) => s.label.trim() || s.items.trim()
    );
    if (validSkills.length > 0) {
      list.push({
        id: "skills",
        node: (
          <section className="pt-3.5">
            <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
              Core Skills
            </h2>
            <div className="mt-1.5 space-y-1 text-neutral-800">
              {validSkills.map((s) => (
                <p key={s.id}>
                  {s.label && (
                    <strong className="font-semibold text-neutral-950">
                      {s.label}:{" "}
                    </strong>
                  )}
                  {s.items}
                </p>
              ))}
            </div>
          </section>
        ),
      });
    }

    // Languages
    if (resume.languages.trim()) {
      list.push({
        id: "languages",
        node: (
          <section className="pt-3.5">
            <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
              Languages
            </h2>
            <p className="mt-1.5 text-neutral-800">{resume.languages}</p>
          </section>
        ),
      });
    }

    // Work Experience (split into Heading + Role Header + Individual Bullets for clean pagination)
    const validExp = resume.experience.filter(
      (e) => e.company.trim() || e.role.trim() || e.bullets.some((b) => b.trim())
    );
    if (validExp.length > 0) {
      validExp.forEach((exp, expIdx) => {
        list.push({
          id: `exp-head-${exp.id}`,
          node: (
            <div className={expIdx === 0 ? "pt-3.5" : "pt-3"}>
              {expIdx === 0 && (
                <h2 className="mb-2 border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
                  Work Experience
                </h2>
              )}
              {(exp.company || exp.location) && (
                <div className="text-[12px] font-bold text-neutral-950">
                  {exp.company}
                  {exp.location ? ` · ${exp.location}` : ""}
                </div>
              )}
              {exp.role && (
                <div className="font-semibold text-neutral-900">{exp.role}</div>
              )}
              {exp.period && (
                <div className="text-[10.5px] text-neutral-500">
                  {exp.period}
                </div>
              )}
              {exp.subtitle && (
                <p className="mt-0.5 text-[11px] italic text-neutral-600">
                  {exp.subtitle}
                </p>
              )}
            </div>
          ),
        });

        exp.bullets
          .filter((b) => b.trim())
          .forEach((b, bIdx) => {
            list.push({
              id: `exp-b-${exp.id}-${bIdx}`,
              node: (
                <ul className="list-disc pl-4 pt-1 text-neutral-800 marker:text-neutral-600">
                  <li>{renderBulletText(b)}</li>
                </ul>
              ),
            });
          });
      });
    }

    // Projects
    const validProjects = resume.projects.filter(
      (p) => p.name.trim() || p.description.trim()
    );
    if (validProjects.length > 0) {
      list.push({
        id: "projects",
        node: (
          <section className="pt-3.5">
            <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
              {resume.projectsHeader || "Projects"}
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-600">
              {validProjects.map((proj) => (
                <li key={proj.id}>
                  <strong className="font-semibold text-neutral-950">
                    {proj.name}
                  </strong>
                  {proj.description ? ` · ${proj.description}` : ""}
                  {proj.linkUrl && (
                    <>
                      {" "}
                      <a
                        href={proj.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-700 underline decoration-blue-700/40 underline-offset-2"
                      >
                        ({proj.linkLabel || "Link"})
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ),
      });
    }

    // Education
    const validEdu = resume.education.filter(
      (e) => e.degree.trim() || e.school.trim()
    );
    if (validEdu.length > 0) {
      list.push({
        id: "education",
        node: (
          <section className="pt-3.5">
            <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
              Education
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-600">
              {validEdu.map((edu) => (
                <li key={edu.id}>
                  <strong className="font-semibold text-neutral-950">
                    {edu.degree}
                  </strong>
                  {edu.school ? ` · ${edu.school}` : ""}
                  {edu.period ? ` · ${edu.period}` : ""}
                </li>
              ))}
            </ul>
          </section>
        ),
      });
    }

    // Certifications
    const validCerts = resume.certifications.filter((c) => c.trim());
    if (validCerts.length > 0) {
      list.push({
        id: "certifications",
        node: (
          <section className="pt-3.5">
            <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase">
              Certifications
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-600">
              {validCerts.map((cert, idx) => (
                <li key={idx}>{cert}</li>
              ))}
            </ul>
          </section>
        ),
      });
    }

    return list;
  }, [resume]);

  useLayoutEffect(() => {
    const container = measureRef.current;
    if (!container) return;

    const children = Array.from(container.children) as HTMLElement[];
    const pages: number[][] = [[]];
    let currentHeight = 0;

    children.forEach((child, idx) => {
      const h = child.getBoundingClientRect().height;
      if (currentHeight > 0 && currentHeight + h > maxContentHeight) {
        pages.push([idx]);
        currentHeight = h;
      } else {
        pages[pages.length - 1].push(idx);
        currentHeight += h;
      }
    });

    setPageIndices(pages);
    onPageCountChange?.(pages.length);
  }, [blocks, maxContentHeight, onPageCountChange]);

  const renderedPages =
    pageIndices.length > 0 ? pageIndices : [blocks.map((_, i) => i)];

  return (
    <>
      {/* Hidden measurement container at exact A4 content width */}
      <div
        ref={measureRef}
        aria-hidden="true"
        style={{ width: `${contentWidth}px` }}
        className={`no-print pointer-events-none fixed -left-[9999px] top-0 bg-white text-neutral-900 opacity-0 ${densityClass}`}
      >
        {blocks.map((b) => (
          <div key={b.id}>{b.node}</div>
        ))}
      </div>

      {/* True Separate A4 Pages with Gap Between Pages */}
      <div className="print-pages-stack space-y-6 overflow-x-auto pb-4">
        {renderedPages.map((indices, pageIdx) => (
          <div
            key={pageIdx}
            style={{
              width: `${A4_WIDTH_PX}px`,
              height: `${A4_HEIGHT_PX}px`,
              padding: `${padY}px ${padX}px`,
            }}
            className={`print-a4-page relative mx-auto bg-white text-neutral-900 shadow-2xl ring-1 ring-black/10 rounded-md ${densityClass}`}
          >
            {indices.map((blockIdx) => {
              const block = blocks[blockIdx];
              return block ? <div key={block.id}>{block.node}</div> : null;
            })}
            <span className="no-print absolute right-4 bottom-3 text-[10px] font-medium text-neutral-400">
              Page {pageIdx + 1} of {renderedPages.length}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
