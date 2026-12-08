
import assert from "node:assert/strict";

import { ZodError } from "zod";

import {
  validateLoginInput,
} from "../modules/auth/auth.validator.js";

interface TestCase {
  name: string;
  run: () => void;
}

const validInput = {
  email: "test@example.com",
  password: "ExamplePassword123!",
  platform: "WEB",
  deviceName: "Chrome Windows 11",
  rememberMe: false,
};

const tests: TestCase[] = [];

function test(
  name: string,
  run: () => void,
): void {
  tests.push({ name, run });
}

function invalid(
  name: string,
  input: unknown,
): void {
  test(name, () => {
    assert.throws(
      () => validateLoginInput(input),
      ZodError,
    );
  });
}

// ==================================================
// VALID INPUT TESTS
// ==================================================

test("Valid WEB login", () => {
  const result = validateLoginInput(validInput);

  assert.equal(result.platform, "WEB");
  assert.equal(result.email, validInput.email);
});

test("Valid ANDROID login", () => {
  const result = validateLoginInput({
    ...validInput,
    platform: "ANDROID",
  });

  assert.equal(result.platform, "ANDROID");
});

test("Valid IOS login", () => {
  const result = validateLoginInput({
    ...validInput,
    platform: "IOS",
  });

  assert.equal(result.platform, "IOS");
});

test("Normalize email", () => {
  const result = validateLoginInput({
    ...validInput,
    email: "  TEST@EXAMPLE.COM  ",
  });

  assert.equal(
    result.email,
    "test@example.com",
  );
});

test("Preserve password whitespace", () => {
  const password = "  ExamplePassword123!  ";

  const result = validateLoginInput({
    ...validInput,
    password,
  });

  assert.equal(result.password, password);
});

test("Password length 128", () => {
  const result = validateLoginInput({
    ...validInput,
    password: "a".repeat(128),
  });

  assert.equal(result.password.length, 128);
});

test("Password length 128 Unicode", () => {
  const password = "😀".repeat(128);

  const result = validateLoginInput({
    ...validInput,
    password,
  });

  assert.equal(result.password, password);
});

test("Short existing password", () => {
  const result = validateLoginInput({
    ...validInput,
    password: "abc",
  });

  assert.equal(result.password, "abc");
});

test("Optional deviceName", () => {
  const result = validateLoginInput({
    email: validInput.email,
    password: validInput.password,
    platform: "WEB",
  });

  assert.equal(result.deviceName, undefined);
});

test("Normalize deviceName", () => {
  const result = validateLoginInput({
    ...validInput,
    deviceName: "  Chrome  ",
  });

  assert.equal(result.deviceName, "Chrome");
});

test("Default rememberMe false", () => {
  const result = validateLoginInput({
    email: validInput.email,
    password: validInput.password,
    platform: "WEB",
  });

  assert.equal(result.rememberMe, false);
});

test("RememberMe true", () => {
  const result = validateLoginInput({
    ...validInput,
    rememberMe: true,
  });

  assert.equal(result.rememberMe, true);
});

// ==================================================
// INVALID INPUT TESTS
// ==================================================

invalid("Reject empty email", {
  ...validInput,
  email: "",
});

invalid("Reject invalid email", {
  ...validInput,
  email: "invalid-email",
});

invalid("Reject email longer than 255", {
  ...validInput,
  email: `${"a".repeat(250)}@example.com`,
});

invalid("Reject missing email", {
  ...validInput,
  email: undefined,
});

invalid("Reject non-string email", {
  ...validInput,
  email: 12345,
});

invalid("Reject empty password", {
  ...validInput,
  password: "",
});

invalid("Reject missing password", {
  ...validInput,
  password: undefined,
});

invalid("Reject numeric password", {
  ...validInput,
  password: 123456789,
});

invalid("Reject password longer than 128", {
  ...validInput,
  password: "a".repeat(129),
});

invalid("Reject Unicode password longer than 128", {
  ...validInput,
  password: "😀".repeat(129),
});

invalid("Reject null password", {
  ...validInput,
  password: null,
});

invalid("Reject invalid platform", {
  ...validInput,
  platform: "WINDOWS",
});

invalid("Reject lowercase platform", {
  ...validInput,
  platform: "web",
});

invalid("Reject missing platform", {
  ...validInput,
  platform: undefined,
});

invalid("Reject empty deviceName", {
  ...validInput,
  deviceName: "",
});

invalid("Reject whitespace deviceName", {
  ...validInput,
  deviceName: "   ",
});

invalid("Reject deviceName longer than 150", {
  ...validInput,
  deviceName: "a".repeat(151),
});

invalid("Reject numeric deviceName", {
  ...validInput,
  deviceName: 123,
});

invalid("Reject string rememberMe", {
  ...validInput,
  rememberMe: "true",
});

invalid("Reject numeric rememberMe", {
  ...validInput,
  rememberMe: 1,
});

invalid("Reject unknown role field", {
  ...validInput,
  role: "ADMIN",
});

invalid("Reject unknown userId field", {
  ...validInput,
  userId: "1",
});

invalid("Reject unknown status field", {
  ...validInput,
  status: "ACTIVE",
});

invalid("Reject null body", null);

invalid("Reject array body", []);

invalid("Reject string body", "invalid");

invalid("Reject empty object", {});

// ==================================================
// TEST RUNNER
// ==================================================

function main(): void {
  console.log(
    "==========================================",
  );

  console.log("LOGIN VALIDATION CHECK");

  console.log(
    "==========================================",
  );

  let passed = 0;
  let failed = 0;

  for (const [index, item] of tests.entries()) {
    try {
      item.run();

      passed++;

      console.log(
        `[PASS ${index + 1}] ${item.name}`,
      );
    } catch (error: unknown) {
      failed++;

      console.error(
        `[FAIL ${index + 1}] ${item.name}`,
      );

      console.error(
        error instanceof Error
          ? error.message
          : "Unknown error",
      );
    }
  }

  console.log(
    "==========================================",
  );

  console.log(`TOTAL  : ${tests.length}`);
  console.log(`PASSED : ${passed}`);
  console.log(`FAILED : ${failed}`);

  console.log(
    `RESULT : ${failed === 0 ? "PASS" : "FAIL"}`,
  );

  console.log(
    "==========================================",
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main();
