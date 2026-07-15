/**
 * Format an ISO date string for display, returning "-" for empty/invalid input.
 */
export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) {
    return "-";
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date.toLocaleString("en-US", {
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Pretty-print JSON, truncating after `maxLines` with a "(N more lines)" notice.
 */
export function formatJSON(value: unknown, maxLines = 20): string {
  const jsonString = JSON.stringify(value, null, 2);
  const lines = jsonString.split("\n");
  if (lines.length <= maxLines) {
    return jsonString;
  }
  const truncated = lines.slice(0, maxLines).join("\n");
  return `${truncated}\n... (${lines.length - maxLines} more lines)`;
}
