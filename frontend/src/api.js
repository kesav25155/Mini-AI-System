import axios from 'axios'

const api = axios.create({ baseURL: '' })

export const analyzeQuery = (q, top_k = 3, execution_time_sec = null) => {
  const params = { q, top_k }
  if (execution_time_sec !== null) params.execution_time_sec = execution_time_sec
  return api.get('/analyze/query', { params })
}

export const detectAnomaly = (data) =>
  api.post('/detect/anomaly', data)

export const suggestOptimization = (q, execution_time_sec = null) => {
  const params = { q }
  if (execution_time_sec !== null) params.execution_time_sec = execution_time_sec
  return api.get('/suggest/optimization', { params })
}

export const chat = (message, history = []) =>
  api.post('/api/chat', { message, history })

export const getCases = (category = null, anomaly_only = false) => {
  const params = {}
  if (category) params.category = category
  if (anomaly_only) params.anomaly_only = true
  return api.get('/api/cases', { params })
}

export const getHealth = () => api.get('/health')

export const scanAnomalies = () =>
  api.get('/detect/anomaly/scan')

export const getSystemSuggestions = (category = null, q = null) => {
  const params = {}
  if (category) params.category = category
  if (q) params.q = q
  return api.get('/suggest/system', { params })
}

export const getSLMStatus = () => api.get('/slm/status')
