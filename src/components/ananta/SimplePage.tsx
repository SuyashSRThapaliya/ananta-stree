/** A plain text page in the site's style (hero + card), for subscribe states, privacy, terms and errors. */
export default function SimplePage({ title, intro, children }: { title: React.ReactNode; intro?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <>
      <section className="pt-32 pb-12 hero-gradient">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-heading text-4xl md:text-5xl font-semibold mb-4">{title}</h1>
            {intro && <p className="text-lg text-muted-foreground">{intro}</p>}
          </div>
        </div>
      </section>
      {children && (
        <section className="py-16 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto floating-card hover:!translate-y-0 p-8 md:p-12 as-prose">{children}</div>
          </div>
        </section>
      )}
    </>
  );
}
