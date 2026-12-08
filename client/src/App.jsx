import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [health, setHealth] = useState("Checking backend...");

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setHealth(`API ${data.status} | DB: ${data.dbState}`))
      .catch((err) => setHealth(`Backend unreachable: ${err.message}`));
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem" }}>
      <h1>Hiring Pipeline</h1>
      <p>Initialized.</p>
      <p>
        <strong>Status:</strong> {health}
      </p>
    </main>
  );
}