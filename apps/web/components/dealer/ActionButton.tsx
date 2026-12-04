/** One button = one tiny form with hidden fields. Doesn't rely on submitter name/value reaching the server action. */
export function ActionButton({ action, fields, label, className = "btn flat secondary sm" }: { action: (fd: FormData) => void | Promise<void>; fields: Record<string, string>; label: string; className?: string }) {
  return (
    <form action={action} className="contents">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button className={className}>{label}</button>
    </form>
  );
}
