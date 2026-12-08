import {
  isIP,
} from "node:net";

// ==================================================
// TRUSTED PROXY CONFIGURATION
// ==================================================

export type TrustedProxySetting = false | string[] | 1;

// ==================================================
// LOAD TRUSTED PROXY CONFIGURATION
// ==================================================

export function getTrustedProxySetting(
  env: NodeJS.ProcessEnv = process.env,
): TrustedProxySetting {

  const configured =
    env.TRUSTED_PROXY_IPS?.trim() ?? "";

  // ================================================
  // 1. DIRECT CONNECTION MODE
  // ================================================

  // Do not trust forwarded headers by default.

  if (configured === "") {
    // Opt-in only for a verified single-hop Render ingress.
    if (
      env.NODE_ENV === "production" &&
      env.RENDER === "true" &&
      env.RENDER_TRUST_PROXY_ONE_HOP === "true"
    ) {
      return 1;
    }

    return false;
  }

  // ================================================
  // 2. PARSE TRUSTED PROXY ADDRESSES
  // ================================================

  const addresses =
    configured
      .split(",")
      .map((value) => value.trim());

  // ================================================
  // 3. VALIDATE PROXY ADDRESSES
  // ================================================

  for (const address of addresses) {

    if (
      address.includes("%") ||

      isIP(address) === 0
    ) {

      throw new Error(
        "Invalid TRUSTED_PROXY_IPS configuration.",
      );
    }
  }

  // ================================================
  // 4. REMOVE DUPLICATE ADDRESSES
  // ================================================

  return [
    ...new Set(addresses),
  ];
}