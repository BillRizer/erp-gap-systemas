"use client";

import type { PaginationMeta } from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  meta: PaginationMeta | undefined;
  onPageChange: (page: number) => void;
  className?: string;
}

/** Page navigation driven by the API `meta` object. */
export function Pagination({ meta, onPageChange, className }: PaginationProps) {
  if (!meta || meta.totalItems === 0) return null;

  const { currentPage, totalPages, totalItems, perPage } = meta;
  const from = (currentPage - 1) * perPage + 1;
  const to = Math.min(currentPage * perPage, totalItems);

  return (
    <div
      className={`flex items-center justify-between gap-4 text-sm text-muted-foreground ${className ?? ""}`}
    >
      <span>
        {from}–{to} of {totalItems}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft className="size-4" />
          Previous
        </Button>
        <span className="text-foreground">
          Page {currentPage} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
