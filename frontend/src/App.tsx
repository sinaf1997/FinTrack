function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="flex items-center gap-3 rounded-card border border-border bg-card px-6 py-5 shadow-sm">
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white"
        >
          F
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-sidebar">
          FinTrack
        </h1>
      </div>
    </main>
  )
}

export default App
