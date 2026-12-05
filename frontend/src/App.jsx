import { useCallback, useEffect, useMemo, useState } from "react";
import "leaflet/dist/leaflet.css";
import { mockProjects } from "./data/mockProjects";
import { enrichProject } from "./utils/projectHelpers";
import {
  checkMlHealth,
  loadServiceUrls,
  saveServiceUrls,
} from "./services/api";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import SplashIntro from "./components/SplashIntro";
import ProjectDetailDrawer from "./components/ProjectDetailDrawer";
import ForensicGraphModal from "./components/ForensicGraphModal";
import DashboardView from "./pages/DashboardView";
import ProjectMonitoringView from "./pages/ProjectMonitoringView";
import FundUtilizationView from "./pages/FundUtilizationView";
import FraudDetectionView from "./pages/FraudDetectionView";
import ImageVerificationView from "./pages/ImageVerificationView";
import ReportsView from "./pages/ReportsView";
import SettingsView from "./pages/SettingsView";

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedConstituency, setSelectedConstituency] = useState("ALL");
  const [activeProject, setActiveProject] = useState(null);
  const [drawerProject, setDrawerProject] = useState(null);
  const [forensicProject, setForensicProject] = useState(null);
  const [serviceUrls, setServiceUrls] = useState(() => loadServiceUrls());
  const [mlHealth, setMlHealth] = useState("offline");
  const [showSplash, setShowSplash] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem("enetra_dark_mode_v1") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem("enetra_dark_mode_v1", String(darkMode));
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  const projects = useMemo(
    () => mockProjects.map(enrichProject),
    []
  );

  const constituencyProjects = useMemo(() => {
    if (selectedConstituency === "ALL") return projects;
    return projects.filter((p) => p.constituency === selectedConstituency);
  }, [projects, selectedConstituency]);

  const highRiskCount = useMemo(
    () => projects.filter((p) => p.riskLevel === "High").length,
    [projects]
  );

  const refreshHealth = useCallback(async (url) => {
    try {
      await checkMlHealth(url);
      setMlHealth("online");
    } catch {
      setMlHealth("offline");
    }
  }, []);

  useEffect(() => {
    refreshHealth(serviceUrls.mlApiUrl);
  }, [refreshHealth, serviceUrls.mlApiUrl]);

  const handleSelectProject = (project) => {
    setActiveProject(project);
    setDrawerProject(project);
  };

  const handleOpenForensicGraph = (project) => {
    const target = project || activeProject || projects[0];
    setActiveProject(target);
    setDrawerProject(null);
    setForensicProject(target);
  };

  const handleSaveServiceUrls = (nextUrls) => {
    setServiceUrls(nextUrls);
    saveServiceUrls(nextUrls);
  };

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
      {showSplash && <SplashIntro onDone={handleSplashDone} />}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        highRiskCount={highRiskCount}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <Header
          activeTab={activeTab}
          onOpenMenu={() => setSidebarOpen(true)}
          mlHealth={mlHealth}
          onOpenForensicGraph={() => handleOpenForensicGraph(activeProject || projects[0])}
          projectCount={projects.length}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === "dashboard" && (
            <DashboardView
              projects={constituencyProjects}
              allProjects={projects}
              selectedConstituency={selectedConstituency}
              onSelectConstituency={setSelectedConstituency}
              activeProject={activeProject || constituencyProjects[0]}
              onSelectProject={handleSelectProject}
              onOpenForensicGraph={handleOpenForensicGraph}
              onNavigateTab={setActiveTab}
              streamlitUrl={serviceUrls.streamlitUrl}
            />
          )}

          {activeTab === "monitoring" && (
            <ProjectMonitoringView
              projects={projects}
              selectedConstituency={selectedConstituency}
              onSelectConstituency={setSelectedConstituency}
              onSelectProject={handleSelectProject}
              onOpenForensicGraph={handleOpenForensicGraph}
              streamlitUrl={serviceUrls.streamlitUrl}
            />
          )}

          {activeTab === "funds" && (
            <FundUtilizationView
              projects={projects}
              onSelectProject={handleSelectProject}
            />
          )}

          {activeTab === "fraud" && (
            <FraudDetectionView
              projects={projects}
              onSelectProject={handleSelectProject}
              onOpenForensicGraph={handleOpenForensicGraph}
              mlApiUrl={serviceUrls.mlApiUrl}
              streamlitUrl={serviceUrls.streamlitUrl}
            />
          )}

          {activeTab === "verification" && (
            <ImageVerificationView
              projects={projects}
              mlApiUrl={serviceUrls.mlApiUrl}
            />
          )}

          {activeTab === "reports" && <ReportsView projects={projects} />}

          {activeTab === "settings" && (
            <SettingsView
              serviceUrls={serviceUrls}
              onSaveServiceUrls={handleSaveServiceUrls}
              onRefreshHealth={refreshHealth}
            />
          )}
        </main>
      </div>

      <ProjectDetailDrawer
        project={drawerProject}
        allProjects={projects}
        onClose={() => setDrawerProject(null)}
        onSelectProject={handleSelectProject}
        onOpenForensicGraph={handleOpenForensicGraph}
        streamlitUrl={serviceUrls.streamlitUrl}
      />

      <ForensicGraphModal
        isOpen={Boolean(forensicProject)}
        project={forensicProject}
        allProjects={projects}
        onClose={() => setForensicProject(null)}
        onSelectProject={(p) => {
          setActiveProject(p);
          setForensicProject(p);
        }}
        streamlitUrl={serviceUrls.streamlitUrl}
      />
    </div>
  );
}
