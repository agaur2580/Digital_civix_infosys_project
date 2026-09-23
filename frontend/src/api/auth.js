import http from "./http";

export async function registerApi(payload) {
  try {
    const res = await http.post("/auth/register", payload);
    return res.data;
  } catch (error) {
    console.error('Register API error:', error);
    throw error;
  }
}

export async function loginApi(payload) {
  const res = await http.post("/auth/login", payload);
  return res.data;
}

export async function meApi() {
  const res = await http.get("/auth/me");
  return res.data;
}

export async function logoutApi() {
  const res = await http.post("/auth/logout");
  return res.data;
}

export async function forgotPasswordApi(payload) {
  const res = await http.post("/auth/forgot-password", payload);
  return res.data;
}

export async function updateProfileApi(profileData) {
  const res = await http.put("/auth/profile", profileData);
  return res.data;
}
