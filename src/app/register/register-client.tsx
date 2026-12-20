"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RegisterClient() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", organizationName: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    const data = await response.json();

    setLoading(false);

    if (!response.ok) {
      setError(data.error?.message || "Unable to create account.");
      return;
    }

    setSuccess("Account created. Check your email to verify your workspace.");
    setTimeout(() => router.push("/login?registered=1"), 600);
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "radial-gradient(circle at top left, rgba(232, 93, 63, 0.18), transparent 36rem), radial-gradient(circle at 90% 10%, rgba(47, 156, 149, 0.18), transparent 30rem), #071A1F", color: "#F4E9D8" }}>
      <form onSubmit={handleSubmit} style={{ width: "100%", maxWidth: 520, background: "rgba(255, 248, 236, 0.96)", color: "#071A1F", borderRadius: 28, padding: 32, boxShadow: "0 30px 100px rgba(0,0,0,0.4)" }}>
        <h1 style={{ fontSize: 34, marginBottom: 8 }}>Create account</h1>
        <p style={{ marginBottom: 24, color: "var(--slate)" }}>Start a new workspace and verify your email before logging in.</p>

        {[
          ["name", "Your name"],
          ["organizationName", "Organization name"],
          ["email", "Work email"],
          ["password", "Password"],
          ["confirmPassword", "Confirm password"]
        ].map(([key, label]) => (
          <div key={key} style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>{label}</label>
            <input
              type={key.toString().includes("password") ? "password" : "text"}
              value={form[key as keyof typeof form]}
              onChange={update(key as keyof typeof form)}
              required
              style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid rgba(7, 26, 31, 0.18)" }}
            />
          </div>
        ))}

        <button disabled={loading} type="submit" style={{ width: "100%", marginTop: 8, padding: 14, borderRadius: 999, border: "none", background: "#071A1F", color: "#F4E9D8", fontWeight: 700 }}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        {error ? <p style={{ color: "var(--ember)", marginTop: 16, fontWeight: 700 }}>{error}</p> : null}
        {success ? <p style={{ color: "#0c6b60", marginTop: 16, fontWeight: 700 }}>{success}</p> : null}

        <p style={{ marginTop: 20, textAlign: "center", color: "var(--slate)" }}>
          Already have an account? <a href="/login" style={{ color: "#071A1F", fontWeight: 700 }}>Sign in</a>
        </p>
      </form>
    </div>
  );
}
