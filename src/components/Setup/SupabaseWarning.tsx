import React from 'react';
import { AlertCircle, ExternalLink } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const SupabaseWarning: React.FC = () => {
  const isPlaceholder = 
    import.meta.env.VITE_SUPABASE_URL === 'https://placeholder.supabase.co' ||
    import.meta.env.VITE_SUPABASE_ANON_KEY === 'placeholder-key';

  if (!isPlaceholder) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="max-w-2xl w-full p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-yellow-500/10 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="h-6 w-6 text-yellow-600 dark:text-yellow-500" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold mb-2">Configuração do Supabase necessária</h2>
            <p className="text-muted-foreground mb-4">
              Para utilizar o VozZap, você precisa configurar o Supabase. O projeto está usando
              valores placeholder e não funcionará sem a configuração adequada.
            </p>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <p className="font-semibold">Passos para configurar:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Crie uma conta gratuita no Supabase</li>
              <li>Crie um novo projeto</li>
              <li>Execute os scripts SQL do arquivo SETUP_SUPABASE.md</li>
              <li>Configure os buckets de storage</li>
              <li>Copie a URL e a chave anônima do projeto</li>
              <li>Atualize o arquivo .env com suas credenciais</li>
            </ol>
          </div>

          <div className="bg-muted p-4 rounded-lg">
            <p className="font-semibold mb-2">Arquivo .env:</p>
            <pre className="bg-background p-3 rounded text-xs overflow-x-auto">
{`VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima-aqui`}
            </pre>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={() => window.open('https://supabase.com', '_blank')}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Ir para Supabase
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => window.open('/SETUP_SUPABASE.md', '_blank')}
          >
            Ver instruções completas
          </Button>
        </div>

        <p className="text-xs text-center text-muted-foreground">
          Após configurar, reinicie o servidor de desenvolvimento (npm run dev)
        </p>
      </Card>
    </div>
  );
};
