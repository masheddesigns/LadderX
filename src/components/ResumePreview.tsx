import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_SECTION_ORDER,
  type ResumeDocument,
  type ResumeSectionId,
} from "../types";

interface ResumePreviewProps {
  resume: ResumeDocument;
  zoom?: number;
  onPageCountChange?: (count: number) => void;
}

interface AtomicBlock {
  id: string;
  node: React.ReactNode;
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

function renderInlineLinks(text: string, accent: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const linkRe = /\[([^\]]+)\]\((https?:\/\/[^)]+|mailto:[^)]+)\)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = linkRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    parts.push(
      <a
        key={match.index}
        href={match[2]}
        target="_blank"
        rel="noreferrer"
        style={{ color: accent }}
        className="underline underline-offset-2"
      >
        {match[1]}
      </a>
    );
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts.length > 0 ? parts : text;
}

function renderBulletText(text: string, accent: string, boldLeadIn = true) {
  if (boldLeadIn) {
    const dotIdx = text.indexOf("·");
    if (dotIdx > 0 && dotIdx < 48) {
      return (
        <>
          <strong className="font-semibold text-neutral-950">
            {text.slice(0, dotIdx).trim()}
          </strong>{" "}
          · {renderInlineLinks(text.slice(dotIdx + 1).trim(), accent)}
        </>
      );
    }
  }
  return renderInlineLinks(text, accent);
}

