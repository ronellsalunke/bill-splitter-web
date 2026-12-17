import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

const ResultsPage = () => (
  <section className="space-y-4">
    <div className="flex items-center justify-between">
      <h1 className="text-2xl font-semibold tracking-tight">payment plans</h1>
      <Button nativeButton={false} render={<Link to="/" />} variant="outline">
        back to bills
      </Button>
    </div>
    <p className="text-muted-foreground text-sm">
      Settlement results placeholder.
    </p>
  </section>
);

export const Route = createFileRoute("/results")({
  component: ResultsPage,
});
