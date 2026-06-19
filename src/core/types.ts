/**
 * Result of validating a single email address.
 *
 * The shape is deliberately verbose (rather than just true/false) because
 * for a UA bug-hunt demo you want to be able to SHOW judges *why* something
 * passed or failed, and whether a pass required EAI/IDN handling at all.
 */
export interface ValidationResult {
  /** Exactly what was passed in, untouched. */
  input: string;

  /** Overall verdict. True only if `errors` is empty. */
  valid: boolean;

  /** Unicode NFC-normalized form of the full address (set if parsing got far enough to split local@domain). */
  normalized?: string;

  /** Local part exactly as written by the user (Unicode, not punycode). */
  localPart?: string;

  /** Domain exactly as written by the user (Unicode "U-label" form). */
  domain?: string;

  /** Domain converted to its ASCII "A-label" (punycode) form — what DNS/SMTP actually transports. */
  domainAscii?: string;

  /** True if the local part contains non-ASCII characters (requires RFC 6531/6532 SMTPUTF8 support to actually deliver). */
  isEAI: boolean;

  /** True if the domain needed IDNA/punycode conversion (contains a non-ASCII label). */
  isIDN: boolean;

  /** True if the local part used the quoted-string form, e.g. `"john doe"@example.com`. */
  isQuotedLocalPart: boolean;

  /** Every validation failure found. Empty array means valid. */
  errors: string[];
}
