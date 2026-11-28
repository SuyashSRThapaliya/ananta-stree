"use client";
export function SignOut() {
  return (
    <button type="button" className="dash-link" onClick={async () => {
      await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      window.location.href = "/login";
    }}>Sign out</button>
  );
}
