"use client";

// The test-payment block, shared by the account page and the chat. Test networks only (server flag LAB_PAY=devnet).
// The server prepares an unsigned request; the person checks it and signs in their own wallet. Nothing here holds keys.
import { useEffect, useMemo, useState } from "react";
import { canSendFromBrowser, canSendFromEvm, getSession, payFromBrowser, payFromEvm } from "@/lib/wallet";
import { qr, qrPath } from "@/lib/qr";

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(r.status, j?.error ?? "Something went wrong. Try again.");
  return j as T;
}

const apiWhy = (e: unknown) => (e instanceof ApiError ? e.message : "Could not reach the server. Try again.");
const time = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const button = "h-10 rounded-full bg-ink px-4 text-sm text-paper hover:bg-ink/85 disabled:opacity-50";
const quiet = "h-10 rounded-full border border-line px-4 text-sm hover:border-ink disabled:opacity-50";
const field = "h-10 rounded-xl border border-line bg-paper px-3 text-sm outline-none focus:border-ink";

// A test payment on Solana devnet or, for the try-out, Base Sepolia (server flag LAB_PAY=devnet). The server
// prepares an unsigned request from the checked invoice; the person checks it and signs in their own wallet;
// the server reads the chain.
type Net = "solana-devnet" | "base-sepolia";
const NET: Record<Net, { name: string; set: string; faucet: string }> = {
  "solana-devnet": { name: "Solana devnet", set: "devnet", faucet: "a little devnet SOL (faucet.solana.com) and devnet USDC (faucet.circle.com)" },
  "base-sepolia": { name: "Base Sepolia", set: "Base Sepolia", faucet: "a little Base Sepolia ETH for gas and Base Sepolia USDC (faucet.circle.com)" },
};
type Payment = {
  id: string;
  order: string;
  network?: Net;
  status: "open" | "paid" | "expired" | "mismatch";
  url: string;
  show: { network: string; pay: string; to: string; to_short: string; merchant: string; why_this_address: string; expires_at: string; check_yourself: string[] };
  note: string;
  signature?: string;
  problem?: string;
};

const PAY_STATUS: Record<Payment["status"], { text: string; cls: string }> = {
  open: { text: "Waiting for your wallet. Nothing is paid yet.", cls: "text-muted" },
  paid: { text: "Paid on the test network, exactly as asked.", cls: "text-pass" },
  expired: { text: "Expired, nothing was paid. Prepare a new one if you want to try again.", cls: "text-muted" },
  mismatch: { text: "Something reached this payment, but not as asked.", cls: "text-signal-ink" },
};

// The same Solana Pay link as a QR code, for a wallet on a phone. Always dark on light, with a light border.
function PayQr({ url, net }: { url: string; net: Net }) {
  const m = useMemo(() => qr(url), [url]);
  const n = m.length + 8;
  return (
    <figure className="mt-3">
      <svg viewBox={`0 0 ${n} ${n}`} width={176} height={176} role="img" aria-label="QR code of the test payment link" className="rounded-lg" shapeRendering="crispEdges">
        <rect width={n} height={n} fill="#fff" />
        <path d={qrPath(m)} fill="#000" />
      </svg>
      <figcaption className="mt-1 text-muted">Scan with a wallet set to {NET[net].set}. It shows the same amount and address as above.</figcaption>
    </figure>
  );
}

