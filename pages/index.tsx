import Head from "next/head";
import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { ParsedTransaction, ParsedObjectEntry } from "../lib/parse";
import { isLikelyDigest, normalizeDigest } from "../lib/validation";

interface ExplainResponse {
  parsedTx: ParsedTransaction;
  explanation: string;
}

type PartyCard = {
  label: string;
  address: string;
  role: string;
};

const siteTitle = "SuiScope · Sui Transaction Explainer";
const siteDescription =
  "SuiScope gives you a human-friendly breakdown of any Sui transaction digest: Move calls, parties, gas, and objects touched.";
const canonicalUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

const formatAddress = (address: string) =>
  `${address.slice(0, 6)}…${address.slice(-4)}`;

const formatId = (value: string) =>
  value.length > 12 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;

const explorerUrl = (address: string) =>
  `https://suiexplorer.com/address/${address}?network=mainnet`;

const badgeClass = (category: string) =>
  `badge badge-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

const moveLabel = (call: string) => call.split("::").slice(-1)[0];

function CopyGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M13.5 6.5H7.5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M6.5 13.5H5a1.5 1.5 0 0 1-1.5-1.5V6a1.5 1.5 0 0 1 1.5-1.5h5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CopyButton({
  value,
  label = "Copy value",
  variant = "chip",
}: {
  value: string;
  label?: string;
  variant?: "chip" | "icon";
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error("Unable to copy", error);
    }
  };

  const baseClass =
    variant === "icon"
      ? "copy-control copy-control-icon"
      : "copy-control copy-control-chip";

  return (
    <span
      role="button"
      tabIndex={0}
      className={`${baseClass} ${copied ? "copied" : ""}`}
      onClick={handleCopy}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleCopy();
        }
      }}
      aria-label={copied ? "Copied" : label}
    >
      {copied ? <span className="copy-check">✓</span> : <CopyGlyph />}
    </span>
  );
}

const InfoHint = ({ text }: { text: string }) => (
  <span className="info-hint" role="tooltip" tabIndex={0}>
    ⓘ
    <span className="info-hint-text">{text}</span>
  </span>
);

const ResponsiveAddress = ({ address }: { address: string }) => (
  <span className="address-wrapper">
    <span className="address-full">{address}</span>
    <span className="address-short">{formatAddress(address)}</span>
  </span>
);

export default function HomePage() {
  const [digest, setDigest] = useState("");
  const [result, setResult] = useState<ExplainResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [language, setLanguage] = useState("en");

  const quickQuestions = useMemo(
    () => [
      "Who paid gas and how much?",
      "What assets moved and who received them?",
      "List the Move calls and their purpose.",
      "Any shared objects or NFTs involved?",
      "Did the transaction fail? If so, why?"
    ],
    []
  );

  const languageOptions = useMemo(
    () => [
      { code: "en", label: "English" },
      { code: "es", label: "Español" },
      { code: "fr", label: "Français" },
      { code: "zh", label: "简体中文" },
    ],
    []
  );

  useEffect(() => {
    setChatMessages([]);
    setChatError(null);
    setChatInput("");
  }, [digest]);

  useEffect(() => {
    const root = document.documentElement;
    let frame: number | null = null;
    let targetX = 20;
    let targetY = 20;

    const setVars = () => {
      root.style.setProperty("--bg-x", `${targetX}%`);
      root.style.setProperty("--bg-y", `${targetY}%`);
      frame = null;
    };

    const handleMove = (event: PointerEvent) => {
      const xPerc = Math.max(
        8,
        Math.min(92, (event.clientX / window.innerWidth) * 100)
      );
      const yPerc = Math.max(
        6,
        Math.min(94, (event.clientY / window.innerHeight) * 100)
      );
      targetX = xPerc;
      targetY = yPerc;
      if (frame === null) {
        frame = window.requestAnimationFrame(setVars);
      }
    };

    root.style.setProperty("--bg-x", "20%");
    root.style.setProperty("--bg-y", "20%");
    window.addEventListener("pointermove", handleMove);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  const handleExplain = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeDigest(digest);
    if (!normalized) {
      setError("Please enter a transaction digest.");
      return;
    }
    if (!isLikelyDigest(normalized)) {
      setError(
        "Digests should be 8-130 characters in Base58 or 0x-hex format."
      );
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);
    setDigest(normalized);

    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ digest: normalized }),
      });

      const raw = await response.text();
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        data = raw;
      }

      if (!response.ok) {
        const fallbackError =
          typeof data === "string"
            ? data
            : data?.error ?? `Request failed (${response.status})`;
        throw new Error(fallbackError);
      }

      if (!data || typeof data !== "object") {
        throw new Error("Unexpected response from the server.");
      }

      setResult(data as ExplainResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected error. Please retry."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const submitQuestion = async (questionText?: string) => {
    const normalized = normalizeDigest(digest);
    const message = (questionText ?? chatInput).trim();
    if (!normalized) {
      setChatError("Enter a transaction digest first.");
      return;
    }
    if (!message) {
      setChatError("Ask a question to start the chat.");
      return;
    }

    setChatOpen(true);
    setChatError(null);
    setIsChatLoading(true);
    setChatMessages((prev) => [...prev, { role: "user", content: message }]);
    setChatInput("");

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          digest: normalized,
          question: message,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error ?? "Chat request failed");
      }
      if (!data?.answer) {
        throw new Error("No answer returned from chat.");
      }
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer as string },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Unable to get an answer."
      );
    } finally {
      setIsChatLoading(false);
    }
  };

  const objectsTouched = useMemo(() => {
    if (!result) return 0;
    const {
      createdObjects,
      mutatedObjects,
      transferredObjects,
      deletedObjects,
    } = result.parsedTx;
    return (
      createdObjects.length +
      mutatedObjects.length +
      transferredObjects.length +
      deletedObjects.length
    );
  }, [result]);

  const participants = useMemo<PartyCard[]>(() => {
    if (!result) return [];
    const items: PartyCard[] = [];
    if (result.parsedTx.sender) {
      items.push({
        label: "Party 1",
        address: result.parsedTx.sender,
        role: "Initiated the transaction",
      });
    }
    const counterparty = result.parsedTx.counterparties[0];
    if (counterparty) {
      items.push({
        label: "Party 2",
        address: counterparty,
        role: "Received assets",
      });
    }
    return items;
  }, [result]);

  const highlightMoveCalls = result?.parsedTx.moveCalls.slice(0, 3) ?? [];
  const remainingMoves = result
    ? Math.max(0, result.parsedTx.moveCalls.length - highlightMoveCalls.length)
    : 0;

  const timelineCalls = result?.parsedTx.moveCalls ?? [];
  const transfers = result?.parsedTx.transferredObjects ?? [];
  const created = result?.parsedTx.createdObjects ?? [];
  const mutated = result?.parsedTx.mutatedObjects ?? [];
  const deleted = result?.parsedTx.deletedObjects ?? [];

  const renderObjectGroup = (label: string, items: ParsedObjectEntry[]) => {
    if (!items.length) {
      return (
        <div className="object-group">
          <p>
            {label}: 0
          </p>
          <p className="muted small">No objects.</p>
        </div>
      );
    }

    return (
      <div className="object-group">
        <p>
          {label}: {items.length}
        </p>
        <ul className="object-list">
          {items.slice(0, 3).map((obj) => (
            <li key={`${label}-${obj.id}-${obj.version ?? "latest"}`}>
              <div className="copy-pill">
                <span title={obj.id}>{formatId(obj.id)}</span>
                <CopyButton
                  value={obj.id}
                  label="Copy object ID"
                  variant="chip"
                />
              </div>
              {obj.type && (
                <span className="type-badge" title={obj.type}>
                  {obj.type.split("::").slice(-1)[0]}
                </span>
              )}
              <div className="badge-row">
                {obj.categories.map((category) => (
                  <span
                    key={`${obj.id}-${category}`}
                    className={badgeClass(category)}
                  >
                    {category}
                  </span>
                ))}
              </div>
              <p className="muted small">Owner: {obj.owner}</p>
              {obj.recipient && (
                <p className="muted small">Recipient: {obj.recipient}</p>
              )}
            </li>
          ))}
          {items.length > 3 && (
            <li className="muted small">
              +{items.length - 3} more not shown
            </li>
          )}
        </ul>
      </div>
    );
  };

  return (
    <>
      <Head>
        <title>{siteTitle}</title>
        <meta name="description" content={siteDescription} />
        <meta property="og:title" content={siteTitle} />
        <meta property="og:description" content={siteDescription} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        {canonicalUrl ? <link rel="canonical" href={canonicalUrl} /> : null}
      </Head>
      <main className="page">
      <header className="hero">
        <div>
          <div className="brand">
            <div className="logo-mark" aria-hidden="true">
              <Image
                src="/suiscope-logo.svg"
                alt="SuiScope logo"
                width={56}
                height={56}
              />
            </div>
            <div>
              <p className="eyebrow">SuiScope</p>
              <h1>Transaction Explainer</h1>
            </div>
          </div>
          <p className="muted lead">
            Paste any digest and SuiScope reveals the Move actions, parties,
            object changes, and gas at a glance.
          </p>
        </div>
        <div className="hero-chips">
          <span className="chip muted">Mainnet ready</span>
          <span className="chip">Sui-native</span>
          <div className="lang-select">
            <select
              id="language-select"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {languageOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="content-grid">
        <section className="panel form-panel">
          <header className="panel-head">
            <div>
              <p className="muted tiny">Step 1</p>
              <h2>Provide a transaction digest</h2>
              <p className="muted">
                We will fetch the transaction, parse it, and surface the humans
                involved, Move calls, and object changes.
              </p>
            </div>
            <span className="pill accent">Secure client-side copy</span>
          </header>

          <form className="form" onSubmit={handleExplain}>
            <label htmlFor="digest-input">Transaction Digest</label>
            <div className="input-row copy-pill digest-pill">
              <input
                id="digest-input"
                type="text"
                value={digest}
                onChange={(event) => setDigest(event.target.value)}
                onFocus={() => setChatOpen(true)}
                onClick={() => setChatOpen(true)}
                placeholder="0x... or Base58 digest"
              />
              {digest && (
                <CopyButton
                  value={digest}
                  label="Copy transaction digest"
                  variant="icon"
                />
              )}
            </div>
            <div className="action-row">
              <button type="submit" disabled={isLoading}>
                {isLoading ? "Explaining..." : "Explain Transaction"}
              </button>
              <p className="muted tiny">
                Powered by your local browser — no digest storage.
              </p>
            </div>
          </form>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}

          {(chatOpen || chatMessages.length > 0 || chatError) && (
            <section className="chat-panel" aria-label="Ask about this transaction">
              <header className="chat-head">
                <div>
                  <p className="muted tiny">AI chat</p>
                  <h3>Ask about this transaction</h3>
                  <p className="muted small">
                    Questions stay grounded to the parsed digest — ask about Move calls, gas, or objects.
                  </p>
                </div>
                <div className="chat-actions">
                  {quickQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="chip subtle"
                      disabled={isChatLoading}
                      onClick={() => submitQuestion(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </header>

              <div className="chat-body">
                {chatMessages.length === 0 ? (
                  <p className="muted small">Ask a question to start the chat.</p>
                ) : (
                  <div className="chat-messages">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx + msg.role}
                        className={`chat-bubble ${msg.role === "assistant" ? "assistant" : "user"}`}
                      >
                        <p>{msg.content}</p>
                      </div>
                    ))}
                  </div>
                )}
                {chatError && (
                  <p className="error small" role="alert">
                    {chatError}
                  </p>
                )}
              </div>

              <form
                className="chat-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitQuestion();
                }}
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about gas, Move calls, parties, or objects…"
                  disabled={isChatLoading}
                />
                <button type="submit" disabled={isChatLoading}>
                  {isChatLoading ? "Asking..." : "Ask"}
                </button>
              </form>
            </section>
          )}
        </section>

        <section className="panel summary">
          <header className="panel-head">
            <div>
              <p className="muted tiny">Step 2</p>
              <h2>Review the breakdown</h2>
              <p className="muted">
                Status, key actions, involved parties, and all touched objects in one place.
              </p>
            </div>
            <span className="pill subtle">
              {result ? "Digest loaded" : "Awaiting digest"}
            </span>
          </header>
          {result ? (
            <>
              <article className="summary-pill">
                <p>{result.explanation}</p>
              </article>

              <div className="stat-grid">
                <div className="stat-card">
                  <p>Status</p>
                  <strong
                    className={
                      result.parsedTx.status === "success"
                        ? "status success"
                        : "status error"
                    }
                  >
                    {result.parsedTx.status}
                  </strong>
                </div>
                <div className="stat-card">
                  <p>
                    Smart-contract actions{" "}
                    <InfoHint text="Move calls executed by this transaction's programmable block." />
                  </p>
                  <strong>{result.parsedTx.moveCalls.length}</strong>
                </div>
                <div className="stat-card">
                  <p>
                    Objects touched{" "}
                    <InfoHint text="Sui tracks assets as objects. This count covers created, mutated, transferred, or deleted objects." />
                  </p>
                  <strong>{objectsTouched}</strong>
                </div>
                <div className="stat-card">
                  <p>
                    Gas used (total){" "}
                    <InfoHint text="Computation gas pays for CPU work; storage gas pays for on-chain data. Rebates reduce the total spent." />
                  </p>
                  <strong>{result.parsedTx.gasUsed.total}</strong>
                  <span className="muted small">
                    computation {result.parsedTx.gasUsed.computation} • storage{" "}
                    {result.parsedTx.gasUsed.storage}
                  </span>
                </div>
              </div>

              <div className="section-split">
                <div>
                  <p className="muted">Parties</p>
                  <div className="participants">
                    {participants.length ? (
                      participants.map((party) => (
                        <div key={party.label} className="party-card">
                          <div>
                            <p className="party-label">{party.label}</p>
                            <p className="party-role">{party.role}</p>
                          </div>
                          <div className="copy-pill">
                            <a
                              href={explorerUrl(party.address)}
                              target="_blank"
                              rel="noreferrer"
                              title={party.address}
                            >
                              <ResponsiveAddress address={party.address} />
                            </a>
                            <CopyButton
                              value={party.address}
                              label="Copy address"
                              variant="chip"
                            />
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="muted">
                        No identifiable parties for this digest.
                      </p>
                    )}
                  </div>
                </div>
                {highlightMoveCalls.length > 0 && (
                  <div>
                    <p className="muted">Highlighted actions</p>
                    <div className="chip-row">
                      {highlightMoveCalls.map((call) => (
                        <span key={call} className="chip">
                          {moveLabel(call)}
                        </span>
                      ))}
                      {remainingMoves > 0 && (
                        <span className="chip muted">+{remainingMoves} more</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <section className="visualizer">
                <div className="visualizer-head">
                  <h3>Transaction flow</h3>
                  <span className="pill subtle">
                    {timelineCalls.length} steps
                  </span>
                </div>
                <div className="lane parties">
                  <div className="party-node">
                    <p>Party 1</p>
                    <strong>
                      {participants[0]
                        ? formatAddress(participants[0].address)
                        : "unknown"}
                    </strong>
                  </div>
                  <div className="transfer-connector">
                    <span />
                    <p>
                      {transfers.length
                        ? `${transfers.length} asset transfer${
                            transfers.length === 1 ? "" : "s"
                          }`
                        : "No direct transfers"}
                    </p>
                  </div>
                  <div className="party-node">
                    <p>Party 2</p>
                    <strong>
                      {participants[1]
                        ? formatAddress(participants[1].address)
                        : "network"}
                    </strong>
                  </div>
                </div>

                <div className="timeline">
                  {timelineCalls.length ? (
                    timelineCalls.map((call, index) => (
                      <div key={call + index} className="timeline-step">
                        <div className="bullet">{index + 1}</div>
                        <p className="timeline-label">
                          {moveLabel(call)}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No programmable actions to visualize.</p>
                  )}
                </div>

                <div className="lane objects-lane">
                  <div>
                    <p className="muted">Created</p>
                    <strong>{created.length}</strong>
                  </div>
                  <div>
                    <p className="muted">Mutated</p>
                    <strong>{mutated.length}</strong>
                  </div>
                  <div>
                    <p className="muted">Transferred</p>
                    <strong>{transfers.length}</strong>
                  </div>
                  <div>
                    <p className="muted">Deleted</p>
                    <strong>{deleted.length}</strong>
                  </div>
                </div>
              </section>

              <details className="details">
                <summary>Technical breakdown</summary>
                <div className="details-grid">
                  <div>
                    <h4>
                      Move Calls{" "}
                      <InfoHint text="Each Move call is a smart-contract function invoked during the transaction." />
                    </h4>
                    {result.parsedTx.moveCalls.length ? (
                      <ul>
                        {result.parsedTx.moveCalls.map((call) => (
                          <li key={call}>{call}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">No Move calls recorded.</p>
                    )}
                  </div>
                  <div>
                    <h4>
                      Objects{" "}
                      <InfoHint text="Objects can represent coins, NFTs, shared data, or any Move struct stored on-chain." />
                    </h4>
                    {renderObjectGroup("Created", result.parsedTx.createdObjects)}
                    {renderObjectGroup("Mutated", result.parsedTx.mutatedObjects)}
                    {renderObjectGroup(
                      "Transferred",
                      result.parsedTx.transferredObjects
                    )}
                    {renderObjectGroup("Deleted", result.parsedTx.deletedObjects)}
                  </div>
                </div>
            </details>

            <details className="details">
              <summary>Raw Parsed Transaction</summary>
              <div className="raw-header">
                <p className="muted tiny">Copy the JSON payload</p>
                <CopyButton
                  value={JSON.stringify(result.parsedTx, null, 2)}
                  label="Copy raw parsed transaction"
                  variant="chip"
                />
              </div>
              <pre>{JSON.stringify(result.parsedTx, null, 2)}</pre>
            </details>
          </>
      ) : (
          <div className="empty-state">
            <p className="muted">No transaction reviewed yet.</p>
              <p className="muted tiny">
                Paste a digest above to see participants, Move calls, gas, and object changes.
              </p>
            </div>
          )}
        </section>
      </div>

      <footer className="footer">
        <div className="footer-brand">
          <div className="logo-mark" aria-hidden="true">
            <Image
              src="/suiscope-logo.svg"
              alt="SuiScope logo"
              width={56}
              height={56}
            />
          </div>
          <div>
            <p className="muted tiny">About SuiScope</p>
            <p className="muted">
              Open-source Sui transaction explainer using the Sui JS client and mainnet RPC. Built for fast Move call insights, parties, objects, and gas clarity.
            </p>
          </div>
        </div>
        <div className="footer-links">
          <a
            href="https://suivision.xyz/transactions"
            target="_blank"
            rel="noreferrer"
          >
            SuiVision transactions
          </a>
          <a
            href="https://docs.sui.io/"
            target="_blank"
            rel="noreferrer"
          >
            Sui developer docs
          </a>
          <a
            href="https://github.com/MehdiKhehdhiri/SuiScope"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </div>
      </footer>

      <style jsx>{`
        @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap");
        :global(:root) {
          --bg-x: 20%;
          --bg-y: 20%;
        }
        :global(body) {
          margin: 0;
          font-family: "Space Grotesk", "Inter", system-ui, -apple-system,
            BlinkMacSystemFont, "Segoe UI", sans-serif;
          background: #050816;
          color: #f6f7fb;
          letter-spacing: -0.01em;
        }
        :global(body)::before {
          content: "";
          position: fixed;
          inset: 0;
          background: radial-gradient(
              circle at var(--bg-x) var(--bg-y),
              rgba(52, 82, 178, 0.6),
              rgba(11, 17, 36, 0.25) 42%,
              transparent 60%
            ),
            radial-gradient(
              circle at calc(100% - var(--bg-x))
                calc(12% + (var(--bg-y) / 2)),
              rgba(40, 138, 214, 0.55),
              rgba(10, 15, 32, 0.2) 48%,
              transparent 64%
            ),
            radial-gradient(
              circle at 24% 78%,
              rgba(86, 54, 192, 0.45),
              transparent 58%
            ),
            linear-gradient(
              150deg,
              rgba(10, 14, 30, 0.9),
              rgba(6, 9, 22, 0.85)
            );
          opacity: 1;
          z-index: -1;
          animation: drift 18s ease-in-out infinite alternate;
          filter: saturate(1.05);
          will-change: transform, background;
        }
        :global(::selection) {
          background: rgba(125, 251, 161, 0.25);
          color: #eafaf1;
        }
        :global(*),
        :global(*::before),
        :global(*::after) {
          box-sizing: border-box;
        }
        .page {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          padding: 2.5rem;
          min-height: 100vh;
          background: linear-gradient(
            145deg,
            rgba(255, 255, 255, 0.04),
            rgba(255, 255, 255, 0)
          );
        }
        .hero {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }
        .logo-mark {
          width: 56px;
          height: 56px;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.35);
          background: rgba(255, 255, 255, 0.04);
          display: grid;
          place-items: center;
          flex-shrink: 0;
        }
        .logo-mark img {
          width: 100%;
          height: 100%;
          display: block;
        }
        .hero h1 {
          margin: 0.25rem 0 0.25rem;
          font-size: 2.6rem;
          letter-spacing: -0.03em;
        }
        .lead {
          max-width: 52ch;
          line-height: 1.6;
        }
        .hero-chips {
          display: flex;
          gap: 0.5rem;
          align-items: center;
          flex-wrap: wrap;
        }
        .lang-select {
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }
        .lang-select select {
          background: linear-gradient(130deg, rgba(255, 255, 255, 0.12), rgba(109, 139, 255, 0.16));
          border: 1px solid rgba(255, 255, 255, 0.18);
          box-shadow: 0 10px 28px rgba(71, 193, 255, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(12px);
          color: #f6f7fb;
          border-radius: 999px;
          padding: 0.35rem 0.9rem;
          min-width: 160px;
          cursor: pointer;
        }
        .lang-select select option {
          background: rgba(7, 11, 22, 0.9);
          color: #f6f7fb;
        }
        .lang-select select:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(109, 139, 255, 0.35);
        }
        .panel {
          background: rgba(13, 18, 46, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 1.5rem;
          padding: 2rem;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
          backdrop-filter: blur(20px);
          position: relative;
          overflow: hidden;
        }
        .panel::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: inherit;
          border: 1px solid rgba(255, 255, 255, 0.06);
          mask-image: radial-gradient(circle at 20% 20%, black, transparent 60%);
          opacity: 0.5;
        }
        .panel-head {
          display: flex;
          justify-content: space-between;
          gap: 1rem;
          align-items: flex-start;
          margin-bottom: 1rem;
        }
        .panel-head h2 {
          margin: 0.2rem 0 0;
          letter-spacing: -0.02em;
        }
        .eyebrow {
          letter-spacing: 0.25rem;
          text-transform: uppercase;
          font-size: 0.75rem;
          color: #8ea2ff;
        }
        .muted {
          color: #a7b3d4;
        }
        .tiny {
          font-size: 0.8rem;
          letter-spacing: 0.01em;
        }
        .content-grid {
          display: grid;
          gap: 1.5rem;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        }
        .form-panel {
          align-self: start;
        }
        .form {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          margin-top: 0.5rem;
        }
        .input-row {
          display: flex;
          align-items: stretch;
          gap: 0.5rem;
          position: relative;
        }
        .input-row input {
          flex: 1;
          background: transparent;
          border: none;
          color: inherit;
          font-family: "IBM Plex Mono", "JetBrains Mono", monospace;
          padding: 0.85rem 2.75rem 0.85rem 0.5rem;
          font-size: 1rem;
        }
        .digest-pill {
          padding: 0.45rem 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .digest-pill:focus-within {
          border-color: rgba(125, 251, 161, 0.8);
          box-shadow: 0 0 0 4px rgba(125, 251, 161, 0.16),
            inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .action-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          justify-content: space-between;
          flex-wrap: wrap;
        }
        label {
          font-weight: 600;
        }
        input {
          padding: 1rem;
          border-radius: 1rem;
          border: none;
          background: transparent;
          color: inherit;
          font-family: "IBM Plex Mono", "JetBrains Mono", monospace;
          font-size: 1rem;
          min-height: 56px;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        input:focus-visible {
          outline: none;
        }
        button {
          border: none;
          padding: 1rem;
          border-radius: 16px;
          font-weight: 600;
          background: linear-gradient(120deg, #6d8bff, #47c1ff);
          color: #02030d;
          cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease,
            filter 0.2s ease;
          margin-top: 0.5rem;
          box-shadow: 0 15px 40px rgba(71, 193, 255, 0.25);
        }
        button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        button:not(:disabled):hover {
          transform: translateY(-1px);
          box-shadow: 0 12px 30px rgba(109, 84, 255, 0.4);
          filter: saturate(1.05);
        }
        button:focus-visible {
          outline: none;
          box-shadow: 0 0 0 4px rgba(144, 92, 255, 0.35),
            0 15px 30px rgba(61, 166, 255, 0.35);
        }
        button:active:not(:disabled) {
          transform: translateY(0);
          box-shadow: 0 6px 18px rgba(109, 84, 255, 0.3);
        }
        .copy-control {
          border: none;
          background: linear-gradient(120deg, #6d8bff, #47c1ff);
          color: #071023;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: border-color 0.2s ease, color 0.2s ease,
            transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
          box-shadow: 0 10px 28px rgba(71, 193, 255, 0.25);
        }
        .copy-control-chip {
          width: 26px;
          height: 26px;
          border-radius: 8px;
        }
        .copy-control-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          position: absolute;
          right: 0.75rem;
          top: 50%;
          transform: translateY(-50%);
        }
        .pill {
          padding: 0.4rem 0.75rem;
          border-radius: 999px;
          font-size: 0.85rem;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.06);
        }
        .pill.accent {
          border-color: rgba(125, 251, 161, 0.4);
          background: rgba(125, 251, 161, 0.12);
          color: #c4ffe0;
        }
        .pill.subtle {
          color: #d0ddff;
        }
        .copy-control:hover {
          color: #02030d;
          background: linear-gradient(120deg, #7ea5ff, #63cbff);
          transform: translateY(-1px);
          box-shadow: 0 12px 30px rgba(71, 193, 255, 0.3);
        }
        .copy-control:focus-visible {
          outline: none;
          box-shadow: 0 0 0 4px rgba(125, 251, 161, 0.2);
        }
        .copy-control.copied {
          color: #0c2215;
          background: linear-gradient(120deg, #7dfba1, #4de0a6);
          box-shadow: 0 0 0 4px rgba(125, 251, 161, 0.18);
        }
        .copy-control:active {
          transform: translateY(0);
        }
        .copy-check {
          font-size: 0.85rem;
          font-weight: 700;
        }
        .error {
          margin-top: 1rem;
          color: #ffb4c8;
        }
        .summary h2 {
          margin-top: 0;
        }
        .summary-pill {
          background: linear-gradient(
              135deg,
              rgba(125, 251, 161, 0.08),
              rgba(125, 251, 161, 0)
            ),
            rgba(255, 255, 255, 0.05);
          padding: 1rem;
          border-radius: 1rem;
          margin-bottom: 1.5rem;
          line-height: 1.5;
          border: 1px solid rgba(125, 251, 161, 0.25);
        }
        .participants {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .section-split {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 1rem;
          align-items: start;
        }
        .party-card {
          border-radius: 1rem;
          padding: 1rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.06);
          min-height: 160px;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          justify-content: space-between;
          overflow-wrap: break-word;
          transition: transform 0.2s ease, border-color 0.2s ease;
        }
        .party-card:hover {
          transform: translateY(-2px);
          border-color: rgba(125, 251, 161, 0.4);
        }
        .party-label {
          margin: 0;
          font-weight: 600;
        }
        .party-role {
          margin: 0.25rem 0;
          color: #b6c3ff;
        }
        .party-card a {
          color: #78c4ff;
          text-decoration: none;
          font-weight: 500;
        }
        .party-card a:hover {
          text-decoration: underline;
        }
        .copy-pill {
          display: inline-flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.35rem;
          padding: 0.35rem 0.75rem;
          border-radius: 18px;
          background: rgba(18, 23, 44, 0.7);
          border: 1px solid rgba(130, 178, 255, 0.25);
          margin-top: 0.4rem;
          width: 100%;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .copy-pill span,
        .copy-pill a {
          display: inline-flex;
          align-items: center;
          font-family: "JetBrains Mono", "Fira Mono", "Menlo", monospace;
          color: #fbfdff;
          text-decoration: none;
          letter-spacing: 0;
          gap: 0.35rem;
        }
        .address-wrapper {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          word-break: break-word;
          line-height: 1.2;
        }
        .address-full {
          display: none;
        }
        .address-short {
          display: inline-flex;
        }
        .copy-pill .copy-control-chip {
          border: none;
          background: linear-gradient(120deg, #6d8bff, #47c1ff);
          color: #071023;
          box-shadow: 0 10px 28px rgba(71, 193, 255, 0.25);
        }
        .stat-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .stat-card p {
          margin: 0;
          color: #bac4e2;
          font-size: 0.9rem;
        }
        .stat-card strong {
          font-size: 1.4rem;
          display: block;
          margin-top: 0.5rem;
          word-break: break-word;
          letter-spacing: -0.01em;
        }
        .stat-card:last-child strong {
          font-size: 1.2rem;
        }
        .stat-card .muted {
          word-break: break-word;
        }
        .party-card a {
          word-break: break-all;
        }
        .status.success {
          color: #7dfba1;
        }
        .status.error {
          color: #ffb4c8;
        }
        .small {
          font-size: 0.8rem;
          display: block;
          margin-top: 0.25rem;
        }
        .chip-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
        }
        .chip {
          padding: 0.4rem 0.9rem;
          border-radius: 999px;
          background: linear-gradient(120deg, rgba(255, 255, 255, 0.12), rgba(61, 166, 255, 0.15));
          font-size: 0.85rem;
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        }
        .visualizer-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
        }
        .details {
          background: rgba(0, 0, 0, 0.3);
          padding: 1rem;
          border-radius: 1rem;
          margin-bottom: 1rem;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }
        .raw-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin: 0.5rem 0 0.75rem;
        }
        .details summary {
          cursor: pointer;
          font-weight: 600;
          letter-spacing: -0.01em;
        }
        .details summary::marker {
          color: #8ea2ff;
        }
        .details-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 1rem;
          margin-top: 1rem;
          align-items: start;
        }
        .details-grid > div {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        ul {
          padding-left: 1.2rem;
          margin: 0.5rem 0;
        }
        ul li {
          word-break: break-word;
          line-height: 1.4;
          white-space: normal;
        }
        :global(.info-hint) {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          margin-left: 0.35rem;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.18);
          font-size: 0.65rem;
          cursor: help;
          position: relative;
          flex-shrink: 0;
          vertical-align: middle;
        }
        :global(.info-hint-text) {
          display: none;
          position: absolute;
          bottom: 135%;
          left: 50%;
          transform: translate(-50%, 6px);
          background: #050816;
          color: #f6f7fb;
          padding: 0.5rem 0.65rem;
          border-radius: 0.5rem;
          min-width: 200px;
          max-width: 260px;
          font-size: 0.75rem;
          line-height: 1.3;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
          white-space: normal;
          word-break: break-word;
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
          transition: opacity 0.12s ease, transform 0.12s ease,
            visibility 0.12s ease;
          z-index: 3;
        }
        :global(.info-hint:hover .info-hint-text),
        :global(.info-hint:focus-visible .info-hint-text) {
          display: block;
          opacity: 1;
          visibility: visible;
          transform: translate(-50%, -4px);
        }
        .details h4 {
          margin: 0 0 0.25rem;
          word-break: break-word;
          white-space: normal;
        }
        .details p,
        .details ul {
          word-break: break-word;
          white-space: normal;
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
        .object-group {
          margin-top: 1rem;
        }
        .object-list {
          list-style: none;
          padding: 0;
          margin: 0.5rem 0 0;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .object-list li {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 0.8rem;
          padding: 0.75rem;
        }
        .object-id-block span {
          font-weight: 600;
        }
        .badge-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
          margin: 0.4rem 0;
        }
        .badge {
          font-size: 0.75rem;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .badge-coin {
          background: rgba(124, 201, 255, 0.2);
          color: #84cbff;
        }
        .badge-nft {
          background: rgba(255, 116, 208, 0.2);
          color: #ff93dd;
        }
        .badge-shared-object {
          background: rgba(255, 190, 92, 0.2);
          color: #ffcf91;
        }
        .badge-move-struct {
          background: rgba(127, 255, 212, 0.2);
          color: #a6ffe1;
        }
        .badge-object {
          background: rgba(255, 255, 255, 0.12);
        }
        .type-badge {
          display: inline-block;
          background: rgba(0, 0, 0, 0.3);
          padding: 0.15rem 0.5rem;
          border-radius: 0.6rem;
          font-size: 0.7rem;
          margin-top: 0.4rem;
        }
        .visualizer {
          margin-bottom: 1.5rem;
          padding: 1.25rem;
          border-radius: 1.25rem;
          background: rgba(0, 0, 0, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.06);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
        }
        .lane {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .lane.parties {
          justify-content: space-between;
          margin-bottom: 1rem;
        }
        .party-node {
          flex: 1;
          padding: 1rem;
          border-radius: 1rem;
          background: rgba(255, 255, 255, 0.04);
          text-align: center;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        .party-node strong {
          display: block;
          margin-top: 0.3rem;
          font-size: 1.2rem;
        }
        .transfer-connector {
          flex: 1;
          text-align: center;
          position: relative;
          color: #a5b6ff;
          font-size: 0.9rem;
        }
        .transfer-connector span {
          display: block;
          height: 2px;
          background: linear-gradient(90deg, #7c56ff, #3ea1ff);
          margin-bottom: 0.5rem;
        }
        .timeline {
          display: flex;
          overflow-x: auto;
          gap: 1rem;
          padding: 0.5rem 0;
          margin-bottom: 1rem;
          scrollbar-width: thin;
        }
        .timeline-step {
          min-width: 120px;
          text-align: center;
        }
        .timeline-step .bullet {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          margin: 0 auto 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #905cff, #3da6ff);
          color: #fff;
          font-weight: 700;
        }
        .timeline-label {
          margin: 0;
          font-size: 0.9rem;
          color: #dbe6ff;
        }
        .objects-lane {
          justify-content: space-between;
        }
        .objects-lane > div {
          flex: 1;
          text-align: center;
          padding: 0.5rem;
          background: rgba(255, 255, 255, 0.04);
          border-radius: 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        pre {
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-word;
          background: rgba(0, 0, 0, 0.4);
          padding: 1rem;
          border-radius: 1rem;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        .empty-state {
          padding: 1rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px dashed rgba(255, 255, 255, 0.15);
          border-radius: 1rem;
        }
        .chat-panel {
          margin-top: 1rem;
          padding: 1rem;
          border-radius: 1.25rem;
          background: rgba(0, 0, 0, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .chat-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .chat-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .chat-actions button {
          border: none;
          cursor: pointer;
          color: #f6f7fb;
          background: rgba(255, 255, 255, 0.08);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
        }
        .chat-actions button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .chat-body {
          background: rgba(255, 255, 255, 0.03);
          border-radius: 1rem;
          padding: 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }
        .chat-messages {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          max-height: 220px;
          overflow-y: auto;
          padding: 0.25rem;
        }
        .chat-bubble {
          padding: 0.75rem;
          border-radius: 0.9rem;
          line-height: 1.4;
        }
        .chat-bubble.user {
          background: linear-gradient(120deg, rgba(109, 139, 255, 0.25), rgba(71, 193, 255, 0.2));
          border: 1px solid rgba(109, 139, 255, 0.35);
        }
        .chat-bubble.assistant {
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .chat-input-row {
          display: flex;
          gap: 0.5rem;
          align-items: center;
          flex-wrap: wrap;
        }
        .chat-input-row input {
          flex: 1;
          min-width: 220px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 12px;
          padding: 0.75rem 0.85rem;
          color: inherit;
        }
        .chat-input-row button {
          margin: 0;
          padding: 0.75rem 1.2rem;
        }
        .footer {
          margin-top: 1rem;
          padding: 1.25rem 1.5rem;
          border-radius: 1.25rem;
          background: rgba(0, 0, 0, 0.3);
          border: 1px solid rgba(255, 255, 255, 0.06);
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          align-items: center;
          justify-content: space-between;
        }
        .footer-brand {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          max-width: 640px;
        }
        .footer-links {
          display: flex;
          gap: 0.85rem;
          flex-wrap: wrap;
        }
        .footer a {
          color: #78c4ff;
          text-decoration: none;
          font-weight: 600;
        }
        .footer a:hover {
          text-decoration: underline;
        }
        :global(::-webkit-scrollbar) {
          height: 8px;
          width: 8px;
        }
        :global(::-webkit-scrollbar-thumb) {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 8px;
        }
        :global(::-webkit-scrollbar-track) {
          background: rgba(255, 255, 255, 0.05);
        }
        @keyframes drift {
          from {
            transform: translate3d(-1%, 1%, 0) scale(1);
          }
          to {
            transform: translate3d(2.5%, -2.5%, 0) scale(1.04);
          }
        }
        @media (max-width: 600px) {
          .page {
            padding: 1.5rem;
          }
          .lane.parties {
            flex-direction: column;
          }
          .transfer-connector {
            width: 100%;
          }
        }
        @media (min-width: 720px) {
          .address-full {
            display: inline-flex;
          }
          .address-short {
            display: none;
          }
        }
      `}</style>
      </main>
    </>
  );
}
