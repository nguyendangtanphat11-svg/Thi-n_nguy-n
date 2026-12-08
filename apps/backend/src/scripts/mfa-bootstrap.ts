import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { disconnectPrisma } from "../config/prisma.js";
import { MFA_CONSTANTS as C } from "../modules/auth/mfa/mfa.constants.js";
import { provisionAdminMfaBootstrap } from "../modules/auth/mfa/mfa-bootstrap.service.js";

async function main(): Promise<void> {
  if (!stdin.isTTY || !stdout.isTTY) throw new Error("Interactive local terminal required.");
  const args = process.argv.slice(2);
  const raw = args[1];
  if (args.length !== 2 || args[0] !== "--user-id" || typeof raw !== "string" || !/^[1-9][0-9]{0,19}$/.test(raw)) {
    throw new Error("Invalid arguments.");
  }
  const userId = BigInt(raw);
  if (userId > C.maxUnsignedBigInt) throw new Error("Invalid user ID.");
  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    const expected = `PROVISION ${userId}`;
    if (await prompt.question(`Verify intended ADMIN in trusted DB console first. Type ${expected}: `) !== expected) {
      throw new Error("Cancelled.");
    }
  } finally { prompt.close(); }
  const result = await provisionAdminMfaBootstrap(userId);
  // Deliberate one-time secret delivery to the local operator only, after commit.
  // Never redirect, transcript, capture or forward this output to logs/chat.
  stdout.write(`Bootstrap token (deliver privately): ${result.token}\nExpires (UTC): ${result.expiresAt}\n`);
}

try { await main(); }
catch { process.exitCode = 1; console.error("MFA bootstrap was not delivered. Check flag, eligibility, outstanding challenges and DB access locally."); }
finally { await disconnectPrisma(); }
