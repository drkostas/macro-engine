"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const GARMIN_SSO_URL =
  "https://sso.garmin.com/sso/signin?id=gauth-widget&embedWidget=true&gauthHost=https%3A%2F%2Fsso.garmin.com%2Fsso&service=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed&source=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed&redirectAfterAccountLoginUrl=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed&redirectAfterAccountCreationUrl=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed";

// Reuse hevy2garmin's CF Worker for Garmin DI token exchange
const GARMIN_WORKER_BASE = "https://garmin-auth-sso.gkos.workers.dev";

interface Props {
  garminEnabled: boolean;
}

export function SetupClient({ garminEnabled }: Props) {
  const router = useRouter();
  const [ticketUrl, setTicketUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function exchangeTicket() {
    const raw = ticketUrl.trim();
    if (!raw) {
      setStatus("error");
      setMessage("Paste the URL first.");
      return;
    }

    let ticket = "";
    const match = raw.match(/ticket=([^&\s]+)/);
    if (match) {
      ticket = match[1];
    } else if (raw.startsWith("ST-")) {
      ticket = raw;
    } else {
      setStatus("error");
      setMessage("No ticket found. Make sure you copied the full URL after signing in.");
      return;
    }

    setStatus("loading");
    setMessage("Connecting to Garmin...");

    try {
      const exchResp = await fetch(`${GARMIN_WORKER_BASE}/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket }),
      });
      const exchData = await exchResp.json();

      if (exchData.error) {
        setStatus("error");
        setMessage(exchData.error);
        return;
      }
      if (!exchData.di_token || !exchData.di_refresh_token || !exchData.di_client_id) {
        setStatus("error");
        setMessage("Worker returned unexpected response.");
        return;
      }

      const storeResp = await fetch("/api/connections/garmin/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokens: {
            di_token: exchData.di_token,
            di_refresh_token: exchData.di_refresh_token,
            di_client_id: exchData.di_client_id,
          },
        }),
      });
      const storeData = await storeResp.json();

      if (storeData.ok) {
        setStatus("success");
        setMessage("Connected to Garmin!");
        setTimeout(() => router.push("/dashboard"), 3000);
      } else {
        setStatus("error");
        setMessage(storeData.error || "Failed to save tokens.");
      }
    } catch {
      setStatus("error");
      setMessage("Network error. Try again.");
    }
  }

  return (
    <main className="flex flex-1 flex-col">
      <div className="edge pb-8 pt-3 md:pt-9">
        <h1 className="title">Connect Garmin</h1>
        <p className="mt-2.5 max-w-[60ch]">Your steps, runs and weight come from there, and your targets follow them.</p>
      </div>

      <div className="floor edge flex-1 pb-16 pt-9">
        {garminEnabled ? (
          <ol className="rows max-w-[760px]">
            <li className="pb-9">
              <h2 className="text-[22px]">1. Sign in to Garmin</h2>
              <p className="mb-5 mt-1 text-soft">Press the button, sign in, then copy the address of the page you land on.</p>
              <a href={GARMIN_SSO_URL} target="_blank" rel="noopener noreferrer" className="btn hot">
                Sign in to Garmin
              </a>
            </li>
            <li className="pt-9">
              <h2 className="text-[22px]">2. Paste the address</h2>
              <p className="mb-5 mt-1 text-soft">It has a part that begins with ticket=ST-.</p>
              <input
                type="text"
                aria-label="The address after the sign-in"
                value={ticketUrl}
                onChange={(e) => setTicketUrl(e.target.value)}
                placeholder="https://sso.garmin.com/sso/embed?ticket=ST-..."
                className="field"
              />
              <button type="button" onClick={exchangeTicket} disabled={status === "loading"} className="btn mt-5">
                {status === "loading" ? "Connecting..." : "Connect Garmin"}
              </button>
              {message && (
                <p role="status" className={`note mt-5 ${status === "success" ? "good" : status === "error" ? "alarm" : ""}`}>
                  {message}
                </p>
              )}
            </li>
          </ol>
        ) : (
          <div className="note max-w-[66ch]">
            <p className="font-[650]">Garmin is switched off</p>
            <p className="text-soft">
              Set <code className="text-on">GARMIN_AUTH_PROXY_URL</code> in your .env to enable it.
            </p>
          </div>
        )}

        <a href="/dashboard" className="link mt-10 inline-block">
          Skip for now (no Garmin data)
        </a>
      </div>
    </main>
  );
}
