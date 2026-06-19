import { test } from "node:test";
import assert from "node:assert/strict";
import { validateEmail } from "../src/core/index.js";

// --- Plain ASCII sanity ---

test("accepts a boring ASCII address", () => {
  const r = validateEmail("alice@example.com");
  assert.equal(r.valid, true);
  assert.equal(r.isEAI, false);
  assert.equal(r.isIDN, false);
});

test("rejects missing @", () => {
  assert.equal(validateEmail("alice.example.com").valid, false);
});

test("rejects empty string", () => {
  assert.equal(validateEmail("").valid, false);
});

test("rejects two unquoted @s", () => {
  assert.equal(validateEmail("a@b@example.com").valid, false);
});

test("rejects leading dot in local part", () => {
  assert.equal(validateEmail(".alice@example.com").valid, false);
});

test("rejects consecutive dots in local part", () => {
  assert.equal(validateEmail("ali..ce@example.com").valid, false);
});

test("rejects consecutive dots in domain", () => {
  assert.equal(validateEmail("alice@example..com").valid, false);
});

test("rejects leading hyphen in a domain label", () => {
  assert.equal(validateEmail("alice@-example.com").valid, false);
});

test("rejects an all-numeric TLD", () => {
  assert.equal(validateEmail("alice@example.123").valid, false);
});

test("rejects raw control characters in the domain", () => {
  assert.equal(validateEmail("alice@exa\u0000mple.com").valid, false);
});

test("rejects a single-label domain", () => {
  assert.equal(validateEmail("alice@localhost").valid, false);
});

// --- Quoted local parts (RFC 5321 4.1.2) ---

test("accepts a quoted local part containing a space", () => {
  const r = validateEmail('"john doe"@example.com');
  assert.equal(r.valid, true);
  assert.equal(r.isQuotedLocalPart, true);
});

test("accepts a quoted local part containing an escaped @", () => {
  const r = validateEmail('"john@work"@example.com');
  assert.equal(r.valid, true);
});

test("accepts a quoted local part with doubled dots (legal only when quoted)", () => {
  const r = validateEmail('"john..doe"@example.com');
  assert.equal(r.valid, true);
});

test("rejects an unterminated quote", () => {
  assert.equal(validateEmail('"john doe@example.com').valid, false);
});

// --- South African long / new TLDs (the actual point of HUNT.ZA) ---

test("accepts a .joburg address", () => {
  assert.equal(validateEmail("info@example.joburg").valid, true);
});

test("accepts a .capetown address", () => {
  assert.equal(validateEmail("info@example.capetown").valid, true);
});

test("accepts a .africa address", () => {
  assert.equal(validateEmail("info@example.africa").valid, true);
});

test("accepts a long generic TLD like .insurance", () => {
  const r = validateEmail("agent@example.insurance");
  assert.equal(r.valid, true);
});

// --- IDN domains: native Unicode form and punycode form are equivalent ---

test("accepts a native-script IDN domain (German umlaut)", () => {
  const r = validateEmail("test@münchen.de");
  assert.equal(r.valid, true);
  assert.equal(r.isIDN, true);
  assert.equal(r.domainAscii, "xn--mnchen-3ya.de");
});

test("accepts the punycode form of the same domain", () => {
  const r = validateEmail("test@xn--mnchen-3ya.de");
  assert.equal(r.valid, true);
});

test("accepts a Cyrillic IDN domain (.москва)", () => {
  const r = validateEmail("test@домен.москва");
  assert.equal(r.valid, true);
  assert.equal(r.isIDN, true);
});

test("accepts a CJK IDN domain", () => {
  const r = validateEmail("test@例子.中国");
  assert.equal(r.valid, true);
});

test("rejects malformed punycode", () => {
  // "xn--a" has no valid punycode decoding (too short for the encoding's
  // digit/delimiter rules) — genuinely malformed, unlike e.g.
  // "xn--zzzznotreal" which decodes to real (if meaningless) CJK text.
  assert.equal(validateEmail("test@xn--a.com").valid, false);
});

// --- EAI / SMTPUTF8: non-ASCII LOCAL part (RFC 6531/6532) ---
// These four are drawn from UASG's published EAI test-case list (UASG 004),
// used to check whether mail systems actually support SMTPUTF8.

test("accepts Arabic EAI test address", () => {
  const r = validateEmail(
    "تجربة-بريد-الكتروني@تجربة-القبول-الشامل.موريتاني"
  );
  assert.equal(r.valid, true);
  assert.equal(r.isEAI, true);
  assert.equal(r.isIDN, true);
});

test("accepts French-accented EAI test address", () => {
  const r = validateEmail("Email-Épreuve@épreuve-acceptation-universelle.org");
  assert.equal(r.valid, true);
  assert.equal(r.isEAI, true);
});

test("accepts Cyrillic EAI test address", () => {
  const r = validateEmail(
    "почта-тест@универсальное-принятие-тест.москва"
  );
  assert.equal(r.valid, true);
  assert.equal(r.isEAI, true);
  assert.equal(r.isIDN, true);
});

test("accepts CJK EAI test address", () => {
  const r = validateEmail("电子邮件测试@普遍适用测试.我爱你");
  assert.equal(r.valid, true);
  assert.equal(r.isEAI, true);
  assert.equal(r.isIDN, true);
});

// --- Length limits (RFC 5321 §4.5.3.1) ---

test("rejects a local part over 64 octets", () => {
  const longLocal = "a".repeat(65);
  assert.equal(validateEmail(`${longLocal}@example.com`).valid, false);
});

test("accepts a local part exactly at 64 octets", () => {
  const localAt64 = "a".repeat(64);
  assert.equal(validateEmail(`${localAt64}@example.com`).valid, true);
});

test("rejects a domain label over 63 octets", () => {
  const longLabel = "a".repeat(64);
  assert.equal(validateEmail(`alice@${longLabel}.com`).valid, false);
});

// --- Unicode normalization ---

test("normalizes NFD input to NFC", () => {
  // "é" as e + combining acute (NFD) vs precomposed é (NFC)
  const nfd = "caf\u0065\u0301@example.com"; // cafe + combining acute
  const r = validateEmail(nfd);
  assert.equal(r.valid, true);
  assert.equal(r.normalized, "caf\u00e9@example.com");
});