// orderId: prepare for that placed order. tryOut: the no-store try-out. paymentId: a payment the chat already
// prepared, loaded with the person's own session (the chat shows it under its reply).
export function TestPay({ orderId, tryOut = false, paymentId, className }: { orderId?: string; tryOut?: boolean; paymentId?: string; className?: string }) {
  const [p, setP] = useState<Payment | null>(null);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [noApp, setNoApp] = useState(false);
  const [ext, setExt] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  // Signed in with an EVM wallet: Base Sepolia first, and a Solana request is paid from a phone wallet by QR.
  const [evmAccount] = useState(() => Boolean(getSession()?.address?.startsWith("0x")));
  const [choice, setChoice] = useState<Net>(evmAccount ? "base-sepolia" : "solana-devnet");
  const [evmExt, setEvmExt] = useState(false);
  const net: Net = p?.network ?? (tryOut ? choice : "solana-devnet");
  const n = NET[net];
  const canPayHere = net === "base-sepolia" ? evmExt : ext && !evmAccount;

  // A payment the chat prepared: load it once. It shows only to the person signed in with the wallet it is for.
  const [loading, setLoading] = useState(Boolean(paymentId));
  useEffect(() => {
    if (!paymentId) return;
    let live = true;
    api<{ payment: Payment }>(`/api/pay/${encodeURIComponent(paymentId)}`)
      .then((j) => live && setP(j.payment))
      .catch((e) => live && setErr(e instanceof ApiError && e.status === 401 ? "Sign in with the wallet you used in this chat to see this payment." : apiWhy(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [paymentId]);

  useEffect(() => {
    const look = () => (setExt(canSendFromBrowser()), setEvmExt(canSendFromEvm()));
    look();
    const t = setTimeout(look, 600); // extensions can register a moment after load
    return () => clearTimeout(t);
  }, []);

  // A wallet extension: the server builds the unsigned transfer of this request, the extension shows
  // it and the person signs it there. Polling below then sees it on chain.
  async function payHere() {
    if (!p) return;
    const address = getSession()?.address;
    setErr("");
    setNoApp(false);
    if (!address) return setErr("Sign in with your wallet first.");
    setSending(true);
    try {
      if (p.network === "base-sepolia") {
        // The EVM wallet pays; the server builds the call for that payer from the stored request only.
        const build = async (from: string) =>
          (await api<{ transaction: { to: string; data: string; value: string; chainId: string } }>(`/api/pay/${p.id}/tx`, "POST", { from })).transaction;
        setSent(await payFromEvm(build));
        return;
      }
      const { transaction } = await api<{ transaction: { tx: string } }>(`/api/pay/${p.id}/tx`, "POST", {});
      const bytes = Uint8Array.from(atob(transaction.tx), (c) => c.charCodeAt(0));
      setSent(await payFromBrowser(address, bytes));
    } catch (e) {
      const m = e instanceof ApiError ? e.message : e instanceof Error && e.message ? e.message : "The wallet did not send it.";
      setErr(/reject|cancel|denied|declined/i.test(m) || (e as { code?: number })?.code === 4001 ? "You did not sign it in the wallet. Nothing was paid." : m);
    } finally {
      setSending(false);
    }
  }

  // If no app takes the solana: link, the page keeps focus. Then say so instead of doing nothing.
  function watchOpen() {
    setNoApp(false);
    let left = false;
    const away = () => (left = true);
    window.addEventListener("blur", away, { once: true });
    document.addEventListener("visibilitychange", away, { once: true });
    setTimeout(() => {
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
      if (!left) setNoApp(true);
    }, 1500);
  }

  useEffect(() => {
    if (p?.status !== "open") return;
    const t = setInterval(async () => {
      try {
        setP((await api<{ payment: Payment }>(`/api/pay/${p.id}`)).payment);
      } catch {
        /* try again on the next tick */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [p?.id, p?.status]);

  async function prepare() {
    setBusy(true);
    setErr("");
    try {
      const url = tryOut ? "/api/pay/try" : `/api/orders/${orderId}/pay`;
      setP((await api<{ payment: Payment }>(url, "POST", tryOut ? { to: to.trim(), network: choice } : {})).payment);
    } catch (e) {
      setErr(apiWhy(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${className ?? (tryOut ? "" : "mt-4 ")}rounded-xl border border-dashed border-[#9a6a0c] p-3`} data-testpay={paymentId ?? orderId ?? "try"}>
      <p className="font-medium text-[#9a6a0c]">Test payment: {n.name}</p>
      <p className="mt-1 text-muted">
        {tryOut
          ? `Test money only: ${TRY_USDC} test USDC, no store, no order. Set your wallet to ${n.set} first. You need ${n.faucet}.`
          : "Test money only. This does not pay your store order. Set your wallet to devnet first."}
      </p>
      {!p && paymentId ? (
        loading && <p className="mt-3 text-muted">Loading the test payment…</p>
      ) : !p ? (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            prepare();
          }}
        >
          {tryOut && (
            <fieldset className="mb-3">
              <legend className="text-muted">Test network</legend>
              <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                {(Object.keys(NET) as Net[]).map((k) => (
                  <label key={k} className="inline-flex items-center gap-2 py-1">
                    <input type="radio" name="test-network" value={k} checked={choice === k} onChange={() => (setChoice(k), setTo(""))} />
                    {NET[k].name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {tryOut && (
            <label className="mb-3 block">
              <span className="text-muted">Send the test USDC to (optional, for example your second wallet account)</span>
              <input
                className={`${field} mt-1 w-full font-mono text-[12px]`}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder={choice === "base-sepolia" ? "0x… or empty: a random address nobody holds" : "Empty: a random address nobody holds"}
                spellCheck={false}
                autoComplete="off"
              />
            </label>
          )}
          <button type="submit" className={button} disabled={busy}>
            {busy ? "Preparing…" : `Prepare a ${n.name} test payment`}
          </button>
        </form>
      ) : (
        <div className="mt-3">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-muted">Amount</dt>
            <dd className="font-medium">{p.show.pay}</dd>
            <dt className="text-muted">To</dt>
            <dd className="break-all font-mono text-[12px]">{p.show.to}</dd>
            <dt className="text-muted">Why this address</dt>
            <dd className="[overflow-wrap:anywhere]">{p.show.why_this_address}</dd>
            <dt className="text-muted">Valid until</dt>
            <dd>{time(Date.parse(p.show.expires_at))}</dd>
          </dl>
          {p.show.check_yourself.length > 0 && (
            <div className="mt-2">
              <p className="font-medium">Check in your wallet before you sign:</p>
              <ul className="mt-0.5 list-disc pl-5">
                {p.show.check_yourself.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-2 text-muted">{p.note}</p>
          <p className={`mt-2 ${PAY_STATUS[p.status].cls}`} role="status">
            {PAY_STATUS[p.status].text}
            {p.problem ? ` ${p.problem}.` : ""}
          </p>
          {p.signature && <p className="mt-0.5 break-all font-mono text-[12px] text-muted">{p.signature}</p>}
          {p.status === "open" && (
            <>
              {canPayHere && (
                <div className="mt-3">
                  <button type="button" className={button} disabled={sending || !!sent} onClick={payHere}>
                    {sending ? "Waiting for your wallet…" : sent ? "Sent from your wallet" : net === "base-sepolia" ? "Pay with EVM browser wallet" : "Pay with browser wallet"}
                  </button>
                  <p className="mt-1 text-muted">
                    {sent ? (
                      <>
                        Sent. Waiting for {n.name} to confirm it. <span className="break-all font-mono text-[12px]">{sent}</span>
                      </>
                    ) : net === "base-sepolia" ? (
                      "Your EVM wallet (MetaMask, Coinbase Wallet, …) opens with a USDC transfer. It may first ask to switch to Base Sepolia. Check the amount and address there, then approve. Any account in it can pay."
                    ) : (
                      "Your wallet extension opens with the transfer. Check the amount and address there, then approve. Use the account you signed in with, set to devnet."
                    )}
                  </p>
                </div>
              )}
              <PayQr url={p.url} net={net} />
              <a href={p.url} className={`${canPayHere ? quiet : button} mt-3 inline-flex items-center`} onClick={watchOpen}>
                Open in your wallet
              </a>
              {noApp && (
                <p className="mt-2 text-signal-ink" role="status">
                  No wallet app opened this link. Browser wallet extensions usually do not open <span className="font-mono">{net === "base-sepolia" ? "ethereum:" : "solana:"}</span> links. Scan the QR code with a wallet app on your phone, set to {n.set}. This page will show the payment by itself.
                </p>
              )}
            </>
          )}
          {p.status === "expired" && (
            paymentId ? (
              <p className="mt-2 text-muted">Ask the chat again, or prepare a new one on your account page.</p>
            ) : (
              <button type="button" className={`${quiet} mt-3`} onClick={() => (setP(null), setSent(""))}>
                Prepare again
              </button>
            )
          )}
        </div>
      )}
      {err && (
        <p role="alert" className="mt-2 text-signal-ink">
          {err}
        </p>
      )}
    </div>
  );
}

export const TRY_USDC = 1; // server/pay.mjs DEMO_USDC
