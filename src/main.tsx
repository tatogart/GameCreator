import { StrictMode, Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main style={{ padding: 40, fontFamily: "system-ui" }}>
        <h1>Не удалось открыть студию</h1>
        <p>
          Сохранённые проекты остаются в локальном хранилище. Перезапустите
          приложение; при повторной ошибке откройте резервную копию JSON.
        </p>
        <button onClick={() => location.reload()}>Перезапустить</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
