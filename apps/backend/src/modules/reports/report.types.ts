// COMMUNITY CONNECT V1.2 — D08.6
export type ReportTarget = Readonly<{ kind: "POST" | "COMMENT"; id: bigint }>;
export type ReportInput = Readonly<{ target: ReportTarget; reason: string }>;
