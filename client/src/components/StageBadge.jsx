const STAGE_STYLES = {
  Applied: "badge badge-applied",
  Screening: "badge badge-screening",
  Interview: "badge badge-interview",
  Offer: "badge badge-offer",
  Hired: "badge badge-hired",
  Rejected: "badge badge-rejected",
  Open: "badge badge-hired",
  Closed: "badge badge-rejected",
  Draft: "badge badge-applied",
};

export function StageBadge({ value }) {
  const cls = STAGE_STYLES[value] || "badge badge-applied";
  return <span className={cls}>{value}</span>;
}