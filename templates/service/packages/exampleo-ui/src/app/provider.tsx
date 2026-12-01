import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeModeProvider, useTheme } from "@/lib/theme";
import { createQueryClient } from "@/lib/queryClient";
import { RealtimeProvider } from "@/lib/realtime";
import { useState, type ReactNode } from "react";
import { ToastContainer } from "react-toastify";
import { AuthProvider } from "@/lib/auth";

const Toasts = () => {
  const { theme } = useTheme();
  return <ToastContainer position="bottom-right" theme={theme} />;
};

/** Everything the pages need around them: data, sign-in, the socket, the theme and toasts. */
export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <AuthProvider>
          <RealtimeProvider>{children}</RealtimeProvider>
        </AuthProvider>
        <Toasts />
      </ThemeModeProvider>
    </QueryClientProvider>
  );
};
