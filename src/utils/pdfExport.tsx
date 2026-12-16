import {
  Document,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import {
  DEFAULT_SECTION_ORDER,
  type ResumeDocument,
  type ResumeSectionId,
} from "../types";

function renderPdfInlineText(
  text: string,
  linkColor: string,
  boldFont: string,
  boldLeadIn = true
) {
  const dotIdx = text.indexOf("·");
  let leadNode: React.ReactNode = null;
  let rest = text;

  if (boldLeadIn && dotIdx > 0 && dotIdx < 48) {
    leadNode = (
      <Text style={{ fontFamily: boldFont, color: "#0a0a0a" }}>
        {text.slice(0, dotIdx).trim()} ·{" "}
      </Text>
    );
    rest = text.slice(dotIdx + 1).trim();
  }

  const parts: React.ReactNode[] = [];
  const linkRe = /\[([^\]]+)\]\((https?:\/\/[^)]+|mailto:[^)]+)\)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = linkRe.exec(rest)) !== null) {
    if (match.index > lastIdx) {
      parts.push(rest.slice(lastIdx, match.index));
    }
    parts.push(
      <Link
        key={match.index}
        src={match[2]}
        style={{ color: linkColor, textDecoration: "underline" }}
      >
        {match[1]}
      </Link>
    );
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < rest.length) {
    parts.push(rest.slice(lastIdx));
  }

  return (
    <>
      {leadNode}
      {parts.length > 0 ? parts : rest}
    </>
  );
}

