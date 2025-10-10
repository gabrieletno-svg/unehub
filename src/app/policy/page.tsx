
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';

export default function PolicyPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-4">
      <Card className="w-full max-w-4xl">
        <CardHeader>
          <CardTitle className="text-3xl">Políticas da UneHub</CardTitle>
          <CardDescription>Última atualização: 29 de Julho de 2024</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Política de Privacidade</h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                [Seu conteúdo aqui. Descreva como você coleta, usa e protege os dados dos seus usuários. Inclua informações sobre cookies, dados de terceiros e direitos dos usuários (LGPD/GDPR).]
              </p>
              <p>
                Exemplo: "Nós, da UneHub, levamos a sua privacidade a sério. As informações coletadas, como nome e e-mail, são usadas exclusivamente para a funcionalidade da plataforma, como autenticação e comunicação. Não compartilhamos seus dados com terceiros para fins de marketing."
              </p>
            </div>
          </section>
          
          <section>
            <h2 className="text-2xl font-semibold mb-4">Termos de Uso</h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                [Seu conteúdo aqui. Descreva as regras para usar sua plataforma. Inclua responsabilidades do usuário, o que é proibido, direitos de propriedade intelectual e limitações de responsabilidade.]
              </p>
              <p>
                Exemplo: "Ao usar a UneHub, você concorda em não utilizar a plataforma para atividades ilegais, não fazer engenharia reversa do nosso software e respeitar os outros usuários. Reservamo-nos o direito de suspender contas que violem estes termos."
              </p>
            </div>
          </section>
        </CardContent>
      </Card>
      <footer className="py-6 text-center text-sm text-muted-foreground">
        <Link href="/login" className="underline hover:text-primary">
          Voltar para o Login
        </Link>
      </footer>
    </main>
  );
}
