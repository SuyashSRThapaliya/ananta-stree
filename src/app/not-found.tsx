import Link from "next/link";
import "./(site)/site.css";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen items-center justify-center hero-gradient px-4">
      <div className="text-center">
        <h1 className="font-heading mb-4 text-5xl font-semibold">404</h1>
        <p className="mb-6 text-xl text-muted-foreground">Oops! Page not found</p>
        <Link href="/" className="btn-primary inline-block">Return to Home</Link>
      </div>
    </main>
  );
}
