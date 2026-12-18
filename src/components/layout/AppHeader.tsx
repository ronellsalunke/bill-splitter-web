import { MonitorIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useTheme } from "next-themes";

import { AppLogoIcon } from "@/components/icons/AppIcons";
import { Button } from "@/components/ui/button";

const THEME_CYCLE = ["light", "dark", "system"] as const;
type ThemePreference = (typeof THEME_CYCLE)[number];

const toThemePreference = (value: string | undefined): ThemePreference => {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return "system";
};

const getNextTheme = (current: ThemePreference): ThemePreference => {
  const nextIndex = (THEME_CYCLE.indexOf(current) + 1) % THEME_CYCLE.length;
  return THEME_CYCLE[nextIndex] ?? "system";
};

const renderThemeIcon = (preference: ThemePreference) => {
  if (preference === "light") {
    return <SunIcon aria-hidden="true" className="size-4" />;
  }
  if (preference === "dark") {
    return <MoonIcon aria-hidden="true" className="size-4" />;
  }
  return <MonitorIcon aria-hidden="true" className="size-4" />;
};

export const AppHeader = () => {
  const { setTheme, theme } = useTheme();
  const currentTheme = toThemePreference(theme);

  const handleCycleTheme = (): void => {
    setTheme(getNextTheme(currentTheme));
  };

  return (
    <header className="bg-background/95 sticky top-0 z-40 h-14 border-b backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-4xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          className="text-foreground inline-flex items-center gap-2 text-base font-semibold tracking-tight transition-opacity hover:opacity-80"
          to="/"
        >
          <AppLogoIcon aria-hidden="true" className="size-5" />
          <span>bill splitter</span>
        </Link>
        <div className="flex items-center gap-2">
          <Button
            aria-label={`Theme: ${currentTheme}. Switch theme`}
            onClick={handleCycleTheme}
            size="icon-sm"
            title={`Theme: ${currentTheme}`}
            type="button"
            variant="ghost"
          >
            {renderThemeIcon(currentTheme)}
          </Button>
        </div>
      </div>
    </header>
  );
};
