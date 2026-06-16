import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PostCard } from '@/components/Post/PostCard';
import { EmptyState } from './EmptyState';
import { Post } from '@/types';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

export const Feed: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPosts();

    // Subscribe to posts INSERT/UPDATE/DELETE to keep feed in sync
    const postsChannel = supabase
      .channel('posts-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        (payload: any) => {
          fetchNewPost(payload.new.id);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'posts' },
        async (payload: any) => {
          try {
            const postId = payload.new.id;
            const { data, error } = await supabase
              .from('posts')
              .select(`
                *,
                profiles:user_id (
                  id,
                  username,
                  full_name,
                  avatar_url
                )
              `)
              .eq('id', postId)
              .single();

            if (error) throw error;
            const processed = (await processPosts([data]))[0];
            setPosts(prev => prev.map(p => p.id === postId ? processed : p));
          } catch (e) {
            console.error('Error handling post update realtime:', e);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'posts' },
        (payload: any) => {
          try {
            const postId = payload.old.id;
            setPosts(prev => prev.filter(p => p.id !== postId));
          } catch (e) {
            console.error('Error handling post delete realtime:', e);
          }
        }
      )
      .subscribe();

    return () => {
      try {
        postsChannel.unsubscribe();
        supabase.removeChannel(postsChannel);
      } catch (e) {
        console.debug('Error cleaning up posts channel:', e);
      }
    };
  }, [user]);

  const fetchPosts = async () => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles:user_id (
            id,
            username,
            full_name,
            avatar_url
          )
        `)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      const processedPosts = await processPosts(data || []);
      setPosts(processedPosts);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNewPost = async (postId: string) => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles:user_id (
            id,
            username,
            full_name,
            avatar_url
          )
        `)
        .eq('id', postId)
        .single();

      if (error) throw error;
      
      // Check if post already exists to prevent duplicates
      setPosts(prev => {
        const exists = prev.some(p => p.id === postId);
        if (exists) {
          console.log('Post already exists, skipping duplicate:', postId);
          return prev;
        }
        
        // Process the new post (get cover URL)
        let processedPost = data;
        try {
          if (data.cover_key) {
            const { data: coverData } = supabase.storage.from('audio-covers').getPublicUrl(data.cover_key);
            processedPost = { ...data, cover_url: coverData.publicUrl };
          }
        } catch (e) {
          console.error('Error getting cover URL for new post:', e);
        }
        
        // Check if current user liked this post
        if (user && user.id) {
          supabase
            .from('likes')
            .select('id')
            .eq('post_id', postId)
            .eq('user_id', user.id)
            .maybeSingle()
            .then(({ data: likeData }) => {
              setPosts(prev => prev.map(p => 
                p.id === postId ? { ...p, is_liked: !!likeData } : p
              ));
            });
        }
        
        return [processedPost, ...prev];
      });
    } catch (error) {
      console.error('Error fetching new post:', error);
    }
  };

  const processPosts = async (postsData: any[]) => {
    // Map posts and resolve cover public URLs
    const postsWithCovers = await Promise.all(
      (postsData || []).map(async (post) => {
        try {
          if (post.cover_key) {
            const { data: coverData } = supabase.storage.from('audio-covers').getPublicUrl(post.cover_key);
            post.cover_url = coverData.publicUrl;
          }
        } catch (e) {
          console.error('Error getting cover public url for post', post.id, e);
        }
        return post;
      })
    );

    // Check which posts are liked by current user
    if (user) {
      const postsWithLikes = await Promise.all(
        (postsWithCovers || []).map(async (post) => {
          if (!post.id || !user.id) {
            return { ...post, is_liked: false };
          }

          try {
            const { data: like, error: likeError } = await supabase
              .from('likes')
              .select('id')
              .eq('post_id', post.id)
              .eq('user_id', user.id)
              .maybeSingle();

            if (likeError) {
              console.error('Error checking like in Feed:', likeError);
            }

            return { ...post, is_liked: !!like };
          } catch (error) {
            console.error('Unexpected like check error in Feed:', error);
            return { ...post, is_liked: false };
          }
        })
      );
      return postsWithLikes;
    } else {
      return postsWithCovers || [];
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm('Deseja realmente excluir esta publicação?')) return;

    try {
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId);

      if (error) throw error;
      
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error('Error deleting post:', error);
    }
  };

  const handleEditPost = (postId: string) => {
    navigate(`/create?editId=${postId}`);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-[#25D366]" />
      </div>
    );
  }

  if (posts.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onDelete={user?.id === post.user_id ? () => handleDeletePost(post.id) : undefined}
          onEdit={user?.id === post.user_id ? () => handleEditPost(post.id) : undefined}
        />
      ))}
    </div>
  );
};
