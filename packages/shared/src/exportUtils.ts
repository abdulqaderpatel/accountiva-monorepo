const escapeCsvCell = (raw: unknown): string => {
  let val: string;
  if (raw === null || raw === undefined) {
    val = "";
  } else if (typeof raw === "object") {
    val = JSON.stringify(raw);
  } else {
    val = String(raw);
  }
  // Prevent spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(val)) {
    val = `'${val}`;
  }
  return `"${val.replace(/"/g, '""')}"`;
};

/**
 * Export array of data objects to CSV and trigger browser download
 */
export function exportToCsv(data: Record<string, any>[], filename: string) {
  if (!data || !data.length || typeof window === "undefined" || typeof document === "undefined") return;

  const headers = Object.keys(data[0]);

  const csvRows = [
    headers.map((header) => escapeCsvCell(header)).join(","),
    ...data.map((row) =>
      headers.map((header) => escapeCsvCell(row[header])).join(",")
    ),
  ];

  const blob = new Blob(["\uFEFF" + csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export array of data objects to JSON and trigger browser download
 */
export function exportToJson(data: any[], filename: string) {
  if (!data || !data.length || typeof window === "undefined" || typeof document === "undefined") return;

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}-${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

