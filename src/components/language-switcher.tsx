
'use client';

import * as React from 'react';
import { Globe } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/language-context';

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7 md:h-8 md:w-8">
          <Globe className="h-4 w-4 md:h-5 md:w-5" />
           <span className="sr-only">{language}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setLanguage('BR')}>
          Português (BR)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setLanguage('EN')}>
          English
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setLanguage('ES')}>
          Español
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
