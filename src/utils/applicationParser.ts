import { inferJobSource } from "../data/jobSources";
import type {
  ApplicationSource,
  ApplicationStatus,
  JobApplication,
  WorkMode,
} from "../types";

export interface ParsedApplicationFields {
  company?: string;
  position?: string;
  source?: ApplicationSource;
  status?: ApplicationStatus;
  workMode?: WorkMode;
  location?: string;
  dateApplied?: string;
  applicationUrl?: string;
  contactPerson?: string;
  contactEmail?: string;
  salary?: string;
  followUpDate?: string;
  jdNotes?: string;
}

function titleCaseSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function extractRelativeDateIso(text: string): string | undefined {
  const lower = text.toLowerCase();
  // Ignore job-posting age like "Posted: 3 weeks ago" unless it's an application/sent date
  const cleaned = lower.replace(/\bposted\s*[:\-]?\s*\d+\s*(?:m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|mos|month|months)\s+ago\b/gi, "");

  const daysAgo = cleaned.match(/\b(\d+)\s*(?:d|day|days)\s+ago\b/);
  if (daysAgo) {
    const n = Math.min(365, Number(daysAgo[1]) || 0);
    return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  }
  const weeksAgo = cleaned.match(/\b(\d+)\s*(?:w|wk|wks|week|weeks)\s+ago\b/);
  if (weeksAgo) {
    const n = Math.min(52, Number(weeksAgo[1]) || 0) * 7;
    return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  }
  const monthsAgo = cleaned.match(/\b(\d+)\s*(?:mo|mos|month|months)\s+ago\b/);
  if (monthsAgo) {
    const n = Math.min(24, Number(monthsAgo[1]) || 0) * 30;
    return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  }
  if (/\byesterday\b/.test(cleaned)) {
    return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  }
  if (/\b(?:applied\s+today|sent\s+today|just\s+now)\b/.test(cleaned)) {
    return new Date().toISOString().slice(0, 10);
  }
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  const monthDateMatch = text.match(
    /\b(?:applied|sent|submitted)\s+(?:on\s+)?([A-Za-z]{3,9}\s+\d{1,2},?\s+20\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2})\b/i
  );
  if (monthDateMatch) {
    const parsed = new Date(monthDateMatch[1]);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return undefined;
}

export function parseApplicationUrl(rawUrl: string): ParsedApplicationFields {
  const trimmed = rawUrl.trim();
  if (!trimmed) return {};

  const source = inferJobSource("", trimmed);
  const result: ParsedApplicationFields = { source };

  try {
    const url = new URL(
      trimmed.startsWith("http") ? trimmed : `https://${trimmed}`
    );
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split("/").filter(Boolean);

    if (
      (host.includes("greenhouse.io") ||
        host.includes("lever.co") ||
        host.includes("ashbyhq.com") ||
        host.includes("workable.com")) &&
      parts[0]
    ) {
      const slug = parts[0].toLowerCase();
      if (!["jobs", "boards", "apply", "v0"].includes(slug)) {
        result.company = titleCaseSlug(parts[0]);
      }
    } else if (host.includes("myworkdayjobs.com")) {
      const sub = host.split(".")[0];
      if (sub && !sub.startsWith("wd")) {
        result.company = titleCaseSlug(sub);
      }
    } else if (host.includes("wellfound.com")) {
      const compIdx = parts.indexOf("company");
      if (compIdx >= 0 && parts[compIdx + 1]) {
        result.company = titleCaseSlug(parts[compIdx + 1]);
      }
    } else if (host.includes("naukri.com")) {
      const listing = parts.find((p) => p.startsWith("job-listings-"));
      if (listing) {
        const cleaned = listing
          .replace(/^job-listings-/, "")
          .replace(/-\d+$/, "");
        const segs = cleaned.split("-").filter(Boolean);
        if (segs.length >= 2) {
          result.position = titleCaseSlug(segs.slice(0, Math.min(4, segs.length)).join(" "));
        }
      }
    } else if (host.includes("indeed.com")) {
      if (parts[0] === "cmp" && parts[1]) {
        result.company = titleCaseSlug(decodeURIComponent(parts[1]));
      }
      let jk =
        url.searchParams.get("jk") || url.searchParams.get("fromjk") || "";
      let co = "";
      const pingback = url.searchParams.get("pingbackUrl");
      if (pingback) {
        try {
          const pbUrl = new URL(pingback);
          jk = jk || pbUrl.searchParams.get("jk") || "";
          co = pbUrl.searchParams.get("co") || "";
        } catch {
          // ignore malformed pingback
        }
      }
      if (jk) {
        const viewHost =
          host === "smartapply.indeed.com"
            ? co.toUpperCase() === "IN"
              ? "in.indeed.com"
              : "www.indeed.com"
            : host;
        result.applicationUrl = `https://${viewHost}/viewjob?jk=${jk}`;
      }
    } else if (
      (host.startsWith("careers.") || host.startsWith("jobs.")) &&
      host.split(".").length >= 3
    ) {
      result.company = titleCaseSlug(host.split(".")[1]);
    } else if (host.includes("linkedin.com")) {
      const currentJobId = url.searchParams.get("currentJobId");
      if (currentJobId && /^\d+$/.test(currentJobId)) {
        result.applicationUrl = `https://www.linkedin.com/jobs/view/${currentJobId}/`;
      } else if (parts.includes("view")) {
        const viewSlug = parts[parts.indexOf("view") + 1] ?? "";
        const atMatch = viewSlug.match(/^(.+?)-at-(.+?)(?:-\d+)?$/i);
        if (atMatch) {
          result.position = titleCaseSlug(atMatch[1]);
          result.company = titleCaseSlug(atMatch[2]);
        }
      }
    }
  } catch {
    // ignore malformed URLs while typing
  }

  return result;
}

async function tryChromeBuiltInAi(
  rawText: string
): Promise<ParsedApplicationFields | null> {
  try {
    const lm = (
      globalThis as unknown as {
        LanguageModel?: {
          create: (opts?: unknown) => Promise<{
            prompt: (input: string) => Promise<string>;
            destroy?: () => void;
          }>;
        };
      }
    ).LanguageModel;
    if (!lm?.create) return null;

    const schema = {
      type: "object",
      properties: {
        company: { type: "string" },
        position: { type: "string" },
        contactPerson: { type: "string" },
        contactEmail: { type: "string" },
        applicationUrl: { type: "string" },
      },
      additionalProperties: false,
    };

    const session = await lm.create({
      expectedOutputs: [{ format: "json", schema }],
    });
    try {
      const out = await session.prompt(
        `Extract company, position (job title), contactPerson, contactEmail, and applicationUrl from this job post or application email. Leave empty string if unknown:\n\n${rawText.slice(0, 3500)}`
      );
      const parsed = JSON.parse(out) as Partial<ParsedApplicationFields>;
      return {
        company: parsed.company?.trim() || undefined,
        position: parsed.position?.trim() || undefined,
        contactPerson: parsed.contactPerson?.trim() || undefined,
        contactEmail: parsed.contactEmail?.trim() || undefined,
        applicationUrl: parsed.applicationUrl?.trim() || undefined,
      };
    } finally {
      session.destroy?.();
    }
  } catch {
    return null;
  }
}

