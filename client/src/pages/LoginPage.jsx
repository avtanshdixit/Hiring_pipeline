import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const DEMO_ACCOUNTS = [
  {
    label: "Recruiter (Full Access)",
    name: "Meera Nair",
    email: "recruiter@pipeline.io",
    password: "Recruiter@123",
  },
  {
    label: "Interviewer (Panel Scoped)",
    name: "Rohan Verma",
    email: "rohan.interviewer@pipeline.io",
    password: "Interviewer@123",
  },
  {
    label: "Interviewer 2 (Panel Scoped)",
    name: "Ananya Rao",
    email: "ananya.interviewer@pipeline.io",
    password: "Interviewer@123",
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("recruiter@pipeline.io");
  const [password, setPassword] = useState("Recruiter@123");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(acc) {
    setEmail(acc.email);
    setPassword(acc.password);
    setError("");
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-logo lg">TF</div>
          <h1>TalentFlow ATS</h1>
          <p>Sign in to manage job openings, candidates, and interview panels.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="form-group">
            <label htmlFor="email">Work Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.io"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="demo-box">
          <div className="demo-box-title">Quick Demo Credentials</div>
          <div className="demo-grid">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="demo-chip"
                onClick={() => fillDemo(acc)}
              >
                <strong>{acc.label}</strong>
                <span>{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}