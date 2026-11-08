type SectionHeaderProps = {
  id: string
  label: string
  title: string
  subtitle: string
}

export function SectionHeader({ id, label, title, subtitle }: SectionHeaderProps) {
  return (
    <header className="section__header" data-reveal>
      <p className="section__label">{label}</p>
      <h2 className="section__title" id={id}>
        {title}
      </h2>
      <p className="section__subtitle">{subtitle}</p>
    </header>
  )
}
