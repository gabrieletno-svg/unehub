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

export function LanguageSwitcher() {
  const [language, setLanguage] = React.useState('BR');

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    // Here you would typically implement the logic to change the app's language
    console.log(`Language changed to: ${lang}`);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-1 px-2">
          <Globe className="h-5 w-5" />
          <span className="text-sm font-medium">{language}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onClick={() => handleLanguageChange('BR')}>
          Português (BR)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleLanguageChange('EN')}>
          English
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleLanguageChange('ES')}>
          Español
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
