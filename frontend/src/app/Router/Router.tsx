import './Router.css'
import { BrowserRouter, Route, Routes } from 'react-router'
import { LandingPage } from '../../pages/LandingPage'
import { NotFoundPage } from '../../pages/NotFoundPage'

// Routes from section 18.6. Portal routes are added per build step.
export function Router() {
  return (
    <BrowserRouter>
      <div className="router">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
