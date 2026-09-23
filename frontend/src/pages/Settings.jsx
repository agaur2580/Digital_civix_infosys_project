// src/pages/Settings.jsx
import React, { useState } from 'react';
import { useAuth } from "../hooks/useAuth";
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import '../styles/settings.css';


export default function Settings() {
  const { user, logout, updateProfile, changePassword, deleteAccount, loading } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    location: user?.location || ''
  });
  const [localLoading, setLocalLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Show loader while auth is loading
  if (loading) return <div style={{padding: 40, textAlign: 'center'}}>Loading...</div>;
  if (!user) return null;

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSaveProfile = async () => {
    setLocalLoading(true);
    setMessage('');
    try {
      const result = await updateProfile(formData);
      if (result.ok) {
        setMessage('Profile updated successfully!');
        setIsEditing(false);
      } else {
        setMessage(result.message || 'Failed to update profile');
      }
    } catch {
      setMessage('Failed to update profile');
    } finally {
      setLocalLoading(false);
    }
  };

  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to logout?')) {
      await logout();
      navigate('/login');
    }
  };

  const handleChangePassword = async () => {
    if (!showPasswordForm) {
      setShowPasswordForm(true);
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setMessage('New passwords do not match');
      return;
    }
    setLocalLoading(true);
    setMessage('');
    const result = await changePassword({
      currentPassword: passwords.currentPassword,
      newPassword: passwords.newPassword,
    });
    setLocalLoading(false);
    setMessage(result.message || (result.ok ? 'Password updated successfully' : 'Password change failed'));
    if (result.ok) {
      setShowPasswordForm(false);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      return;
    }
    const result = await deleteAccount();
    if (!result.ok) {
      setMessage(result.message || 'Account deletion failed');
    }
  };

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <main className="app-content">
    <div className="settings-page">
      <div className="settings-container">
        <div className="settings-header">
          <h1>Settings</h1>
          <p>Manage your account and preferences</p>
        </div>

        <div className="settings-content">
          {/* Profile Section */}
          <div className="settings-section">
            <h2>Profile Information</h2>
            <div className="profile-info">
              <div className="profile-avatar">
                {user?.name?.charAt(0)?.toUpperCase()}
              </div>
              <div className="profile-details">
                {!isEditing ? (
                  <>
                    <div className="info-row">
                      <label>Name:</label>
                      <span>{user?.name}</span>
                    </div>
                    <div className="info-row">
                      <label>Email:</label>
                      <span>{user?.email}</span>
                    </div>
                    <div className="info-row">
                      <label>Role:</label>
                      <span className={`role-badge role-${user?.role}`}>
                        {user?.role}
                      </span>
                    </div>
                    <div className="info-row">
                      <label>Location:</label>
                      <span>{user?.location}</span>
                    </div>
                    <div className="info-row">
                      <label>Verification:</label>
                      <span>{user?.isVerified ? 'ID verified' : 'Not verified'}</span>
                    </div>
                    <button
                      className="btn-edit"
                      onClick={() => setIsEditing(true)}
                    >
                      Edit Profile
                    </button>
                  </>
                ) : (
                  <>
                    <div className="form-group">
                      <label htmlFor="name">Name:</label>
                      <input
                        type="text"
                        id="name"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="email">Email:</label>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="location">Location:</label>
                      <select
                        id="location"
                        name="location"
                        value={formData.location}
                        onChange={handleInputChange}
                      >
                        <option value="">Select location</option>
                        <option value="New York">New York</option>
                        <option value="Los Angeles">Los Angeles</option>
                        <option value="Chicago">Chicago</option>
                        <option value="Houston">Houston</option>
                        <option value="Phoenix">Phoenix</option>
                      </select>
                    </div>
                    <div className="form-actions">
                      <button
                        className="btn-save"
                        onClick={handleSaveProfile}
                        disabled={localLoading}
                      >
                        {localLoading ? 'Saving...' : 'Save Changes'}
                      </button>
                      <button
                        className="btn-cancel"
                        onClick={() => {
                          setIsEditing(false);
                          setFormData({
                            name: user?.name || '',
                            email: user?.email || '',
                            location: user?.location || ''
                          });
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
            {message && (
              <div className={`message ${message.includes('success') ? 'success' : 'error'}`}>
                {message}
              </div>
            )}
          </div>

          {/* Account Actions */}
          <div className="settings-section">
            <h2>Account Actions</h2>
            <div className="action-buttons">
              {showPasswordForm && (
                <div className="password-form">
                  <input
                    type="password"
                    placeholder="Current password"
                    value={passwords.currentPassword}
                    onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                  />
                  <input
                    type="password"
                    placeholder="New password"
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={passwords.confirmPassword}
                    onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                  />
                </div>
              )}
              <button
                className="btn-action btn-password"
                onClick={handleChangePassword}
                disabled={localLoading}
              >
                🔒 {showPasswordForm ? 'Save new password' : 'Change Password'}
              </button>
              <button
                className="btn-action btn-logout"
                onClick={handleLogout}
              >
                🚪 Logout
              </button>
              <button
                className="btn-action btn-delete"
                onClick={handleDeleteAccount}
              >
                🗑️ Delete Account
              </button>
            </div>
          </div>

          {/* App Information */}
          <div className="settings-section">
            <h2>About</h2>
            <div className="app-info">
              <p><strong>Civix</strong> - Your voice in local governance</p>
              <p>Version: 1.0.0 (Beta)</p>
              <p>Role: {user?.role}</p>
              <p>Location: {user?.location}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
        </main>
      </div>
    </div>
  );
}
