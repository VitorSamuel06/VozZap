import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Edit2, Calendar, Users } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PostCard } from '@/components/Post/PostCard';
import { Profile, Post } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatCount } from '@/lib/utils';
import { EditProfileDialog } from './EditProfileDialog';

export const ProfilePage: React.FC = () => {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user, profile: currentUserProfile, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [followers, setFollowers] = useState<Profile[]>([]);
  const [following, setFollowing] = useState<Profile[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'followers' | 'following'>('posts');
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);

  const isOwnProfile = !username || username === currentUserProfile?.username;

  useEffect(() => {
    if (isOwnProfile && !currentUserProfile) {
      // Wait for profile to load
      return;
    }
    fetchProfile();
  }, [username, currentUserProfile, isOwnProfile]);

  useEffect(() => {
    if (!profile?.id) return;

    const profileChannel = supabase
      .channel(`profile-${profile.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${profile.id}` },
        (payload) => {
          if (payload.new) {
            setProfile((current) => current ? { ...current, ...payload.new } : payload.new);
          }
        }
      )
      .subscribe();

    const postChannel = supabase
      .channel(`profile-posts-${profile.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts', filter: `user_id=eq.${profile.id}` },
        () => {
          fetchProfile();
        }
      )
      .subscribe();

    const followChannel = supabase
      .channel(`profile-follows-${profile.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'follows' },
        (payload) => {
          const changed = payload.new || payload.old;
          if (!changed) return;
          if (changed.following_id === profile.id || changed.follower_id === profile.id) {
            fetchProfile();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(profileChannel);
      supabase.removeChannel(postChannel);
      supabase.removeChannel(followChannel);
    };
  }, [profile?.id]);

  const fetchProfile = async () => {
    try {
      let targetProfile: Profile | null = null;

      if (isOwnProfile) {
        if (!currentUserProfile?.id) {
          // Still loading
          return;
        }
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', currentUserProfile.id)
          .single();
        targetProfile = data;
      } else {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('username', username)
          .single();
        targetProfile = data;
      }

      if (!targetProfile) {
        navigate('/');
        return;
      }

      setProfile(targetProfile);

      // Fetch user's posts
      const { data: postsData } = await supabase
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
        .eq('user_id', targetProfile.id)
        .order('created_at', { ascending: false });

      const postsList = postsData || [];
      setPosts(postsList);

      if (targetProfile.posts_count !== postsList.length) {
        const correctedCount = postsList.length;
        setProfile({ ...targetProfile, posts_count: correctedCount });

        try {
          await supabase
            .from('profiles')
            .update({ posts_count: correctedCount })
            .eq('id', targetProfile.id);
        } catch (error) {
          console.error('Error correcting posts_count:', error);
        }
      }

      const followersIds: string[] = [];
      const followingIds: string[] = [];

      const { data: followerRows, error: followerRowsError } = await supabase
        .from('follows')
        .select('follower_id')
        .eq('following_id', targetProfile.id);

      if (followerRowsError) throw followerRowsError;
      if (followerRows) {
        followerRows.forEach((row: any) => {
          if (row.follower_id) followersIds.push(row.follower_id);
        });
      }

      const { data: followingRows, error: followingRowsError } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', targetProfile.id);

      if (followingRowsError) throw followingRowsError;
      if (followingRows) {
        followingRows.forEach((row: any) => {
          if (row.following_id) followingIds.push(row.following_id);
        });
      }

      const [followersProfiles, followingProfiles] = await Promise.all([
        followersIds.length > 0
          ? supabase
              .from('profiles')
              .select('id, username, full_name, avatar_url')
              .in('id', followersIds)
          : Promise.resolve({ data: [], error: null }),
        followingIds.length > 0
          ? supabase
              .from('profiles')
              .select('id, username, full_name, avatar_url')
              .in('id', followingIds)
          : Promise.resolve({ data: [], error: null }),
      ] as const);

      if (followersProfiles.error) throw followersProfiles.error;
      if (followingProfiles.error) throw followingProfiles.error;

      setFollowers(followersProfiles.data || []);
      setFollowing(followingProfiles.data || []);

      // Check if following
      if (user && !isOwnProfile) {
        const { data: followData } = await supabase
          .from('follows')
          .select('id')
          .eq('follower_id', user.id)
          .eq('following_id', targetProfile.id)
          .single();
        
        setIsFollowing(!!followData);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFollow = async () => {
    if (!user || !profile) return;

    try {
      if (isFollowing) {
        await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', profile.id);
        
        setIsFollowing(false);
      } else {
        await supabase
          .from('follows')
          .insert([{ follower_id: user.id, following_id: profile.id }]);
        
        setIsFollowing(true);
      }

      fetchProfile();
    } catch (error) {
      console.error('Error toggling follow:', error);
    }
  };

  const onTabChange = (tab: 'posts' | 'followers' | 'following') => {
    setActiveTab(tab);
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm('Deseja realmente excluir esta publicação?')) return;

    try {
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId);

      if (error) throw error;

      setPosts((currentPosts) => currentPosts.filter((p) => p.id !== postId));
      await fetchProfile();
    } catch (error) {
      console.error('Error deleting post from profile:', error);
    }
  };

  const handleEditPost = (postId: string) => {
    navigate(`/create?editId=${postId}`);
  };

  const handleDeleteProfile = async () => {
    if (!user || !profile) return;
    if (!confirm('Tem certeza de que deseja excluir permanentemente seu perfil e todas as suas publicações?')) return;

    setDeleting(true);
    try {
      // Remove user follows first
      const { error: followsError } = await supabase
        .from('follows')
        .delete()
        .or(`follower_id.eq.${user.id},following_id.eq.${user.id}`);
      if (followsError) throw followsError;

      // Remove posts
      const { error: postsError } = await supabase
        .from('posts')
        .delete()
        .eq('user_id', user.id);
      if (postsError) throw postsError;

      // Remove profile record
      const { error: profileError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', user.id);
      if (profileError) throw profileError;

      await signOut();
      navigate('/');
    } catch (error) {
      console.error('Error deleting profile:', error);
      alert('Falha ao excluir o perfil. Tente novamente.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDirectMessage = async () => {
    if (!user || !profile) return;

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
      console.error('Error opening direct message:', error);
    }
  };

  if (loading || !profile || (isOwnProfile && !currentUserProfile)) {
    return <div className="text-center py-8">Carregando...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="p-6">
        <div className="flex flex-col md:flex-row gap-6">
          <Avatar className="h-24 w-24 md:h-32 md:w-32">
            <AvatarImage src={profile.avatar_url} />
            <AvatarFallback className="text-2xl">{profile.username[0].toUpperCase()}</AvatarFallback>
          </Avatar>

          <div className="flex-1 space-y-4">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold">{profile.full_name || profile.username}</h1>
                {isOwnProfile ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => setShowEditDialog(true)}>
                      <Edit2 className="h-4 w-4 mr-1" />
                      Editar
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleDeleteProfile}
                      disabled={deleting}
                    >
                      {deleting ? 'Excluindo...' : 'Excluir conta'}
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={handleFollow}
                    className={isFollowing ? '' : 'bg-[#25D366] hover:bg-[#25D366]/90'}
                    variant={isFollowing ? 'outline' : 'default'}
                  >
                    {isFollowing ? 'Seguindo' : 'Seguir'}
                  </Button>
                )}
              </div>
              <p className="text-muted-foreground">@{profile.username}</p>
            </div>

            {profile.bio && <p className="text-sm">{profile.bio}</p>}

            <div className="flex gap-4 text-sm">
              <button
                type="button"
                onClick={() => onTabChange('posts')}
                className={`rounded-full px-3 py-1 ${activeTab === 'posts' ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100' : 'text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                Publicações ({formatCount(profile.posts_count)})
              </button>
              <button
                type="button"
                onClick={() => onTabChange('followers')}
                className={`rounded-full px-3 py-1 ${activeTab === 'followers' ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100' : 'text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                Seguidores ({formatCount(profile.followers_count)})
              </button>
              <button
                type="button"
                onClick={() => onTabChange('following')}
                className={`rounded-full px-3 py-1 ${activeTab === 'following' ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100' : 'text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                Seguindo ({formatCount(profile.following_count)})
              </button>
            </div>

            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>Entrou em {new Date(profile.created_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </div>
      </Card>

      <div>
        {activeTab === 'posts' && (
          <>
            <h2 className="text-xl font-semibold mb-4">
              Publicações ({formatCount(profile.posts_count)})
            </h2>
            <div className="space-y-4">
              {posts.length === 0 ? (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground">Nenhuma publicação ainda.</p>
                </Card>
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onDelete={isOwnProfile ? () => handleDeletePost(post.id) : undefined}
                    onEdit={isOwnProfile ? () => handleEditPost(post.id) : undefined}
                  />
                ))
              )}
            </div>
          </>
        )}

        {activeTab === 'followers' && (
          <>
            <h2 className="text-xl font-semibold mb-4">Seguidores ({formatCount(profile.followers_count)})</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {followers.length === 0 ? (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground">Este perfil ainda não tem seguidores.</p>
                </Card>
              ) : (
                followers.map((follower) => (
                  <Card key={follower.id} className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarImage src={follower.avatar_url} />
                        <AvatarFallback>{follower.username[0]?.toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{follower.full_name || follower.username}</p>
                        <p className="text-sm text-muted-foreground truncate">@{follower.username}</p>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </>
        )}

        {activeTab === 'following' && (
          <>
            <h2 className="text-xl font-semibold mb-4">Seguindo ({formatCount(profile.following_count)})</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {following.length === 0 ? (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground">Este perfil não está seguindo ninguém.</p>
                </Card>
              ) : (
                following.map((followed) => (
                  <Card key={followed.id} className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarImage src={followed.avatar_url} />
                        <AvatarFallback>{followed.username[0]?.toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{followed.full_name || followed.username}</p>
                        <p className="text-sm text-muted-foreground truncate">@{followed.username}</p>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {isOwnProfile && (
        <EditProfileDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          profile={profile}
          onUpdate={fetchProfile}
        />
      )}
    </div>
  );
};
