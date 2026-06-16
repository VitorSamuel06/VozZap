import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, MoreVertical, Trash2, Edit } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import AudioPlayer from '@/components/Messages/AudioPlayer';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Post, Comment } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatTimeAgo, formatCount } from '@/lib/utils';

interface PostCardProps {
  post: Post;
  onDelete?: () => void;
  onEdit?: () => void;
}

export const PostCard: React.FC<PostCardProps> = ({ post, onDelete, onEdit }) => {
  const { user } = useAuth();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(post.duration || 0);
  const [isLiked, setIsLiked] = useState(post.is_liked || false);
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  const [commentsCount, setCommentsCount] = useState(post.comments_count || 0);
  const [isFollowingAuthor, setIsFollowingAuthor] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);

  const likeInProgressRef = useRef(false);
  const likesChannelRef = useRef<any>(null);
  const commentsChannelRef = useRef<any>(null);

  const isOwner = user?.id === post.user_id;

  useEffect(() => {
    checkIfLiked();
  }, [post.id, user?.id]);

  useEffect(() => {
    if (!user || isOwner || !post.profiles?.id) return;
    checkIfFollowing();
  }, [post.profiles?.id, user?.id, isOwner]);

  const checkIfLiked = async () => {
    if (!user || !post.id) return setIsLiked(false);
    try {
      const { data } = await supabase
        .from('likes')
        .select('id')
        .eq('post_id', post.id)
        .eq('user_id', user.id)
        .maybeSingle();
      setIsLiked(!!data);
    } catch (e) {
      console.error('checkIfLiked error', e);
    }
  };

  const checkIfFollowing = async () => {
    if (!user || !post.profiles?.id) return;
    try {
      const { data } = await supabase
        .from('follows')
        .select('id')
        .eq('follower_id', user.id)
        .eq('following_id', post.profiles.id)
        .maybeSingle();
      setIsFollowingAuthor(!!data);
    } catch (e) {
      console.error('checkIfFollowing error', e);
    }
  };

  // authoritative likes count
  const refreshLikesCount = async () => {
    if (!post.id) return;
    try {
      const { count, error } = await supabase
        .from('likes')
        .select('*', { count: 'exact', head: true })
        .eq('post_id', post.id);
      if (error) {
        console.warn('refreshLikesCount error', error);
        return;
      }
      setLikesCount(typeof count === 'number' ? count : post.likes_count || 0);
    } catch (e) {
      console.error('refreshLikesCount unexpected error', e);
    }
  };

  // likes realtime
  useEffect(() => {
    if (!post.id) return;

    // cleanup previous
    if (likesChannelRef.current) {
      try {
        likesChannelRef.current.unsubscribe();
        supabase.removeChannel(likesChannelRef.current);
      } catch (e) {
        console.debug('likes channel cleanup error', e);
      }
      likesChannelRef.current = null;
    }

    const ch = supabase
      .channel(`likes:${post.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'likes', filter: `post_id=eq.${post.id}` },
        async (payload: any) => {
          console.debug('likes INSERT payload (PostCard):', payload);
          await refreshLikesCount();
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'likes', filter: `post_id=eq.${post.id}` },
        async (payload: any) => {
          console.debug('likes DELETE payload (PostCard):', payload);
          await refreshLikesCount();
        }
      )
      .subscribe();

    likesChannelRef.current = ch;
    // initial sync
    refreshLikesCount();

    return () => {
      try {
        if (likesChannelRef.current) {
          likesChannelRef.current.unsubscribe();
          supabase.removeChannel(likesChannelRef.current);
          likesChannelRef.current = null;
        }
      } catch (e) {
        console.debug('likes cleanup error', e);
      }
    };
  }, [post.id]);

  // comments realtime
  useEffect(() => {
    if (!post.id) return;

    // cleanup
    if (commentsChannelRef.current) {
      try {
        commentsChannelRef.current.unsubscribe();
        supabase.removeChannel(commentsChannelRef.current);
      } catch (e) {
        console.debug('comments channel cleanup error', e);
      }
      commentsChannelRef.current = null;
    }

    const refreshCommentsCount = async () => {
      try {
        const { count, error } = await supabase
          .from('comments')
          .select('id', { count: 'exact', head: true })
          .eq('post_id', post.id);
        if (error) {
          console.warn('refreshCommentsCount error', error);
          return;
        }
        setCommentsCount(typeof count === 'number' ? count : post.comments_count || 0);
      } catch (e) {
        console.error('refreshCommentsCount unexpected error', e);
      }
    };

    const ch = supabase
      .channel(`comments:${post.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'comments', filter: `post_id=eq.${post.id}` },
        async () => {
          await refreshCommentsCount();
          if (showComments) fetchComments();
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'comments', filter: `post_id=eq.${post.id}` },
        async () => {
          await refreshCommentsCount();
          if (showComments) fetchComments();
        }
      )
      .subscribe();

    commentsChannelRef.current = ch;
    refreshCommentsCount();

    return () => {
      try {
        if (commentsChannelRef.current) {
          commentsChannelRef.current.unsubscribe();
          supabase.removeChannel(commentsChannelRef.current);
          commentsChannelRef.current = null;
        }
      } catch (e) {
        console.debug('comments cleanup error', e);
      }
    };
  }, [post.id, showComments]);

  const fetchComments = async () => {
    if (!post.id) return;
    setCommentsLoading(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .select(`
          *,
          profiles:user_id (
            id,
            username,
            full_name,
            avatar_url
          )
        `)
        .eq('post_id', post.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setComments(data || []);
    } catch (e) {
      console.error('fetchComments error', e);
    } finally {
      setCommentsLoading(false);
    }
  };

  const toggleComments = () => {
    const next = !showComments;
    setShowComments(next);
    if (next) fetchComments();
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !post.id || !commentText.trim()) return;
    try {
      const { error } = await supabase.from('comments').insert([
        { user_id: user.id, post_id: post.id, content: commentText.trim() },
      ]);
      if (error) throw error;
      setCommentText('');
      setCommentsCount((c) => c + 1);
      fetchComments();
    } catch (e) {
      console.error('Error submitting comment:', e);
    }
  };

  const handleToggleFollow = async () => {
    if (!user || !post.profiles?.id) return;
    try {
      if (isFollowingAuthor) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', post.profiles.id);
        if (error) throw error;
        setIsFollowingAuthor(false);
      } else {
        const { error } = await supabase
          .from('follows')
          .insert([{ follower_id: user.id, following_id: post.profiles.id }]);
        if (error) throw error;
        setIsFollowingAuthor(true);
      }
    } catch (e) {
      console.error('Error toggling follow in PostCard:', e);
    }
  };

  const togglePlay = () => {
    // handled by AudioPlayer if needed
    setIsPlaying((p) => !p);
  };

  const handleLike = async () => {
    if (!user) return;
    if (likeInProgressRef.current) return;
    likeInProgressRef.current = true;
    const prev = isLiked;
    try {
      if (isLiked) {
        setIsLiked(false);
        const res = await supabase
          .from('likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', user.id);
        console.debug('unlike result:', res);
        if (res.error) {
          setIsLiked(true);
          console.error('Error unliking:', res.error);
        } else {
          await refreshLikesCount();
        }
      } else {
        setIsLiked(true);
        const res = await supabase.from('likes').insert([{ post_id: post.id, user_id: user.id }]);
        console.debug('like result:', res);
        if ((res as any).error) {
          setIsLiked(false);
          console.error('Error liking:', (res as any).error);
        } else {
          await refreshLikesCount();
        }
      }
    } catch (e) {
      setIsLiked(prev);
      console.error('Error toggling like:', e);
    } finally {
      likeInProgressRef.current = false;
    }
  };

  return (
    <Card className={`overflow-hidden ${isOwner ? 'border-2 border-[#25D366] bg-[#25D366]/5' : ''}`}>
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <Link to={`/profile/${post.profiles?.username}`}>
              <Avatar className="h-10 w-10">
                <AvatarImage src={post.profiles?.avatar_url} />
                <AvatarFallback>{post.profiles?.username?.[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
            </Link>
            <div>
              <Link to={`/profile/${post.profiles?.username}`}>
                <p className="font-semibold text-sm hover:underline">
                  {post.profiles?.full_name || post.profiles?.username}
                </p>
              </Link>
              <p className="text-xs text-muted-foreground">
                @{post.profiles?.username} • {formatTimeAgo(post.created_at)}
              </p>
            </div>
            {isOwner && (
              <div className="ml-3 flex items-center">
                <span className="text-xs px-2 py-1 rounded-full bg-[#25D366] text-white font-medium">Seu</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isOwner && (
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setShowMenu(!showMenu)}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
                {showMenu && (
                  <div className="absolute right-0 mt-1 w-40 bg-background border rounded-lg shadow-lg z-10">
                    {onEdit && (
                      <button
                        onClick={() => {
                          onEdit();
                          setShowMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted"
                      >
                        <Edit className="h-4 w-4" />
                        Editar
                      </button>
                    )}
                    {onDelete && (
                      <button
                        onClick={() => {
                          onDelete();
                          setShowMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-muted"
                      >
                        <Trash2 className="h-4 w-4" />
                        Excluir
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {!isOwner && user && post.profiles?.id && (
              <Button
                size="sm"
                variant={isFollowingAuthor ? 'outline' : 'default'}
                className={isFollowingAuthor ? 'text-muted-foreground' : 'bg-[#25D366] hover:bg-[#25D366]/90'}
                onClick={handleToggleFollow}
              >
                {isFollowingAuthor ? 'Seguindo' : 'Seguir'}
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold">{post.title}</h3>
          {post.description && (
            <p className="text-sm text-muted-foreground">{post.description}</p>
          )}
          {post.category && (
            <span className="inline-block px-2 py-1 text-xs bg-[#25D366]/10 text-[#25D366] rounded-full">
              {post.category}
            </span>
          )}

          <div className="bg-muted/30 rounded-lg p-4 space-y-3">
            <AudioPlayer src={post.audio_url} coverSrc={post.cover_url || null} />
          </div>

          <div className="flex items-center gap-4 pt-2">
            <button onClick={handleLike} className="flex items-center gap-1 group">
              <Heart
                className={`h-5 w-5 transition-colors ${
                  isLiked ? 'fill-red-500 text-red-500' : 'text-muted-foreground group-hover:text-red-500'
                }`}
              />
              <span className="text-sm text-muted-foreground">{formatCount(likesCount)}</span>
            </button>

            <button type="button" onClick={toggleComments} className="flex items-center gap-1 group">
              <MessageCircle className="h-5 w-5 text-muted-foreground group-hover:text-[#25D366]" />
              <span className="text-sm text-muted-foreground">{formatCount(commentsCount)}</span>
            </button>
          </div>

          {showComments && (
            <div className="mt-4 rounded-2xl border border-muted/20 bg-muted/5 p-4">
              <form onSubmit={handleSubmitComment} className="space-y-3">
                <Textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escreva um comentário..."
                  rows={3}
                  className="resize-none"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={toggleComments}>
                    Fechar
                  </Button>
                  <Button type="submit" size="sm" className="bg-[#25D366] hover:bg-[#25D366]/90">
                    Comentar
                  </Button>
                </div>
              </form>

              <div className="mt-4 space-y-3">
                {commentsLoading ? (
                  <p className="text-sm text-muted-foreground">Carregando comentários...</p>
                ) : comments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum comentário ainda.</p>
                ) : (
                  comments.map((comment) => (
                    <div key={comment.id} className="rounded-2xl border border-muted/20 bg-background p-3">
                      <p className="text-sm font-semibold">{comment.profiles?.full_name || comment.profiles?.username}</p>
                      <p className="text-sm text-muted-foreground">{comment.content && comment.content.trim() !== '' ? comment.content : <span className="italic text-muted-foreground">[conteúdo indisponível]</span>}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};
