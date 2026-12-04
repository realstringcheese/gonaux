import { ChatWidget } from "../../components/ChatWidget";

export default function ChatPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Community Chat</h1>
        <p className="text-xs text-zinc-400">One main room for music talk, local files help &amp; hanging out.</p>
      </div>
      <ChatWidget />
    </div>
  );
}