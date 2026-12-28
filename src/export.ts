import {
  projectOf,
  subjectName,
  taskName,
  type Entry,
  type Data,
} from "./model.ts";
export function download(
  name: string,
  text: BlobPart,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function csv(rows: Entry[], d: Data) {
  const escape = (s: string) =>
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  return [
    "Start UTC,End UTC,Seconds,Activity,Subject,Task,Description,Notes,Tags,Session ID,Title,Project,Entry ID,Archived,Quality",
    ...rows.map((x) =>
      [
        new Date(x.start).toISOString(),
        new Date(x.end).toISOString(),
        String((x.end - x.start) / 1000),
        x.kind,
        subjectName(d, x.subject),
        taskName(d, x.task) || "",
        x.description,
        x.notes,
        x.tags,
        x.group,
        x.title || "",
        d.projects.find((p) => p.id === projectOf(d, x))?.name || "",
        x.id,
        x.archived ? "Yes" : "No",
        String(x.quality ?? ""),
      ]
        .map(escape)
        .join(","),
    ),
  ].join("\r\n");
}
