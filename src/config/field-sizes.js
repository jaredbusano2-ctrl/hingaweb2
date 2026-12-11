// Field sizes (Dec 2026, panel: inputs match the data dictionary). The most characters each stored
// field takes, from the database CHECK constraints that implement the December 4 data dictionary
// (Tables 10-22). Inputs use these as maxLength and the forms validate against them, so a field
// stops at the length the database accepts. A size changes here and in a new migration together.
export const FIELD_MAX = Object.freeze({
  fullName: 120, // students.full_name, 2-120 (Table 20)
  section: 60, // students.section, 1-60 (Table 20)
  classAdviser: 120, // students.class_adviser, 2-120 (Table 20)
  displayName: 120, // staff_accounts.display_name, 2-120 (Table 17)
  consentVersion: 40, // consent_records.instrument_version, 1-40 (Table 16)
  crisisItemLabel: 200, // crisis_items.label, 2-200 (Table 14)
  crisisItemVersion: 20, // crisis_items.set_version, 1-20 (Table 14)
  resourceTitle: 160, // resources.title, 2-160 (Table 18)
  note: 1000, // checkins.note and support_requests.note, VARCHAR(1000) (Tables 10 and 11)
  // Not in Tables 10-22: Supabase Auth holds the address. 254 is the longest address mail servers
  // accept (RFC 5321).
  email: 254,
});
