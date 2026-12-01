import { faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { IconButton } from "@kosmeo-ui/react";
import { useTheme } from "@/lib/theme";

export const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  const label =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <IconButton
      icon={theme === "dark" ? faSun : faMoon}
      variant="primary"
      size="sm"
      shadow={false}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    />
  );
};
