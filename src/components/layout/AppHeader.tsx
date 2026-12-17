import { Link } from "@tanstack/react-router";
import { ReceiptText } from "lucide-react";

export const AppHeader = () => (
  <header className="bg-background/95 sticky top-0 z-40 h-14 border-b backdrop-blur-sm">
    <div className="mx-auto flex h-full max-w-4xl items-center justify-between px-4 sm:px-6 lg:px-8">
      <Link
        className="text-foreground inline-flex items-center gap-2 text-base font-semibold tracking-tight transition-opacity hover:opacity-80"
        to="/"
      >
        <ReceiptText aria-hidden="true" className="size-5" />
        <span>bill splitter</span>
      </Link>
      <div className="flex items-center gap-2" />
    </div>
  </header>
);
