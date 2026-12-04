export function AdminPageTitle({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4 pl-12 sm:flex-row sm:items-end sm:justify-between lg:pl-0">
      <div>
        <h1 className="display text-[2rem] leading-[1.08] text-ink sm:text-[2.25rem]">{title.replace(/[.]$/, "")}</h1>
        {description && <p className="mt-1 max-w-2xl text-[14px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
