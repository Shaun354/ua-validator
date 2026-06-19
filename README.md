# UA Email Validator — HUNT.ZA starter kit

A Universal Acceptance–aware email address validator: built to **accept**
every structurally valid email address regardless of script, TLD length,
or how new the TLD is, while still rejecting genuinely malformed input.

Built ahead of the event so the afternoon ("The Fix") is spent wiring it to
whatever the live test harness actually wants, not writing IDNA logic from
scratch under time pressure.

## Why these specific rules

Per the ICANN/UASG Universal Acceptance framework, software is UA-ready
when it can **Accept, Validate, Store, Process, and Display** any domain
name or email address correctly — independent of script, TLD length, or
TLD age. Concretely, that rules out the most common failure modes seen in
real-world validators (the ones you'll be hunting for in the morning
session):

- Hardcoded "TLD must be 2–3 ASCII letters" assumptions → rejects `.joburg`,
  `.capetown`, `.insurance`, etc.
- ASCII-only character classes → rejects IDN domains (`münchen.de`,
  `домен.москва`) and EAI addresses with non-ASCII local parts
  (`电子邮件测试@普遍适用测试.我爱你`).
- Treating punycode (`xn--...`) and native-script Unicode as different/
  incompatible things, when they're the same domain in two encodings.

This engine does none of those. It also doesn't do a DNS/MX lookup — it's
pure syntax/structure validation, which is what "Accept" and "Validate"
mean in the UA framework (storage/processing/display are separate
concerns your downstream system also has to get right, e.g. by storing
addresses as Unicode rather than transliterating or mangling them).

## Project layout

```
src/
  core/
    types.ts          result shape
    validateEmail.ts   the actual engine — pure function, no I/O
    index.ts           barrel export
  cli.ts               stdin/argv wrapper (file-based testing path)
  server.ts            HTTP wrapper, node:http only, no framework deps (Docker path)
test/
  validateEmail.test.ts
Dockerfile
```

The core is deliberately decoupled from both wrappers. Whatever shape the
live test harness turns out to want on the day, you're adapting a thin
wrapper, not the validation logic itself.

## What it checks

**Always enforced, regardless of script:**
- Exactly one `@` outside of a quoted local part (quoted local parts may
  legally contain `@`, e.g. `"john@work"@example.com`)
- No empty labels — no leading/trailing/doubled dots, in either local part
  or domain
- Local part ≤ 64 octets, domain ≤ 255 octets, full address ≤ 254 octets
  (UTF-8 byte length, not character count — important once non-ASCII is in
  play)
- Domain labels ≤ 63 octets each, no leading/trailing hyphen, TLD not
  all-numeric, at least two labels
- No raw control characters anywhere (quoted or not)

**Explicitly NOT enforced (this is the point):**
- No TLD allow-list of any kind
- No restriction to ASCII in either local part or domain
- No length restriction tied to script (a CJK domain isn't penalized for
  "looking long")

**IDN/EAI handling:**
- Domains are run through Node's built-in `url.domainToASCII` (ICU-backed
  IDNA), so `münchen.de` and `xn--mnchen-3ya.de` are recognized as the same
  valid domain
- Local parts may contain Unicode letters/marks/numbers from any script
  (RFC 6531/6532). Deliberately excluded: Unicode control/format/separator
  characters (zero-width joiners, bidi overrides, etc.) — technically
  RFC 6531's grammar is even more permissive than this, but admitting
  invisible formatting characters into an identifier is a known spoofing
  vector with no legitimate use case. This is a documented design choice,
  not an oversight — worth a sentence in your demo if a judge asks.
- Unicode NFC normalization is applied up front, so visually-identical
  addresses built from different code-point sequences (e.g. precomposed
  `é` vs. `e` + combining acute) normalize to the same value for storage.

One implementation note worth knowing if you extend this: Node's
`domainToASCII` will *silently strip* certain raw characters (e.g. a stray
tab) rather than error, because the WHATWG host-parsing mapping table is
lenient by default. That's wrong for address validation — a domain
shouldn't change meaning underneath you — so this engine explicitly
rejects raw control characters in the domain *before* calling
`domainToASCII`, rather than trusting its leniency.

## Running it

```bash
npm install
npm test            # 32 tests: structural edge cases, SA TLDs, IDN, EAI
npm run build        # compiles to dist/

# CLI — single address
node dist/cli.js "test@münchen.de"

# CLI — batch / file-based (one address per line, JSON Lines out)
node dist/cli.js < emails.txt

# HTTP API
npm run dev:server   # or: node dist/server.js
curl "http://localhost:3000/validate?email=info@example.joburg"
curl -X POST http://localhost:3000/validate \
  -H "Content-Type: application/json" \
  -d '{"email":"почта-тест@универсальное-принятие-тест.москва"}'

# Docker
docker build -t ua-validator .
docker run -p 3000:3000 ua-validator                 # HTTP mode (default)
docker run -i ua-validator node dist/cli.js < emails.txt   # CLI mode
```

## Adapting to the live test suite on the day

The one thing nobody can pre-build: the exact input/output contract the
judges' harness expects. When you see it, you're almost certainly just
changing one of `cli.ts` or `server.ts` — the validation logic in
`core/validateEmail.ts` shouldn't need to change unless the harness reveals
a rule you didn't anticipate. Quick checklist:

- Does it feed a file via stdin, or hit an HTTP endpoint? → pick the
  matching wrapper, the other one is dead weight.
- Does it expect plain `true`/`false`, a specific JSON shape, or an HTTP
  status code as the signal? → adjust the `send`/`print` calls, not the
  engine.
- Does it test anything not covered above (e.g. a specific real bug you
  found in the morning session on a SA bank/government site)? → that's a
  great place to add a targeted rule and a regression test before 16:00.
