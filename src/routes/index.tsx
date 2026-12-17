import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

const IndexPage = () => (
  <section className="space-y-4">
    <div className="flex items-center justify-between">
      <h1 className="text-2xl font-semibold tracking-tight">bills</h1>
      <Button nativeButton={false} render={<Link to="/results" />}>
        view results
      </Button>
    </div>
    <p className="text-muted-foreground text-sm">
      Outing bills overview placeholder.
    </p>
  </section>
);

export const Route = createFileRoute("/")({
  component: IndexPage,
});
