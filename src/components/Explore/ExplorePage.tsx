import React, { useState, useEffect } from 'react';
import { Search, TrendingUp } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { PostCard } from '@/components/Post/PostCard';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Post, Profile } from '@/types';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCount } from '@/lib/utils';
import { Link, useNavigate } from 'react-router-dom';

const CATEGORIES = ['Todos', 'Humor', 'Música', 'Notícias', 'Educação', 'Entretenimento', 'Pessoal'];

export const ExplorePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [posts, setPosts] = useState<Post[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<Profile[]>([]);
  const [searchedUsers, setSearchedUsers] = useState<Profile[]>([]);
  const [followedUserIds, setFollowedUserIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    fetchPosts();
    fetchSuggestedUsers();
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    if (user) {
      fetchFollowedUserIds();
      fetchUsers();
    }
  }, [user, userSearchQuery]);

  const fetchPosts = async () => {
    try {
      let query = supabase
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
        .eq('visibility', 'public')
        .order('likes_count', { ascending: false })
        .limit(20);

      if (selectedCategory !== 'Todos') {
        query = query.eq('category', selectedCategory);
      }

      if (searchQuery) {
        query = query.or(`title.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Check which posts are liked by current user
      if (user) {
        const postsWithLikes = await Promise.all(
          (data || []).map(async (post) => {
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
                console.error('Error checking like in Explore:', likeError);
              }

              return { ...post, is_liked: !!like };
            } catch (error) {
              console.error('Unexpected like check error in Explore:', error);
              return { ...post, is_liked: false };
            }
          })
        );
        setPosts(postsWithLikes);
      } else {
        setPosts(data || []);
      }
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuggestedUsers = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .neq('id', user.id)
        .order('followers_count', { ascending: false })
        .limit(5);

      if (error) throw error;
      setSuggestedUsers(data || []);
    } catch (error) {
      console.error('Error fetching suggested users:', error);
    }
  };

  const fetchFollowedUserIds = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id);

      if (error) throw error;
      setFollowedUserIds((data || []).map((item) => item.following_id));
    } catch (error) {
      console.error('Error fetching followed users:', error);
    }
  };

  const fetchUsers = async () => {
    if (!user) return;

    setLoadingUsers(true);
    try {
      let query = supabase
        .from('profiles')
        .select('*')
        .neq('id', user.id);

      if (userSearchQuery) {
        query = query.or(`username.ilike.%${userSearchQuery}%,full_name.ilike.%${userSearchQuery}%`);
      } else {
        query = query.order('followers_count', { ascending: false }).limit(20);
      }

      const { data, error } = await query;
      if (error) throw error;
      setSearchedUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoadingUsers(false);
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
      
      setPosts(posts.filter(p => p.id !== postId));
    } catch (error) {
      console.error('Error deleting post:', error);
    }
  };

  const handleEditPost = (postId: string) => {
    navigate(`/create?editId=${postId}`);
  };

  const handleFollow = async (userId: string) => {
    if (!user) return;

    try {
      const isFollowing = followedUserIds.includes(userId);
      if (isFollowing) {
        await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', userId);
      } else {
        await supabase
          .from('follows')
          .insert([{ follower_id: user.id, following_id: userId }]);
      }

      await fetchFollowedUserIds();
      fetchSuggestedUsers();
      fetchUsers();
    } catch (error) {
      console.error('Error toggling follow user:', error);
    }
  };

  const openConversationWithUser = async (profile: Profile) => {
    if (!user) return;

    try {
      const { data: existingConversation, error: existingError } = await supabase
        .from('conversations')
        .select('*')
        .or(
          `and(user1_id.eq.${user.id},user2_id.eq.${profile.id}),and(user1_id.eq.${profile.id},user2_id.eq.${user.id})`
        )
        .maybeSingle();

      if (existingError) throw existingError;

      let conversation = existingConversation;
      if (!conversation) {
        const { data: newConversation, error: insertError } = await supabase
          .from('conversations')
          .insert([
            {
              user1_id: user.id,
              user2_id: profile.id,
            },
          ])
          .single();

        if (insertError) throw insertError;
        conversation = newConversation;
      }

      if (conversation?.id) {
        navigate(`/messages/${conversation.id}`);
      }
    } catch (error) {
      console.error('Error opening conversation:', error);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar áudios..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar usuários..."
              value={userSearchQuery}
              onChange={(e) => setUserSearchQuery(e.target.value)}
              className="pl-10 mt-3"
            />
          </div>

          {userSearchQuery && (
            <Card className="mt-4 p-4">
              <h2 className="font-semibold mb-3">Usuários</h2>
              {loadingUsers ? (
                <div className="text-center text-sm text-muted-foreground">Carregando usuários...</div>
              ) : searchedUsers.length === 0 ? (
                <div className="text-center text-sm text-muted-foreground">Nenhum usuário encontrado.</div>
              ) : (
                <div className="space-y-3">
                  {searchedUsers.map((searchedUser) => {
                    const isFollowing = followedUserIds.includes(searchedUser.id);
                    return (
                      <div key={searchedUser.id} className="flex items-center gap-3">
                        <Link to={`/profile/${searchedUser.username}`}>
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={searchedUser.avatar_url} />
                            <AvatarFallback>{searchedUser.username[0].toUpperCase()}</AvatarFallback>
                          </Avatar>
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link to={`/profile/${searchedUser.username}`}>
                            <p className="font-medium text-sm truncate hover:underline">
                              {searchedUser.full_name || searchedUser.username}
                            </p>
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {formatCount(searchedUser.followers_count)} seguidores
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant={isFollowing ? 'outline' : 'default'}
                            onClick={() => handleFollow(searchedUser.id)}
                          >
                            {isFollowing ? 'Seguindo' : 'Seguir'}
                          </Button>
                          <Button
                            size="sm"
                            variant="default"
                            className="bg-[#25D366] hover:bg-[#25D366]/90"
                            onClick={() => openConversationWithUser(searchedUser)}
                          >
                            Mensagem
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Categories */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === category
                    ? 'bg-[#25D366] text-white'
                    : 'bg-muted hover:bg-muted/80'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {/* Posts */}
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8">Carregando...</div>
            ) : posts.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">Nenhum áudio encontrado.</p>
              </Card>
            ) : (
              posts.map((post) => (
                <PostCard 
                  key={post.id} 
                  post={post}
                  onDelete={user?.id === post.user_id ? () => handleDeletePost(post.id) : undefined}
                  onEdit={user?.id === post.user_id ? () => handleEditPost(post.id) : undefined}
                />
              ))
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Trending */}
          <Card className="p-4">
            <h2 className="font-semibold flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-[#25D366]" />
              Em Alta
            </h2>
            <div className="space-y-3 text-sm">
              {CATEGORIES.slice(1, 5).map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className="w-full text-left hover:bg-muted p-2 rounded-lg transition-colors"
                >
                  <p className="font-medium">#{category}</p>
                  <p className="text-xs text-muted-foreground">Popular agora</p>
                </button>
              ))}
            </div>
          </Card>

          {/* Suggested Users */}
          {user && suggestedUsers.length > 0 && (
            <Card className="p-4">
              <h2 className="font-semibold mb-4">Sugestões para você</h2>
              <div className="space-y-4">
                {suggestedUsers.map((suggestedUser) => {
                  const isFollowing = followedUserIds.includes(suggestedUser.id);
                  return (
                    <div key={suggestedUser.id} className="flex items-center gap-3">
                      <Link to={`/profile/${suggestedUser.username}`}>
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={suggestedUser.avatar_url} />
                          <AvatarFallback>{suggestedUser.username[0].toUpperCase()}</AvatarFallback>
                        </Avatar>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link to={`/profile/${suggestedUser.username}`}>
                          <p className="font-medium text-sm truncate hover:underline">
                            {suggestedUser.full_name || suggestedUser.username}
                          </p>
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {formatCount(suggestedUser.followers_count)} seguidores
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={isFollowing ? 'outline' : 'default'}
                          onClick={() => handleFollow(suggestedUser.id)}
                        >
                          {isFollowing ? 'Seguindo' : 'Seguir'}
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          className="bg-[#25D366] hover:bg-[#25D366]/90"
                          onClick={() => openConversationWithUser(suggestedUser)}
                        >
                          Mensagem
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
