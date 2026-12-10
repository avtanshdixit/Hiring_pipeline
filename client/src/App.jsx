import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { OpeningsPage } from "./pages/OpeningsPage";
import { CandidatesPage } from "./pages/CandidatesPage";
import { ApplicationDetailPage } from "./pages/ApplicationDetailPage";
import { StalledAlertsPage } from "./pages/StalledAlertsPage";

function AppShell() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [openingFilterId, setOpeningFilterId] = useState("");
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);

  if (loading) {
    return <div className="full-center">Initializing TalentFlow ATS...</div>;
  }

  if (!user) {
    return <LoginPage />;
  }

  function handleNavigate(tab) {
    setSelectedApplicationId(null);
    if (tab !== "candidates") {
      setOpeningFilterId("");
    }
    setActiveTab(tab);
  }

  function handleOpenOpeningCandidates(openingId) {
    setSelectedApplicationId(null);
    setOpeningFilterId(openingId);
    setActiveTab("candidates");
  }

  return (
    <Layout activeTab={activeTab} onNavigate={handleNavigate}>
      {selectedApplicationId ? (
        <ApplicationDetailPage
          applicationId={selectedApplicationId}
          onBack={() => setSelectedApplicationId(null)}
        />
      ) : activeTab === "dashboard" ? (
        <DashboardPage onOpenOpeningCandidates={handleOpenOpeningCandidates} />
      ) : activeTab === "openings" ? (
        <OpeningsPage onOpenOpeningCandidates={handleOpenOpeningCandidates} />
      ) : activeTab === "stalled" ? (
        <StalledAlertsPage
          onSelectApplication={(id) => setSelectedApplicationId(id)}
        />
      ) : (
        <CandidatesPage
          initialOpeningId={openingFilterId}
          onSelectApplication={(id) => setSelectedApplicationId(id)}
        />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}