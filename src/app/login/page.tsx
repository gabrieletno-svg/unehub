'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { LanguageSwitcher } from '@/components/language-switcher';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const { login, signup } = useAuth();
  const { toast } = useToast();

  const handleAuthError = (error: any) => {
    console.error("Authentication error:", error);
    let description = 'Ocorreu um erro. Verifique suas credenciais e tente novamente.';
    if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
      description = 'Email ou senha incorretos. Por favor, tente novamente.';
    } else if (error.code === 'auth/email-already-in-use') {
      description = 'Este email já está em uso. Por favor, faça login ou use um email diferente.';
    } else if (error.code === 'auth/weak-password') {
      description = 'A senha é muito fraca. Tente uma senha mais forte.';
    }
     toast({
        variant: 'destructive',
        title: 'Erro de Autenticação',
        description: description,
      });
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (isSigningUp) {
        // --- SIGN UP ---
        await signup(email, password);
        toast({
          title: 'Sucesso!',
          description: 'Sua conta foi criada. Você foi logado automaticamente.',
        });
        // onAuthStateChanged in AuthProvider will handle redirect
      } else {
        // --- LOGIN ---
        if (email === 'test@test.com' && password === 'password') {
          // --- Special Demo User Logic ---
          try {
            await login(email, password);
             toast({
              title: 'Login de demonstração bem-sucedido!',
              description: 'Bem-vindo(a) de volta.',
            });
          } catch (error: any) {
            // This error code can mean "user not found" or "wrong password".
            // For the demo user, we assume it's "user not found" and create it.
            if (error.code === 'auth/invalid-credential') {
              try {
                await signup(email, password);
                toast({
                  title: 'Conta de demonstração criada!',
                  description: 'Bem-vindo(a) ao Une Hub.',
                });
              } catch (signupError) {
                 handleAuthError(signupError);
              }
            } else {
              handleAuthError(error);
            }
          }
        } else {
          // --- Regular User Login ---
          await login(email, password);
          toast({
            title: 'Login bem-sucedido!',
            description: 'Bem-vindo de volta.',
          });
        }
      }
    } catch (error: any) {
      handleAuthError(error);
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
            {isSigningUp
              ? 'Crie uma conta para começar a colaborar'
              : 'Faça login para acessar sua conta'}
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
                minLength={6}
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
