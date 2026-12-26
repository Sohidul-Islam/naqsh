"use client";

import React, { useEffect, useState } from "react";
import { BrandLoader } from "@/components/BrandLoader";
import type { StorefrontSettings } from "@/lib/types";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StorefrontSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json.ok && json.data) setSettings(json.data);
      })
      .catch(() => setError("Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delivery: settings.delivery,
          payment: settings.payment,
          contact: settings.contact,
          campaign: settings.campaign,
          announcements: {
            ...settings.announcements,
            items: settings.announcements.items.map((s) => s.trim()).filter(Boolean),
          },
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) setError(json.error || "Failed to save settings");
      else setSuccess("Store settings updated successfully.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr("");
    setPwMsg("");
    const res = await fetch("/api/admin/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !json.ok) setPwErr(json.error || "Failed to update password");
    else {
      setPwMsg("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    }
  };

  if (loading || !settings) return <BrandLoader variant="section" label="Loading settings" />;

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Admin Settings</h1>
          <p className="adm-sub">Configure delivery fees, MFS numbers, contact details, and security.</p>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <form onSubmit={handleSave}>
        <div className="adm-card" style={{ marginBottom: 18 }}>
          <h2 className="adm-section-title">Delivery Charges (BDT)</h2>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>Inside Dhaka</label>
              <input
                type="number"
                className="adm-input"
                value={settings.delivery.dhaka}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: { ...settings.delivery, dhaka: Number(e.target.value) },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Outside Dhaka</label>
              <input
                type="number"
                className="adm-input"
                value={settings.delivery.out}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: { ...settings.delivery, out: Number(e.target.value) },
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="adm-card" style={{ marginBottom: 18 }}>
          <h2 className="adm-section-title">Mobile Banking Numbers (Send Money)</h2>
          <div className="adm-form-grid">
            {(["bkash", "nagad", "rocket", "upay"] as const).map((key) => (
              <div className="adm-field" key={key}>
                <label style={{ textTransform: "uppercase" }}>{key}</label>
                <input
                  className="adm-input"
                  value={settings.payment[key]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payment: { ...settings.payment, [key]: e.target.value },
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="adm-card" style={{ marginBottom: 18 }}>
          <h2 className="adm-section-title">Store Contact &amp; Campaign</h2>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>WhatsApp (with country code)</label>
              <input
                className="adm-input"
                value={settings.contact.whatsapp}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, whatsapp: e.target.value },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Display Phone</label>
              <input
                className="adm-input"
                value={settings.contact.phone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, phone: e.target.value },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Support Email</label>
              <input
                type="email"
                className="adm-input"
                value={settings.contact.email}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, email: e.target.value },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Owner / Footer Name</label>
              <input
                className="adm-input"
                value={settings.contact.ownerName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, ownerName: e.target.value },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Facebook Page URL</label>
              <input
                type="url"
                className="adm-input"
                placeholder="https://www.facebook.com/naqsh.original"
                value={settings.contact.facebookUrl || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, facebookUrl: e.target.value },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Eid Countdown Target (ISO Date)</label>
              <input
                className="adm-input"
                value={settings.campaign.eidCountdownIso}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    campaign: { ...settings.campaign, eidCountdownIso: e.target.value },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Countdown Note</label>
              <input
                className="adm-input"
                value={settings.campaign.countdownNote}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    campaign: { ...settings.campaign, countdownNote: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="adm-card" style={{ marginBottom: 18 }}>
          <h2 className="adm-section-title">Announcements &amp; Drop Section</h2>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginBottom: 16 }}>
            <label className="adm-check-row">
              <input
                type="checkbox"
                checked={settings.announcements.enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcements: {
                      ...settings.announcements,
                      enabled: e.target.checked,
                    },
                  })
                }
              />
              Show Announcement Bar
            </label>
            <label className="adm-check-row">
              <input
                type="checkbox"
                checked={settings.announcements.showCountdown}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcements: {
                      ...settings.announcements,
                      showCountdown: e.target.checked,
                    },
                  })
                }
              />
              Show Countdown Drop Section
            </label>
          </div>

          <div className="adm-form-grid" style={{ marginBottom: 14 }}>
            <div className="adm-field">
              <label>Announcement CTA Button Text (optional)</label>
              <input
                className="adm-input"
                placeholder="Shop Now"
                value={settings.announcements.ctaText}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcements: {
                      ...settings.announcements,
                      ctaText: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="adm-field">
              <label>Announcement CTA Link</label>
              <input
                className="adm-input"
                placeholder="/shop"
                value={settings.announcements.ctaLink}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcements: {
                      ...settings.announcements,
                      ctaLink: e.target.value,
                    },
                  })
                }
              />
            </div>
          </div>

          <div className="adm-field">
            <label>Announcement Messages</label>
            <div style={{ display: "grid", gap: 8 }}>
              {settings.announcements.items.map((msg, idx) => (
                <div key={idx} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    className="adm-input"
                    value={msg}
                    placeholder="e.g. Eid-ul-Fitr 2027 Collection — Now Live"
                    onChange={(e) => {
                      const next = [...settings.announcements.items];
                      next[idx] = e.target.value;
                      setSettings({
                        ...settings,
                        announcements: { ...settings.announcements, items: next },
                      });
                    }}
                  />
                  <button
                    type="button"
                    className="adm-btn sm danger"
                    onClick={() => {
                      const next = settings.announcements.items.filter((_, i) => i !== idx);
                      setSettings({
                        ...settings,
                        announcements: { ...settings.announcements, items: next },
                      });
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
              {settings.announcements.items.length < 12 && (
                <div>
                  <button
                    type="button"
                    className="adm-btn sm"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        announcements: {
                          ...settings.announcements,
                          items: [...settings.announcements.items, ""],
                        },
                      })
                    }
                  >
                    + Add Announcement
                  </button>
                </div>
              )}
            </div>
          </div>

          <button type="submit" className="adm-btn primary" disabled={saving}>
            {saving ? "Saving..." : "Save Store Settings"}
          </button>
        </div>
      </form>

      <div className="adm-card">
        <h2 className="adm-section-title">Change Admin Password</h2>
        {pwErr && <div className="adm-alert err">{pwErr}</div>}
        {pwMsg && <div className="adm-alert ok">{pwMsg}</div>}
        <form onSubmit={handlePasswordChange} style={{ maxWidth: 420 }}>
          <div className="adm-field">
            <label>Current Password</label>
            <input
              type="password"
              className="adm-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="adm-field">
            <label>New Password (min 8 chars)</label>
            <input
              type="password"
              className="adm-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <button type="submit" className="adm-btn">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
