import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Upload, Mic, Play } from 'lucide-react';
import AudioPlayer from '@/components/Messages/AudioPlayer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

const CATEGORIES = ['Humor', 'Música', 'Notícias', 'Educação', 'Entretenimento', 'Pessoal', 'Outros'];

export const CreatePost: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const editId = searchParams.get('editId');
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [previewCoverUrl, setPreviewCoverUrl] = useState<string | null>(null);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loadingPost, setLoadingPost] = useState(!!editId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submitInProgressRef = useRef(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = parseInt(import.meta.env.VITE_MAX_AUDIO_SIZE || '10485760');
    if (file.size > maxSize) {
      setError('Arquivo muito grande. Máximo 10MB.');
      return;
    }

    const supportedFormats = (import.meta.env.VITE_SUPPORTED_AUDIO_FORMATS || '').split(',');
    if (!supportedFormats.includes(file.type)) {
      setError('Formato não suportado. Use MP3, WAV, WebM ou OGG.');
      return;
    }

    setAudioFile(file);
    setError('');
    // create preview URL for audio
    if (previewAudioUrl) {
      URL.revokeObjectURL(previewAudioUrl);
    }
    try {
      const u = URL.createObjectURL(file);
      setPreviewAudioUrl(u);
    } catch {}
  };

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (file.size > maxSize) {
      setError('Capa muito grande. Máximo 2MB.');
      return;
    }
    setCoverFile(file);
    setError('');
    if (previewCoverUrl) {
      URL.revokeObjectURL(previewCoverUrl);
    }
    try {
      const u = URL.createObjectURL(file);
      setPreviewCoverUrl(u);
    } catch {}
  };

  // Load existing post for editing
  useEffect(() => {
    if (!editId || !user) {
      setLoadingPost(false);
      return;
    }

    const loadPost = async () => {
      try {
        const { data: post, error } = await supabase
          .from('posts')
          .select('*')
          .eq('id', editId)
          .eq('user_id', user.id)
          .single();

        if (error || !post) {
          setError('Post não encontrado ou sem permissão para editar.');
          setLoadingPost(false);
          return;
        }

        setTitle(post.title || '');
        setDescription(post.description || '');
        setCategory(post.category || '');
        setVisibility(post.visibility || 'public');
        
        if (post.audio_url) {
          setPreviewAudioUrl(post.audio_url);
        }
        
        if (post.cover_url) {
          setPreviewCoverUrl(post.cover_url);
        }
      } catch (err) {
        console.error('Error loading post:', err);
        setError('Erro ao carregar o post.');
      } finally {
        setLoadingPost(false);
      }
    };

    loadPost();
  }, [editId, user]);

  // cleanup object URLs on unmount
  React.useEffect(() => {
    return () => {
      if (previewCoverUrl) URL.revokeObjectURL(previewCoverUrl);
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
    };
  }, [previewCoverUrl, previewAudioUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Prevent double submit
    if (submitInProgressRef.current || loading) {
      console.warn('Submit already in progress');
      return;
    }

    // For new posts, audio file is required
    if (!editId && !audioFile) return;

    submitInProgressRef.current = true;
    setLoading(true);
    setError('');

    try {
      let coverKey: string | undefined;
      let publicUrl: string | undefined;
      let duration: number | undefined;

      // Function to get audio duration
      const getAudioDuration = (file: File): Promise<number> => {
        return new Promise((resolve) => {
          const audio = new Audio();
          audio.onloadedmetadata = () => resolve(audio.duration);
          audio.onerror = () => resolve(0);
          audio.src = URL.createObjectURL(file);
        });
      };

      // Upload audio and cover in parallel, and get duration simultaneously
      const uploadPromises: Promise<any>[] = [];

      // Start audio upload and duration calculation in parallel
      let audioDurationPromise: Promise<number> | null = null;
      let audioUploadPromise: Promise<any> | null = null;

      if (audioFile) {
        const fileExt = audioFile.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;
        
        // Start duration calculation immediately
        audioDurationPromise = getAudioDuration(audioFile);
        
        // Start upload
        audioUploadPromise = supabase.storage
          .from('audio-posts')
          .upload(fileName, audioFile)
          .then((result) => {
            if (result.error) throw result.error;
            // Build public URL directly without extra API call
            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            publicUrl = `${supabaseUrl}/storage/v1/object/public/audio-posts/${fileName}`;
            return result;
          });

        uploadPromises.push(audioUploadPromise);
      }

      // Start cover upload if provided
      if (coverFile) {
        const coverExt = coverFile.name.split('.').pop();
        const coverName = `${user.id}/${Date.now()}.${coverExt}`;
        
        uploadPromises.push(
          supabase.storage
            .from('audio-covers')
            .upload(coverName, coverFile)
            .then((result) => {
              if (result.error) throw result.error;
              coverKey = coverName;
              return result;
            })
        );
      }

      // Wait for all uploads to complete
      if (uploadPromises.length > 0) {
        await Promise.all(uploadPromises);
      }

      // Get audio duration if we started it
      if (audioDurationPromise) {
        duration = await audioDurationPromise;
      }

      // Update or insert post
      if (editId) {
        // Update existing post
        const updateData: any = {
          title,
          description,
          category,
          visibility,
        };

        if (publicUrl) updateData.audio_url = publicUrl;
        if (duration !== undefined) updateData.duration = Math.floor(duration);
        if (coverKey) updateData.cover_key = coverKey;

        const { error: updateError } = await supabase
          .from('posts')
          .update(updateData)
          .eq('id', editId)
          .eq('user_id', user.id);

        if (updateError) throw updateError;
      } else {
        // Create new post
        if (!publicUrl) throw new Error('Áudio não foi enviado');

        const { error: postError } = await supabase
          .from('posts')
          .insert([
            {
              user_id: user.id,
              title,
              description,
              category,
              audio_url: publicUrl,
              cover_key: coverKey,
              duration: Math.floor(duration || 0),
              visibility,
            },
          ]);

        if (postError) throw postError;
      }

      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar publicação');
      console.error('Submit error:', err);
    } finally {
      submitInProgressRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-[#25D366]" />
            {editId ? 'Editar Publicação' : 'Nova Publicação'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingPost ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="h-12 w-12 rounded-full border-4 border-[#25D366] border-t-transparent animate-spin mx-auto mb-4"></div>
                <p className="text-muted-foreground">Carregando...</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 items-start">
              <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Título *</label>
                <Input
                  placeholder="Digite o título do seu áudio"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={200}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Descrição</label>
                <Textarea
                  placeholder="Adicione uma descrição (opcional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="">Selecione uma categoria</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Visibilidade</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as any)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="public">Público</option>
                  <option value="followers">Apenas seguidores</option>
                  <option value="private">Privado</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Arquivo de Áudio {!editId && '*'}</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {audioFile ? audioFile.name : (editId ? 'Atualizar áudio (opcional)' : 'Selecionar arquivo de áudio')}
                </Button>
                <p className="text-xs text-muted-foreground mt-1">
                  Formatos aceitos: MP3, WAV, WebM, OGG (máx. 10MB, 5min)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Capa (opcional)</label>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverChange}
                  className="hidden"
                  id="cover-input"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => coverInputRef.current?.click()}
                >
                  {coverFile ? coverFile.name : 'Selecionar imagem de capa'}
                </Button>
                <p className="text-xs text-muted-foreground mt-1">Tamanho máximo: 2MB. Formatos: JPG, PNG.</p>
              </div>

              {error && (
                <div className="text-sm text-red-500 bg-red-50 dark:bg-red-900/10 p-3 rounded-md">
                  {error}
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate('/')}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-[#25D366] hover:bg-[#25D366]/90"
                disabled={loading || !title || (!editId && !audioFile)}
              >
                {loading ? (editId ? 'Atualizando...' : 'Publicando...') : (editId ? 'Atualizar' : 'Publicar')}
              </Button>
            </div>
            </form>

            <div className="md:col-span-1">
              <h4 className="text-sm font-medium mb-2">Pré-visualização</h4>
              <div className="rounded-lg border border-muted/20 bg-muted/5 dark:border-slate-700 dark:bg-slate-950/50 p-4">
                <div className="grid grid-cols-1 gap-4 items-start">
                  <div className="w-full">
                    {previewCoverUrl ? (
                      <img src={previewCoverUrl} className="h-40 w-full rounded-md object-cover" alt="preview cover" />
                    ) : (
                      <div className="h-40 w-full rounded-md bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-sm text-muted-foreground dark:text-slate-400">Sem capa</div>
                    )}
                  </div>

                  <div className="w-full">
                    <p className="font-semibold text-lg mb-1 break-words whitespace-normal">{title || 'Título do seu post'}</p>
                    <p className="text-sm text-muted-foreground mb-3 break-words whitespace-normal">{description || 'Descrição do seu post aparecerá aqui.'}</p>
                    {previewAudioUrl ? (
                      <AudioPlayer src={previewAudioUrl} coverSrc={null} />
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-[#25D366]/20 flex items-center justify-center">
                          <Play className="h-5 w-5 text-[#25D366]" />
                        </div>
                        <span className="text-sm text-muted-foreground">Nenhum áudio selecionado</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
