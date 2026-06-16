import React from 'react';
import { Link } from 'react-router-dom';
import { Mic, Users, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const EmptyState: React.FC = () => {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card className="p-8 text-center">
        <div className="h-20 w-20 rounded-full bg-[#25D366]/10 flex items-center justify-center mx-auto mb-4">
          <Mic className="h-10 w-10 text-[#25D366]" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Bem-vindo ao VozZap!</h2>
        <p className="text-muted-foreground mb-6">
          A rede social de áudios curtos. Compartilhe sua voz com o mundo!
        </p>
        <Link to="/create">
          <Button className="bg-[#25D366] hover:bg-[#25D366]/90">
            <Mic className="h-4 w-4 mr-2" />
            Criar primeira publicação
          </Button>
        </Link>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-[#25D366]/10 flex items-center justify-center flex-shrink-0">
              <Users className="h-5 w-5 text-[#25D366]" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Siga pessoas interessantes</h3>
              <p className="text-sm text-muted-foreground">
                Encontre criadores de conteúdo e amigos na página Explorar
              </p>
              <Link to="/explore">
                <Button variant="link" className="p-0 h-auto mt-2 text-[#25D366]">
                  Explorar agora →
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-[#25D366]/10 flex items-center justify-center flex-shrink-0">
              <TrendingUp className="h-5 w-5 text-[#25D366]" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Descubra tendências</h3>
              <p className="text-sm text-muted-foreground">
                Veja os áudios mais curtidos e comentados da plataforma
              </p>
              <Link to="/explore">
                <Button variant="link" className="p-0 h-auto mt-2 text-[#25D366]">
                  Ver tendências →
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <h3 className="font-semibold mb-4">Como funciona</h3>
        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="h-8 w-8 rounded-full bg-[#25D366] text-white flex items-center justify-center flex-shrink-0 font-bold">
              1
            </div>
            <div>
              <p className="font-medium">Grave ou faça upload de um áudio</p>
              <p className="text-sm text-muted-foreground">Até 5 minutos de duração</p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="h-8 w-8 rounded-full bg-[#25D366] text-white flex items-center justify-center flex-shrink-0 font-bold">
              2
            </div>
            <div>
              <p className="font-medium">Adicione título e descrição</p>
              <p className="text-sm text-muted-foreground">Ajude as pessoas a encontrar seu conteúdo</p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="h-8 w-8 rounded-full bg-[#25D366] text-white flex items-center justify-center flex-shrink-0 font-bold">
              3
            </div>
            <div>
              <p className="font-medium">Publique e interaja</p>
              <p className="text-sm text-muted-foreground">Receba curtidas, comentários e ganhe seguidores</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
