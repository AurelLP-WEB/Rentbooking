import React, { useState } from 'react';
import { User, Building2, Send, Trash2, MessageCircle } from 'lucide-react';

export default function MessagesPanel({ conversations = {}, onSendMessage, onDeleteMessage, onMarkAsRead }) {
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [replyText, setReplyText] = useState('');

  const formatDate = (date) => {
    if (!date) return '';
    const d = date.toDate ? date.toDate() : new Date(date);
    return d.toLocaleString('sv-SE', { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' });
  };

  /** LISTA CONVERSAȚII */
  if (!selectedConversation) {
    const sortedConversations = Object.values(conversations).sort((a, b) => 
      b.latestMessage?.datum - a.latestMessage?.datum
    );

    return (
      <div className="bg-white p-4 rounded-xl shadow-md">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
          <MessageCircle className="w-5 h-5" /> Meddelanden
        </h2>

        {sortedConversations.length === 0 ? (
          <p className="text-gray-500 text-center py-6">Inga konversationer ännu</p>
        ) : (
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {sortedConversations.map(conversation => (
              <div
                key={conversation.kundId}
                onClick={() => {
                  setSelectedConversation(conversation);
                  onMarkAsRead && onMarkAsRead(conversation.kundId);
                }}
                className="p-3 border rounded-lg cursor-pointer hover:bg-gray-50 transition"
              >
                <div className="flex justify-between items-center">
                  <span className="font-medium">{conversation.kundNamn}</span>
                  <span className="text-xs text-gray-500">{formatDate(conversation.latestMessage?.datum)}</span>
                </div>
                <p className="text-sm text-gray-600 truncate">
                  {conversation.latestMessage?.message}
                </p>
                {conversation.unreadCount > 0 && (
                  <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded-full mt-2 inline-block">
                    {conversation.unreadCount} nytt
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /** CHAT VIEW */
  return (
    <div className="bg-white p-4 rounded-xl shadow-md">
      <button
        onClick={() => setSelectedConversation(null)}
        className="text-blue-600 text-sm mb-3 hover:underline"
      >
        ← Tillbaka
      </button>

      <h2 className="font-bold mb-4 flex items-center gap-2">
        <User className="w-5 h-5" /> {selectedConversation.kundNamn}
      </h2>

      <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
        {selectedConversation.messages.map((msg) => (
          <div
            key={msg.id}
            className={`p-3 rounded-lg max-w-[75%] ${
              msg.fran === 'foretag' ? 'bg-blue-50 ml-auto' : 'bg-gray-50 mr-auto'
            }`}
          >
            <p className="text-sm">{msg.message}</p>
            <p className="text-xs text-gray-500 mt-1">{formatDate(msg.datum)}</p>
          </div>
        ))}
      </div>

      {/* TRIMITE RĂSPUNS */}
      <div className="border-t pt-3 mt-4 flex gap-2">
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Skriv ett svar..."
          className="flex-1 border rounded-lg px-3 py-2"
        />
        <button
          onClick={() => {
            onSendMessage(selectedConversation.kundId, selectedConversation.kundNamn, replyText);
            setReplyText('');
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg flex gap-2 items-center hover:bg-blue-700"
        >
          <Send className="w-4 h-4" /> Skicka
        </button>
      </div>
    </div>
  );
}
