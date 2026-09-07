import axios from "axios";

const API_URL = "http://127.0.0.1:8000/api/auth/";

export async function login(username, password) {
  const res = await axios.post(API_URL + "login/", { username, password });
  localStorage.setItem("access", res.data.access);
  localStorage.setItem("refresh", res.data.refresh);
  return res.data;
}

export function logout() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
}

export function getAccessToken() {
  return localStorage.getItem("access");
}