function ResumePdfDocument({ resume }: { resume: ResumeDocument }) {
  const template = resume.template ?? "classic";
  const isCentered = template === "rendercv";
  const isSidebar = template === "sidebar";
  const isOpenResume = template === "openresume";
  const isSerif = resume.font === "serif";
  const baseFont = isSerif ? "Times-Roman" : "Helvetica";
  const boldFont = isSerif ? "Times-Bold" : "Helvetica-Bold";
  const italicFont = isSerif ? "Times-Italic" : "Helvetica-Oblique";
  const accent = resume.accentColor || "#1d4ed8";
  const cfg = resume.config ?? {};
  const boldLeadIn = cfg.boldLeadIn ?? true;

  const marginMm = cfg.marginMm ?? (template === "compact" ? 11 : 14);
  const padV = Math.round(marginMm * 2.83);
  const padH = Math.round(marginMm * 2.83);
  const bodySize = cfg.fontSize
    ? Math.max(8, cfg.fontSize * 0.84)
    : template === "compact"
      ? 9
      : 9.5;
  const lineH = cfg.lineHeight ?? (template === "compact" ? 1.35 : 1.42);

  const styles = StyleSheet.create({
    page: {
      fontFamily: baseFont,
      fontSize: bodySize,
      lineHeight: lineH,
      color: "#1f2937",
      paddingTop: padV,
      paddingBottom: padV,
      paddingHorizontal: padH,
      backgroundColor: "#ffffff",
    },
    header: {
      marginBottom: 8,
      borderTopWidth: isOpenResume ? 4 : 0,
      borderTopColor: accent,
      paddingTop: isOpenResume ? 8 : 0,
      borderBottomWidth: template === "modern" || isSidebar ? 2 : isCentered ? 1.2 : 0,
      borderBottomColor: isCentered ? "#18181b" : accent,
      paddingBottom: template === "modern" || isSidebar || isCentered ? 8 : 2,
      alignItems: isCentered ? "center" : "flex-start",
    },
    name: {
      fontFamily: boldFont,
      fontSize: template === "compact" ? 16 : 18,
      color: isOpenResume ? accent : "#030712",
      textTransform: "uppercase",
      marginBottom: 2,
      textAlign: isCentered ? "center" : "left",
    },
    headline: {
      fontSize: 10,
      color: template === "modern" || isSidebar ? accent : "#374151",
      marginBottom: 3,
      textAlign: isCentered ? "center" : "left",
    },
    contactRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: isCentered ? "center" : "flex-start",
      fontSize: 8.5,
      color: "#4b5563",
    },
    section: {
      marginTop: template === "compact" ? 8 : 11,
    },
    sectionTitle: {
      fontFamily: boldFont,
      fontSize: 9,
      letterSpacing: 0.7,
      textTransform: "uppercase",
      color: template === "modern" || isSidebar ? accent : "#111827",
      borderBottomWidth: 0.75,
      borderBottomColor:
        template === "modern" || isSidebar
          ? accent
          : isCentered
            ? "#52525b"
            : "#d1d5db",
      paddingBottom: 2,
      marginBottom: 5,
    },
    roleBlock: {
      marginBottom: 7,
    },
    company: {
      fontFamily: boldFont,
      fontSize: 10,
      color: "#030712",
    },
    role: {
      fontFamily: boldFont,
      fontSize: 9.5,
      color: "#111827",
    },
    period: {
      fontSize: 8.5,
      color: "#6b7280",
      marginBottom: 2,
    },
    subtitle: {
      fontFamily: italicFont,
      fontSize: 8.8,
      color: "#4b5563",
      marginBottom: 3,
    },
    bulletRow: {
      flexDirection: "row",
      marginBottom: 2.5,
      paddingLeft: 4,
    },
    bulletDot: {
      width: 10,
      fontSize: bodySize,
      color: "#4b5563",
    },
    bulletText: {
      flex: 1,
    },
  });

  const order = resume.sectionOrder?.length
    ? resume.sectionOrder
    : DEFAULT_SECTION_ORDER;
  const hidden = new Set(resume.hiddenSections ?? []);

  const contactItems = [
    resume.location ? { label: resume.location } : null,
    resume.phone ? { label: resume.phone } : null,
    resume.email ? { label: resume.email, href: `mailto:${resume.email}` } : null,
    resume.portfolioUrl ? { label: "Portfolio", href: resume.portfolioUrl } : null,
    resume.linkedinUrl ? { label: "LinkedIn", href: resume.linkedinUrl } : null,
    resume.githubUrl ? { label: "GitHub", href: resume.githubUrl } : null,
  ].filter((x): x is { label: string; href?: string } => Boolean(x));

  const titles = resume.sectionTitles ?? {};
  const titleOf = (id: ResumeSectionId, fallback: string) =>
    titles[id]?.trim() || fallback;
  const customMap = new Map(
    (resume.customSections ?? []).map((c) => [c.id, c])
  );

  const renderSection = (id: string) => {
    if (hidden.has(id)) return null;

    if (customMap.has(id)) {
      const custom = customMap.get(id)!;
      const valid = custom.items.filter((i) => i.trim());
      if (valid.length === 0) return null;
      return (
        <View key={id} style={styles.section}>
          <Text style={styles.sectionTitle}>
            {custom.title || "Custom Section"}
          </Text>
          {valid.map((item, idx) => (
            <View key={idx} style={styles.bulletRow} wrap={false}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>
                {renderPdfInlineText(item, accent, boldFont, boldLeadIn)}
              </Text>
            </View>
          ))}
        </View>
      );
    }

    switch (id as ResumeSectionId) {
      case "summary":
        if (!resume.summary.trim()) return null;
        return (
          <View key={id} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {titleOf("summary", "Summary")}
            </Text>
            <Text>{resume.summary}</Text>
          </View>
        );

      case "skills": {
        const valid = resume.skills.filter(
          (s) => s.label.trim() || s.items.trim()
        );
        if (valid.length === 0) return null;
        return (
          <View key={id} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {titleOf("skills", "Core Skills")}
            </Text>
            {valid.map((s) => (
              <Text key={s.id} style={{ marginBottom: 2 }}>
                {s.label ? (
                  <Text style={{ fontFamily: boldFont, color: "#030712" }}>
                    {s.label}:{" "}
                  </Text>
                ) : null}
                {s.items}
              </Text>
            ))}
          </View>
        );
      }

      case "languages":
        if (!resume.languages.trim()) return null;
        return (
          <View key={id} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {titleOf("languages", "Languages")}
            </Text>
            <Text>{resume.languages}</Text>
          </View>
        );

      case "experience": {
        const valid = resume.experience.filter(
          (e) =>
            e.company.trim() ||
            e.role.trim() ||
            e.bullets.some((b) => b.trim())
        );
        if (valid.length === 0) return null;
        return (
          <View key={id} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {titleOf("experience", "Work Experience")}
            </Text>
            {valid.map((exp) => (
              <View key={exp.id} style={styles.roleBlock}>
                <View wrap={false}>
                  {(exp.company || exp.location) && (
                    <Text style={styles.company}>
                      {exp.company}
                      {exp.location ? ` · ${exp.location}` : ""}
                    </Text>
                  )}
                  {exp.role && <Text style={styles.role}>{exp.role}</Text>}
                  {exp.period && <Text style={styles.period}>{exp.period}</Text>}
                  {exp.subtitle && (
                    <Text style={styles.subtitle}>{exp.subtitle}</Text>
                  )}
                </View>
                {exp.bullets
                  .filter((b) => b.trim())
                  .map((b, idx) => (
                    <View key={idx} style={styles.bulletRow} wrap={false}>
                      <Text style={styles.bulletDot}>•</Text>
                      <Text style={styles.bulletText}>
                        {renderPdfInlineText(b, accent, boldFont, boldLeadIn)}
                      </Text>
                    </View>
                  ))}
              </View>
            ))}
          </View>
        );
      }

      case "projects": {
        const valid = resume.projects.filter(
          (p) => p.name.trim() || p.description.trim()
        );
        if (valid.length === 0) return null;
        return (
          <View key={id} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {titleOf("projects", resume.projectsHeader || "Projects")}
            </Text>
            {valid.map((proj) => (
              <View key={proj.id} style={styles.bulletRow} wrap={false}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={{ fontFamily: boldFont, color: "#030712" }}>
                    {proj.name}
                  </Text>
                  {proj.description ? ` · ${proj.description}` : ""}
                  {proj.linkUrl ? (
                    <>
                      {" "}
                      <Link
                        src={proj.linkUrl}
                        style={{ color: accent, textDecoration: "underline" }}
                      >
                        ({proj.linkLabel || "Link"})
                      </Link>
                    </>
                  ) : null}
                </Text>
              </View>
            ))}
          </View>
        );
      }

      case "education": {
        const valid = resume.education.filter(
          (e) => e.degree.trim() || e.school.trim()
        );
        if (valid.length === 0) return null;
        return (
          <View key={id} style={styles.section} wrap={false}>
            <Text style={styles.sectionTitle}>
              {titleOf("education", "Education")}
            </Text>
            {valid.map((edu) => (
              <View key={edu.id} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={{ fontFamily: boldFont, color: "#030712" }}>
                    {edu.degree}
                  </Text>
                  {edu.school ? ` · ${edu.school}` : ""}
                  {edu.period ? ` · ${edu.period}` : ""}
                </Text>
              </View>
            ))}
          </View>
        );
      }

      case "certifications": {
        const valid = resume.certifications.filter((c) => c.trim());
        if (valid.length === 0) return null;
        return (
          <View key={id} style={styles.section} wrap={false}>
            <Text style={styles.sectionTitle}>
              {titleOf("certifications", "Certifications")}
            </Text>
            {valid.map((cert, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>
                  {renderPdfInlineText(cert, accent, boldFont, boldLeadIn)}
                </Text>
              </View>
            ))}
          </View>
        );
      }
    }
  };

  return (
    <Document title={resume.fullName || resume.name}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{resume.fullName || "YOUR NAME"}</Text>
          {resume.headline ? (
            <Text style={styles.headline}>{resume.headline}</Text>
          ) : null}
          {contactItems.length > 0 && (
            <View style={styles.contactRow}>
              {contactItems.map((item, idx) => (
                <Text key={idx}>
                  {idx > 0 ? "  ·  " : ""}
                  {item.href ? (
                    <Link
                      src={item.href}
                      style={{ color: accent, textDecoration: "underline" }}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                </Text>
              ))}
            </View>
          )}
        </View>

        {isSidebar ? (
          <View style={{ flexDirection: "row", gap: 14, marginTop: 4 }}>
            <View
              style={{
                width: "34%",
                backgroundColor: "#f8fafc",
                padding: 10,
                borderRadius: 4,
              }}
            >
              {order
                .filter((id) =>
                  ["skills", "languages", "education", "certifications"].includes(
                    id
                  )
                )
                .map((secId) => renderSection(secId))}
            </View>
            <View style={{ width: "66%" }}>
              {order
                .filter((id) =>
                  ["summary", "experience", "projects"].includes(id)
                )
                .map((secId) => renderSection(secId))}
            </View>
          </View>
        ) : (
          order.map((secId) => renderSection(secId))
        )}
      </Page>
    </Document>
  );
}

export async function downloadResumePdf(resume: ResumeDocument): Promise<void> {
  const blob = await pdf(<ResumePdfDocument resume={resume} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (resume.fullName || resume.name || "resume")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_");
  a.href = url;
  a.download = `${safeName}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
