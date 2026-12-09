"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiJson } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ExampleItem {
  id: string;
  name: string;
  createdAt: string;
}

export default function ExamplePage() {
  const [items, setItems] = useState<ExampleItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiJson<ExampleItem[]>("/example/items")
      .then(setItems)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load items"),
      );
  }, []);

  return (
    <main className="mx-auto max-w-lg space-y-6 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Example API</h1>
        <Button variant="outline" asChild>
          <Link href="/">Home</Link>
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>GET /example/items</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {!error && items.length === 0 && (
            <p className="text-sm text-muted-foreground">No items yet.</p>
          )}
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="text-sm">
                {item.name}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}
