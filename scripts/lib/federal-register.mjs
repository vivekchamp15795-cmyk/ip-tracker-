// Reads the US Federal Register's public data service (JSON). Its RSS feed only goes back 30 days;
// this version covers a year and says whether each document is a final rule or only a proposal.

/** JSON text → [{ title, link, published, dateOnly, type }]. Throws a readable Error if it isn't that list. */
export function parseFederalRegister(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The Federal Register did not return readable data');
  }
  // With nothing to list, the service leaves "results" out and says count 0.
  if (!Array.isArray(data.results) && data.count !== 0) throw new Error('The Federal Register data has changed shape');
  return (data.results ?? []).map((d) => ({
    title: d.title ?? '',
    link: d.html_url ?? '',
    // A calendar day with no time: keep that same day in India.
    published: d.publication_date ? new Date(`${d.publication_date}T00:00:00+05:30`).toISOString() : null,
    dateOnly: true,
    // A proposed rule is open to change, so it belongs with the consultations.
    type: d.type === 'Proposed Rule' ? 'consultation' : 'law',
  }));
}