export async function parseApplicationText(
  rawText: string,
  options?: { userFullName?: string }
): Promise<ParsedApplicationFields> {
  const text = rawText.replace(/\r/g, "").trim();
  if (!text) return {};

  // Extract structured JSON-LD JobPosting hints if present (e.g. Wellfound full-page copy), then strip raw JSON-LD blob
  let jsonLdCompany = "";
  let jsonLdTitle = "";
  const jsonLdMatch = text.match(/json\s*(\{"@context"[\s\S]*?\})\s*(?:\n|$)/i);
  if (jsonLdMatch) {
    try {
      const parsedLd = JSON.parse(jsonLdMatch[1]) as {
        "@graph"?: Array<Record<string, unknown>>;
      };
      const graph = Array.isArray(parsedLd["@graph"]) ? parsedLd["@graph"] : [];
      const jobNode = graph.find((n) => n["@type"] === "JobPosting");
      const orgNode = graph.find((n) => n["@type"] === "Organization");
      if (jobNode && typeof jobNode.title === "string") {
        jsonLdTitle = jobNode.title.trim();
      }
      if (orgNode && typeof orgNode.name === "string") {
        jsonLdCompany = orgNode.name.trim();
      }
    } catch {
      // ignore malformed JSON-LD
    }
  }

  // Strip markdown image tags and raw JSON-LD blobs before URL/source extraction
  const textWithoutImages = text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/^json\s*\{"@context"[\s\S]*?$/gim, "");
  const allUrls =
    textWithoutImages.match(/(?:https?:\/\/|www\.)[^\s)>\]"']+/gi) ?? [];
  const preferredUrl =
    allUrls.find(
      (u) =>
        /wellfound\.com\/jobs\/applications\/|wellfound\.com\/company\/|linkedin\.com\/jobs\/view\/|naukri\.com\/job-listings|indeed\.com\/viewjob/i.test(
          u
        )
    ) ??
    allUrls.find((u) => {
      if (
        /ambitionbox\.com|glassdoor\.com\/Reviews|\.(?:svg|png|jpe?g|gif|webp)(?:\?|$)/i.test(
          u
        ) ||
        /^https?:\/\/wellfound\.com\/(?:jobs(?:\/(?:home|applications|messages))?|profile)/i.test(
          u
        )
      ) {
        return false;
      }
      const idx = textWithoutImages.indexOf(u);
      if (idx > 0) {
        const prefix = textWithoutImages.slice(Math.max(0, idx - 35), idx);
        if (/(?:portfolio|case\s*study)\s*[:\-]?\s*$/i.test(prefix)) {
          return false;
        }
      }
      return true;
    }) ??
    "";
  const rawFoundUrl = preferredUrl.replace(/[.,;]+$/, "");
  let applicationUrl = rawFoundUrl
    ? rawFoundUrl.startsWith("http")
      ? rawFoundUrl
      : `https://${rawFoundUrl}`
    : "";

  if (!/linkedin\.com\/jobs\/view\//i.test(applicationUrl)) {
    const jobPostingIdMatch = textWithoutImages.match(
      /(?:jobPostingId(?:%7E%3A|~:|[:=])|fsd_jobPosting(?:%3A|:))(\d{7,12})/i
    );
    if (jobPostingIdMatch) {
      applicationUrl = `https://www.linkedin.com/jobs/view/${jobPostingIdMatch[1]}/`;
    }
  }

  const emailMatch = textWithoutImages.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const contactEmail = emailMatch ? emailMatch[0] : "";

  let source = inferJobSource(textWithoutImages, applicationUrl);
  const canInferPlatform =
    source === "Other" || (source === "Company Site" && !applicationUrl);
  if (
    canInferPlatform &&
    (/\bhiringjet\b/i.test(text) ||
      (/\btop companies\b/i.test(text) && /\btop agencies\b/i.test(text)) ||
      (/\bview company\b/i.test(text) &&
        /\b(?:notice period|technical skills|soft skills|saveapplied|vacancy)\b/i.test(
          text
        )))
  ) {
    source = "HiringJet";
  } else if (
    canInferPlatform &&
    (/prep for this interview|application sent \d+|recruiter last active|keyskills|what may work|must have key skills|other key skills|job details\s*about company|role category|job match score|early applicant|send me jobs like this|as you apply to stay updated/i.test(
      text
    ))
  ) {
    source = "Naukri";
  } else if (
    canInferPlatform &&
    /@arc\.dev|\bthrough arc\b|\bactively recruiting\s*\/\s*\d+\s*applicants\b/i.test(
      text
    )
  ) {
    source = "Arc.dev";
  } else if (
    canInferPlatform &&
    /\bwe work remotely\b|weworkremotely\.com/i.test(text)
  ) {
    source = "WeWorkRemotely";
  } else if (canInferPlatform && /\bremotive\b/i.test(text)) {
    source = "Remotive";
  } else if (canInferPlatform && /\bremote\s?ok\b/i.test(text)) {
    source = "RemoteOK";
  } else if (
    canInferPlatform &&
    /\by combinator\b|\bworkatastartup\b|\bstartup school\b/i.test(text)
  ) {
    source = "Y Combinator";
  } else if (canInferPlatform && /\bhirist\b/i.test(text)) {
    source = "Hirist";
  } else if (
    canInferPlatform &&
    /\bfoundit\b|\bmonsterindia\b/i.test(text)
  ) {
    source = "Foundit";
  } else if (canInferPlatform && /\binstahyre\b/i.test(text)) {
    source = "Instahyre";
  } else if (canInferPlatform && /\bcutshort\b/i.test(text)) {
    source = "Cutshort";
  } else if (
    canInferPlatform &&
    /\bcontra\.com\b|\b(?:hire|apply) on contra\b|\bpowered by contra\b/i.test(
      text
    )
  ) {
    source = "Contra";
  } else if (canInferPlatform && /\bupwork\b/i.test(text)) {
    source = "Upwork";
  } else if (
    canInferPlatform &&
    (/\b(?:hires remotely in|remote work policy|top \d+% of responders|responds within a day|visa sponsorship)\b/i.test(
      textWithoutImages
    ) ||
      (/\bcompany info\b/i.test(textWithoutImages) &&
        /\bapplication\b/i.test(textWithoutImages)))
  ) {
    source = "Wellfound";
  } else if (
    canInferPlatform &&
    (/promoted by hirer|no response insights available|easy apply|show match details|retry premium|reactivate premium|practice an interview|set alert for similar jobs|job search faster with premium|company logo for|1 connection works here|date posted|\bfollow\b.*(?:\d+h|\d+d|hiring)|send your (?:portfolio|resume)|know someone\?\s*tag them/i.test(
      text
    ) ||
      /\b\d+\s+applicants\b/i.test(text) ||
      (/\bapplication status\b/i.test(text) &&
        /\bapplication submitted\b/i.test(text)))
  ) {
    source = "LinkedIn";
  } else if (
    canInferPlatform &&
    ((/\babout the role\b/i.test(textWithoutImages) &&
      /\bwhat you['’]ll (?:do|bring)\b/i.test(textWithoutImages)) ||
      /\b(shift and schedule|full job description)\b/i.test(textWithoutImages))
  ) {
    source = "Indeed";
  }

  const lower = text.toLowerCase();
  let status: ApplicationStatus | undefined;
  let followUpDate: string | undefined;
  if (
    lower.includes("thank you for applying") ||
    lower.includes("thanks for applying") ||
    lower.includes("application received") ||
    lower.includes("we received your application") ||
    lower.includes("you applied on")
  ) {
    status = "Applied";
    followUpDate = new Date(Date.now() + 5 * 86400000)
      .toISOString()
      .slice(0, 10);
  } else if (
    lower.includes("schedule a call") ||
    lower.includes("interview invite") ||
    lower.includes("phone screen") ||
    lower.includes("interview scheduled")
  ) {
    status = "Interview Scheduled";
  } else if (lower.includes("next steps") || lower.includes("replied")) {
    status = "Replied";
  } else if (lower.includes("job offer") || lower.includes("pleased to offer")) {
    status = "Offer";
  } else if (
    lower.includes("unfortunately") ||
    lower.includes("not moving forward") ||
    lower.includes("other candidates")
  ) {
    status = "Rejected";
  }

  let company = jsonLdCompany;
  let position = jsonLdTitle;
  let contactPerson = "";

  const logoCompany = text.match(/^company logo for,?\s*(.+?)\.?$/im);
  if (logoCompany) {
    company = logoCompany[1].trim();
  }

  const companyLine = text.match(
    /^(?:company|organization|employer)\s*[:\-]\s*(.+)$/im
  );
  if (companyLine) company = companyLine[1].trim();

  const roleLine = text.match(
    /(?:^|\b)(?:position|job title|title)\s*[:\-]+\s*(.+?)(?=\s+(?:location|duration|schedule|stipend|salary)\s*[:\-]|$)/im
  );
  if (roleLine) {
    position = roleLine[1]
      .replace(/^[:\-–—\s]+/, "")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
      .trim();
  }

  if (!position) {
    const hiringLine = text.match(
      /^(?:we(?:'re| are)\s+hiring|hiring(?:\s+for)?)\s*[:\-]\s*(.+)$/im
    );
    if (hiringLine) position = hiringLine[1].trim();
  }

  const contactSuffixMatch = text.match(
    /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*(?:,\s*(?:Recruiter|Hiring Manager|Talent(?:\s+Partner)?|HR|Founder|CEO)|is in direct contact)/
  );
  const hiringContactLine = text.match(
    /hiring\s*contact\s*[:\-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}?)(?=(?:Founder|Co-?founder|Recruiter|Hiring Manager|Talent|CEO|CTO|HR|\n|$))/
  );
  const contactLine = text.match(
    /(?:posted by|hiring manager|recruiter|contact(?:\s+person)?)\s*[:\-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i
  );
  const linkedInAuthor = text.match(
    /^([A-Z][a-z]+(?:[ \t]+[A-Z][a-z]+){1,2})[ \t]*(?:[·•©®\-–|]+[ \t]*Follow|[ \t]+Follow)\b/m
  );
  const hiringTeamMatch = textWithoutImages.match(
    /meet the hiring team\s*\n+\s*([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){1,3})(?=\s*(?:[•·|]|1st|2nd|3rd|job poster|\n|$))/i
  );
  if (hiringTeamMatch) {
    contactPerson = hiringTeamMatch[1].trim();
  } else if (
    linkedInAuthor &&
    !/^(?:save\s*apply|apply|save|share)$/i.test(linkedInAuthor[1].trim())
  ) {
    contactPerson = linkedInAuthor[1].trim();
  } else if (hiringContactLine) {
    contactPerson = hiringContactLine[1].trim();
  } else if (contactSuffixMatch) {
    contactPerson = contactSuffixMatch[1].trim();
  } else if (contactLine) {
    contactPerson = contactLine[1].trim();
  }

  const linkedInSafetyUrlMatch = textWithoutImages.match(
    /linkedin\.com\/safety\/go\/\?[^)\s]*\burl=([^&\s)>\]"']+)/i
  );
  if (!company && linkedInSafetyUrlMatch) {
    try {
      const decodedTarget = decodeURIComponent(linkedInSafetyUrlMatch[1]);
      const targetHints = parseApplicationUrl(decodedTarget);
      if (targetHints.company) {
        company = targetHints.company;
      }
    } catch {
      // ignore malformed redirect URL
    }
  }

  let fallbackLookingPosition = "";
  const isLookingMatch = text.match(
    /\b([A-Z][A-Za-z0-9&.'-]{1,35}(?:[ \t]+[A-Z][A-Za-z0-9&.'-]{1,20}){0,3})[ \t]+(?:is|are)[ \t]+(?:looking|hiring|recruiting|searching|seeking)[ \t]+(?:for[ \t]+)?(?:a|an)?[ \t]*(?:hands[- ]on[ \t]+|ai[- ]native[,\s]+|forward[- ]deployed[,\s]+)*([A-Z][A-Za-z0-9/ &+-]{2,50}?)(?=[ \t]+(?:who|that|with|to|for|in|at|based)\b|[.,!\n]|$)/
  );
  if (isLookingMatch) {
    const candComp = isLookingMatch[1].trim();
    const candPos = isLookingMatch[2].trim();
    const isRealCompany = !/^(who|this|our team|we|someone)$/i.test(candComp);
    if (!company && isRealCompany) {
      company = candComp;
    }
    if (!position && candPos.length >= 3) {
      if (isRealCompany) {
        position = candPos;
      } else {
        fallbackLookingPosition = candPos;
      }
    }
  }

  const UI_NOISE_RE =
    /^(top companies\b|top agencies\b|search jobs here\b|view company\b|technical skills\b|soft skills\b|preference\b|work mode\b|notice period\b|similar jobs\b|people you can reach out to\b|meet the hiring team\b|job poster\b|hey folks!?|hi folks!?|hello folks!?|know someone\?|tag them below|send your (?:portfolio|resume)|your journey at\b|follow .+ as you apply|early applicant\b|.* logo\b|company logo for\b|promoted by hirer\b|d by hirer\b|no response insights\b|take the next step in your job search\b|get ai-powered advice\b|reactivate premium\b|practice an interview\b|application status\b|application submitted\b|go to company site\b|set alert for similar jobs\b|job search faster with premium\b|access company insights\b|enjoy 24\/7 support\b|.*millions of other members use premium\b|show match details\b|is this information helpful|get personalized tips\b|find jobs where you|retry premium\b|your profile and resume match\b|about the job\b|about the role\b|about us\b|about company\b|about the company\b|the role\b|engagement\b|what you['’]ll drive\b|the ideal candidate\b|what you need\b|nice to have\b|what success looks like\b|to apply\b|we['’]re here to help you\b|savefast apply\b|fast apply\b|freelance job\b|actively hiring\b|actively recruiting\b|top \d+% of responders\b|responds within\b|no experience required\b|\|?(?:remote|full time|part time|no experience required)\b|contractual\s*\/\s*temporary\b|contractual\b|temporary\b|permanent\b|freelance\b|in[- ]person\b|roles?\s*&\s*responsibilities\b|skills?\s*&\s*competencies\b|experience\s*&\s*qualification\b|experience\s*&\s*key\s*skills\b|key\s*responsibilities\b|product\s+thinking\s*&\s*ownership\b|ai-native\s+design\s*&\s*execution\b|user\s+research\s*&\s*data\s+proficiency\b|design\s+systems?\s*&\s*execution\b|qualifications?\b|requirements?\b|responsibilities\b|benefits\b|perks\b|how to apply\b|ready to interview\b|avatar for\b|home\b|profile\b|jobs\b|applied\b|messages\b|applications\b|ongoing\b|archived\b|job applications\s*\|\s*wellfound\b|application(?:\s*job description.*)?\b|company info\b|no equity\b|hires remotely\b|remote work policy\b|company location\b|job type\b|visa sponsorship\b|relocation\b|hiring contact\b|employee\b|see our work\b|loved by teams at\b|job details(?:\s*about company)?\b|job description\b|full job description\b|pay information not provided\b|apply with indeed\b|job highlights\b|job match score\b|must have key skills\b|other key skills\b|key skills\b|keyskills\b|what you['’]ll do\b|what you['’]ll bring\b|what we['’]re looking for\b|what we offer\b|who you are\b|must-have\b|good to have\b|deprioritize\b|shift and schedule\b|work location\b|role category\b|employment type\b|industry type\b|department\b|role\b|education\b|ug\s*:|pg\s*:|not disclosed\b|\d+\s+vacanc(?:y|ies)\b|\d+\s*-\s*\d+\s*years?\b|(?:applied|posted)\s*[:\-]?\s*(?:a|\d+)\s+(?:second|minute|hour|day|week|month)s?\s+ago\b|pending(?:less than|\s+\d+|\s+a\s+minute).*\bago\b|employees'?\s+choice\b|awarded by ambitionbox\b|ambition\s*box(?:\s+image)?\b|winner of abeca\b|headquarters\b|learn more\b|\(\d+\s*reviews?\)|disclaimer\b|send me jobs like this\b|apply(?:\s+now|\s+on\s+company\s+site)?\b|save\b|saveapply\b|share\b|easy apply\b|full-time\b|part-time\b|contract\b|internship\b|remote\b|hybrid\b|on-site\b|\d+\+?\s+applicants\b|jobs based on your|describe the job|claim \d+ free|how promoted jobs|past \d+ hours|under \d+ applicants|in my network|viewed\b|actively reviewing|be an early applicant|all bookmarks|messaging\b|we(?:'re| are)\b|hir\b|ing\b|hiring\b|off\b|now\b|\d{1,2}:\d{2}$)/i;

  const METADATA_LABEL_RE =
    /^(industry type|department|role|role category|employment type|education|must have key skills|other key skills|location|timezone|hourly rate|min\.?\s*experience|hours per week|duration|required skills)$/i;

  const stripMetadataLabelValuePairs = (rawLines: string[]) => {
    const kept: string[] = [];
    for (let i = 0; i < rawLines.length; i++) {
      const trimmed = rawLines[i].trim();
      if (METADATA_LABEL_RE.test(trimmed)) {
        i += 1; // Skip both the label line and its value line right below it
        continue;
      }
      kept.push(rawLines[i]);
    }
    return kept;
  };

  const isOcrGarbage = (line: string) => {
    const letters = (line.match(/[a-zA-Z]/g) ?? []).length;
    const symbols = (line.match(/[^a-zA-Z0-9\s.,/&():|'-]/g) ?? []).length;
    if (letters < 3) return true;
    if (/[=~<>\\]/.test(line)) return true;
    if (symbols > letters * 0.4) return true;
    if (/\b(under \d+ applicants|past \d+ hours|in my network|easy apply)\b/i.test(line)) {
      return true;
    }
    return false;
  };

  const stripOcrPrefix = (line: string) =>
    line
      .replace(/^[^a-zA-Z0-9]{1,4}\s+/, "")
      .replace(/\s+[-\s]{2,}$/, "")
      .trim();

  // Unwrap markdown links like [IMS Learning Resources](https://...) and strip rating suffixes like "3.6 155 Reviews"
  const unwrappedText = textWithoutImages
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1 ")
    .replace(/\b\d\.\d\s*\d*\s*reviews?\b/gi, "")
    .replace(/\b\d{4,}\s*reviews?\b/gi, "");

  const wellfoundSlugMatch = applicationUrl.match(
    /wellfound\.com\/company\/([a-z0-9-]+)/i
  );
  if (!company && wellfoundSlugMatch) {
    company = titleCaseSlug(wellfoundSlugMatch[1].replace(/-\d+$/, ""));
  }

  // Wellfound job header structure:
  //   1) Applications tracker: CompanyName -> Tagline -> Applied X ago -> Company info -> Position
  //   2) Job detail page: (Avatar for Save8 ->) Save8 -> Actively Hiring -> ... -> Save -> Position -> ₹24L – ₹48L
  if (source === "Wellfound" || /\bcompany info\b/i.test(unwrappedText)) {
    const rawNonEmpty = unwrappedText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const avatarLine = rawNonEmpty.find((l) => /^avatar for\s+/i.test(l));
    if (!company && avatarLine) {
      company = avatarLine.replace(/^avatar for\s+/i, "").trim();
    }
    const companyInfoIdx = rawNonEmpty.findIndex((l) =>
      /\bcompany info\b/i.test(l)
    );
    if (companyInfoIdx >= 0) {
      if (!position && rawNonEmpty[companyInfoIdx + 1]) {
        position = rawNonEmpty[companyInfoIdx + 1].trim();
      }
      if (!company) {
        const appliedIdx = rawNonEmpty
          .slice(0, companyInfoIdx)
          .findIndex((l) => /\bapplied\s+\d+\s+\w+\s+ago\b/i.test(l));
        const headSlice =
          appliedIdx > 0
            ? rawNonEmpty.slice(0, appliedIdx)
            : rawNonEmpty.slice(0, companyInfoIdx);
        const firstReal = headSlice.find(
          (l) =>
            l.length >= 2 &&
            l.length <= 50 &&
            !/^(ready to interview|home|profile|jobs|applied|messages|applications|ongoing|archived|job applications|avatar for)/i.test(
              l
            )
        );
        if (firstReal) company = firstReal;
      }
    } else {
      const activelyIdx = rawNonEmpty.findIndex((l) =>
        /^actively hiring$/i.test(l)
      );
      if (!company && activelyIdx > 0) {
        const candidate = rawNonEmpty[activelyIdx - 1];
        if (candidate && !/^avatar for\b/i.test(candidate)) {
          company = candidate;
        }
      }
      const saveIdx = rawNonEmpty.findIndex((l) => /^save$/i.test(l));
      if (!position && saveIdx >= 0 && rawNonEmpty[saveIdx + 1]) {
        const nextLine = rawNonEmpty[saveIdx + 1];
        if (!/^[$£€₹]|^\|/.test(nextLine)) {
          position = nextLine;
        }
      }
    }
  }

  const cleanLines = stripMetadataLabelValuePairs(unwrappedText.split("\n"))
    .map((l) =>
      stripOcrPrefix(
        l
          .trim()
          .replace(/^client of\s+/i, "")
          .replace(/\s*[•·]+\s*$/, "")
          .replace(/\b(?:0\s+)?U\s*1\/\s*UX\b/gi, "UI/UX")
          .replace(/\b(?:we(?:'re| are)\s+(?:hir\s*ing|hiring)?|hiring\s*:?)\s+/gi, "")
          .replace(/\s+(?:https?:\/\/|www\.)\S+/gi, "")
      )
    )
    .filter(
      (l) =>
        l.length >= 2 &&
        l.length <= 85 &&
        !l.startsWith("•") &&
        !l.startsWith("-") &&
        !/^(?:https?:\/\/|www\.)/i.test(l) &&
        !UI_NOISE_RE.test(l) &&
        !/^[.…\s]*more$/i.test(l) &&
        !/&\s*(?:ownership|execution|proficiency|responsibilities|competencies|qualifications?|key\s*skills)\b/i.test(
          l
        ) &&
        !isOcrGarbage(l) &&
        !/·\s*\d+\s*(?:minutes?|hours?|days?|weeks?|months?)\s+ago/i.test(l) &&
        !/\bover \d+ applicants\b/i.test(l) &&
        !/^[A-Za-z .'-]+,\s*[A-Za-z .'-]+(?:\s*\((?:on-site|hybrid|remote)\))?$/i.test(
          l
        ) &&
        !/^(?:US|CA|AU|SG|S)?[$£€₹]\s?\d/i.test(l) &&
        !/\b\d[\d,.]*\s*(?:LPA|Lakhs?|Cr|a\s+month|per\s+month|per\s+year|per\s+hour|\/hr|\/mo|\/yr)\b/i.test(
          l
        ) &&
        !(/\.\s*$/.test(l) && l.split(/\s+/).length >= 5) &&
        !/^[$£€₹]\s?\d[\d,.]*[kKmMLl]?(?:\s*[–-]\s*[$£€₹]?\s?\d[\d,.]*[kKmMLl]?)?(?:\s*[•·]\s*no equity)?$/i.test(
          l
        ) &&
        !/posted\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d/i.test(
          l
        ) &&
        !/^(?:[A-Za-z .'-]+\s*\/\s*){1,4}(?:remote|hybrid|on-site|onsite)$/i.test(
          l
        ) &&
        !/^(location|salary|compensation|pay|experience|posted|job type|employment type|department|team|industry|tool expertise|skills|duration|schedule|stipend)\s*[:\-]/i.test(
          l
        ) &&
        !/\b(?:experience|industry|tool expertise)\s*:/i.test(l)
    );

  const cleanedText = cleanLines.join("\n");

  const LOCATION_OR_MODE_RE =
    /^(?:remote|hybrid|on-site|onsite|wfo|wfh|pt|ft|pst|est|ist|utc|overlap\s+pst|overlap\s+est|bengaluru|bangalore|chennai|mumbai|delhi|hyderabad|pune|kolkata|noida|gurgaon|gurugram|kochi|trivandrum|thiruvananthapuram|india|usa|uk|uae|dubai|london|new york|san francisco|singapore)$/i;

  const stripRoleModeSuffix = (s: string) =>
    s.replace(/\s*[:\-–—]\s*(?:wfo|wfh|remote|hybrid|on-site|onsite)\s*$/i, "").trim();

  if (!company || !position) {
    const pipeHeader = cleanedText.match(
      /^([A-Z][^\n·|]{2,60})\s*[·|]\s*([A-Z][^\n·|]{1,50})(?:\s*[·|]\s*[^\n]+)?$/m
    );
    if (pipeHeader) {
      const left = stripRoleModeSuffix(pipeHeader[1].trim());
      const right = pipeHeader[2].trim();
      const isMeta = /^(industry|location|experience|skills|department|role)\s*:/i.test(left);
      if (!isMeta) {
        if (!position) position = left;
        if (!company && !LOCATION_OR_MODE_RE.test(right) && !right.includes(",")) {
          company = right;
        }
      }
    }
  }

  if (!company || !position) {
    const applyingTo = text.match(
      /(?:applying|applied)\s+(?:to|at|for)\s+(?:the\s+)?(.+?)\s+(?:at|@)\s+([A-Z][A-Za-z0-9&,' -]{1,50}(?:\.[a-z]{2,})?)/i
    );
    if (applyingTo) {
      if (!position) {
        position = applyingTo[1].trim().replace(/\s+role$/i, "");
      }
      if (!company) {
        company = applyingTo[2]
          .split(/\.\s+/)[0]
          .replace(/[.,!]+$/, "")
          .trim();
      }
    }
  }

  if (!company) {
    const thankYouTo = text.match(
      /(?:thank you for applying to|application to|welcome to)\s+([A-Z][A-Za-z0-9&,' -]{1,50}(?:\.[a-z]{2,})?)/i
    );
    if (thankYouTo) {
      company = thankYouTo[1]
        .split(/\.\s+/)[0]
        .replace(/[.,!]+$/, "")
        .trim();
    }
  }

  if (!company || !position) {
    const atMatch = cleanedText.match(
      /^([A-Z][^\n|]{2,65}?)\s+(?:at|@)\s+([A-Z][^\n|]{1,50})$/m
    );
    if (atMatch) {
      if (!position) position = atMatch[1].trim();
      if (!company) company = atMatch[2].trim();
    }
  }

  const ROLE_TITLE_RE =
    /\b(designer|engineer|developer|manager|lead|architect|analyst|scientist|director|specialist|consultant|intern|trainee|head|vp|chief|coordinator|executive|associate|strategist|recruiter|accountant|auditor|marketer|writer|editor|officer|supervisor|technician|administrator|tutor|teacher|instructor|nurse|ui\/ux|ux|ui|product|software|frontend|backend|full[- ]?stack|data|devops|qa|sdet)\b/i;

  if (!company || !position) {
    const dashHeader = cleanedText.match(
      /^([A-Z][^\n—–]{1,45}?)\s+[—–-]\s+([A-Z][^\n—–]{2,65})$/m
    );
    if (dashHeader) {
      const left = dashHeader[1].trim();
      const right = dashHeader[2].trim();
      if (!ROLE_TITLE_RE.test(left) && ROLE_TITLE_RE.test(right)) {
        if (!company) company = left;
        if (!position) position = right;
      } else if (!ROLE_TITLE_RE.test(left) && (right.includes(",") || LOCATION_OR_MODE_RE.test(right))) {
        // Indeed format: "India Health Link Pvt Ltd - Guindy, Chennai, Tamil Nadu"
        if (!company) company = left;
      } else if (ROLE_TITLE_RE.test(left) && LOCATION_OR_MODE_RE.test(right)) {
        // e.g. "Product Designer - Remote"
        if (!position) position = left;
      } else if (
        ROLE_TITLE_RE.test(left) &&
        !ROLE_TITLE_RE.test(right) &&
        !dashHeader[0].includes("AI-Powered") &&
        right.split(/\s+/).length <= 3
      ) {
        // e.g. "UX Designer – DharmikVibes"
        if (!position) position = left;
        if (!company) company = right;
      } else if (ROLE_TITLE_RE.test(left)) {
        // e.g. "Sr. Staff UX/UI Engineer - AI-Powered Design Systems" is one full role title
        if (!position) position = dashHeader[0].trim();
      }
    }
  }

  const SKILL_TAG_RE =
    /^(?:ux thinking|user research|design systems?|ui\/ux design|figma|webflow|case[- ]study|prototyping|wireframing|html|css|react|tailwind|attention to detail|collaboration|communication skills)$/i;

  const formatPosterCase = (str: string) => {
    const isAllUpper = str === str.toUpperCase() && /[A-Z]/.test(str);
    if (!isAllUpper) return str;
    const ACRONYMS = new Set(["UI", "UX", "AI", "ML", "QA", "HR", "IT", "VP", "UI/UX"]);
    return str
      .split(/\s+/)
      .map((w) =>
        ACRONYMS.has(w.toUpperCase())
          ? w.toUpperCase()
          : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      )
      .join(" ");
  };

  if (!company || !position) {
    // Merge 2-line poster role headlines like "UI/UX" + "DESIGNER" or "SENIOR" + "PRODUCT DESIGNER"
    const mergedLines: string[] = [];
    for (let i = 0; i < cleanLines.length; i += 1) {
      const cur = cleanLines[i];
      const nxt = cleanLines[i + 1];
      if (
        nxt &&
        cur.length <= 20 &&
        /^(ui\/ux|ux|ui|senior|sr\.?|junior|jr\.?|lead|staff|principal|product|frontend|backend|full[- ]?stack|software|graphic|motion|web|mobile)$/i.test(
          cur
        ) &&
        ROLE_TITLE_RE.test(nxt)
      ) {
        mergedLines.push(formatPosterCase(`${cur} ${nxt}`));
        i += 1;
      } else {
        mergedLines.push(cur);
      }
    }

    // Prefer a line that actually looks like a job title (or matches already-extracted position), then pair it with its neighbor as company
    const exactPosIdx = position
      ? mergedLines.findIndex(
          (l) =>
            stripRoleModeSuffix(l).toLowerCase() === position.toLowerCase()
        )
      : -1;
    const roleIdx =
      exactPosIdx >= 0
        ? exactPosIdx
        : mergedLines.findIndex(
            (l) =>
              ROLE_TITLE_RE.test(l) &&
              !SKILL_TAG_RE.test(l) &&
              l.toLowerCase() !== company.toLowerCase() &&
              !LOCATION_OR_MODE_RE.test(l) &&
              !/^\d+\s+to\s+\d+\s+years/i.test(l)
          );
    if (roleIdx >= 0) {
      if (!position) position = formatPosterCase(mergedLines[roleIdx]);
      if (!company) {
        const prev2 = mergedLines[roleIdx - 2];
        const prev = mergedLines[roleIdx - 1];
        const next = mergedLines[roleIdx + 1];
        const userNameNorm = options?.userFullName?.trim().toLowerCase();
        const isGoodCompany = (c?: string) =>
          Boolean(
            c &&
              (!userNameNorm || c.trim().toLowerCase() !== userNameNorm) &&
              !ROLE_TITLE_RE.test(c) &&
              !/\b(is the|future of|infrastructure for|platform|marketplace|solution|solutions|agency|studio|network|ecosystem|software|app for|tools? for|economy)\b/i.test(
                c
              ) &&
              c.length <= 48
          );
        // If Wellfound header has "CompanyName \n Tagline \n Product Designer", prefer the 1-2 word name above the tagline
        const candidate =
          prev2 &&
          isGoodCompany(prev2) &&
          prev &&
          /\b(platform|marketplace|saas|ai-powered|productivity|collaboration|infrastructure|economy)\b/i.test(
            prev
          )
            ? prev2
            : isGoodCompany(prev)
              ? prev
              : isGoodCompany(prev2)
                ? prev2
                : isGoodCompany(next)
                  ? next
                  : prev && !ROLE_TITLE_RE.test(prev)
                    ? prev
                    : next && !ROLE_TITLE_RE.test(next)
                      ? next
                      : "";
        if (candidate) {
          company = formatPosterCase(candidate.split(/[·|,]/)[0].trim());
        }
      }
    }

    if (company && !position) {
      const roleCandidate = mergedLines.find(
        (l) =>
          l.toLowerCase() !== company.toLowerCase() &&
          l.length <= 65 &&
          !/^[$£€₹]/.test(l)
      );
      if (roleCandidate) position = formatPosterCase(roleCandidate);
    } else if (!company && !position && mergedLines.length >= 2) {
      const first = mergedLines[0];
      const second = mergedLines[1].split(/[·|,]/)[0].trim();
      if (first.length <= 65 && !/^[$£€₹]/.test(first) && !/\.\s*$/.test(first)) {
        position = formatPosterCase(first);
      }
      if (
        second &&
        second.length <= 45 &&
        !/^[$£€₹]/.test(second) &&
        !/\//.test(second) &&
        !ROLE_TITLE_RE.test(second)
      ) {
        company = formatPosterCase(second);
      }
    } else if (!position && mergedLines[0]) {
      const first = mergedLines[0];
      if (first.length <= 65 && !/^[$£€₹]/.test(first) && !/\.\s*$/.test(first)) {
        position = formatPosterCase(first);
      }
    }

    if (!position) {
      const expRole = text.match(
        /relevant experience in\s+([A-Z][A-Za-z0-9/ &+-]{2,45}?)(?:\.|,|\n|$)/i
      );
      if (expRole) position = expRole[1].trim();
    }
  }

  if (!position && fallbackLookingPosition) {
    position = fallbackLookingPosition;
  }

  if (!position) {
    const similarAlertMatch = text.match(
      /set alert for similar jobs\s*\n\s*([^\n,]{3,65})/i
    );
    if (similarAlertMatch) {
      const alertTitle = similarAlertMatch[1].trim();
      if (!/^(off|on)$/i.test(alertTitle)) {
        position = alertTitle;
      }
    }
  }

  // Fallback: infer company from custom website or work email domain (e.g. www.zilmoney.com -> Zilmoney)
  if (!company) {
    const domainSource = applicationUrl || (contactEmail.split("@")[1] ?? "");
    const domainMatch = domainSource
      .toLowerCase()
      .replace(/^https?:\/\/(?:www\.)?/, "")
      .split(/[/?#]/)[0];
    const genericDomains = new Set([
      "gmail.com",
      "yahoo.com",
      "outlook.com",
      "hotmail.com",
      "linkedin.com",
      "naukri.com",
      "indeed.com",
      "wellfound.com",
      "greenhouse.io",
      "lever.co",
    ]);
    const isGenericDomain =
      genericDomains.has(domainMatch) ||
      /(?:^|\.)(?:indeed|linkedin|naukri|wellfound|glassdoor|greenhouse|lever|ashbyhq|workable)\./i.test(
        domainMatch
      );
    if (domainMatch && !isGenericDomain) {
      const root = domainMatch.split(".")[0];
      if (root && root.length >= 2) {
        company = titleCaseSlug(root);
      }
    }
  }

  const aiResult = await tryChromeBuiltInAi(text);
  const urlHints = applicationUrl ? parseApplicationUrl(applicationUrl) : {};

  const dateApplied = extractRelativeDateIso(text);
  const salary = extractCompensation(text);
  const { workMode, location } = extractWorkModeAndLocation(
    textWithoutImages,
    applicationUrl
  );

  if (!company) {
    const blindClient = text.match(
      /\bClient is (?:a|an)\s+([^.,\n]{4,55}?)(?:\s+running|\s+building|\s+looking|[.,\n])/i
    );
    if (blindClient || source === "Arc.dev") {
      const desc = blindClient?.[1]?.trim();
      const titled = desc
        ? desc.replace(/\b\w/g, (c) => c.toUpperCase())
        : "";
      company = titled ? `Arc.dev Client (${titled})` : "Arc.dev Client";
    }
  }

  return {
    company: aiResult?.company || company || urlHints.company || undefined,
    position: aiResult?.position || position || urlHints.position || undefined,
    source,
    status,
    workMode,
    location,
    dateApplied,
    followUpDate,
    applicationUrl:
      aiResult?.applicationUrl ||
      urlHints.applicationUrl ||
      applicationUrl ||
      undefined,
    contactPerson: aiResult?.contactPerson || contactPerson || undefined,
    contactEmail: aiResult?.contactEmail || contactEmail || undefined,
    salary,
    jdNotes: text
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
      .replace(/([a-z])([A-Z])/g, "$1 $2"),
  };
}

export function extractWorkModeAndLocation(
  rawText: string,
  url = ""
): { workMode?: WorkMode; location?: string } {
  const text = rawText
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
    .trim();
  const combined = `${text} ${url}`;

  let workMode: WorkMode | undefined;
  if (/\bhybrid\b/i.test(combined)) {
    workMode = "Hybrid";
  } else if (
    /\b(?:on[- ]?site|in[- ]?person|work from office|wfo)\b/i.test(combined)
  ) {
    workMode = "On-site";
  } else if (
    /\b(?:remote only|hires remotely|remote anywhere|work from home|wfh|remote)\b/i.test(
      combined
    )
  ) {
    workMode = "Remote";
  }

  let location: string | undefined;

  // 1. Labeled location lines: "Location\nRemote anywhere", "Work Location: In person", "Company Location Gurugram"
  const labeled = text.match(
    /(?:^|\n)\s*(?:company\s+location|work\s+location|job\s+location|location)\s*[:\-\n]\s*([^\n|]{2,45})/i
  );
  if (labeled) {
    const cand = labeled[1].trim().replace(/^[·•\-:\s]+/, "");
    if (
      cand &&
      !/^(?:in[- ]?person|remote|hybrid|on[- ]?site|onsite|not disclosed)$/i.test(
        cand
      )
    ) {
      location = cand;
    }
  }

  // 2. "City (Remote/Hybrid/On-site)" or "City, State"
  if (!location) {
    const cityMode = text.match(
      /\b(United Arab Emirates|Saudi Arabia|Bengaluru|Bangalore|Mumbai|Hyderabad|Pune|Chennai|New Delhi|Delhi|Noida|Gurgaon|Gurugram|Kochi|Trivandrum|Thiruvananthapuram|Kolkata|Ahmedabad|Jaipur|Indore|Chandigarh|Dubai|Abu Dhabi|Doha|Riyadh|London|Singapore|New York|San Francisco|Remote anywhere)(?:\s*,\s*[A-Za-z ]{2,20})?(?:\s*[·•(]\s*(?:Remote|Hybrid|On[- ]?site|Work from Office))?/i
    );
    if (cityMode) {
      location = cityMode[1].trim();
      if (/^bangalore$/i.test(location)) location = "Bengaluru";
    }
  }

  if (!location && /\b(?:hires remotely in|remote\s*\()\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i.test(text)) {
    const m = text.match(
      /\b(?:hires remotely in|remote\s*\()\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i
    );
    if (m) location = m[1].trim();
  }

  if (!location && workMode === "Remote") {
    location = /\bindia\b/i.test(text) ? "Remote (India)" : "Remote";
  }

  return { workMode, location };
}

export function inferAppLocationAndMode(
  app: JobApplication
): { workMode?: WorkMode; location?: string } {
  const sourceText = [app.position, app.jdNotes, app.outreachNote]
    .filter(Boolean)
    .join("\n");
  const extracted = extractWorkModeAndLocation(
    sourceText,
    app.applicationUrl || ""
  );
  return {
    workMode: app.workMode ?? extracted.workMode,
    location: app.location?.trim() || extracted.location,
  };
}

function extractCompensation(text: string): string | undefined {
  const CURRENCY = "(?:US|CA|AU|SG|S)?[$£€₹]|\\b(?:USD|EUR|GBP|INR|AED|SAR|CAD|AUD)\\s*";
  const NUM = "\\d[\\d,]*(?:\\.\\d+)?\\s*(?:[kKmML]|Cr|Lakhs?|Crores?)?";
  const RANGE = `(?:${CURRENCY})\\s*${NUM}(?:\\s*[-–to]+\\s*(?:${CURRENCY})?\\s*${NUM})?`;
  const PERIOD =
    "(?:LPA|PA|per\\s+year|per\\s+annum|p\\.?a\\.?|\\/\\s*yr|\\/\\s*year|annually|\\/\\s*mo|\\/\\s*month|per\\s+month|p\\.?m\\.?|\\/\\s*hr|\\/\\s*hour|per\\s+hour|hourly)";

  // 1. Labeled compensation lines (e.g. "Hourly rate\nUS$15 - 17/hr", "Fixed-price: $500", "CTC: 12-18 LPA")
  const labeledMatch = text.match(
    new RegExp(
      `(?:hourly(?:\\s+rate)?|monthly(?:\\s+salary|\\s+rate)?|annual(?:\\s+salary)?|yearly(?:\\s+salary)?|fixed[-\\s]?price|est\\.?\\s*budget|budget|stipend|ctc|compensation|salary|pay(?:\\s+range)?)\\s*[:\\-\\n]+\\s*(${RANGE}(?:\\s*${PERIOD})?|\\d+(?:\\.\\d+)?\\s*[-–to]+\\s*\\d+(?:\\.\\d+)?\\s*(?:LPA|Lakhs?|Cr|Crores?))`,
      "i"
    )
  );
  if (labeledMatch) {
    const full = labeledMatch[0].toLowerCase();
    let val = labeledMatch[1].trim();
    const hasPeriod = new RegExp(PERIOD, "i").test(val);
    if (!hasPeriod) {
      if (full.startsWith("hourly")) val = `${val}/hr`;
      else if (full.startsWith("monthly") || full.startsWith("stipend"))
        val = `${val}/mo`;
      else if (full.startsWith("annual") || full.startsWith("yearly"))
        val = `${val}/yr`;
      else if (full.startsWith("fixed") || full.includes("budget"))
        val = `${val} (Fixed)`;
    }
    return val;
  }

  // 2. Explicit inline rate/salary with period or Indian LPA/Cr/Lakhs
  const inlineMatch = text.match(
    new RegExp(
      `(${RANGE}\\s*${PERIOD}(?:\\s*[•·]\\s*\\d+(?:\\.\\d+)?%\\s*[-–]\\s*\\d+(?:\\.\\d+)?%)?|\\b\\d+(?:\\.\\d+)?\\s*[-–to]+\\s*\\d+(?:\\.\\d+)?\\s*(?:LPA|Lakhs?|Cr|Crores?)\\b|${RANGE}(?:\\s*[•·]\\s*\\d+(?:\\.\\d+)?%\\s*[-–]\\s*\\d+(?:\\.\\d+)?%)?)`,
      "i"
    )
  );
  return inlineMatch ? inlineMatch[0].trim() : undefined;
}

const LOCATION_MODE_RE =
  /\((?:on-site|hybrid|remote|in-person)\)|^[A-Za-z .'-]+,\s*[A-Za-z .'-]+$|\b(?:bengaluru|bangalore|trivandrum|thiruvananthapuram|chennai|mumbai|delhi|ncr|noida|gurgaon|gurugram|hyderabad|pune|kochi|kozhikode|manjeri|kerala|karnataka|maharashtra|tamil nadu|india|dubai|abu dhabi|sharjah|uae|riyadh|doha|london|manchester|uk|united kingdom|new york|san francisco|seattle|austin|boston|chicago|california|texas|usa|united states|canada|toronto|vancouver|singapore|australia|sydney|melbourne|germany|berlin|remote|hybrid|on-site)\b/i;

export async function parseMultipleApplications(
  rawText: string,
  options?: { userFullName?: string }
): Promise<ParsedApplicationFields[]> {
  const text = rawText.replace(/\r/g, "").trim();
  if (!text) return [];

  const single = await parseApplicationText(text, options);
  const defaultSource = single.source ?? "Other";

  // If this looks like a single detailed JD, single hiring poster, or has a direct contact email/CTA, keep as single
  if (
    /\b(?:about the job|about us\s*:|job description|job highlights|job title\s*:|job summary\s*:|key responsibilities\s*:|required skillset\s*:|role category\s*:|employment type\s*:|industry type\s*:|what you'll do|must-have|responsibilities|qualifications|we(?:'re| are)\s+(?:hir\s*\n?\s*ing|hiring)|apply\s+now|apply\s+on\s+company\s+site|send\s+(?:your\s+)?(?:cv|resume)|walk[- ]?in)/i.test(
      text
    ) ||
    Boolean(single.contactEmail) ||
    /\b(join\s+a\s+|design\s+better\s+)/i.test(text)
  ) {
    return [single];
  }

  const ROLE_TITLE_RE =
    /\b(designer|engineer|developer|manager|lead|architect|analyst|scientist|director|specialist|consultant|intern|trainee|head|vp|chief|coordinator|executive|associate|strategist|recruiter|accountant|auditor|marketer|writer|editor|officer|supervisor|technician|administrator|tutor|teacher|instructor|nurse|expert|ui\/ux|ux|product|software|frontend|backend|full[- ]?stack|data|devops|qa|sdet)\b/i;

  const SKILL_TAG_RE =
    /^(ux thinking|user research|design systems?|figma\b|case[- ]study\b|prototyping\b|wireframing\b)/i;

  const UI_NOISE_RE =
    /^(company logo for\b|promoted by hirer\b|no response insights\b|show match details\b|is this information helpful|get personalized tips\b|find jobs where you|retry premium\b|your profile and resume match\b|apply\b|save\b|share\b|easy apply\b|full-time\b|part-time\b|contract\b|internship\b|remote\b|hybrid\b|on-site\b|\d+\s+applicants\b|jobs based on your|describe the job|claim \d+ free|how promoted jobs|past \d+ hours|under \d+ applicants|in my network|viewed\b|actively reviewing|be an early applicant|all bookmarks|messaging\b|prep for this interview|application sent|recruiter last active|what may work|following criteria|early applicant|keyskills|detail view|work experience|industry|department|date posted|\d+ connection works here|\d+\s+months?\s+ago)/i;

  const cleanCompanyToken = (raw: string) =>
    raw
      .replace(/\s*[★*•]\s*\d+(?:\.\d+)?(?:\s*[|]\s*.*)?$/i, "")
      .replace(/\s+\d+\.\d+\s+[|]?\s*\d+\s*reviews?.*$/i, "")
      .replace(/\s*\|\s*\d+\s*reviews?.*$/i, "")
      .split(/[·|,]/)[0]
      .trim();

  const rawLines = text
    .split("\n")
    .map((l) =>
      l
        .trim()
        .replace(/^[^a-zA-Z0-9]{1,4}\s+/, "")
        .replace(/^[A-Z]{2,4}\s+(?=[A-Z][a-z]{2,})/, "")
        .replace(/\s+[-\s]{2,}$/, "")
        .trim()
    );

  const lines = rawLines.filter(
    (l) =>
      l.length >= 2 &&
      l.length <= 85 &&
      !l.startsWith("•") &&
      !/^https?:\/\//i.test(l) &&
      !UI_NOISE_RE.test(l) &&
      !/·\s*\d+\s*(?:minutes?|hours?|days?|weeks?|months?)\s+ago/i.test(l) &&
      !/\b(under \d+ applicants|past \d+ hours|in my network|easy apply|be an early applicant|prep for this interview)\b/i.test(
        l
      )
  );

  const items: ParsedApplicationFields[] = [];
  const seen = new Set<string>();
  const isNaukriAppliedList = /application sent/i.test(text);

  const COMPANY_HINT_RE =
    /[★*]|\b(?:reviews?|pvt|ltd|llp|inc|corp|solutions|systems|technologies|consulting|consultancy)\b/i;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (
      !ROLE_TITLE_RE.test(line) ||
      SKILL_TAG_RE.test(line) ||
      LOCATION_MODE_RE.test(line) ||
      COMPANY_HINT_RE.test(line)
    ) {
      continue;
    }
    // Skip comma-separated preference lists (e.g. "Product Designer, Senior UI/UX Designer, UX Designer...")
    if ((line.match(/,/g) ?? []).length >= 2) continue;

    const next = lines[i + 1];
    const prev = lines[i - 1];
    let company = "";
    if (
      next &&
      (!ROLE_TITLE_RE.test(next) || COMPANY_HINT_RE.test(next)) &&
      !LOCATION_MODE_RE.test(next) &&
      next.length <= 65
    ) {
      company = cleanCompanyToken(next);
    } else if (
      prev &&
      (!ROLE_TITLE_RE.test(prev) || COMPANY_HINT_RE.test(prev)) &&
      !LOCATION_MODE_RE.test(prev) &&
      prev.length <= 65
    ) {
      company = cleanCompanyToken(prev);
    }

    if (!company) continue;
    const key = `${company.toLowerCase()}::${line.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    // Look near this role title in rawLines for relative date (e.g. "Application sent 2 days ago")
    const rawIdx = rawLines.findIndex(
      (rl) => rl.toLowerCase() === line.toLowerCase()
    );
    const nearbyChunk =
      rawIdx >= 0 ? rawLines.slice(rawIdx, rawIdx + 5).join(" ") : "";
    const cardDate = extractRelativeDateIso(nearbyChunk) ?? single.dateApplied;
    const cardApplied =
      /application sent|\bapplied\b/i.test(nearbyChunk) ||
      isNaukriAppliedList ||
      /\bapplied\b/i.test(text);

    items.push({
      company,
      position: line,
      source: defaultSource,
      status: cardApplied ? "Applied" : (single.status ?? "Saved"),
      dateApplied: cardDate,
      jdNotes: `${line} at ${company}`,
    });
  }

  return items.length >= 2 ? items : [single];
}

/**
 * Normalizes dark-mode screenshots (inverts to dark text on white + boosts contrast)
 * and upscales small mobile screenshots so Tesseract OCR reads them accurately.
 */
async function preprocessImageForOcr(file: File | Blob): Promise<File | Blob> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale =
      bitmap.width < 1100 ? Math.min(2, 1600 / Math.max(1, bitmap.width)) : 1;
    const width = Math.min(2400, Math.round(bitmap.width * scale));
    const height = Math.min(3200, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    let lumSum = 0;
    let samples = 0;
    const step = 16;
    for (let i = 0; i < data.length; i += 4 * step) {
      lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      samples += 1;
    }
    const avgLum = samples > 0 ? lumSum / samples : 255;
    const isDarkMode = avgLum < 128;

    const contrast = 1.25;
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];
      if (isDarkMode) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }
      data[i] = Math.max(0, Math.min(255, (r - 128) * contrast + 128));
      data[i + 1] = Math.max(0, Math.min(255, (g - 128) * contrast + 128));
      data[i + 2] = Math.max(0, Math.min(255, (b - 128) * contrast + 128));
    }

    ctx.putImageData(imgData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

export async function extractTextFromScreenshot(
  file: File | Blob,
  onProgress?: (pct: number) => void
): Promise<string> {
  const prepared = await preprocessImageForOcr(file);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const ret = await worker.recognize(prepared);
    return ret.data.text ?? "";
  } finally {
    await worker.terminate();
  }
}

export function normalizeApplicationUrlForMatch(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const u = new URL(
      trimmed.startsWith("http") ? trimmed : `https://${trimmed}`
    );
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const jid = u.searchParams.get("currentJobId");
    if (host.includes("linkedin.com") && jid && /^\d+$/.test(jid)) {
      return `linkedin.com/jobs/view/${jid}`;
    }
    const cleanPath = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${cleanPath}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, "");
  }
}

const GENERIC_BOARD_URLS = new Set([
  "wellfound.com/jobs",
  "wellfound.com/jobs/home",
  "wellfound.com/jobs/applications",
  "linkedin.com/jobs",
  "naukri.com",
  "indeed.com",
]);

export function findDuplicateApplication(
  candidate: Pick<JobApplication, "id" | "company" | "position" | "applicationUrl">,
  existing: JobApplication[]
): JobApplication | null {
  const candUrl = normalizeApplicationUrlForMatch(candidate.applicationUrl);
  const candCompany = candidate.company.trim().toLowerCase();
  const candPos = candidate.position.trim().toLowerCase();

  for (const app of existing) {
    if (app.id === candidate.id) continue;
    const appUrl = normalizeApplicationUrlForMatch(app.applicationUrl);
    const appCompany = app.company.trim().toLowerCase();
    const appPos = app.position.trim().toLowerCase();
    const companiesConflict =
      Boolean(candCompany && appCompany) && candCompany !== appCompany;
    if (
      candUrl &&
      appUrl &&
      candUrl === appUrl &&
      !GENERIC_BOARD_URLS.has(candUrl) &&
      !companiesConflict
    ) {
      return app;
    }
    if (
      candCompany &&
      appCompany === candCompany &&
      candPos &&
      candPos !== "role" &&
      appPos === candPos
    ) {
      return app;
    }
  }
  return null;
}
