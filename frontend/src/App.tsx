import { Sprout } from "lucide-react";
import { Route, Routes } from "react-router-dom";

function WelcomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-6 text-center text-stone-900">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <Sprout className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="text-4xl font-bold tracking-tight">RuralConnect</h1>
      <p className="mt-3 max-w-md text-base text-stone-600">
        Welcome to RuralConnect. Project initialization is complete, and the
        application interface will be built here step by step.
      </p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
    </Routes>
  );
}
