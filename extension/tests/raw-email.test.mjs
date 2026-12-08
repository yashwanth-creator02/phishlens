import test from "node:test";
import assert from "node:assert/strict";
import { extractRawEmail, validateMessageSize } from "../src/sw/raw-email.js";

test("extractRawEmail passes through raw RFC 2822 source", () => {
  const raw = "From: sender@example.com\r\nSubject: Hello\r\n\r\nBody text";
  assert.equal(extractRawEmail(raw), raw);
});

test("extractRawEmail unwraps Gmail view=om HTML wrapper and decodes entities", () => {
  const html = `<!DOCTYPE html><html><body>
    <div class="header">Original Message</div>
    <pre id="raw_message_text">From: Alice &lt;alice@example.com&gt;\nSubject: A &amp; B &quot;test&quot; &#39;ok&#39;\n\n&lt;p&gt;Body&lt;/p&gt;</pre>
  </body></html>`;
  const expected = 'From: Alice <alice@example.com>\nSubject: A & B "test" \'ok\'\n\n<p>Body</p>';
  assert.equal(extractRawEmail(html), expected);
});

test("extractRawEmail rejects empty payloads and non-email HTML pages", () => {
  assert.throws(() => extractRawEmail("   "), /EMPTY_SOURCE/);
  assert.throws(() => extractRawEmail("<html><title>Sign in</title></html>"), /INVALID_SOURCE/);
  assert.throws(() => extractRawEmail("Not an email header at all"), /INVALID_SOURCE/);
});

test("validateMessageSize checks UTF-8 byte length against limit", () => {
  const ok = validateMessageSize("hello", 10);
  assert.deepEqual(ok, { ok: true, byteLength: 5 });

  // Multi-byte UTF-8 character (3 bytes each)
  const over = validateMessageSize("\u20AC\u20AC\u20AC\u20AC", 10);
  assert.deepEqual(over, { ok: false, byteLength: 12 });
});