export function ResumePreview({
  resume,
  zoom = 1,
  onPageCountChange,
}: ResumePreviewProps) {
  const measureRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [pageIndices, setPageIndices] = useState<number[][]>([]);
  const [fitScale, setFitScale] = useState(1);

  const template = resume.template ?? "classic";
  const isSerif = resume.font === "serif";
  const isCentered = template === "rendercv";
  const isSidebar = template === "sidebar";
  const isOpenResume = template === "openresume";
  const accent = resume.accentColor || "#1d4ed8";
  const cfg = resume.config ?? {};
  const boldLeadIn = cfg.boldLeadIn ?? true;

  const defaultMarginMm = template === "compact" ? 11 : 14;
  const marginMm = cfg.marginMm ?? defaultMarginMm;
  const padX = Math.round(marginMm * 3.78);
  const padY = Math.round(marginMm * 3.6);
  const maxContentHeight = A4_HEIGHT_PX - padY * 2;
  const contentWidth = A4_WIDTH_PX - padX * 2;

  const fontSizePx = cfg.fontSize ?? (template === "compact" ? 10.5 : 11.25);
  const lineHeightVal = cfg.lineHeight ?? (template === "compact" ? 1.38 : 1.46);

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) setFitScale(Math.min(1, w / A4_WIDTH_PX));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const densityClass = isSerif ? "font-serif" : "font-sans";
  const typographyStyle: React.CSSProperties = {
    fontSize: `${fontSizePx}px`,
    lineHeight: lineHeightVal,
  };

  const blocks = useMemo<AtomicBlock[]>(() => {
    const list: AtomicBlock[] = [];
    const order = resume.sectionOrder?.length
      ? resume.sectionOrder
      : DEFAULT_SECTION_ORDER;
    const hidden = new Set(resume.hiddenSections ?? []);

    const headingStyle: React.CSSProperties =
      template === "modern" || isSidebar
        ? { color: accent, borderColor: accent }
        : isOpenResume
          ? { color: "#0a0a0a", borderColor: "transparent" }
          : isCentered
            ? { borderColor: "#52525b" }
            : {};

    const renderSectionHeading = (label: string) => (
      <div className={isOpenResume ? "mb-2 flex items-center gap-2" : ""}>
        {isOpenResume && (
          <span
            style={{ backgroundColor: accent }}
            className="inline-block h-[3px] w-7 shrink-0 rounded-full"
          />
        )}
        <h2
          style={headingStyle}
          className={`${
            isOpenResume ? "border-b-0 pb-0" : "border-b border-neutral-300 pb-1"
          } text-[11px] font-bold tracking-[0.06em] text-neutral-900 uppercase`}
        >
          {label}
        </h2>
      </div>
    );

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
        <header
          style={
            isOpenResume
              ? { borderTop: `5px solid ${accent}`, paddingTop: 10 }
              : template === "modern"
                ? { borderBottom: `2px solid ${accent}`, paddingBottom: 8 }
                : isCentered
                  ? { borderBottom: "1.5px solid #18181b", paddingBottom: 8 }
                  : isSidebar
                    ? { borderBottom: `2px solid ${accent}`, paddingBottom: 8 }
                    : undefined
          }
          className={`pb-1 ${isCentered ? "text-center" : ""}`}
        >
          <h1
            style={isOpenResume ? { color: accent } : undefined}
            className="text-[21px] font-bold tracking-tight text-neutral-950 uppercase leading-tight"
          >
            {resume.fullName || "YOUR NAME"}
          </h1>
          {resume.headline && (
            <p
              style={
                template === "modern" || isSidebar
                  ? { color: accent }
                  : undefined
              }
              className="mt-0.5 text-[12px] font-medium text-neutral-700"
            >
              {resume.headline}
            </p>
          )}
          {contactItems.length > 0 && (
            <div
              className={`mt-1 flex flex-wrap items-center gap-y-0.5 text-[11px] text-neutral-600 ${
                isCentered ? "justify-center" : ""
              }`}
            >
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
                      style={{ color: accent }}
                      className="underline underline-offset-2"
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

    const titles = resume.sectionTitles ?? {};
    const titleOf = (id: ResumeSectionId, fallback: string) =>
      titles[id]?.trim() || fallback;
    const customMap = new Map(
      (resume.customSections ?? []).map((c) => [c.id, c])
    );

    const addSection = (id: string) => {
      if (hidden.has(id)) return;

      if (customMap.has(id)) {
        const custom = customMap.get(id)!;
        const validItems = custom.items.filter((i) => i.trim());
        if (validItems.length === 0) return;
        list.push({
          id,
          node: (
            <section className="pt-3.5">
              {renderSectionHeading(custom.title || "Custom Section")}
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-600">
                {validItems.map((item, idx) => (
                  <li key={idx}>{renderBulletText(item, accent, boldLeadIn)}</li>
                ))}
              </ul>
            </section>
          ),
        });
        return;
      }

      switch (id as ResumeSectionId) {
        case "summary":
          if (!resume.summary.trim()) return;
          list.push({
            id: "summary",
            node: (
              <section className="pt-3.5">
                {renderSectionHeading(titleOf("summary", "Summary"))}
                <p className="mt-1.5 text-neutral-800">{resume.summary}</p>
              </section>
            ),
          });
          break;

        case "skills": {
          const validSkills = resume.skills.filter(
            (s) => s.label.trim() || s.items.trim()
          );
          if (validSkills.length === 0) return;
          list.push({
            id: "skills",
            node: (
              <section className="pt-3.5">
                {renderSectionHeading(titleOf("skills", "Core Skills"))}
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
          break;
        }

        case "languages":
          if (!resume.languages.trim()) return;
          list.push({
            id: "languages",
            node: (
              <section className="pt-3.5">
                {renderSectionHeading(titleOf("languages", "Languages"))}
                <p className="mt-1.5 text-neutral-800">{resume.languages}</p>
              </section>
            ),
          });
          break;

        case "experience": {
          const validExp = resume.experience.filter(
            (e) =>
              e.company.trim() ||
              e.role.trim() ||
              e.bullets.some((b) => b.trim())
          );
          if (validExp.length === 0) return;
          validExp.forEach((exp, expIdx) => {
            list.push({
              id: `exp-head-${exp.id}`,
              node: (
                <div className={expIdx === 0 ? "pt-3.5" : "pt-3"}>
                  {expIdx === 0 &&
                    renderSectionHeading(
                      titleOf("experience", "Work Experience")
                    )}
                  {(exp.company || exp.location) && (
                    <div className="text-[12px] font-bold text-neutral-950">
                      {exp.company}
                      {exp.location ? ` · ${exp.location}` : ""}
                    </div>
                  )}
                  {exp.role && (
                    <div className="font-semibold text-neutral-900">
                      {exp.role}
                    </div>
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
                      <li>{renderBulletText(b, accent, boldLeadIn)}</li>
                    </ul>
                  ),
                });
              });
          });
          break;
        }

        case "projects": {
          const validProjects = resume.projects.filter(
            (p) => p.name.trim() || p.description.trim()
          );
          if (validProjects.length === 0) return;
          list.push({
            id: "projects",
            node: (
              <section className="pt-3.5">
                {renderSectionHeading(
                  titleOf("projects", resume.projectsHeader || "Projects")
                )}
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
                            style={{ color: accent }}
                            className="underline underline-offset-2"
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
          break;
        }

        case "education": {
          const validEdu = resume.education.filter(
            (e) => e.degree.trim() || e.school.trim()
          );
          if (validEdu.length === 0) return;
          list.push({
            id: "education",
            node: (
              <section className="pt-3.5">
                {renderSectionHeading(titleOf("education", "Education"))}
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
          break;
        }

        case "certifications": {
          const validCerts = resume.certifications.filter((c) => c.trim());
          if (validCerts.length === 0) return;
          list.push({
            id: "certifications",
            node: (
              <section className="pt-3.5">
                {renderSectionHeading(
                  titleOf("certifications", "Certifications")
                )}
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-600">
                  {validCerts.map((cert, idx) => (
                    <li key={idx}>{renderInlineLinks(cert, accent)}</li>
                  ))}
                </ul>
              </section>
            ),
          });
          break;
        }
      }
    };

    if (isSidebar) {
      const sidebarIds = new Set<ResumeSectionId>([
        "skills",
        "languages",
        "education",
        "certifications",
      ]);
      const leftNodes: React.ReactNode[] = [];
      const rightNodes: React.ReactNode[] = [];

      const pushToColumn = (id: ResumeSectionId, node: React.ReactNode) => {
        if (sidebarIds.has(id)) leftNodes.push(node);
        else rightNodes.push(node);
      };

      const prevLength = list.length;
      order.forEach(addSection);
      const sectionBlocks = list.splice(prevLength);
      sectionBlocks.forEach((b) => {
        const secId = b.id.startsWith("exp-")
          ? "experience"
          : (b.id as ResumeSectionId);
        pushToColumn(secId, <div key={b.id}>{b.node}</div>);
      });

      list.push({
        id: "sidebar-grid",
        node: (
          <div className="mt-3 grid grid-cols-12 gap-6">
            <aside className="col-span-4 space-y-1 rounded-md bg-neutral-50 p-3 border border-neutral-200/80">
              {leftNodes}
            </aside>
            <div className="col-span-8 space-y-1">{rightNodes}</div>
          </div>
        ),
      });
      return list;
    }

    order.forEach(addSection);
    return list;
  }, [resume, template, accent, isCentered, isSidebar, boldLeadIn]);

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
  const activeScale = fitScale * zoom;

  return (
    <>
      <div
        ref={measureRef}
        aria-hidden="true"
        style={{ width: `${contentWidth}px`, ...typographyStyle }}
        className={`no-print pointer-events-none fixed -left-[9999px] top-0 bg-white text-neutral-900 opacity-0 ${densityClass}`}
      >
        {blocks.map((b) => (
          <div key={b.id}>{b.node}</div>
        ))}
      </div>

      <div
        ref={wrapperRef}
        className="print-pages-stack w-full space-y-6 overflow-x-auto pb-4"
      >
        {renderedPages.map((indices, pageIdx) => (
          <div
            key={pageIdx}
            style={{
              width: `${Math.round(A4_WIDTH_PX * activeScale)}px`,
              height: `${Math.round(A4_HEIGHT_PX * activeScale)}px`,
            }}
            className="print-a4-slot relative mx-auto"
          >
            <div
              style={{
                width: `${A4_WIDTH_PX}px`,
                height: `${A4_HEIGHT_PX}px`,
                padding: `${padY}px ${padX}px`,
                transform: `scale(${activeScale})`,
                transformOrigin: "top left",
                ...typographyStyle,
              }}
              className={`print-a4-page relative rounded-md bg-white text-neutral-900 shadow-2xl ring-1 ring-black/10 ${densityClass}`}
            >
              {indices.map((blockIdx) => {
                const block = blocks[blockIdx];
                return block ? <div key={block.id}>{block.node}</div> : null;
              })}
              <span className="no-print absolute right-4 bottom-3 text-[10px] font-medium text-neutral-400">
                Page {pageIdx + 1} of {renderedPages.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
