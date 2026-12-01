import { App } from "@/components/App";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppProvider } from "@/lib/store";

export default function Home() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <App />
      </AppProvider>
    </ErrorBoundary>
  );
}
