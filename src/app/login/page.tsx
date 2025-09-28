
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

const GoogleIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 48 48" {...props}>
    <path
      fill="#FFC107"
      d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12s5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
    />
    <path
      fill="#FF3D00"
      d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
    />
    <path
      fill="#4CAF50"
      d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
    />
    <path
      fill="#1976D2"
      d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571l6.19,5.238C42.021,35.591,44,30.138,44,24C44,22.659,43.862,21.35,43.611,20.083z"
    />
  </svg>
);


export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const { login, signup, loginWithGoogle } = useAuth();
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
    } else if (error.code === 'auth/popup-closed-by-user') {
      description = 'O login com o Google foi cancelado.';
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
        await signup(email, password);
        toast({
          title: 'Sucesso!',
          description: 'Sua conta foi criada. Você foi logado automaticamente.',
        });
      } else {
        if (email === 'test@test.com' && password === 'password') {
          try {
            await login(email, password);
             toast({
              title: 'Login de demonstração bem-sucedido!',
              description: 'Bem-vindo(a) de volta.',
            });
          } catch (error: any) {
            if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found') {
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

  const handleGoogleLogin = async () => {
    setIsGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      toast({
        title: 'Login com Google bem-sucedido!',
        description: 'Bem-vindo(a) ao Une Hub.',
      });
    } catch (error: any) {
      handleAuthError(error);
    } finally {
      setIsGoogleSubmitting(false);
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
                disabled={isSubmitting || isGoogleSubmitting}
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
                disabled={isSubmitting || isGoogleSubmitting}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting || isGoogleSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSigningUp ? 'Criar Conta' : 'Entrar'}
            </Button>
          </form>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Ou continue com</span>
            </div>
          </div>
          
          <Button variant="outline" className="w-full" onClick={handleGoogleLogin} disabled={isSubmitting || isGoogleSubmitting}>
             {isGoogleSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
             ) : (
                <GoogleIcon className="mr-2 h-5 w-5" />
             )}
            Google
          </Button>

          <div className="mt-4 text-center text-sm">
            {isSigningUp ? 'Já tem uma conta?' : 'Não tem uma conta?'}
            <Button
              variant="link"
              onClick={() => setIsSigningUp(!isSigningUp)}
              disabled={isSubmitting || isGoogleSubmitting}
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
