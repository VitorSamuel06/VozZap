import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MessageCircle, Send, ArrowLeft, Mic2, Edit3, Trash2, Check, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Conversation, Message, Profile } from '@/types';
import AudioPlayer from './AudioPlayer';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatTimeAgo } from '@/lib/utils';

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState<boolean>(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [showConversations, setShowConversations] = useState<boolean>(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (user) {
      fetchConversations();
    }
  }, [user]);

  // Auto-select first conversation when none specified
  useEffect(() => {
    if (!conversationId && conversations.length > 0 && !selectedConversation) {
      const first = conversations[0];
      setSelectedConversation(first);
      navigate(`/messages/${first.id}`);
    }
  }, [conversations, conversationId, selectedConversation, navigate]);

  useEffect(() => {
    if (!conversationId || !user) return;

    const conversation = conversations.find((conv) => conv.id === conversationId);
    if (conversation) {
      setSelectedConversation(conversation);
      return;
    }

    fetchConversationById(conversationId);
  }, [conversationId, conversations, user]);

  useEffect(() => {
    if (selectedConversation) {
      fetchMessages(selectedConversation.id);
      
      // Subscribe to new messages
      const channel = supabase
        .channel(`messages:${selectedConversation.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${selectedConversation.id}`,
          },
          (payload: any) => {
            // Just add the new message without refetching all
            addNewMessage(payload.new);
          }
        )
        .subscribe();

      return () => {
        try {
          channel.unsubscribe();
          supabase.removeChannel(channel);
        } catch (e) {
          console.debug('Error cleaning up messages channel:', e);
        }
      };
    }
  }, [selectedConversation]);

  // handle responsive behavior
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    // on mobile, when a conversation is selected hide the list
    if (isMobile && selectedConversation) {
      setShowConversations(false);
    }
    // when no conversation selected, show list on mobile
    if (isMobile && !selectedConversation) {
      setShowConversations(true);
    }
  }, [isMobile, selectedConversation]);

  const formatConversation = (conversation: Conversation) => {
    if (!user) return conversation;

    const otherProfile = conversation.user1_id === user.id
      ? conversation.profiles_user2
      : conversation.profiles_user1;

    return {
      ...conversation,
      profiles: otherProfile,
    };
  };

  const fetchConversations = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
          *,
          profiles_user1:user1_id (*),
          profiles_user2:user2_id (*)
        `)
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .order('last_message_at', { ascending: false });

      if (error) throw error;
      const formatted = (data || []).map(formatConversation);
      setConversations(formatted);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchConversationById = async (conversationId: string) => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
          *,
          profiles_user1:user1_id (*),
          profiles_user2:user2_id (*)
        `)
        .eq('id', conversationId)
        .single();

      if (error) throw error;
      const formatted = formatConversation(data);
      setSelectedConversation(formatted);
      setConversations((prev) => (prev.some((conv) => conv.id === formatted.id) ? prev : [formatted, ...prev]));
    } catch (error) {
      console.error('Error fetching conversation by id:', error);
    }
  };

  const extractChatAudioKey = (audioUrl: string) => {
    try {
      const parsed = new URL(audioUrl);
      const match = parsed.pathname.match(/\/storage\/v1\/object\/(?:public|private)\/chat-audios\/(.+)/);
      if (match) {
        return decodeURIComponent(match[1]);
      }
    } catch {
      // Ignore invalid URL parse errors
    }

    const fallbackMatch = audioUrl.match(/chat-audios\/(.+)$/);
    return fallbackMatch ? decodeURIComponent(fallbackMatch[1]) : null;
  };

  const fetchMessages = async (conversationId: string) => {
    try {
      const { data, error } = await supabase
        .from('messages')
        .select(`
          *,
          profiles:sender_id (*)
        `)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      if (data) {
        const signedMessages = await Promise.all(
          data.map(async (message: Message) => {
            console.debug('fetchMessages: message', message.id, 'type', message.message_type, 'audio_url', message.audio_url?.slice(0, 200));
            if (message.message_type === 'audio' && message.audio_url) {
              const isAlreadySigned = message.audio_url.includes('?token=') || message.audio_url.includes('?se=');
              if (isAlreadySigned) {
                return message;
              }

              const key = extractChatAudioKey(message.audio_url) || message.audio_url;
              let resolvedUrl = message.audio_url;

              try {
                const { data: signedUrlData, error: signedUrlError } = await supabase.storage
                  .from('chat-audios')
                  .createSignedUrl(key, 60 * 60);

                if (signedUrlError || !signedUrlData) {
                  console.warn('Failed to create signed URL, trying public URL fallback', {
                    signedUrlError,
                    messageId: message.id,
                    key,
                  });
                  const { data: publicData } = supabase.storage.from('chat-audios').getPublicUrl(key);
                  if (publicData?.publicUrl) {
                    resolvedUrl = publicData.publicUrl;
                  } else {
                    resolvedUrl = message.audio_url;
                  }
                } else {
                  const signed = (signedUrlData && (signedUrlData.signedURL || signedUrlData.signedUrl)) || null;
                  resolvedUrl = signed || message.audio_url;
                }
              } catch (e) {
                console.error('Unexpected error creating signed url for message', message.id, e);
                const { data: publicData } = supabase.storage.from('chat-audios').getPublicUrl(key);
                resolvedUrl = publicData?.publicUrl || message.audio_url;
              }

              console.debug('fetchMessages: resolved audio_url for', message.id, resolvedUrl?.slice(0, 200));
              return { ...message, audio_url: resolvedUrl };
            }
            return message;
          })
        );
        setMessages(signedMessages);
      } else {
        setMessages([]);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const addNewMessage = async (newMsg: Message) => {
    try {
      let processedMessage = newMsg;

      // Handle audio URL signing
      if (newMsg.message_type === 'audio' && newMsg.audio_url) {
        const isAlreadySigned = newMsg.audio_url.includes('?token=') || newMsg.audio_url.includes('?se=');
        
        if (!isAlreadySigned) {
          const key = extractChatAudioKey(newMsg.audio_url) || newMsg.audio_url;
          let resolvedUrl = newMsg.audio_url;

          try {
            const { data: signedUrlData, error: signedUrlError } = await supabase.storage
              .from('chat-audios')
              .createSignedUrl(key, 60 * 60);

            if (signedUrlError || !signedUrlData) {
              const { data: publicData } = supabase.storage.from('chat-audios').getPublicUrl(key);
              resolvedUrl = publicData?.publicUrl || newMsg.audio_url;
            } else {
              const signed = (signedUrlData && (signedUrlData.signedURL || signedUrlData.signedUrl)) || null;
              resolvedUrl = signed || newMsg.audio_url;
            }
          } catch (e) {
            console.error('Error creating signed url for new message', newMsg.id, e);
            const { data: publicData } = supabase.storage.from('chat-audios').getPublicUrl(newMsg.audio_url);
            resolvedUrl = publicData?.publicUrl || newMsg.audio_url;
          }

          processedMessage = { ...newMsg, audio_url: resolvedUrl };
        }
      }

      // Get the sender profile
      const { data: sender } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', newMsg.sender_id)
        .single();

      const messageWithProfile = {
        ...processedMessage,
        profiles: sender,
      };

      setMessages((prev) => {
        if (prev.some((m) => m.id === messageWithProfile.id)) return prev;
        return [...prev, messageWithProfile];
      });
    } catch (error) {
      console.error('Error adding new message:', error);
    }
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditingText('');
  };

  const handleStartEdit = (message: Message) => {
    setEditingMessageId(message.id);
    setEditingText(message.content || '');
  };

  const handleSaveEdit = async (message: Message) => {
    if (!selectedConversation || !editingMessageId || message.message_type !== 'text') return;
    if (editingText.trim() === '') {
      setErrorMessage('O texto da mensagem não pode ficar vazio.');
      return;
    }

    setSavingEdit(true);
    try {
      const { error } = await supabase
        .from('messages')
        .update({ content: editingText.trim() })
        .eq('id', message.id);
      if (error) throw error;
      await fetchMessages(selectedConversation.id);
      cancelEdit();
    } catch (error) {
      console.error('Error saving message edit:', error);
      setErrorMessage('Falha ao editar a mensagem.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMessage = async (message: Message) => {
    if (!selectedConversation) return;
    if (!confirm('Tem certeza que deseja excluir esta mensagem?')) return;

    setDeletingMessageId(message.id);
    try {
      if (message.message_type === 'audio' && message.audio_url) {
        const key = extractChatAudioKey(message.audio_url) || message.audio_url;
        try {
          await supabase.storage.from('chat-audios').remove([key]);
        } catch (storageError) {
          console.warn('Failed to remove audio file from storage:', storageError);
        }
      }

      const { error } = await supabase.from('messages').delete().eq('id', message.id);
      if (error) throw error;
      await fetchMessages(selectedConversation.id);
    } catch (error) {
      console.error('Error deleting message:', error);
      setErrorMessage('Falha ao excluir a mensagem.');
    } finally {
      setDeletingMessageId(null);
    }
  };

  const sendMessage = async () => {
    if (!user || !selectedConversation) return;

    if (!newMessage.trim() && !audioFile) return;
    setErrorMessage('');

    try {
      let messageData: any = {
        conversation_id: selectedConversation.id,
        sender_id: user.id,
        message_type: audioFile ? 'audio' : 'text',
      };

      if (audioFile) {
        const fileExt = audioFile.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('chat-audios')
          .upload(fileName, audioFile, { upsert: true });

        if (uploadError) throw uploadError;

        messageData.audio_url = fileName;
        messageData.content = '';
      } else {
        messageData.content = newMessage;
      }

      // Insert and return the new message
      const { data: insertedData, error: insertError } = await supabase
        .from('messages')
        .insert([messageData])
        .select()
        .single();

      if (insertError) throw insertError;

      // Update conversation's last_message_at in DB (fire-and-forget)
      supabase
        .from('conversations')
        .update({ last_message_at: new Date().toISOString() })
        .eq('id', selectedConversation.id)
        .then(() => {})
        .catch((e) => console.warn('Failed to update conversation timestamp:', e));

      // Resolve a quick public URL for audio to avoid waiting on signed URLs
      let resolvedAudioUrl = insertedData.audio_url;
      if (insertedData.message_type === 'audio' && insertedData.audio_url) {
        try {
          const key = extractChatAudioKey(insertedData.audio_url) || insertedData.audio_url;
          const { data: publicData } = supabase.storage.from('chat-audios').getPublicUrl(key);
          resolvedAudioUrl = publicData?.publicUrl || insertedData.audio_url;
        } catch (e) {
          console.warn('Failed to resolve public url for audio, will rely on realtime signer later', e);
        }
      }

      // Fetch sender profile (quick) and append message locally to avoid full refetch
      const { data: senderProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', insertedData.sender_id)
        .maybeSingle();

      const messageToAppend = { ...insertedData, audio_url: resolvedAudioUrl, profiles: senderProfile };

      setMessages((prev) => {
        if (prev.some((m) => m.id === messageToAppend.id)) return prev;
        return [...prev, messageToAppend];
      });

      // Update local conversation ordering/state without refetching all
      setConversations((prev) => {
        const updated = prev.map((c) => (c.id === selectedConversation.id ? { ...c, last_message_at: insertedData.created_at } : c));
        const found = updated.find((c) => c.id === selectedConversation.id);
        if (!found) return [ { ...selectedConversation, last_message_at: insertedData.created_at, profiles: selectedConversation.profiles }, ...prev];
        // Move current conversation to top
        return [updated.find((c) => c.id === selectedConversation.id)!, ...updated.filter((c) => c.id !== selectedConversation.id)];
      });

      // Update selectedConversation timestamp
      setSelectedConversation((prev) => prev ? { ...prev, last_message_at: insertedData.created_at } : prev);

      setNewMessage('');
      setAudioFile(null);
    } catch (error) {
      setErrorMessage(error?.message || 'Erro ao enviar mensagem');
      setErrorMessage(error?.message || 'Erro ao enviar mensagem');
      console.error('Error sending message:', error);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Carregando...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto">
      <Card className="h-[calc(100vh-12rem)] flex overflow-hidden">
        {/* Conversations List */}
        <div className={`w-full md:w-80 border-r flex flex-col ${isMobile && !showConversations ? 'hidden' : ''}`}>
          <div className="p-4 border-b">
            <h2 className="font-semibold flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-[#25D366]" />
              Mensagens
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                Nenhuma conversa ainda
              </div>
            ) : (
              conversations.map((conv) => {
                const otherUser = conv.profiles as Profile;
                return (
                    <button
                    key={conv.id}
                    onClick={() => {
                      setSelectedConversation(conv);
                      navigate(`/messages/${conv.id}`);
                      if (isMobile) setShowConversations(false);
                    }}
                    className={`w-full flex items-center gap-3 p-4 hover:bg-muted transition-colors ${
                      selectedConversation?.id === conv.id ? 'bg-muted' : ''
                    }`}
                  >
                    <Avatar>
                      <AvatarImage src={otherUser?.avatar_url} />
                      <AvatarFallback>{otherUser?.username?.[0]?.toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 text-left min-w-0">
                      <p className="font-medium text-sm truncate">
                        {otherUser?.full_name || otherUser?.username}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {formatTimeAgo(conv.last_message_at)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Messages */}
        <div className={`${isMobile && showConversations ? 'hidden' : 'flex-1 flex flex-col'}`}>
          {selectedConversation ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b flex items-center gap-3">
                {isMobile && (
                  <Button variant="ghost" size="icon" className="md:hidden mr-2" onClick={() => setShowConversations(true)}>
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                <Avatar>
                  <AvatarImage src={(selectedConversation.profiles as Profile)?.avatar_url} />
                  <AvatarFallback>
                    {(selectedConversation.profiles as Profile)?.username?.[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">
                    {(selectedConversation.profiles as Profile)?.full_name || 
                     (selectedConversation.profiles as Profile)?.username}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    @{(selectedConversation.profiles as Profile)?.username}
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message) => {
                  const isOwn = message.sender_id === user?.id;
                  return (
                    <div
                      key={message.id}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`w-full ${message.message_type === 'audio' ? 'max-w-[24rem]' : 'max-w-[80%] md:max-w-[56%]'} rounded-2xl px-3 py-3 ${
                          isOwn
                            ? 'bg-[#25D366] text-white'
                            : 'bg-slate-900 text-slate-100'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            {message.message_type === 'audio' && message.audio_url ? (
                              <AudioPlayer src={message.audio_url} className="w-full" />
                            ) : editingMessageId === message.id ? (
                              <textarea
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                rows={3}
                                className="w-full resize-none rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm text-white outline-none ring-0 transition focus:border-white/40"
                              />
                            ) : (
                              <p className="text-sm break-words whitespace-pre-line">{message.content}</p>
                            )}
                          </div>

                          {isOwn && (
                            <div className="shrink-0 flex gap-1 text-white/80">
                              {message.message_type === 'text' && editingMessageId !== message.id && (
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(message)}
                                  className="rounded-full p-1 hover:bg-white/10"
                                  title="Editar mensagem"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                              )}
                              {message.message_type === 'text' && editingMessageId === message.id && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(message)}
                                    disabled={savingEdit}
                                    className="rounded-full p-1 hover:bg-white/10"
                                    title="Salvar edição"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className="rounded-full p-1 hover:bg-white/10"
                                    title="Cancelar edição"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(message)}
                                disabled={deletingMessageId === message.id}
                                className="rounded-full p-1 hover:bg-white/10"
                                title="Excluir mensagem"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>

                        <p className={`text-xs mt-2 ${isOwn ? 'text-white/70' : 'text-slate-400'}`}>
                          {formatTimeAgo(message.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Input */}
              <div className="p-4 border-t">
                <div className="flex gap-2">
                  <Input
                    placeholder="Digite uma mensagem..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setAudioFile(file);
                    }}
                  />
                  <Button
                    type="button"
                    variant={audioFile ? 'secondary' : 'outline'}
                    className="min-w-[3rem]"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Mic2 className="h-4 w-4" />
                  </Button>
                  <Button
                    onClick={sendMessage}
                    className="bg-[#25D366] hover:bg-[#25D366]/90"
                    disabled={!newMessage.trim() && !audioFile}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                {errorMessage && (
                  <p className="mt-2 text-sm text-red-600">{errorMessage}</p>
                )}
                {audioFile && (
                  <div className="mt-2 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                    <span>{audioFile.name}</span>
                    <button
                      type="button"
                      className="text-red-500 hover:underline"
                      onClick={() => setAudioFile(null)}
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <MessageCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Selecione uma conversa para começar</p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
