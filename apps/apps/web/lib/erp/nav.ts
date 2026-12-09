import type { ErpMeta, MenuItem } from "./api";

export const hrefOf = (i: Pick<MenuItem, "resource" | "href" | "query">) => i.href ?? `/app/erp/${i.resource}${i.query ? `?${i.query}` : ""}`;
export const pathOf = (i: Pick<MenuItem, "resource" | "href">) => i.href?.split("?")[0] ?? `/app/erp/${i.resource}`;

export interface FlatItem { group: string; label: string; href: string; path: string; isNew: boolean }

/** Todas as telas do menu (já filtrado pelas permissões/módulos do usuário). */
export function flatMenu(meta?: ErpMeta): FlatItem[] {
  return (meta?.menu ?? []).flatMap((g) => g.items.map((i) => ({ group: g.label, label: i.label, href: hrefOf(i), path: pathOf(i), isNew: /\/new(\?|$)/.test(i.href ?? "") })));
}

/** Descobre grupo/tela do breadcrumb para o caminho atual (escolhe o item de path mais específico). */
export function crumbsFor(meta: ErpMeta | undefined, pathname: string, search: string): { group?: string; page: string } {
  const items = flatMenu(meta);
  const q = search.replace(/^\?/, "");
  const cands = items.filter((i) => pathname === i.path || pathname.startsWith(i.path + "/"));
  const maxLen = Math.max(0, ...cands.map((i) => i.path.length));
  const same = cands.filter((i) => i.path.length === maxLen);
  // mesmo caminho: se a URL tem a query do item, ele vence; senão, o item sem query
  const best = same.find((i) => i.href.includes("?") && q && i.href.endsWith(q)) ?? same.find((i) => !i.href.includes("?")) ?? same[0];
  const sub = pathname.match(/\/app\/erp\/[^/]+\/(new|[^/]+)$/);
  const suffix = sub ? (sub[1] === "new" ? "Novo" : "Editar") : "";
  if (best) return { group: best.group, page: suffix ? `${best.label} · ${suffix}` : best.label };
  const res = pathname.match(/^\/app\/erp\/([^/]+)/)?.[1];
  const r = res ? meta?.resources[res] : undefined;
  if (r) return { page: suffix ? `${r.title} · ${suffix}` : r.title };
  if (pathname === "/app") return { group: "ERP", page: "Dashboard" };
  if (pathname.startsWith("/app/profile")) return { page: "Meu perfil" };
  if (pathname.startsWith("/app/admin")) return { group: "Administração", page: "Painel" };
  if (pathname.startsWith("/app/tenant")) return { group: "Empresa", page: "Gestão" };
  return { page: "GAP ERP" };
}
