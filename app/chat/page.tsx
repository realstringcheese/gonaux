import { ChatWidget } from "../../components/ChatWidget";

export default function ChatPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Community Chat</h1>
          <p className="text-xs text-zinc-400">Real-time rooms for music talk, leaks, self-promo &amp; help.</p>
        </div>
      </div>
      <ChatWidget />
    </div>
  );
}