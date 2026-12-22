"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Invalid email or password");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="adm-login-wrap">
      <div className="adm-login-card">
        <div style={{ textAlign: "center", marginBottom: 26 }}>
          <div
            style={{
              font: '400 28px/1 Italiana, "Bodoni Moda", serif',
              letterSpacing: ".28em",
              color: "#d9c28f",
            }}
          >
            NAQSH
          </div>
          <p style={{ fontSize: 13, color: "rgba(240,233,216,.65)", marginTop: 8 }}>
            Admin Dashboard Sign In
          </p>
        </div>

        {error && <div className="adm-alert err">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="adm-field">
            <label htmlFor="email">Admin Email</label>
            <input
              id="email"
              type="email"
              className="adm-input"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="adm-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="adm-input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            className="adm-btn primary"
            style={{ width: "100%", padding: "11px 16px", marginTop: 6 }}
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 20 }}>
          <Link
            href="/"
            style={{ fontSize: 13, color: "rgba(240,233,216,.6)", textDecoration: "none" }}
          >
            &larr; Back to storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
