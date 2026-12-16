interface ComingSoonProps {
  title: string
}

export default function ComingSoon({ title }: ComingSoonProps) {
  return (
    <section className="flex min-h-[320px] items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
      <p className="text-lg font-semibold text-foreground">{title} is coming soon.</p>
    </section>
  )
}
