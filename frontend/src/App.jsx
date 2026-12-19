// src/App.jsx
import React, { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";

const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Admin = lazy(() => import("./pages/Admin"));
const Petitions = lazy(() => import("./pages/Petitions"));
const CreatePetitionPage = lazy(() => import("./pages/CreatePetitionPage"));
const PetitionDetail = lazy(() => import("./pages/PetitionDetail"));
const Polls = lazy(() => import("./pages/Polls"));
const CreatePollPage = lazy(() => import("./pages/CreatePollPage"));
const PollDetails = lazy(() => import("./pages/PollDetails"));
const Governance = lazy(() => import("./pages/Governance"));
const GovernancePetition = lazy(() => import("./pages/GovernancePetition"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const Help = lazy(() => import("./pages/Help"));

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
      <Suspense fallback={<div className="app-loading" role="status">Loading Civix…</div>}>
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
      </Suspense>
    </AuthProvider> 
  );
}
