const FORMAT = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** An ISO timestamp in the reader's locale and time zone. */
export const formatDate = (iso: string | null | undefined): string =>
  iso ? FORMAT.format(new Date(iso)) : "—";
