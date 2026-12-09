"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  /** When set, the column header becomes a sort toggle using this field name. */
  sortField?: string;
  className?: string;
  headerClassName?: string;
}

export interface DataTableProps<T> {
  data: T[] | undefined;
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyMessage?: string;
  /** Current sort, `field,asc|desc`. */
  sort?: string;
  onSortChange?: (sort: string) => void;
}

function parseSort(sort?: string): { field?: string; dir: "asc" | "desc" } {
  if (!sort) return { dir: "asc" };
  const [field, dir] = sort.split(",");
  return { field, dir: dir === "desc" ? "desc" : "asc" };
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  emptyMessage = "No results found.",
  sort,
  onSortChange,
}: DataTableProps<T>) {
  const active = parseSort(sort);

  const handleSort = (field?: string) => {
    if (!field || !onSortChange) return;
    const nextDir =
      active.field === field && active.dir === "asc" ? "desc" : "asc";
    onSortChange(`${field},${nextDir}`);
  };

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col) => {
              const isSorted = col.sortField && active.field === col.sortField;
              return (
                <TableHead key={col.key} className={col.headerClassName}>
                  {col.sortField && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.sortField)}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      {col.header}
                      {isSorted ? (
                        active.dir === "asc" ? (
                          <ArrowUp className="size-3.5" />
                        ) : (
                          <ArrowDown className="size-3.5" />
                        )
                      ) : (
                        <ChevronsUpDown className="size-3.5 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={`skeleton-${i}`}>
                {columns.map((col) => (
                  <TableCell key={col.key} className={col.className}>
                    <Skeleton className="h-5 w-full max-w-[160px]" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : !data || data.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="h-24 text-center text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            data.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((col) => (
                  <TableCell key={col.key} className={cn(col.className)}>
                    {col.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
