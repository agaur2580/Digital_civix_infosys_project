// src/pages/Signup.jsx
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import IconInput from '../components/IconInput';
import '../styles/auth.design.css';
import AuthImage from '../assets/auth-image.svg';
import { Link, useNavigate } from 'react-router-dom';
import AuthHeader from '../components/AuthHeader';
import { useAuth } from "../hooks/useAuth";

export default function Signup() {
  const { register, handleSubmit, setValue, formState: { errors } } = useForm();
  const [geoMessage, setGeoMessage] = useState("");
  // careful: rename the context register function to avoid collision with useForm.register
  const { register: registerUser, authLoading, error, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // If already logged in, go to dashboard
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  async function onSubmit(data) {
    const payload = {
      name: data.name,
      email: data.email,
      password: data.password,
      location: data.location,
      role: data.role,
      govtIdNumber: data.govtIdNumber || "",
      verificationDocument: data.verificationDocument || "",
    };

    const res = await registerUser(payload);
    if (res.ok) {
      navigate('/dashboard', { replace: true });
    }
  }

  const UserIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="8" r="4" stroke="#222" strokeWidth="1.2"/><path d="M4 20c1.5-4 6-6 8-6s6.5 2 8 6" stroke="#222" strokeWidth="1.2"/></svg>;
  const EmailIcon = <svg width="18" height="12" viewBox="0 0 24 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 2h20v12H2z" stroke="#222" strokeWidth="1.2" fill="none"/><path d="M2 2l10 7 10-7" stroke="#222" strokeWidth="1.2" fill="none"/></svg>;
  const LockIcon = <svg width="16" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="10" width="16" height="10" rx="2" stroke="#222" strokeWidth="1.2"/><path d="M7 10V8a5 5 0 0110 0v2" stroke="#222" strokeWidth="1.2" /></svg>;
  const IdIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="14" rx="2" stroke="#222" strokeWidth="1.2"/><circle cx="9" cy="12" r="2" stroke="#222" strokeWidth="1.2"/><path d="M13 10h5M13 14h4" stroke="#222" strokeWidth="1.2"/></svg>;
  const locations = [
    "Bengaluru", "Hyderabad", "Pune", "Chennai", "Mumbai", "Delhi", "Kolkata", "Mysuru",
    "New York", "Los Angeles", "Chicago", "Houston", "Phoenix",
  ];

  function detectLocation() {
    if (!navigator.geolocation) {
      setGeoMessage("Location is not available in this browser.");
      return;
    }
    setGeoMessage("Detecting location...");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
        );
        const data = await res.json();
        const city =
          data?.address?.city ||
          data?.address?.town ||
          data?.address?.village ||
          data?.address?.state ||
          "";
        if (city) {
          setValue("location", city, { shouldValidate: true });
          setGeoMessage(`Location set to ${city}`);
        } else {
          setGeoMessage("Could not read a city name. Type your location instead.");
        }
      } catch {
        setGeoMessage("Could not look up that location. Type it instead.");
      }
    }, () => setGeoMessage("Location permission was denied. Type your city instead."));
  }

  return (
    <div className="di-page di-reverse">
      <div className="di-card di-form-card">
        <div className="di-form-inner">
          {/* Header INSIDE the card (top) */}
          <AuthHeader title="Welcome to Civix" subtitle="Join our platform to make your voice heard in local governance." />

          <h1 className="di-title">Sign Up</h1>

          <form onSubmit={handleSubmit(onSubmit)} className="di-form" noValidate>
            <IconInput
              id="name"
              label="Full Name"
              icon={UserIcon}
              register={register('name', { required: { value: true, message: 'Name is required' } })}
              error={errors.name}
            />

            <IconInput
              id="email"
              label="Email"
              icon={EmailIcon}
              register={register('email', {
                required: { value: true, message: 'Email is required' },
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' }
              })}
              error={errors.email}
            />

            <IconInput
              id="password"
              label="Password"
              type="password"
              icon={LockIcon}
              register={register('password', {
                required: { value: true, message: 'Password is required' },
                minLength: { value: 6, message: 'Min 6 chars' }
              })}
              error={errors.password}
            />

            <div className="di-select-row">
              <label className="di-label" htmlFor="location">Location</label>
              <input
                id="location"
                list="location-options"
                className="di-select"
                placeholder="City or locality"
                {...register('location', { required: 'Location is required' })}
              />
              <datalist id="location-options">
                {locations.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
              <button type="button" className="di-geo-btn" onClick={detectLocation}>
                Use my location
              </button>
              {geoMessage && <div className="di-field-hint">{geoMessage}</div>}
              {errors.location && <div className="di-field-error">{errors.location.message}</div>}
            </div>

            <div className="di-select-row">
              <label className="di-label" htmlFor="role">Role</label>
              <select id="role" className="di-select" {...register('role', { required: 'Select role' })}>
                <option value="">Select role</option>
                <option value="citizen">Citizen</option>
                <option value="official">Official</option>
              </select>
              {errors.role && <div className="di-field-error">{errors.role.message}</div>}
            </div>

            <IconInput
              id="govtIdNumber"
              label="Government ID (optional)"
              placeholder="Stored for later verification"
              icon={IdIcon}
              register={register('govtIdNumber')}
            />

            <div className="di-select-row">
              <label className="di-label" htmlFor="verificationDocument">ID document (optional)</label>
              <input type="hidden" {...register("verificationDocument")} />
              <input
                id="verificationDocument"
                className="di-select"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setValue("verificationDocument", file ? file.name : "");
                }}
              />
              <div className="di-field-hint">Upload is saved as a file name only. Verification is not active yet.</div>
            </div>

            {error && <div className="di-field-error" role="alert">{error}</div>}

            <button className="di-cta" type="submit" disabled={authLoading}>
              <span>{authLoading ? 'Creating...' : 'Create Account'}</span>
            </button>
          </form>

          <div className="di-links single">
            <Link to="/login" className="di-link-left">Already have an account? Login</Link>
          </div>
        </div>
      </div>

      <div className="di-card di-image-card">
        <div className="di-image-inner">
          <img src={AuthImage} alt="auth visual" />
        </div>
      </div>
    </div>
  );
}
