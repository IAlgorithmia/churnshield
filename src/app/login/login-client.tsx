"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";

const demoUsers = [
  { name: "Casey CSM", role: "CSM", email: "csm@churnshield.test", desc: "View account workbenches and client queues." },
  { name: "Rhea Revenue", role: "Leader", email: "revenue@churnshield.test", desc: "Track high-level metrics and team actions." },
  { name: "Devon Data", role: "Scientist", email: "data@churnshield.test", desc: "Manage models and run retraining simulations." },
  { name: "Avery Admin", role: "Admin", email: "admin@churnshield.test", desc: "Full administrative capabilities and audits." }
];

type LoginClientProps = {
  oauthProviders: {
    google: boolean;
    github: boolean;
  };
};

export function LoginClient({ oauthProviders }: LoginClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitCredentials = async (loginEmail: string, loginPassword: string) => {
    setIsSubmitting(true);
    setError(null);

    const result = await signIn("credentials", {
      email: loginEmail,
      password: loginPassword,
      redirect: false,
      callbackUrl: redirectTo
    });

    setIsSubmitting(false);

    if (result?.error) {
      setError(mapAuthError(result.error));
      return;
    }

    router.push(result?.url || redirectTo);
    router.refresh();
  };

  const submitOAuth = async (provider: "google" | "github") => {
    setIsSubmitting(true);
    setError(null);

    const result = await signIn(provider, {
      redirect: false,
      callbackUrl: redirectTo
    });

    setIsSubmitting(false);

    if (result?.error) {
      setError(mapAuthError(result.error));
      return;
    }

    if (result?.url) {
      window.location.assign(result.url);
      return;
    }

    router.push(redirectTo);
    router.refresh();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    void submitCredentials(email, password);
  };

  const handleQuickLogin = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("password123");
    void submitCredentials(demoEmail, "password123");
  };

  return (
    <div className="login-container" style={{
      display: "flex",
      minHeight: "100vh",
      alignItems: "center",
      justifyContent: "center",
      background: "radial-gradient(circle at top left, rgba(232, 93, 63, 0.18), transparent 40rem), radial-gradient(circle at 85% 10%, rgba(47, 156, 149, 0.18), transparent 35rem), #071A1F",
      color: "#F4E9D8",
      padding: "24px",
      fontFamily: "Space Grotesk, Aptos, sans-serif"
    }}>
      <div style={{ maxWidth: "1000px", width: "100%", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "48px" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div className="brand" style={{ fontSize: "44px", color: "#F4E9D8" }}>ChurnShield</div>
          <p className="lede" style={{ color: "rgba(244, 233, 216, 0.8)", fontSize: "18px", marginTop: "12px", lineHeight: "1.6" }}>
            The revenue team&apos;s command center for temporal churn forecasting, SHAP explanation evidence, model health assurance, and strategic expansion opportunities.
          </p>
          <div style={{ marginTop: "40px" }}>
            <h3 style={{ fontSize: "14px", textTransform: "uppercase", color: "var(--teal)", letterSpacing: "0.1em" }}>Quick Access Demo Portals</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "16px" }}>
              {demoUsers.map((user) => (
                <button
                  key={user.email}
                  onClick={() => handleQuickLogin(user.email)}
                  disabled={isSubmitting}
                  style={{
                    textAlign: "left",
                    padding: "16px",
                    background: "rgba(244, 233, 216, 0.05)",
                    border: "1px solid rgba(244, 233, 216, 0.15)",
                    borderRadius: "16px",
                    color: "inherit",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    outline: "none"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(244, 233, 216, 0.1)";
                    e.currentTarget.style.borderColor = "var(--teal)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(244, 233, 216, 0.05)";
                    e.currentTarget.style.borderColor = "rgba(244, 233, 216, 0.15)";
                  }}
                >
                  <div style={{ fontWeight: "bold", fontSize: "15px", display: "flex", justifyContent: "space-between" }}>
                    <span>{user.name}</span>
                    <span style={{ fontSize: "11px", color: "var(--teal)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{user.role}</span>
                  </div>
                  <div style={{ fontSize: "12px", color: "rgba(244, 233, 216, 0.6)", marginTop: "6px" }}>{user.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="panel" style={{
            width: "100%",
            maxWidth: "440px",
            background: "rgba(255, 248, 236, 0.94)",
            color: "#071A1F",
            padding: "36px",
            borderRadius: "28px",
            boxShadow: "0 30px 100px rgba(0,0,0,0.4)"
          }}>
            <h2 style={{ fontSize: "28px", marginBottom: "8px", fontWeight: "bold" }}>Sign In</h2>
            <p style={{ color: "var(--slate)", fontSize: "14px", marginBottom: "20px" }}>Enter details, use an OAuth provider, or select a demo user to proceed.</p>

            <div style={{ display: "grid", gap: "10px", marginBottom: "18px" }}>
              <button
                type="button"
                disabled={isSubmitting || !oauthProviders.google}
                onClick={() => void submitOAuth("google")}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  borderRadius: "999px",
                  background: oauthProviders.google ? "#ffffff" : "rgba(255,255,255,0.5)",
                  color: "#071A1F",
                  border: "1px solid rgba(7, 26, 31, 0.18)",
                  cursor: oauthProviders.google ? "pointer" : "not-allowed",
                  fontWeight: 700
                }}
              >
                Continue with Google
              </button>
              <button
                type="button"
                disabled={isSubmitting || !oauthProviders.github}
                onClick={() => void submitOAuth("github")}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  borderRadius: "999px",
                  background: oauthProviders.github ? "#071A1F" : "rgba(7, 26, 31, 0.55)",
                  color: "#F4E9D8",
                  border: "none",
                  cursor: oauthProviders.github ? "pointer" : "not-allowed",
                  fontWeight: 700
                }}
              >
                Continue with GitHub
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div style={{ marginBottom: "20px" }}>
                <label htmlFor="email" style={{ display: "block", fontSize: "12px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--slate)", marginBottom: "6px" }}>Email Address</label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organization.com"
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    borderRadius: "12px",
                    border: "1px solid rgba(7, 26, 31, 0.18)",
                    background: "rgba(255, 255, 255, 0.8)",
                    color: "#071A1F",
                    outline: "none"
                  }}
                />
              </div>

              <div style={{ marginBottom: "24px" }}>
                <label htmlFor="password" style={{ display: "block", fontSize: "12px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--slate)", marginBottom: "6px" }}>Password</label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="password"
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    borderRadius: "12px",
                    border: "1px solid rgba(7, 26, 31, 0.18)",
                    background: "rgba(255, 255, 255, 0.8)",
                    color: "#071A1F",
                    outline: "none"
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: "999px",
                  background: "#071A1F",
                  color: "#F4E9D8",
                  fontWeight: "bold",
                  fontSize: "16px",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center"
                }}
              >
                {isSubmitting ? "Authenticating..." : "Sign In"}
              </button>

              {error ? (
                <div style={{ marginTop: "16px", color: "var(--ember)", fontSize: "14px", textAlign: "center", fontWeight: "bold" }}>{error}</div>
              ) : null}
            </form>

            <div style={{ marginTop: "20px", textAlign: "center", fontSize: "14px", color: "var(--slate)" }}>
              New here? <a href="/register" style={{ color: "#071A1F", fontWeight: 700 }}>Create an account</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function mapAuthError(error: string) {
  if (error.includes("EMAIL_NOT_VERIFIED")) {
    return "Verify your email before signing in.";
  }

  if (error.includes("GOOGLE_EMAIL_NOT_VERIFIED")) {
    return "Google returned an unverified email address.";
  }

  if (error.includes("GITHUB_EMAIL_NOT_VERIFIED")) {
    return "GitHub did not provide a verified email address.";
  }

  if (error.includes("PROVIDER_EMAIL_MISSING")) {
    return "Your provider did not supply an email address.";
  }

  if (error.includes("INVALID_CREDENTIALS")) {
    return "Invalid credentials.";
  }

  return error;
}
