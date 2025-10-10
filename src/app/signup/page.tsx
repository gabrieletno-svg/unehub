
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const { signup, login } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({
        variant: 'destructive',
        title: 'Senhas não conferem',
        description: 'Por favor, verifique se as senhas são iguais.',
      });
      return;
    }
    setIsLoading(true);
    try {
      await signup(email, password);
      // Após o signup, faz o login automaticamente para criar a sessão
      await login(email, password);
      
      toast({ title: 'Conta criada com sucesso!', description: 'A ser redirecionado...' });
      
      // O onAuthStateChanged no AuthProvider irá agora detetar o novo utilizador
      // e o ClientLayout irá redirecionar para a página principal.
      // O router.push('/') garante que somos redirecionados caso o listener demore.
      router.push('/');
    } catch (error: any) {
        let description = 'Ocorreu um erro. Tente novamente.';
        if (error.code === 'auth/email-already-in-use') {
            description = 'Este endereço de e-mail já está em uso.';
        } else if (error.code === 'auth/weak-password') {
            description = 'A senha deve ter pelo menos 6 caracteres.';
        }

      toast({
        variant: 'destructive',
        title: 'Erro ao Criar Conta',
        description,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex h-screen w-full flex-col items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
             <Image src="/logo.png" alt="UneHub Logo" width={100} height={35} className="object-contain" priority />
          </div>
          <CardTitle className="text-2xl">Crie sua Conta</CardTitle>
          <CardDescription>Comece a usar o UneHub hoje mesmo</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                placeholder="Mínimo 6 caracteres"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar Senha</Label>
              <Input
                id="confirm-password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Conta
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Já tem uma conta?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Faça login
            </Link>
          </p>
        </CardContent>
      </Card>
       <footer className="py-4 text-center text-xs text-muted-foreground">
        Ao criar a conta, você concorda com nossa{' '}
        <Link href="/policy" className="underline hover:text-primary">
          Política de Privacidade e Termos de Uso
        </Link>
        .
      </footer>
    </main>
  );
}
