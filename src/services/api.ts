import axios from 'axios';
import { DEFAULT_API_URL, normalizeApiUrl } from '../config/apiUrl';

const api = axios.create({
  baseURL: normalizeApiUrl(import.meta.env.VITE_API_URL) || DEFAULT_API_URL,
});

export default api;
