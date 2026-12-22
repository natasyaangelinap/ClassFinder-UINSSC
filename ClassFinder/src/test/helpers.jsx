import { render } from '@testing-library/react'
import App from '../App.jsx'
import { holder } from './holder.js'

export function renderAt(path, client, { configProblem = null } = {}) {
  holder.client = client
  holder.configProblem = configProblem
  window.history.pushState({}, '', path)
  return render(<App />)
}
