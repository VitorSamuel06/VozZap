import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthPage } from '@/components/Auth/AuthPage';
import { Layout } from '@/components/Layout/Layout';
import { Feed } from '@/components/Feed/Feed';
import { ExplorePage } from '@/components/Explore/ExplorePage';
import { CreatePost } from '@/components/Post/CreatePost';
import { ProfilePage } from '@/components/Profile/ProfilePage';
import { MessagesPage } from '@/components/Messages/MessagesPage';
import { SupabaseWarning } from '@/components/Setup/SupabaseWarning';

const AppRoutes = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 rounded-full border-4 border-[#25D366] border-t-transparent animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Feed />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/create" element={<CreatePost />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/messages/:conversationId" element={<MessagesPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/:username" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
};

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SupabaseWarning />
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
