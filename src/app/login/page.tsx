
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { LanguageSwitcher } from '@/components/language-switcher';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const { login, signup } = useAuth();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Hardcoded test user for demonstration
    if (!isSigningUp && email === 'test@test.com' && password === 'password') {
      try {
        // Try to sign up the test user if they don't exist.
        // This will fail silently if the user already exists.
        try {
          await signup(email, password);
        } catch (signupError) {
          // Ignore if user already exists, but log other signup errors
           if ((signupError as any)?.code !== 'auth/email-already-in-use') {
             console.error("Test user signup check failed:", signupError);
           }
        }
        
        // Log the test user in
        await login(email, password);
        toast({
          title: 'Login de demonstração bem-sucedido!',
          description: 'Bem-vindo(a) de volta.',
        });
        setIsSubmitting(false);
        return;
      } catch (error: any) {
         console.error(error);
          toast({
            variant: 'destructive',
            title: 'Erro no Login de Demonstração',
            description: 'Não foi possível fazer login com o usuário de teste.',
          });
         setIsSubmitting(false);
         return;
      }
    }


    try {
      if (isSigningUp) {
        await signup(email, password);
        toast({
          title: 'Sucesso!',
          description: 'Sua conta foi criada. Você foi logado automaticamente.',
        });
      } else {
        await login(email, password);
         toast({
          title: 'Login bem-sucedido!',
          description: 'Bem-vindo de volta.',
        });
      }
    } catch (error: any) {
      console.error(error);
      toast({
        variant: 'destructive',
        title: 'Erro de Autenticação',
        description: error.message || 'Ocorreu um erro. Verifique suas credenciais e tente novamente.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen items-center justify-center bg-background p-4">
        <div className="absolute top-4 right-4 flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeSwitcher />
        </div>
        <Card className="w-full max-w-sm">
            <CardHeader className="text-center">
            <CardTitle className="text-2xl">Une Hub</CardTitle>
            <CardDescription>
                {isSigningUp ? 'Crie uma conta para começar a colaborar' : 'Faça login para acessar sua conta'}
            </CardDescription>
            </CardHeader>
            <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                />
                </div>
                <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input
                    id="password"
                    type="password"
                    placeholder="Sua senha"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                />
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSigningUp ? 'Criar Conta' : 'Entrar'}
                </Button>
            </form>
            <div className="mt-4 text-center text-sm">
                {isSigningUp ? 'Já tem uma conta?' : 'Não tem uma conta?'}
                <Button
                    variant="link"
                    onClick={() => setIsSigningUp(!isSigningUp)}
                    disabled={isSubmitting}
                    className="pl-1"
                >
                    {isSigningUp ? 'Faça Login' : 'Crie uma conta'}
                </Button>
            </div>
            </CardContent>
        </Card>
    </div>
  );
}
