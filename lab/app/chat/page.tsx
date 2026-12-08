import type { Metadata } from "next";
import { Chat } from "@/components/Chat";

export const metadata: Metadata = {
  title: "Chat",
  description: "Say what you want. The agent searches online stores and checks each result. You place the order and pay.",
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

// The conversation itself. The home page sends each new question here, so Back returns to the full home page.
export default function ChatPage() {
  return (
    <main>
      <Chat />
    </main>
  );
}
