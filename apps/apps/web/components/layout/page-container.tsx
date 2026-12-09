import { cn } from "@/lib/utils";

type PageContainerProps = {
  children: React.ReactNode;
  className?: string;
};

export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <div className={cn("mx-auto flex min-h-screen w-full max-w-5xl flex-col", className)}>
      {children}
    </div>
  );
}
