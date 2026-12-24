import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageCircle, X, Send } from "lucide-react";
import { getSocket, subscribe } from "@/sockets/socketClient";
import type { ChatMessagePayload } from "@contract/socket";

interface GameChatProps {
  roomCode: string;
  userId: number | null;
}

const GameChat = ({ roomCode, userId }: GameChatProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessagePayload[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isOpenRef = useRef(false);

  // Keep ref in sync
  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
    }
  }, [isOpen]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Listen for chat messages
  useEffect(() => {
    const handleChatMessage = (data: ChatMessagePayload) => {
      setMessages((prev) => [...prev.slice(-99), data]); // Keep last 100 messages
      if (!isOpenRef.current) {
        setUnreadCount((prev) => prev + 1);
      }
    };

    return subscribe("chat_message", handleChatMessage);
  }, []);

  const handleSend = () => {
    if (!inputValue.trim() || !userId || !roomCode) return;

    const socket = getSocket();
    socket.emit("send_chat_message", { message: inputValue.trim() });

    setInputValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <>
      <Button
        variant="secondary"
        size="icon"
        className="relative"
        aria-label="Chat di gioco"
        aria-expanded={isOpen}
        data-tooltip="Chat"
        onClick={() => setIsOpen(!isOpen)}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="game-chat-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
        )}
      </Button>

      {isOpen && (
        <section className="game-chat" aria-label="Chat">
          <header className="game-chat-header">
            <span className="game-chat-icon" aria-hidden="true"><MessageCircle className="h-4 w-4" /></span>
            <div>
              <h2>Chat di gioco</h2>
              <p>Parla con il tavolo</p>
            </div>
            <button type="button" className="game-chat-close" aria-label="Chiudi la chat" onClick={() => setIsOpen(false)}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="game-chat-messages">
            {messages.length === 0 && (
              <p className="game-chat-empty">Nessun messaggio. Inizia la conversazione!</p>
            )}
            {messages.map((msg, idx) => {
              const isMe = msg.userId === userId;
              return (
                <div key={idx} className="game-chat-message" data-own={isMe}>
                  {!isMe && <span className="game-chat-author">{msg.username}</span>}
                  <div className="game-chat-bubble">{msg.message}</div>
                  <span className="game-chat-time">{formatTime(msg.timestamp)}</span>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          <div className="game-chat-composer">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Scrivi un messaggio..."
              aria-label="Messaggio"
              maxLength={200}
            />
            <button type="button" className="game-chat-send" aria-label="Invia" onClick={handleSend} disabled={!inputValue.trim()}>
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}
    </>
  );
};

export default GameChat;
