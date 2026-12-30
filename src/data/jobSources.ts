import type { ApplicationSource } from "../types";

export interface JobSourceOption {
  value: ApplicationSource;
  keywords: string[];
}

export interface JobSourceGroup {
  region: string;
  options: JobSourceOption[];
}

export const JOB_SOURCE_GROUPS: JobSourceGroup[] = [
  {
    region: "General / Global",
    options: [
      { value: "LinkedIn", keywords: ["linkedin"] },
      { value: "Company Site", keywords: ["company site", "careers", "greenhouse", "lever", "ashby", "workday"] },
      { value: "Referral", keywords: ["referral", "referred by"] },
      { value: "Wellfound", keywords: ["wellfound", "angel.co", "angellist"] },
      { value: "Indeed", keywords: ["indeed"] },
      { value: "Glassdoor", keywords: ["glassdoor"] },
      { value: "Y Combinator", keywords: ["ycombinator", "workatastartup", "yc"] },
      { value: "Arc.dev", keywords: ["arc.dev", "arc exclusive"] },
      { value: "WeWorkRemotely", keywords: ["weworkremotely", "we work remotely"] },
      { value: "Remotive", keywords: ["remotive.com", "remotive"] },
      { value: "RemoteOK", keywords: ["remoteok.com", "remoteok", "remote ok"] },
      { value: "Upwork", keywords: ["upwork.com", "upwork"] },
      { value: "Fiverr", keywords: ["fiverr.com", "fiverr"] },
      { value: "Contra", keywords: ["contra.com", "contra"] },
    ],
  },
  {
    region: "India",
    options: [
      { value: "Naukri", keywords: ["naukri.com", "naukri"] },
      { value: "Foundit", keywords: ["foundit", "monsterindia"] },
      { value: "Instahyre", keywords: ["instahyre"] },
      { value: "Cutshort", keywords: ["cutshort.io", "cutshort"] },
      { value: "Hirist", keywords: ["hirist"] },
      { value: "Shine", keywords: ["shine.com", "shine"] },
      { value: "Apna", keywords: ["apna.co", "apna"] },
      { value: "Internshala", keywords: ["internshala"] },
    ],
  },
  {
    region: "United States (US)",
    options: [
      { value: "Dice", keywords: ["dice.com", "dice"] },
      { value: "Built In", keywords: ["builtin.com", "built in", "builtin"] },
      { value: "ZipRecruiter", keywords: ["ziprecruiter"] },
      { value: "Monster", keywords: ["monster.com", "monster"] },
      { value: "SimplyHired", keywords: ["simplyhired"] },
      { value: "Hired", keywords: ["hired.com", "hired"] },
    ],
  },
  {
    region: "United Kingdom (UK)",
    options: [
      { value: "Reed", keywords: ["reed.co.uk", "reed"] },
      { value: "Totaljobs", keywords: ["totaljobs"] },
      { value: "CV-Library", keywords: ["cv-library", "cvlibrary"] },
      { value: "Otta", keywords: ["otta.com", "otta", "welcometothejungle"] },
      { value: "Cord", keywords: ["cord.co", "cord"] },
    ],
  },
  {
    region: "UAE / Middle East",
    options: [
      { value: "Naukrigulf", keywords: ["naukrigulf"] },
      { value: "Bayt", keywords: ["bayt.com", "bayt"] },
      { value: "GulfTalent", keywords: ["gulftalent"] },
      { value: "Dubizzle", keywords: ["dubizzle"] },
      { value: "Laimoon", keywords: ["laimoon"] },
      { value: "GrabJobs", keywords: ["grabjobs"] },
      { value: "HiringJet", keywords: ["hiringjet.com", "hiringjet"] },
    ],
  },
];

export const ALL_JOB_SOURCE_VALUES: string[] = JOB_SOURCE_GROUPS.flatMap((g) =>
  g.options.map((o) => o.value)
);

/** Ordered so specific job boards always match before generic "Company Site" (e.g. naukri.com/...-careers-...), and longer domains match before shorter ones. */
const MATCH_ORDER: JobSourceOption[] = [
  ...JOB_SOURCE_GROUPS.flatMap((g) => g.options),
].sort((a, b) => {
  if (a.value === "Company Site" && b.value !== "Company Site") return 1;
  if (b.value === "Company Site" && a.value !== "Company Site") return -1;
  const maxA = Math.max(...a.keywords.map((k) => k.length));
  const maxB = Math.max(...b.keywords.map((k) => k.length));
  return maxB - maxA;
});

export function inferJobSource(
  rawSource: string,
  rawUrl: string
): ApplicationSource {
  const combined = `${rawSource} ${rawUrl}`.toLowerCase();
  for (const opt of MATCH_ORDER) {
    if (
      opt.keywords.some((kw) => {
        if (/^[a-z0-9]+$/i.test(kw)) {
          return new RegExp(`\\b${kw}\\b`, "i").test(combined);
        }
        return combined.includes(kw);
      })
    ) {
      return opt.value;
    }
  }
  const trimmed = rawSource.trim();
  if (
    trimmed &&
    !trimmed.includes("\n") &&
    trimmed.length <= 40 &&
    trimmed.toLowerCase() !== "other"
  ) {
    return trimmed as ApplicationSource;
  }
  if (rawUrl.trim().startsWith("http")) return "Company Site";
  return "Other";
}
