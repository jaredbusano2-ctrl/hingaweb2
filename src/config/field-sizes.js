// Field sizes (Dec 2026, panel: inputs match the data dictionary). The most characters each stored
// field takes, from the database's CHECK constraints and column types (Tables 10-22, as decided on
// 12 December: eight fields keep the app's size and the manuscript takes it; the resource link and
// the protocol step follow the manuscript). Inputs use these as maxLength or the forms validate
// against them, so a field stops at the length the database accepts. A size changes here and in a
// new migration together.
export const FIELD_MAX = Object.freeze({
  fullName: 120, // students.full_name, 2-120 (Table 20)
  section: 60, // students.section, 1-60 (Table 20)
  classAdviser: 120, // students.class_adviser, 2-120 (Table 20)
  displayName: 120, // staff_accounts.display_name, 2-120 (Table 17)
  consentVersion: 40, // consent_records.instrument_version, 1-40 (Table 16)
  crisisItemLabel: 200, // crisis_items.label, 2-200 (Table 14)
  crisisItemVersion: 20, // crisis_items.set_version, 1-20 (Table 14)
  resourceTitle: 160, // resources.title, 2-160 (Table 18)
  resourceUrl: 500, // resources.url, VARCHAR(500) (Table 18)
  protocolStep: 500, // crisis_items.protocol_ref and crisis_events.protocol_ref: the step's text (Tables 13 and 14)
  note: 1000, // checkins.note and support_requests.note, VARCHAR(1000) (Tables 10 and 11)
  // Not in Tables 10-22: Supabase Auth holds the address. 254 is the longest address mail servers
  // accept (RFC 5321).
  email: 254,
});

// Dec 2026 (12 December, decision 2). The most bytes each profile field may take in the disclosed
// copies (students_*_bytes). A crisis event is never refused (2.1.6.4.7), so instead of a limit on
// the crisis copy the profile is kept small enough that the copy stays under 1 KB:
// 72 + 360 + 180 + 360 = 972 bytes. That is 3 bytes a character, so any printable text within
// FIELD_MAX fits. Only hidden characters, which the copies store as escapes, can reach these limits.
export const FIELD_MAX_BYTES = Object.freeze({
  fullName: 360,
  section: 180,
  classAdviser: 360,
});

/**
 * The bytes `text` takes in a disclosed copy: UTF-8, as a JSON string without its two quotes. The
 * database counts it the same way: octet_length(to_jsonb(field)::text) - 2.
 * @param {string} text
 */
export function disclosedBytes(text) {
  return new TextEncoder().encode(JSON.stringify(String(text))).length - 2;
}
