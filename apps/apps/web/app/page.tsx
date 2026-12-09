import { PageContainer } from "@/components/layout/page-container";
import { SiteNav } from "@/components/layout/site-nav";

export default function HomePage() {
  return (
    <PageContainer>
      <SiteNav />
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-center text-muted-foreground">
          Bem-vindo. Use o botão Entrar no topo para acessar sua conta.
        </p>
      </main>
    </PageContainer>
  );
}
