import { createRootRoute, Link, Outlet } from "@tanstack/react-router";

import { AppHeader } from "@/components/layout/AppHeader";
import { Button } from "@/components/ui/button";

const RootLayout = () => (
  <div className="bg-background text-foreground min-h-screen">
    <AppHeader />
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
      <Outlet />
    </main>
  </div>
);

const NotFoundPage = () => (
  <section className="flex flex-col items-center justify-center gap-4 py-16 text-center">
    <p className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
      404
    </p>
    <h1 className="text-2xl font-semibold tracking-tight">page not found</h1>
    <p className="text-muted-foreground max-w-sm text-sm">
      The page you are looking for does not exist.
    </p>
    <Button nativeButton={false} render={<Link to="/" />} variant="outline">
      back to bills
    </Button>
  </section>
);

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});
