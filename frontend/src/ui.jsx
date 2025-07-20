import React, { useState, useEffect } from "react";
import { flushSync } from "react-dom";
import axios from "axios";
import {
  X,
  Search,
  ChevronRight,
  ChevronLeft,
  Printer,
  Download,
} from "lucide-react";
export const DateStyle = React.createContext("YYYY-MM-DD");
export const api = axios.create({ baseURL: "/api" });
api.interceptors.request.use((c) => {
  if (sessionStorage.token)
    c.headers.Authorization = "Bearer " + sessionStorage.token;
  return c;
});
api.interceptors.response.use(
  (r) => r.data,
  (e) => {
    if (e.response?.status === 401) {
      sessionStorage.clear();
      location.reload();
    }
    throw Error(e.response?.data?.error || e.message);
  },
);
