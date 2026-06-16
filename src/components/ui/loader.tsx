import React from 'react';
import { Mic } from 'lucide-react';

export const Loader: React.FC<{ message?: string }> = ({ message = 'Carregando...' }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <div className="relative">
        <div className="h-16 w-16 rounded-full bg-[#25D366]/20 animate-ping absolute"></div>
        <div className="h-16 w-16 rounded-full bg-[#25D366] flex items-center justify-center relative">
          <Mic className="h-8 w-8 text-white animate-pulse" />
        </div>
      </div>
      <p className="mt-4 text-muted-foreground">{message}</p>
    </div>
  );
};
