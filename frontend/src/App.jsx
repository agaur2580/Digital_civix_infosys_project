// src/App.jsx
import React from "react";
import { Routes, Route } from "react-router-dom";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import Petitions from "./pages/Petitions";
import CreatePetitionPage from "./pages/CreatePetitionPage";
import PetitionDetail from "./pages/PetitionDetail";
import Polls from "./pages/Polls";
import CreatePollPage from "./pages/CreatePollPage";
import PollDetails from "./pages/PollDetails";
import Governance from "./pages/Governance";
import GovernancePetition from "./pages/GovernancePetition";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Help from "./pages/Help";

import { AuthProvider } from "./context/AuthProvider";
import PrivateRoute from "./components/PrivateRoute";
import RoleRoute from "./components/RoleRoute";
import GlobalLoader from "./components/GlobalLoader";
import Toast from "./components/Toast";

export default function App() {
  return (
    <AuthProvider>
      <GlobalLoader />
      <Toast />
      <Routes>
        {/* Public landing page */}
        <Route path="/" element={<Landing />} />

        {/* Auth pages */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Protected app pages */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />

        {/* Official-only pages (Milestone 4) */}
        <Route
          path="/admin"
          element={
            <RoleRoute role="official">
              <Admin />
            </RoleRoute>
          }
        />

        <Route
          path="/governance"
          element={
            <RoleRoute role="official">
              <Governance />
            </RoleRoute>
          }
        />

        <Route
          path="/governance/:id"
          element={
            <RoleRoute role="official">
              <GovernancePetition />
            </RoleRoute>
          }
        />

        <Route
          path="/reports"
          element={
            <RoleRoute role="official">
              <Reports />
            </RoleRoute>
          }
        />

        {/* Citizen/shared pages */}
        <Route
          path="/petitions/new"
          element={
            <RoleRoute role="citizen">
              <CreatePetitionPage />
            </RoleRoute>
          }
        />

        <Route
          path="/petitions/:id"
          element={
            <PrivateRoute>
              <PetitionDetail />
            </PrivateRoute>
          }
        />

        <Route
          path="/petitions"
          element={
            <PrivateRoute>
              <Petitions />
            </PrivateRoute>
          }
        />

        <Route
          path="/polls/new"
          element={
            <RoleRoute role="official">
              <CreatePollPage />
            </RoleRoute>
          }
        />

        <Route
          path="/polls"
          element={
            <PrivateRoute>
              <Polls />
            </PrivateRoute>
          }
        />

        <Route
          path="/polls/:id"
          element={
            <PrivateRoute>
              <PollDetails />
            </PrivateRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <PrivateRoute>
              <Settings />
            </PrivateRoute>
          }
        />

        <Route
          path="/help"
          element={
            <PrivateRoute>
              <Help />
            </PrivateRoute>
          }
        />

        {/* 404 fallback */}
        <Route path="*" element={<Landing />} />
      </Routes>
    </AuthProvider> 
  );
}
