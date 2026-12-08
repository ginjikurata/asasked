"use client";

import { useEffect, useState } from "react";
import { getSession, onWalletChange, short, type Session } from "@/lib/wallet";

// Footer call to action: "make an account" for guests, a link to the account once signed in.
export function FooterAccount() {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const sync = () => setSession(getSession());
    sync();
    return onWalletChange(sync);
  }, []);

  if (session)
    return (
      <div>
        <p className="font-serif text-[28px] leading-tight sm:text-[34px]">Your account.</p>
        <p className="mt-2 max-w-[42ch] text-[15px] text-paper/65">
          Signed in as <span className="font-mono">{short(session.address)}</span>. Your sizes, budget and saved carts live here.
        </p>
        <a
          href="/account"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-paper px-5 py-2.5 text-sm font-medium text-ink hover:bg-wash"
        >
          Open your account <span aria-hidden>→</span>
        </a>
      </div>
    );

  return (
    <div>
      <p className="font-serif text-[28px] leading-tight sm:text-[34px]">Make an account.</p>
      <p className="mt-2 max-w-[42ch] text-[15px] text-paper/65">
        Save your sizes, budget and carts. No email, no password: you sign in with your wallet.
      </p>
      <a
        href="/account"
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-paper px-5 py-2.5 text-sm font-medium text-ink hover:bg-wash"
      >
        Sign in with your wallet <span aria-hidden>→</span>
      </a>
    </div>
  );
}
